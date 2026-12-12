# Trucking Ticket & Invoice Pipeline

A serverless AWS backend that digitizes a small trucking company's paper load tickets. Drivers photograph handwritten tickets on their phones; the pipeline validates each image, extracts the fields with OCR, lets the driver review and correct them, writes the confirmed row into the bookkeeper's Google Sheet, and generates invoice PDFs on demand. It ran in production for a live business.

**Full design, resource inventory and failure modes: [ARCHITECTURE.MD](ARCHITECTURE.MD)**

## How it works

1. **Upload:** the driver logs in (passcode → JWT) and uploads a photo to S3 through a presigned URL.
2. **Validate:** a DynamoDB stream triggers a Lambda that checks the image, crops the ticket-number region, and reads the number (Amazon Nova Pro). Bad images are rejected with a reason.
3. **Extract:** Amazon Textract (FORMS) pulls date, customer, job, truck and start/stop times, with per-field confidence and cleanup rules for common OCR mistakes.
4. **Review:** the driver confirms or edits the fields in a React app, which overlays inputs on the ticket image.
5. **Sync:** EventBridge Pipes and SQS hand confirmed tickets to a Lambda that writes them into Google Sheets, the business's source of truth.
6. **Invoice:** the admin selects tickets and a Google Apps Script web app renders the invoice PDF.

## Engineering highlights

- **Idempotent state machine:** every status change is a conditional DynamoDB write, so duplicate or racing events are harmless no-ops.
- **Duplicate protection:** a DynamoDB transaction blocks the same ticket number from being confirmed twice.
- **Resilience:** batch-size-1 stream consumers with retries, bisect-on-error and dead-letter queues at every stage.
- **Cost-aware OCR:** a cheap model call on a small crop gates each image, so full Textract analysis runs only on valid tickets.

## Tech

AWS SAM · Lambda (Node.js) · DynamoDB Streams · S3 · SQS · EventBridge Pipes · API Gateway (HTTP API) · Amazon Textract · Amazon Bedrock (Nova Pro) · Google Sheets API · Google Apps Script · JWT
