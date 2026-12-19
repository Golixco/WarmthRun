# Warmth Run: The Last Mile — Serverless Backend (`backend/`)

Serverless leaderboard and session API built with **TypeScript**, **Node.js 22.x**, **AWS SDK v3**, **Lambda Function URL**, and a single **Provisioned (1 RCU / 1 WCU) Amazon DynamoDB Standard** table.

## Endpoints (Single Lambda Function URL)
- `GET /health` — Lightweight service health check without exposing secrets or internal config.
- `POST /session/start` accepts `{"missionId":"mission_1_first_light","nickname":"Sky Runner"}`. A transaction starts a TTL-bounded run and creates or updates the player's profile. The client and Lambda share [name validation and ranking](../shared/players.ts).
- `POST /score/submit` requires the same nickname and mission as the run. The handler checks run age and score bounds. A transaction marks the run submitted, appends a score and updates the player's statistics. Resubmitting a completed run returns HTTP 409.
- `GET /leaderboard` returns up to ten distinct names ordered by mission score, warmth, earliest submission, then name. A descending query on `LEADERBOARD#GLOBAL` reads through duplicate names and tied scores, including older records.

The `PLAYER#<normalized name>` / `PROFILE` item tracks the display name, timestamps, runs played, last score, best score, warmth and mission for that best. Normalization trims, collapses whitespace and lowercases. Guest names are public and anyone using the same name shares that ranking. Campaign saves stay in the browser. Existing scores appear immediately. Profile statistics start with the new API.

Release the client and backend together. Older clients omit the required nickname at session start. The existing table keys are sufficient. Check capacity under expected traffic before publishing, particularly for transactional writes and leaderboard queries with many repeats.

## Local Build & Unit Tests
```bash
cd backend
npm install
npm run typecheck
npm test
npm run build
```

For the optional integration test, start DynamoDB Local on loopback and set `WARMTH_LOCAL_DYNAMO_PORT` to its port before running `npm test` in `backend/`. The test uses synthetic credentials, creates a temporary table and removes it after checking transaction rollback, duplicate submissions, best scores and pagination.

## Security & Free-Plan Guardrails
- No API Gateway, EC2, NAT Gateway, provisioned concurrency, PITR, streams, autoscaling, or GSIs.
- Least-privilege IAM role restricted strictly to `GetItem`, `PutItem`, `UpdateItem`, `Query` on the single table ARN.
- CORS restricted to the configured `AllowedOrigin` parameter.
- Because public guest submissions originate from browsers without player login, **CORS is not authentication**: session validation + score bounds + conditional deduplication deter casual tampering, not a dedicated external cheat client.
