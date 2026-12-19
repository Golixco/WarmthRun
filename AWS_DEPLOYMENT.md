# AWS DEPLOYMENT GUIDE — WARMTH RUN: THE LAST MILE

## 1. Current Workspace Verification & Deployment Status

Before creating or deploying any cloud resource, account access and CLI tooling were inspected:

| Check | Command | Observed Result |
| --- | --- | --- |
| AWS CLI | `aws --version` | Installed (`aws-cli/2.34.48`) |
| Configured Profiles | `aws configure list` / `aws configure list-profiles` | None (`profile`, `access_key`, `secret_key`, `region` all `<not set>`) |
| AWS Caller Identity | `aws sts get-caller-identity` | Blocked: `NoCredentials: Unable to locate credentials` |
| AWS SAM CLI | `sam --version` | Blocked: `sam` CLI is not installed on `PATH` |

Because live AWS credentials, Account Plan (`Free Plan` vs `Paid`), allowed regions (`ap-south-1`), Free Tier allowances, Amplify Basic `$0` plan availability, and existing account-wide DynamoDB provisioned capacity cannot be inspected without signing in, **no AWS infrastructure has been deployed yet** and **zero costs have been incurred**.

---

## 2. Strictly Free-Plan Serverless Architecture

```text
Browser (Phaser 4.3.0 + Vite Static Site)
  ├── Static Host: AWS Amplify Hosting (Basic $0) OR GitHub Pages Fallback
  └── HTTPS + Restricted CORS (VITE_API_BASE_URL)
        └── AWS Lambda Function URL (Node.js 22.x arm64, 128 MB, no API Gateway)
              ├── POST /session/start   -> Transaction creates RUN#<runId> and updates PLAYER#<name>
              ├── POST /score/submit    -> Transaction consumes run, writes score and updates player stats
              ├── GET  /leaderboard     -> Query LEADERBOARD#GLOBAL for the 10 best distinct players
              └── GET  /health          -> Safe status payload
                    └── Amazon DynamoDB Standard Table (PROVISIONED: 1 RCU / 1 WCU)
```

---

## 3. Proposed AWS Resource Inventory ($0 Guardrails)

Defined declaratively in [`backend/template.yaml`](backend/template.yaml):

| Logical Resource | Type | Free-Tier Configuration | Paid Features Explicitly Omitted |
| --- | --- | --- | --- |
| `WarmthRunTable` | `AWS::DynamoDB::Table` | `BillingMode: PROVISIONED`, `1 RCU / 1 WCU`, `TableClass: STANDARD`, `ttl` enabled on `RUN#<runId>` | No Autoscaling, no Global Tables, no Streams, no PITR, no GSIs/LSIs, no backups |
| `WarmthRunApiFunction` | `AWS::Serverless::Function` | `nodejs22.x`, `arm64`, `128 MB`, `10s` timeout, single Lambda Function URL (`AuthType: NONE`) | No API Gateway, no Provisioned Concurrency, no VPC/NAT Gateway, no WAF, no Bedrock/AI |
| `WarmthRunLogGroup` | `AWS::Logs::LogGroup` | Explicit `RetentionInDays: 7`, `INFO` app / `WARN` sys JSON logging | Prevents unbounded log retention growth |
| Function Execution Role | Inline IAM Policy | Strictly `GetItem`, `PutItem`, `UpdateItem`, `Query` on `!GetAtt WarmthRunTable.Arn` | No `Scan`, no `*` actions, no admin permissions |

---

## 4. Free-Tier Assumptions & Cost Guardrails

Under AWS's published Always Free allowances (re-verify inside your live AWS Console Billing Dashboard before running `sam deploy`):
- **Amazon DynamoDB:** Always Free allowance includes **25 GB storage**, **25 RCU**, and **25 WCU** (`PROVISIONED` Standard mode per region across your account). `WarmthRunTable` requests only **1 RCU / 1 WCU** (`4%` of allowance).
- **AWS Lambda + Function URL:** Always Free allowance includes **1,000,000 requests/month** and **400,000 GB-seconds/month** (at `128 MB`, `3,200,000` compute seconds/month). Lambda Function URLs incur **zero per-URL surcharge** beyond Lambda request/compute usage.
- **CloudWatch Logs:** CloudWatch provides **5 GB/month** free log ingestion/archive; check AWS Free Plan console terms on new accounts (post-July 2025 Free Plan rules vs promotional credits) before high traffic, and verify `RetentionInDays: 7` remains small.
- **AWS Amplify Hosting (Basic `$0` Plan):** Verify inside **AWS Console -> AWS Amplify -> Pricing / Plan** that your account uses the **Basic ($0/month)** tier with **overages disabled** before connecting GitHub. If Amplify cannot be confirmed at `$0` on your Free Plan account, deploy via **GitHub Pages** instead (`.github/workflows/deploy-gh-pages.yml`).

---

## 5. Pre-Deployment Account Audit Commands (Run First!)

After authenticating your AWS CLI (`aws login` or SSO / IAM user with MFA, never root keys):

```powershell
# 1. Confirm caller identity and account ID
aws sts get-caller-identity

# 2. Check allowed regions (prefer ap-south-1 Mumbai if enabled on your Free Plan)
aws ec2 describe-regions --filters Name=opt-in-status,Values=opt-in-not-required,opted-in --output table

# 3. Verify existing account-wide DynamoDB provisioned capacity in your target region
#    Ensure total RCU + WCU across ALL tables will stay <= 25 / 25!
aws dynamodb describe-limits --region ap-south-1
aws dynamodb list-tables --region ap-south-1

# 4. Inspect Billing & Free Tier in AWS Console:
#    - Billing & Cost Management -> Free Tier usage
#    - Verify Plan = Free Plan (do NOT upgrade to Paid Plan)
```

Also install the **AWS SAM CLI** (`https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html`) and verify `sam --version`.

---

## 6. Deployment Steps

### Step A — Build & Deploy Serverless Backend (`ap-south-1` example)

```powershell
# 1. Compile backend TypeScript & bundle dist/handler.mjs
cd backend
npm ci
npm run package:dist

# 2. Build SAM artifact & deploy with restricted CORS
#    First deploy using http://localhost:5173 or your known frontend origin,
#    then update AllowedOrigin once your public hosting URL is assigned.
sam build
sam deploy --guided `
  --stack-name warmth-run-backend `
  --region ap-south-1 `
  --capabilities CAPABILITY_IAM `
  --parameter-overrides AllowedOrigin="https://<your-public-game-origin>"
```

Copy the CloudFormation Output **`ApiFunctionUrl`** (e.g. `https://<id>.lambda-url.ap-south-1.on.aws`).

### Step B — Option 1: AWS Amplify Hosting (Basic `$0` Plan, Preferred)

1. Open **AWS Console -> AWS Amplify** in your verified region (`ap-south-1` if available under Basic `$0` plan).
2. Confirm plan shows **Basic ($0/month)** and **do not enable Pro, Pro Plus, or overages**.
3. Connect GitHub repository (`Golixco/WarmthRun`), selecting [`amplify.yml`](amplify.yml).
   - Build command: `npm ci && npm run generate:assets && npm run typecheck && npm run build`
   - Output directory: `dist`
4. Under **Environment variables**, add:
   - `VITE_API_BASE_URL` = `<ApiFunctionUrl from Step A>` (without trailing slash)
5. Deploy and note the assigned `https://main.<app-id>.amplifyapp.com` origin, then update `AllowedOrigin` in `backend`:
   ```powershell
   sam deploy --stack-name warmth-run-backend --region ap-south-1 --capabilities CAPABILITY_IAM --parameter-overrides AllowedOrigin="https://main.<app-id>.amplifyapp.com"
   ```

### Step B — Option 2: GitHub Pages Fallback (If Amplify Basic `$0` Is Unavailable)

1. Ensure `origin` points to `https://github.com/Golixco/WarmthRun.git`.
2. In GitHub **Settings -> Pages**, set Source to **GitHub Actions**.
3. In **Settings -> Secrets and variables -> Actions -> Variables**, add `VITE_API_BASE_URL` = `<ApiFunctionUrl>`.
4. Re-deploy SAM with `AllowedOrigin="https://golixco.github.io"` and trigger [`.github/workflows/deploy-gh-pages.yml`](.github/workflows/deploy-gh-pages.yml).

---

## 7. Environment Variables Reference

| Location | Variable | Example | Secret? |
| --- | --- | --- | --- |
| Frontend (`.env` / Amplify / GH Pages) | `VITE_API_BASE_URL` | `https://<id>.lambda-url.ap-south-1.on.aws` | No (public HTTPS Function URL) |
| Lambda (`backend/template.yaml`) | `TABLE_NAME` | `!Ref WarmthRunTable` | No |
| Lambda (`backend/template.yaml`) | `ALLOWED_ORIGINS` | `https://<your-frontend-origin>` | No |
| Lambda (`backend/template.yaml`) | `MIN_RUN_DURATION_MS` | `5000` | No |
| Lambda (`backend/template.yaml`) | `MAX_SESSION_AGE_MS` | `7200000` | No |
| Lambda (`backend/template.yaml`) | `SESSION_TTL_SECONDS` | `86400` | No |
| Lambda (`backend/template.yaml`) | `CORS_MANAGED_BY_URL` | `true` | No |

Never place AWS Access Keys (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`) in frontend source or commit `.env` files.

---

## 8. Post-Deployment Endpoint & Database Verification

Replace `$API_URL` and `$ORIGIN` with your deployed outputs:

```powershell
$API_URL = "https://<your-function-url>"
$ORIGIN  = "https://<your-frontend-origin>"

# 1. Health check
curl.exe -s "$API_URL/health"

# 2. Start a game run session
$start = curl.exe -s -X POST "$API_URL/session/start" `
  -H "Content-Type: application/json" `
  -H "Origin: $ORIGIN" `
  -d '{"missionId":"mission_1_first_light","nickname":"Aarav"}'
$start

# 3. Wait >= 5 seconds, then submit a score using the returned runId
Start-Sleep -Seconds 6
# curl.exe -s -X POST "$API_URL/score/submit" -H "Content-Type: application/json" -H "Origin: $ORIGIN" -d '{"runId":"<RUN_ID>","nickname":"Aarav","missionId":"mission_1_first_light","score":1850,"warmthPercent":95,"deliveriesCompleted":2,"elapsedSec":90,"achievementsCount":2,"rank":"Hearthkeeper"}'

# 4. Attempt duplicate submit with same runId (must return HTTP 409 Conflict)

# 5. Fetch top 10 leaderboard
curl.exe -s "$API_URL/leaderboard" -H "Origin: $ORIGIN"

# 6. Verify DynamoDB items via Query (do NOT scan large tables)
aws dynamodb query --table-name warmth-run-backend-data --region ap-south-1 `
  --key-condition-expression "PK = :pk" `
  --expression-attribute-values '{":pk":{"S":"LEADERBOARD#GLOBAL"}}'
```

### Security Note on Guest Scoring
- **CORS is not authentication.** Restricting `AllowedOrigin` stops casual cross-site browser requests from other domains, while server-issued `RUN#<runId>` sessions, conditional `submitted = false` updates, nickname sanitization, payload caps (`4096` bytes), and mission score bounds block duplicate submissions and trivial scripts.
- Because game simulation runs client-side without user authentication, a determined attacker invoking the public endpoint directly with custom tooling could still spoof scores within sanity limits. Full anti-cheat integrity would require server-side authoritative simulation or signed player identities (out of scope for a `$0` public guest leaderboard).

---

## 9. Cleanup Instructions (Avoid Residual Charges)

```powershell
# Remove all backend AWS resources (Lambda, Function URL, DynamoDB table, IAM role, 7-day LogGroup)
sam delete --stack-name warmth-run-backend --region ap-south-1

# Confirm zero remaining tables or CloudFormation stacks
aws cloudformation list-stacks --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE --region ap-south-1
aws dynamodb list-tables --region ap-south-1
```
If using AWS Amplify Hosting, also delete the Amplify app from **AWS Console -> AWS Amplify** when decommissioning.
