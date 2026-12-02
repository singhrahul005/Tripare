# Hotel Offer Orchestrator

Aggregates hotel offers from two mock suppliers, keeps the cheapest offer for each hotel name, stores that list in Redis, and filters by price range inside Redis. Temporal runs the supplier calls and the comparison. The API and the worker are separate processes, so workers can scale without scaling HTTP.

## Architecture

- `src/domain` selects the winning offer. It has no I/O.
- `src/application` defines the supplier, cache, and orchestrator ports and the search use case.
- `src/workflows` is deterministic Temporal orchestration. It does not call HTTP or Redis.
- `src/activities` performs supplier reads and the Redis write.
- `src/infrastructure` is Express, the mock catalogs, Redis, and the Temporal client.

`GET /api/hotels` starts `hotelSearchWorkflow` with workflow id `hotel-search:{city}`. A second request for the same city joins the execution that is already running. The workflow calls Supplier A and Supplier B in parallel. If one supplier fails, its hotels are treated as an empty list. If both fail, the workflow fails and the API returns 502. The winning offers are written to Redis sorted set `hotels:{city}` with the price as the score. The API then reads that set with `ZRANGEBYSCORE`, so the price filter never happens in process memory.

Overlapping Delhi hotels resolve to:

| Hotel   | Price | Supplier   | Commission |
| ------- | ----- | ---------- | ---------- |
| Holtin  | 5340  | Supplier B | 20         |
| Radison | 5900  | Supplier A | 13         |

Hotels returned by only one supplier are kept. Taj Palace and Oberoi are the Delhi examples.

## Prerequisites

- Docker and Docker Compose, or
- Node.js 22, a local Redis, and a local Temporal server

## Run with Docker Compose

```bash
docker compose up --build
```

- API: http://localhost:3000
- Temporal UI: http://localhost:8080
- Redis: localhost:6379

Temporal's own database is PostgreSQL, started by Compose. The hotel service does not use PostgreSQL. A shared production deployment can point `TEMPORAL_ADDRESS` at Temporal Cloud instead.

To simulate a supplier outage, add `FAIL_SUPPLIER: A` or `FAIL_SUPPLIER: B` to both the `api` and `worker` environment and recreate those services. One supplier down still returns hotels. Both suppliers down returns 502. Health stays 200 and reports `degraded` when only a supplier is down. Redis or Temporal down returns 503.

Scale workers without changing the API:

```bash
docker compose up --build --scale worker=3
```

## Run locally

Start Redis and Temporal, then:

```bash
cp .env.example .env
npm install
npm run dev
npm run dev:worker
```

The API listens on port 3000. The worker polls the `hotel-search` task queue.

## API

`GET /api/hotels?city=delhi`

`GET /api/hotels?city=delhi&minPrice=5500&maxPrice=12000`

`city` is required. Prices are optional, must be zero or greater, and `minPrice` cannot exceed `maxPrice`. An unknown city returns `[]`.

`GET /supplierA/hotels?city=delhi`

`GET /supplierB/hotels?city=delhi`

`GET /health`

```json
{
  "status": "ok",
  "checks": {
    "redis": "up",
    "temporal": "up",
    "supplierA": "up",
    "supplierB": "up"
  }
}
```

Errors use `{ "code", "message", "details" }`. Validation is 400, both suppliers failing is 502, and a dependency failure is 503.

## Environment

| Variable                  | Default                  | Purpose                                  |
| ------------------------- | ------------------------ | ---------------------------------------- |
| `PORT`                    | `3000`                   | API port                                 |
| `REDIS_URL`               | `redis://127.0.0.1:6379` | Redis connection                         |
| `TEMPORAL_ADDRESS`        | `127.0.0.1:7233`         | Temporal frontend                        |
| `TEMPORAL_NAMESPACE`      | `default`                | Temporal namespace                       |
| `TEMPORAL_TASK_QUEUE`     | `hotel-search`           | Shared API and worker queue              |
| `OFFER_CACHE_TTL_SECONDS` | `60`                     | TTL on `hotels:{city}`                   |
| `FAIL_SUPPLIER`           | unset                    | `A` or `B` makes that mock supplier fail |
| `LOG_LEVEL`               | `info`                   | Pino level                               |

`REDIS_URL`, `TEMPORAL_ADDRESS`, `TEMPORAL_NAMESPACE`, and `TEMPORAL_TASK_QUEUE` are required when `NODE_ENV=production`. Invalid configuration stops the process at startup.

## Tests

```bash
npm test
```

Unit tests cover offer selection. Cache tests start an ephemeral Redis and check the sorted-set range, replacement, and an empty city. Workflow tests run against Temporal's test server and cover an overlap, one supplier down, and both suppliers down.

```bash
npm run lint
npm run build
```

## Postman

Import [postman/hotel-orchestrator.postman_collection.json](postman/hotel-orchestrator.postman_collection.json). The collection variable `baseUrl` defaults to `http://localhost:3000`.
