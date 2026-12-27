# FaultLab — Chaos-Engineering API Proxy & Client Resilience Lab

**FaultLab** is a full-stack **MERN (MongoDB, Express.js, React.js, Node.js)** chaos-engineering reverse proxy and resilience testing platform. Instead of passively logging errors after outages happen, FaultLab sits inline as an active HTTP proxy (`/proxy/:slug/*`) that injects controlled real-world network and upstream faults—allowing engineering teams to test whether client retry policies, timeouts, and JSON schema validators actually survive production failures.

![FaultLab Chaos Control Room](./screenshots/faultlab-dashboard.png)

---

## 1. Practical Problem & Core Features

### The Problem
During local development and staging QA, microservices and third-party APIs almost always respond with clean `200 OK` payloads in `<15ms`. In production, networks jitter, upstream gateways drop requests with `502`/`503`/`504`, rate limiters trigger `429 Too Many Requests`, and partial schema deployments corrupt JSON fields. Teams rarely verify how their applications behave under these conditions until an incident impacts real users.

### Core Features
- **Live Chaos Reverse Proxy (`ALL /proxy/:slug/*`):** Forwards live HTTP traffic (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) to upstream microservices or external public HTTPS APIs while dynamically applying per-route fault policies:
  - **Latency & Jitter Injection:** Configurable base delay (`0–10,000ms`) plus randomized jitter (`0–5,000ms`).
  - **Probabilistic HTTP Crash Injection:** Configurable failure percentage (`0–100%`) returning realistic `408`, `429`, `500`, `502`, `503`, or `504` fault envelopes.
  - **JSON Payload Schema Corruption:** Probabilistically mutates upstream JSON fields (nullifying numbers, flipping booleans, injecting malformed strings) to test client-side schema resilience.
  - **Sliding-Window Rate Limiter:** Enforces per-minute request quotas backed by time-indexed MongoDB telemetry queries.
- **Burst & Retry Resilience Lab:** Built-in traffic generator that fires concurrent request bursts with configurable **Client Auto-Retries (`0–3x`)**, **Timeout Cutoffs**, and **Strict JSON Schema Guards**—comparing **Naive Client Survival %** vs. **Resilient Client Survival %** side by side.
- **Built-In Microservice Sandbox:** Ships with `/api/sandbox/payments`, `/api/sandbox/inventory`, and `/api/sandbox/auth-session` plus one-click demo seeding so the entire system can be evaluated immediately after cloning with zero external target setup.
- **SSRF Security & Domain Validation:** Strict **Zod** request schemas combined with a custom **SSRF Guard** (`ssrfGuard.js`) that blocks cloud instance metadata endpoints (`169.254.169.254`, `metadata.google.internal`) and private network ranges while permitting built-in `/api/sandbox/*` routes.
- **MongoDB `$facet` Telemetry & Payload Inspector:** Real-time KPI cards, recent latency/outcome pulse sparkline bars, and an expandable request audit console showing timing breakdowns and captured JSON payloads.

---

## 2. Technologies Used & Application Architecture

### Tech Stack
| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite 6, Tailwind CSS 3, Axios, Lucide Icons |
| **Backend** | Node.js (ES Modules), Express.js 4, Native Fetch + `AbortSignal` |
| **Database** | MongoDB 7 (Docker Compose / MongoDB Atlas, with automatic embedded `mongod` fallback via `mongodb-memory-server`) & Mongoose 8 |
| **Validation & Testing** | Zod, Custom SSRF Guard, Node.js Built-in Test Runner (`node:test`), Supertest |
| **AI Workspace Tool** | CodeZero / Code0 VS Code Extension (`frigga.code0`) |

### System Architecture

```mermaid
flowchart LR
    UI["React + Vite Control Room"] -->|"REST API (/api)"| Express["Express Router & Zod Validators"]
    Probe["Single Probe / Burst Simulator / External App"] -->|"ALL /proxy/:slug/*"| Proxy["Chaos Proxy Service"]
    Proxy -->|"1. 60s Rate Limit & Latency/Jitter"| Fault["2. HTTP Fault Roll & JSON Mutator"]
    Fault -->|"3. Forward via fetch()"| Upstream["Built-In Sandbox or External HTTPS API"]
    Proxy -->|"4. Audit Write"| DB[("MongoDB: ProxyRoutes & TelemetryLogs")]
    Express -->|"SSRF Guard + CRUD + $facet Stats"| DB
```

### Project Directory Structure

```text
frigga-mern-assessment/
├── docker-compose.yml              # MongoDB 7 container with persistent volume
├── package.json                    # Monorepo convenience scripts
├── screenshots/
│   └── faultlab-dashboard.png      # Verified UI dashboard capture
├── server/
│   ├── .env.example
│   ├── src/
│   │   ├── app.js                  # Express app, CORS exposed headers, route mounting
│   │   ├── server.js               # Bootstrap, DB connection, auto-seeding, graceful shutdown
│   │   ├── config/db.js            # Mongoose connector + embedded mongod fallback
│   │   ├── models/                 # ProxyRoute.js & TelemetryLog.js schemas
│   │   ├── validators/             # Zod schemas (route.validator.js)
│   │   ├── middlewares/            # validate.middleware.js & centralized error.middleware.js
│   │   ├── services/               # chaosProxy.service.js, simulator.service.js, telemetry.service.js
│   │   ├── controllers/            # HTTP controllers for routes, proxy, telemetry, simulator
│   │   ├── routes/                 # api.routes.js & built-in sandbox.routes.js
│   │   ├── utils/                  # ApiError.js, asyncHandler.js, ssrfGuard.js
│   │   └── seed/                   # seedData.js & runSeed.js
│   └── tests/
│       └── faultlab.workflow.test.js
└── client/
    ├── vite.config.js              # Dev proxy forwarding /api and /proxy to Express
    └── src/
        ├── api/faultlabApi.js      # Centralized Axios API & live probe client
        ├── components/             # Navbar, KpiMetricsBar, RouteControlCard, BurstSimulatorPanel, TelemetryConsole, CreateRouteModal
        └── App.jsx
```

---

## 3. Installation & Execution Instructions

### Prerequisites
- **Node.js** `v20+` (tested on `v24.19.0`)
- **MongoDB** (choose **any** of the 3 options below):
  1. **Docker Compose (Recommended):** `docker compose up -d` starts MongoDB 7 on `mongodb://127.0.0.1:27017/faultlab`.
  2. **MongoDB Atlas / Local MongoDB:** Set `MONGODB_URI` in `server/.env`.
  3. **Zero-Config Automatic Fallback:** If local MongoDB/Docker is not running and `ALLOW_EMBEDDED_MONGO_FALLBACK=true` (default in `.env.example`), the server automatically boots a real embedded `mongod` instance so you can run and test immediately.

### Step-by-Step Setup

1. **Clone the repository and install dependencies:**
   ```bash
   git clone https://github.com/ebinbijuabraham-pixel/faultlab-chaos-proxy.git
   cd faultlab-chaos-proxy

   cd server && npm install
   cd ../client && npm install
   ```

2. **Configure backend environment variables:**
   ```bash
   cd ../server
   cp .env.example .env
   ```
   *(Optional)* Start persistent MongoDB via Docker:
   ```bash
   docker compose up -d
   ```

3. **Start the Express backend (`http://localhost:5000`):**
   ```bash
   cd server
   npm run dev
   ```
   On first startup with an empty database, FaultLab automatically seeds 4 demo chaos proxy routes and baseline telemetry (you can also manually re-seed anytime via `npm run seed` or the **Reset Demo Data** button in the UI).

4. **Start the React frontend (`http://localhost:5173`):**
   ```bash
   cd client
   npm run dev
   ```
   Open **http://localhost:5173** in your browser.

---

## 4. Quick Walkthrough Demonstration

1. **Test Single-Request Chaos Probing:** On the **Payments Settlement Gateway** card (`/proxy/payments-api`, configured with `30%` HTTP `503` crash rate and `180ms + 220ms` jitter), click **Send Single Probe** a few times to observe clean `200 PASSED` responses vs. `503 FAULT_ERROR` injections in the Live Probe Inspector.
2. **Prove Client Retry Resilience:** In the right-hand **Burst & Retry Resilience Lab**, target `/proxy/payments-api` with `15 ops` and `2x Client Retries`, then click **Launch Burst Experiment**. Compare the **Naive Client (0 Retries)** survival rate against the **Resilient Client** survival rate and inspect which operations were rescued on retry.
3. **Inspect JSON Schema Corruption:** Click **Send Single Probe** on **Cloud GPU Inventory Service** (`/proxy/gpu-inventory`) or expand a `FAULT_CORRUPTED` row in the **Live Proxy Telemetry & Payload Inspector** at the bottom to inspect mutated JSON fields (`__CORRUPTED_STRING_PAYLOAD__`, `__faultlabCorrupted: true`).
4. **Verify SSRF Security Guard:** Click **New Proxy Route** → select the **Test SSRF Guard (Blocked)** template (`http://169.254.169.254/latest/meta-data/`) → click **Create Proxy Route** to verify server-side SSRF rejection.

---

## 5. Testing & Known Limitations

### Automated Integration Tests
Run the end-to-end backend workflow test suite (`node:test` + `supertest` against an isolated embedded `mongod` instance):

```bash
cd server
npm test
```

**Verified Workflows (`8/8` passing):**
- Database health & readiness reporting (`GET /api/health`).
- SSRF security blocking against cloud metadata (`169.254.169.254`) and unauthorized localhost port probing (`localhost:6379`).
- Zod boundary rejections for out-of-range fault percentages (`>100%`) and malformed MongoDB `ObjectId` route parameters.
- Clean upstream pass-through and query parameter preservation when `chaosEnabled` is `false`.
- Deterministic `100%` HTTP `503` fault + latency injection, partial `faultConfig` updates without overwriting sibling fields, and `100%` JSON corruption mutation.
- Sliding-window `60s` rate limiting (`HTTP 429`) and `$facet` telemetry survival-rate math verification.
- Structured `HTTP 404 PROXY_ROUTE_NOT_FOUND` handling for unconfigured proxy slugs.
- Concurrent burst traffic simulation and retry metric aggregation (`POST /api/simulator/burst`).

### Known Limitations
- **MongoDB Sliding-Window Rate Limiter Contention:** Rate limiting uses `TelemetryLog.countDocuments()` over a 60-second window for architectural simplicity. Under extreme high-concurrency production load, concurrent requests arriving within the same millisecond can slightly overshoot the quota compared to an atomic Redis Lua token-bucket.
- **JSON Payload Size Cap for Mutation:** JSON corruption parses and clones upstream responses in memory (capped cleanly for standard REST payloads; streaming binary or multi-megabyte responses are passed through unmutated).
- **Single-Workspace Demo Access:** Designed without a login wall so evaluators can immediately run chaos experiments and hit `/proxy/:slug` endpoints directly from external CLI tools (`curl` / Postman).

---

## 6. Code0 (`frigga.code0`) Usage Experience

During development in Visual Studio Code, **CodeZero / Code0 (`frigga.code0`)** was used as a codebase-aware engineering assistant to audit cross-layer contracts, security edge cases, aggregation pipelines, and integration tests. Below are **4 specific development activities** documenting how Code0 helped, what was independently verified, and the final outcome:

### Activity 1 — Designing SSRF-Safe Upstream URL Validation (`ssrfGuard.js` & `route.validator.js`)
- **How Code0 Helped:** Because FaultLab acts as an outbound reverse proxy forwarding HTTP calls via `fetch()`, accepting arbitrary user-supplied URLs introduces a classic Server-Side Request Forgery (SSRF) vulnerability. Using Code0 with workspace context across `server/src/validators/route.validator.js` and `server/src/utils/ssrfGuard.js`, I explored private IPv4 CIDR edge cases (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, link-local `169.254.0.0/16`, and `0.0.0.0`) while designing a clean allowlist rule for FaultLab's own `/api/sandbox/*` routes on loopback.
- **Independent Verification:** I manually tested tricky edge inputs against `validateUpstreamUrl()` and Supertest—verifying that `http://169.254.169.254/latest/meta-data/` and `http://localhost:6379/secret` both failed with `400 VALIDATION_ERROR`, while `http://localhost:5000/api/sandbox/payments` and `https://jsonplaceholder.typicode.com/todos/1` passed cleanly. I also verified dynamic port rebasing in `buildResolvedTargetUrl()` so loopback sandbox targets resolve accurately even when Supertest binds an ephemeral port.
- **Final Outcome:** Shipped a zero-dependency SSRF validator integrated directly into Zod's `superRefine` pipeline, backed by automated negative security tests and a one-click SSRF demo template in the UI.

### Activity 2 — Auditing Partial Subdocument Updates & Single-Response Proxy Execution (`route.controller.js` & `chaosProxy.service.js`)
- **How Code0 Helped:** Used Code0 to review `updateRoute` and `executeChaosProxyRequest` for two subtle Express/Mongoose pitfalls: (1) replacing the nested `faultConfig` subdocument during a partial `PATCH /api/routes/:id` request and accidentally resetting sibling sliders (like `latencyMs`) back to `0`, and (2) ensuring upstream timeouts (`AbortSignal.timeout`) and chaos fault branches never trigger duplicate Express responses (`ERR_HTTP_HEADERS_SENT`).
- **Independent Verification:** Traced every return path in `executeChaosProxyRequest` to confirm the service returns a single normalized `{ statusCode, isJson, body, headers }` envelope consumed once by `handleChaosProxy`, and wrote an explicit sequential `PATCH` assertion in `faultlab.workflow.test.js` proving that updating `failureRate` and `corruptJsonRate` preserves existing `latencyMs: 60`.
- **Final Outcome:** Clean separation between pure chaos-execution logic in `chaosProxy.service.js` and HTTP header/response serialization in `proxy.controller.js`, eliminating double-send bugs and partial-config data loss.

### Activity 3 — Verifying MongoDB `$facet` Aggregation Empty-State Safety (`telemetry.service.js` ↔ `KpiMetricsBar.jsx`)
- **How Code0 Helped:** Used Code0's cross-folder symbol context between `server/src/services/telemetry.service.js` and `client/src/components/KpiMetricsBar.jsx` to trace how `$facet` aggregation results (`totals`, `byRoute`, `recentSeries`) render immediately after a user clicks **Clear Logs** (when `TelemetryLog` contains zero documents).
- **Independent Verification:** Tested `DELETE /api/telemetry` followed by `GET /api/telemetry/stats` and verified that MongoDB's `$group` inside `$facet` returns an empty array `totals: []` when no documents match—which would cause division-by-zero (`NaN%` survival rate) or `null` averages if unguarded. Verified the fallback defaults (`survivalRate: 100`, `avgDurationMs: 0`, `recentSeries: []`) both via API responses and in the live React dashboard.
- **Final Outcome:** The KPI bar and Live Pulse chart degrade gracefully on empty collections without `NaN` or runtime rendering crashes.

### Activity 4 — Cross-Checking Client Schema Guard Headers Across CORS & Burst Retries (`app.js`, `faultlabApi.js`, `simulator.service.js`)
- **How Code0 Helped:** Used Code0 to inspect how custom observability headers (`X-FaultLab-Outcome`, `X-FaultLab-Corrupted`, `X-FaultLab-Injected-Latency`, `X-FaultLab-Total-Ms`) flow from `chaosProxy.service.js` to both the server-side Burst Simulator (`simulator.service.js`) and the browser Axios client (`faultlabApi.js`).
- **Independent Verification:** Verified in browser DevTools that cross-origin browser requests strip custom response headers from `response.headers` unless explicitly listed in Express CORS `exposedHeaders`. Confirmed `exposedHeaders` in `server/src/app.js` exposes all five `X-FaultLab-*` headers and verified that both `sendSingleProbe()` in React and `executeResilientOperation()` in the Burst Simulator accurately detect corrupted JSON payloads and trigger retries.
- **Final Outcome:** Full end-to-end observability parity between browser probes and concurrent burst simulations.
