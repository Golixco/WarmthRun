# Warmth Run: The Last Mile — Serverless Backend (`backend/`)

Strictly Free-Tier serverless leaderboard and session API built with **TypeScript**, **Node.js 22.x**, **AWS SDK v3**, **Lambda Function URL**, and a single **Provisioned (1 RCU / 1 WCU) Amazon DynamoDB Standard** table.

## Endpoints (Single Lambda Function URL)
- `GET /health` — Lightweight service health check without exposing secrets or internal config.
- `POST /session/start` — Creates a temporary TTL-bounded `RUN#<runId>` session for a selected mission.
- `POST /score/submit` — Validates run age, mission match, score sanity bounds, sanitized volunteer nickname, and atomically prevents duplicate submissions via conditional DynamoDB updates.
- `GET /leaderboard` — Queries `PK = LEADERBOARD#GLOBAL` (`begins_with(SK, 'SCORE#')`, `ScanIndexForward: false`, `Limit: 10`) using `Query` only (zero full-table scans).

## Local Build & Unit Tests
```bash
cd backend
npm install
npm run typecheck
npm test
npm run build
```

## Security & Free-Plan Guardrails
- No API Gateway, EC2, NAT Gateway, provisioned concurrency, PITR, streams, autoscaling, or GSIs.
- Least-privilege IAM role restricted strictly to `GetItem`, `PutItem`, `UpdateItem`, `Query` on the single table ARN.
- CORS restricted to the configured `AllowedOrigin` parameter.
- Because public guest submissions originate from browsers without player login, **CORS is not authentication**: session validation + score bounds + conditional deduplication deter casual tampering, not a dedicated external cheat client.
