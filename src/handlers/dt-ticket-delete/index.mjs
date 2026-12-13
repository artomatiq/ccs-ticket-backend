import { DynamoDBClient } from "@aws-sdk/client-dynamodb"
import { DynamoDBDocumentClient, UpdateCommand } from "@aws-sdk/lib-dynamodb"

const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}))

const TABLE = process.env.TICKET_TABLE

const json = (statusCode, body) => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
})

// Reason codes the admin UI can send, mapped to the human-readable text stored in statusMessage.
export const REASONS = {
  "bad-photo": "Bad photo",
  duplicate: "Duplicate",
  test: "Test upload",
  other: "Other",
}

// Only tickets still waiting on driver review can be deleted. Later states have
// side effects outside DynamoDB (ticket-number claim, Google Sheet row) and are
// intentionally out of scope here.
const DELETABLE_FROM = "extracted"

const parseBody = (raw) => {
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export const handler = async (event) => {
  const user = event.requestContext?.authorizer?.lambda?.user
  if (!user) return json(401, { error: "Unauthorized" })
  if (user !== "ADMIN") return json(403, { error: "Admin only" })

  const ticketId = event.pathParameters?.ticketId
  if (!ticketId) return json(400, { error: "ticketId is required" })

  const raw = event.isBase64Encoded && event.body
    ? Buffer.from(event.body, "base64").toString("utf8")
    : event.body
  const body = parseBody(raw)
  if (body === null) return json(400, { error: "Body must be valid JSON" })

  const reason = body.reason ?? "other"
  if (!Object.hasOwn(REASONS, reason)) {
    return json(400, { error: `reason must be one of: ${Object.keys(REASONS).join(", ")}` })
  }

  const now = Date.now()

  try {
    await dynamo.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: { ticketId },
        ConditionExpression: "#status = :from",
        UpdateExpression:
          "SET #status = :deleted, statusMessage = :msg, deleteReason = :reason, #ts.#deletedAt = :now",
        ExpressionAttributeNames: {
          "#status": "status",
          "#ts": "timestamps",
          "#deletedAt": "deletedAt",
        },
        ExpressionAttributeValues: {
          ":from": DELETABLE_FROM,
          ":deleted": "deleted",
          ":msg": `Deleted by admin: ${REASONS[reason]}`,
          ":reason": reason,
          ":now": now,
        },
        ReturnValuesOnConditionCheckFailure: "ALL_OLD",
      })
    )
  } catch (err) {
    if (err.name === "ConditionalCheckFailedException") {
      // DocumentClient does not unmarshall items on errors: err.Item is raw ({ status: { S } }).
      const rawStatus = err.Item?.status
      const current = typeof rawStatus === "string" ? rawStatus : rawStatus?.S
      if (!current) return json(404, { error: "Ticket not found" })
      if (current === "deleted") {
        // Idempotent: a double-click or retry is a success, not an error.
        return json(200, { ticketId, status: "deleted", message: "Ticket already deleted." })
      }
      return json(409, {
        error: `Ticket is '${current}', only '${DELETABLE_FROM}' tickets can be deleted`,
        status: current,
      })
    }
    throw err
  }

  console.log("Deleted:", ticketId, reason)
  return json(200, { ticketId, status: "deleted", message: "Ticket deleted." })
}
