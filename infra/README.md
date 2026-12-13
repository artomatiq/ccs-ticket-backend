# GitHub Actions deploy (OIDC)

GitHub Actions deploys this stack with short-lived AWS credentials obtained via
OIDC. No access keys are stored anywhere.

## How it flows

| Trigger | What runs |
|---|---|
| Pull request to `main` | `sam validate --lint` + `sam build` (no AWS access) |
| Push / merge to `main` | build → deploy **dev** → smoke test (if `SMOKE_PASSCODE` is set) |
| Actions → *Build & deploy* → Run workflow → `prod` | build → wait for approval → deploy **prod** |

Two IAM roles are involved:

- `dt-backend-github-deploy`: assumed by GitHub via OIDC. Can only run
  CloudFormation change sets on `dt-backend-dev` / `dt-backend-prod`, upload
  to the SAM artifact bucket, and pass the role below to CloudFormation.
- `dt-backend-cfn-exec`: assumed **only by CloudFormation** to create the
  actual resources (Lambda, DynamoDB, IAM roles, …).

## One-time setup

### 1. Deploy the OIDC stack (laptop or AWS CloudShell, admin credentials)

Check whether the account already has a GitHub OIDC provider:

```bash
aws iam list-open-id-connect-providers | grep token.actions.githubusercontent.com
```

If that prints something, use `CreateOIDCProvider=false`, otherwise `true`:

```bash
aws cloudformation deploy \
  --stack-name dt-backend-github-oidc \
  --template-file infra/github-oidc.yaml \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameter-overrides CreateOIDCProvider=true \
  --region us-east-1

aws cloudformation describe-stacks --stack-name dt-backend-github-oidc \
  --query "Stacks[0].Outputs" --output table --region us-east-1
```

### 2. GitHub repo settings

**Settings → Secrets and variables → Actions → Variables**

- `AWS_DEPLOY_ROLE_ARN` = `DeployRoleArn` output
- `AWS_CFN_EXEC_ROLE_ARN` = `CfnExecRoleArn` output

**Settings → Environments**

- Create `dev` (no protection needed).
- Create `prod` → enable *Required reviewers* → add yourself. Under
  *Deployment branches*, restrict to `main`.

**Optional:** in the `dev` environment, add secret `SMOKE_PASSCODE` to run
`scripts/smoke.sh` after each dev deploy.

### 3. Done

Merge a PR into `main`. The dev deploy runs on its own. For prod, run the
workflow manually and approve it from the GitHub app.

## Notes

- `samconfig.toml` keeps `confirm_changeset = true` for prod on your laptop.
  CI passes `--no-confirm-changeset` because the environment approval is the gate.
- Once a stack has been deployed with `--role-arn`, CloudFormation remembers
  that role, so later deploys from your laptop keep working as before.
