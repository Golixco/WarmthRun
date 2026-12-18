# AWS Live Deployment & Teardown Inventory — Warmth Run: The Last Mile

- **Target Public URL:** `https://warmthrun.golixco.com`
- **AWS Account ID:** `247673029886` (`rohan-admin`)
- **Primary Region:** `ap-south-1` (CloudFront viewer certificate in `us-east-1`)
- **Planned Teardown Date:** **December 22, 2026** (manual shutdown via [`scripts/teardown-aws.sh`](scripts/teardown-aws.sh))

---

## 1. Deployed Architecture

```text
User Browser (https://warmthrun.golixco.com)
  └── Cloudflare DNS (CNAME, DNS-only / grey cloud)
        └── Amazon CloudFront Distribution (E25DUQUFO4QTHN / d37imhej67v5bc.cloudfront.net)
              ├── HTTPS Viewer Certificate: ACM (us-east-1, 90d49a9f-9072-4d8f-b5bb-8993bfa29eef)
              └── S3 Origin Access Control (E1PW2RI1FCMPT) -> Private S3 Bucket
                    `warmthrun-site-247673029886-ap-south-1` (ap-south-1, BlockPublicAccess=true)

Game Client API Requests (VITE_API_BASE_URL)
  └── https://euwkggk26o63xsqvdrp2m275ri0rcdgh.lambda-url.ap-south-1.on.aws
        └── AWS Lambda `warmth-run-backend-api` (nodejs22.x arm64, 128 MB, CORS locked to https://warmthrun.golixco.com)
              └── Amazon DynamoDB `warmth-run-backend-data` (PROVISIONED 1 RCU / 1 WCU, TTL on `ttl`)
```

---

## 2. Warmth Run Resource Inventory

| Resource Type | Name / Identifier | Region | Details |
| --- | --- | --- | --- |
| CloudFormation Stack | `warmth-run-backend` | `ap-south-1` | Manages backend Lambda, Function URL, DynamoDB, IAM Role, LogGroup |
| Lambda Function | `warmth-run-backend-api` | `ap-south-1` | `nodejs22.x`, `arm64`, `128 MB`, `10s` timeout |
| Lambda Function URL | `https://euwkggk26o63xsqvdrp2m275ri0rcdgh.lambda-url.ap-south-1.on.aws/` | `ap-south-1` | `AuthType: NONE`, CORS `AllowOrigins: ["https://warmthrun.golixco.com"]` |
| DynamoDB Table | `warmth-run-backend-data` | `ap-south-1` | `STANDARD`, `PROVISIONED` 1 RCU / 1 WCU, TTL `ttl` |
| IAM Role | `warmth-run-backend-WarmthRunApiFunctionRole-MgdUSTJL8Yya` | Global/CFN | Least-privilege `GetItem`, `PutItem`, `UpdateItem`, `Query` on `warmth-run-backend-data` |
| CloudWatch Log Group | `/aws/lambda/warmth-run-backend-api` | `ap-south-1` | `RetentionInDays: 7` |
| S3 Bucket (Static Site) | `warmthrun-site-247673029886-ap-south-1` | `ap-south-1` | Private (Block Public Access ON), CloudFront OAC policy only |
| S3 Bucket (Artifacts) | `warmthrun-artifacts-247673029886-ap-south-1` | `ap-south-1` | Private (Block Public Access ON), holds `4.7 KB` CFN Lambda package zip |
| CloudFront OAC | `E1PW2RI1FCMPT` (`warmthrun-golixco-com-oac`) | Global | `sigv4`, `always`, `s3` |
| CloudFront Distribution | `E25DUQUFO4QTHN` (`d37imhej67v5bc.cloudfront.net`) | Global | `Status: Deployed`, alias `warmthrun.golixco.com`, `http2and3`, `redirect-to-https`, `sni-only`, `TLSv1.2_2021` |
| ACM Certificate | `arn:aws:acm:us-east-1:247673029886:certificate/90d49a9f-9072-4d8f-b5bb-8993bfa29eef` | `us-east-1` | `Status: ISSUED`, domain `warmthrun.golixco.com`, DNS validation `SUCCESS` |
| AWS Budget Alert | `WarmthRun-Project-Budget-25USD` | Global | `$25/mo` cap with alerts at `40%` ($10), `72%` ($18), `88%` ($22) |

All existing `golixco` / `lolixco` / `lol.golixco.com` resources (`E1PNFKBQZAM8WJ`, `lolixco-*` buckets/stacks/tables/budgets, and root/www DNS) were left completely untouched.

---

## 3. Cloudflare DNS Configuration (`golixco.com` Zone — Active)

Both records are active with **Proxy status: DNS only (grey cloud)** and **TTL: Auto**, and ACM validation + CloudFront alias attachment are complete:

| Purpose | Type | Name | Target | Proxy Status | TTL |
| --- | --- | --- | --- | --- | --- |
| ACM HTTPS Validation | `CNAME` | `_354bd274498ea0352079f775bfb762fd.warmthrun` | `_d1d916f3242a4f424ee09f242c286ec8.wzccmgtwzk.acm-validations.aws` | DNS only (grey cloud) | Auto |
| Custom Domain Alias | `CNAME` | `warmthrun` | `d37imhej67v5bc.cloudfront.net` | DNS only (grey cloud) | Auto |

---

## 4. Cost Estimate & Safeguards (Temporary until Dec 22, 2026)

- **Estimated Cost (4 days, ~100–5,000 plays):** **< $0.05 – $0.25** (covered comfortably by Free Tier & `$25` credits):
  - **S3 (`~7 MB`):** < $0.01/month
  - **CloudFront (`<= 1 TB/mo` Free Tier):** $0.00 (no fixed monthly fee)
  - **ACM Public Certificate:** $0.00
  - **Lambda + Function URL:** $0.00 (within 1M requests / 400k GB-s free tier)
  - **DynamoDB (`1 RCU / 1 WCU`):** $0.00 (within 25 RCU/WCU regional free tier; account previously had 0 provisioned RCU/WCU)
  - **CloudWatch Logs (`7-day` retention):** $0.00 (within 5 GB ingestion free tier)
- **Budget Safeguards:** Created `WarmthRun-Project-Budget-25USD` (`$25/mo`) alerting configured AWS account billing email subscribers at **$10** (40%), **$18** (72%), and **$22** (88%). *(Note: AWS Budgets are notification alerts, not an automated hard spending shutoff.)*

---

## 5. Manual Teardown on December 22, 2026

Run the prepared teardown script (only deletes Warmth Run resources listed in Section 2):

```bash
chmod +x scripts/teardown-aws.sh
./scripts/teardown-aws.sh
```

Then delete the two `warmthrun` / ACM validation CNAME records in Cloudflare DNS (`golixco.com` zone).

