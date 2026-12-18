# COST AND AWS FREE TIER VERIFICATION — WARMTH RUN: THE LAST MILE

## 1. Current Billing & Deployment Verification

Per strict zero-cost release rules, AWS resources are **never blindly provisioned or upgraded**. Before proposing or running `sam deploy`, local AWS CLI checks were executed:

| Audit Check | Observed Output | Cost Impact |
| --- | --- | --- |
| `aws sts get-caller-identity` | `NoCredentials: Unable to locate credentials` | `$0.00` (no active session) |
| `aws configure list` / `list-profiles` | No configured profiles / access keys | `$0.00` |
| `sam --version` | Not installed on `PATH` | `$0.00` (template compiled & tested locally only) |
| Live AWS Stacks Deployed | **None (`0` stacks, `0` tables, `0` functions, `0` Amplify apps)** | **`$0.00` incurred** |

Because an authenticated AWS account is not connected in this workspace, **Account Plan (`Free Plan` vs `Paid`), region opt-in (`ap-south-1`), and existing account-wide DynamoDB capacity remain unverified live and un-deployed.** Zero charges exist.

---

## 2. Architecture Engineered for $0 Always-Free Limits

Every resource in [`backend/template.yaml`](backend/template.yaml) was architected to fit comfortably inside AWS Always-Free quotas without relying on expiring promotional credits or Paid Plan upgrades:

| Component | Configured Setting | Published AWS Free-Tier Allowance (Verify in Account) | Worst-Case Margin / Notes |
| --- | --- | --- | --- |
| **Amazon DynamoDB** (`WarmthRunTable`) | `BillingMode: PROVISIONED`, `1 RCU / 1 WCU`, `TableClass: STANDARD`, `ttl` on `RUN#<runId>` (`86400s`), `Query` only (`Limit 10`, zero `Scan`) | **25 RCU + 25 WCU + 25 GB storage** Always Free per region across account | Uses **4%** of free RCU/WCU allowance; assumes <= 24 RCU/WCU already used in the target region (verify via `aws dynamodb describe-limits`). |
| **AWS Lambda + Function URL** (`WarmthRunApiFunction`) | `nodejs22.x`, `arm64` Graviton2, `128 MB`, `10s` timeout, `InvokeMode: BUFFERED`, `AuthType: NONE` | **1,000,000 requests/mo + 400,000 GB-sec/mo** (3,200,000s at 128 MB); no separate Function URL fee | At ~40 ms avg duration, 100k visits (~300k calls) uses < 30% of free requests and < 1% of compute GB-sec. Client enforces **30s leaderboard cache** (`LeaderboardService`) to curb read bursts. |
| **CloudWatch Logs** (`WarmthRunLogGroup`) | `RetentionInDays: 7`, `INFO` app logs / `WARN` system logs | **5 GB/mo** Free Tier ingestion/storage | Explicit 7-day retention prevents historical storage creep; no verbose debug request body dumps. |
| **Static Hosting (Preferred)** | **AWS Amplify Hosting — Basic (`$0`)** ([`amplify.yml`](amplify.yml)), static `dist/` only | Amplify Free / Basic `$0/mo` tier allowances (verify **overages disabled** inside Console before connecting) | Do **not** switch to Pro/Pro Plus or enable compute SSR. |
| **Static Hosting (Zero-AWS-Cost Fallback)** | **GitHub Pages** ([`.github/workflows/deploy-gh-pages.yml`](.github/workflows/deploy-gh-pages.yml)) | Free public repository hosting via GitHub Actions | Zero AWS bandwidth/build-minute exposure if Amplify Basic `$0` is unavailable on the user's account. |

---

## 3. Strictly Excluded Paid / Risky Services

The following AWS services were **deliberately excluded** from `backend/template.yaml` and architecture:
- No EC2 instances, Bastion hosts, or NAT Gateways
- No Amazon RDS / Aurora databases
- No Application / Network Load Balancers
- No paid Amazon API Gateway stages/websockets or WAF ACLs
- No Lambda Provisioned Concurrency (`<= 0` idle cost)
- No DynamoDB On-Demand (`PAY_PER_REQUEST`), Autoscaling, Global Tables, DynamoDB Streams, PITR backups, or extra GSIs/LSIs
- No Amazon Cognito custom domains / paid MAU tiers, Amazon Bedrock, or S3/CloudFront paid tiers

---

## 4. Mandatory Account Checks Before Deploying Live

Run these read-only checks once authenticated to your AWS Console & CLI:

1. Confirm AWS Billing shows **Free Plan** (do NOT click Upgrade to Paid Plan).
2. Confirm caller identity and opted-in regions:
   ```powershell
   aws sts get-caller-identity
   aws ec2 describe-regions --filters Name=opt-in-status,Values=opt-in-not-required,opted-in --output table
   ```
3. Confirm existing DynamoDB provisioned capacity leaves room for `+1 RCU / +1 WCU` (`total <= 25`):
   ```powershell
   aws dynamodb list-tables --region ap-south-1
   aws dynamodb describe-limits --region ap-south-1
   ```
4. Configure an AWS Budgets **$0.01 Zero-Spend / Free Tier Alert** in Billing & Cost Management before public sharing.

---

## 5. Teardown / Cleanup Steps

If deployed for hackathon judging and you wish to remove every AWS resource afterwards:

```powershell
# Deletes WarmthRunTable, WarmthRunApiFunction (+ Function URL), IAM Role, and WarmthRunLogGroup
sam delete --stack-name warmth-run-backend --region ap-south-1

# Confirm clean zero-resource state
aws cloudformation list-stacks --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE --region ap-south-1
aws dynamodb list-tables --region ap-south-1
```
And delete the Amplify app in **AWS Console -> AWS Amplify** (if Amplify Hosting was used).
