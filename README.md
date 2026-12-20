# API Rate Limiter — Distributed API Rate Limiting Platform

[![Java 21](https://img.shields.io/badge/Java-21-orange.svg)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.4-brightgreen.svg)](https://spring.io/projects/spring-boot)
[![Spring Cloud](https://img.shields.io/badge/Spring%20Cloud-2023.0.3-blue.svg)](https://spring.io/projects/spring-cloud)
[![Redis](https://img.shields.io/badge/Redis-Upstash%20TLS%20(Lua)-red.svg)](https://upstash.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon%20Serverless-blue.svg)](https://neon.tech/)
[![React 18](https://img.shields.io/badge/React-18-cyan.svg)](https://react.dev/)
[![Vercel](https://img.shields.io/badge/Frontend-Vercel-black.svg)](https://apiratelimiter.vercel.app)
[![Render](https://img.shields.io/badge/Backend%20%26%20Gateway-Render-46E3B7.svg)](https://apiratelimiter-backend.onrender.com/actuator/health)

## Live Production Deployment

| Service | Platform | Live URL |
| :--- | :--- | :--- |
| **React Developer Dashboard** | Vercel (Hobby) | [https://apiratelimiter.vercel.app](https://apiratelimiter.vercel.app) |
| **Backend Management API** | Render (Docker) | [https://apiratelimiter-backend.onrender.com](https://apiratelimiter-backend.onrender.com) |
| **Backend Health Check** | Render Actuator | [https://apiratelimiter-backend.onrender.com/actuator/health](https://apiratelimiter-backend.onrender.com/actuator/health) |
| **Swagger / OpenAPI Docs** | Render Backend | [https://apiratelimiter-backend.onrender.com/swagger-ui.html](https://apiratelimiter-backend.onrender.com/swagger-ui.html) |
| **Distributed API Gateway** | Render (Docker) | [https://apiratelimiter-gateway.onrender.com](https://apiratelimiter-gateway.onrender.com) |
| **Gateway Health Check** | Render Actuator | [https://apiratelimiter-gateway.onrender.com/actuator/health](https://apiratelimiter-gateway.onrender.com/actuator/health) |
| **PostgreSQL Database** | Neon (Free, `us-east-2`) | Managed serverless PostgreSQL with Flyway (`v1`–`v2`) |
| **Redis State Store** | Upstash (Free, `us-east4`) | Managed TLS Redis (`rediss://`) executing atomic Lua scripts |

> **Note:** Backend and gateway run on Render's free tier and may sleep after inactivity (~50s cold-start wake-up on the first request).

A high-performance, production-style distributed API rate limiting platform built with **Java 21**, **Spring Boot 3**, **Spring Cloud Gateway**, **Redis Lua scripts**, **PostgreSQL**, and a **React 18 Developer Dashboard**.

Designed to safeguard microservices from traffic surges and denial-of-service conditions, the platform enforces rate limits centrally through atomic Redis Lua operations across multiple gateway and backend instances.

---

## 1. Architecture Overview

### Production Cloud Architecture

```mermaid
flowchart LR
    User["User / Browser / API Client"] -->|HTTPS| Vercel["Vercel Frontend (React 18 + Vite)"]
    Vercel -->|"JWT REST API (CORS locked)"| Backend["Render: Backend Service (Spring Boot 3.3)"]
    Vercel -->|"X-API-Key (CORS locked)"| Gateway["Render: API Gateway (Spring Cloud Gateway)"]
    Gateway -->|"Key Resolve & Batch Logs"| Backend
    Gateway -->|"Atomic Lua Scripts (TLS rediss://)"| Upstash[("Upstash Redis (us-east4)")]
    Backend -->|"Cache Sync / Invalidation (TLS)"| Upstash
    Backend -->|"JPA + Flyway (SSL)"| Neon[("Neon PostgreSQL (us-east-2)")]
```

### Local Docker Compose Architecture

```mermaid
flowchart TD
    Client["Client / SDK / Interactive Playground"] -->|X-API-Key: arl_live_...| Gateway["Spring Cloud Gateway (:8081)"]
    
    subgraph Gateway Layer
        Gateway --> LimiterFilter["DistributedRateLimiter Filter"]
        LimiterFilter -->|1. Resolve Policy| KeyCache["In-Memory & Redis Key Cache"]
        LimiterFilter -->|2. Atomic Lua Eval| Redis[("Redis 7 (Shared State)")]
        LimiterFilter -->|3. Async Batch Ingestion| LogQueue["Gateway Ingestion Queue"]
    end
    
    LimiterFilter -->|Allowed: Forward Request| ProtectedRoutes["Protected Downstream APIs"]
    LimiterFilter -->|Throttled: HTTP 429| Client
    
    subgraph Management Plane
        Backend["Backend Service (:8080)"] -->|JPA & Flyway| Postgres[("PostgreSQL 16")]
        Backend -->|Synch Policy Cache| Redis
        LogQueue -.->|HTTP POST /api/internal/logs| Backend
        Dashboard["React SaaS Dashboard (:3000)"] -->|JWT Auth Bearer| Backend
    end
    
    subgraph Observability
        Prometheus["Prometheus (:9090)"] -->|Scrape Metrics| Gateway
        Prometheus -->|Scrape Metrics| Backend
        Grafana["Grafana (:3001)"] -->|Dashboard Panels| Prometheus
    end
```

---

## 2. Technology Stack

- **Backend**: Java 21, Spring Boot 3.3.4, Spring Security, Spring Data JPA, Flyway, Spring Validation, Spring Actuator, Springdoc OpenAPI.
- **Gateway**: Spring Cloud Gateway 2023.0.3 (reactive non-blocking WebFlux), Reactive Spring Data Redis.
- **Data & Caching**: PostgreSQL 16, Redis 7 (atomic Lua scripts for zero race conditions).
- **Frontend**: React 18, Vite, Tailwind CSS, Lucide React, Recharts, Axios, React Router v6.
- **Observability**: Prometheus (scraping Spring Actuator Micrometer metrics), Grafana (with provisioned dashboards).
- **Testing**: JUnit 5, Mockito, Spring Boot MockMvc tests, deterministic concurrency tests, Vitest + React Testing Library.
- **DevOps**: Docker, Docker Compose multi-stage builds.

---

## 3. Four Core Rate-Limiting Algorithms

The platform genuinely implements and provides independent Redis Lua scripts for four distinct algorithms:

| Algorithm | Mechanism | State in Redis | Trade-offs |
| :--- | :--- | :--- | :--- |
| **Token Bucket** | Tokens accumulate steadily up to max burst capacity; each request consumes tokens. | Redis Hash (`tokens`, `lastRefillMs`) | Excellent for handling bursts while enforcing steady baseline rate. $O(1)$ complexity. |
| **Sliding Window Log** | Records request timestamps into a Redis Sorted Set (`ZSET`), removing records older than window. | Redis Sorted Set (`ZSET`) | Microsecond accuracy; completely eliminates boundary burst spikes. $O(\log N)$ complexity. |
| **Fixed Window Counter** | Simple integer counter incremented per window bucket; expires at boundary. | Redis String integer | Ultra-low memory footprint, fast $O(1)$ operations; susceptible to boundary bursts. |
| **Leaky Bucket** | Requests fill a virtual queue leaking at a constant rate; overflows are rejected. | Redis Hash (`water`, `lastLeakMs`) | Paces downstream traffic at a strictly constant throughput. $O(1)$ complexity. |

For complete mathematical models, Lua scripts, and implementation analysis, see [rate-limiting-algorithms.md](docs/rate-limiting-algorithms.md).

---

## 4. Repository Structure

```
api-rate-limiter/
├── README.md                      # Platform documentation & quickstart
├── docker-compose.yml             # 7-service orchestration
├── Makefile                       # Convenience build & run targets
├── .env.example                   # Environment configuration template
├── docs/                          # Architecture & technical deep dives
│   ├── architecture.md
│   ├── api-documentation.md
│   ├── rate-limiting-algorithms.md
│   ├── database-schema.md
│   └── setup-guide.md
├── backend/                       # Spring Boot 3.3 Management API
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/apiratelimiter/
│       │   ├── ApiRateLimiterApplication.java
│       │   ├── config/            # Security, Redis, OpenAPI, Seed Data
│       │   ├── security/          # JWT provider, filters, UserPrincipal
│       │   ├── controller/        # Auth, Keys, Policies, Analytics, Protected API
│       │   ├── dto/               # Strong typed DTO records
│       │   ├── entity/            # JPA entities (User, ApiKey, Policy, Logs)
│       │   ├── ratelimit/         # Engine & 4 algorithm implementations
│       │   └── service/           # Auth, Key, Policy, and Analytics services
│       └── resources/
│           ├── application.yml
│           ├── db/migration/      # Flyway schema V1 & seed data
│           └── redis/             # Lua rate limiting scripts
├── gateway/                       # Spring Cloud Gateway
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/apiratelimiter/gateway/
│       │   ├── GatewayApplication.java
│       │   ├── config/            # Reactive Redis & WebClient config
│       │   ├── filter/            # DistributedRateLimiterGatewayFilterFactory
│       │   └── service/           # KeyResolutionService & GatewayLogService
│       └── resources/
│           ├── application.yml
│           └── redis/             # Lua rate limiting scripts
├── frontend/                      # React 18 + Vite SaaS Dashboard
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── src/
│       ├── components/            # Layout, Badges, Modals, StatCards, Charts
│       ├── pages/                 # Overview, Keys, Policies, Playground, Analytics, Blocked
│       ├── context/               # Auth, Theme, and Toast contexts
│       └── services/              # Axios API clients
├── infrastructure/
│   ├── prometheus/prometheus.yml  # Metric scrape configuration
│   └── grafana/                   # Provisioned datasources & dashboard JSON
└── scripts/
    ├── start.sh / start.bat       # Platform startup scripts
    └── stop.sh / stop.bat         # Teardown scripts
```

---

## 5. Quickstart: Running with Docker Compose

### Step 1: Clone and Configure Environment
```bash
cp .env.example .env
```

### Step 2: Build & Start All Services
```bash
docker compose up -d --build
```

### Step 3: Open the Dashboard
Open your browser at **[http://localhost:3000](http://localhost:3000)**.

---

## 6. Default Ports & Service Endpoints

| Component | Port | URL | Description |
| :--- | :--- | :--- | :--- |
| **Frontend Dashboard** | `3000` | [http://localhost:3000](http://localhost:3000) | React SaaS management interface |
| **Backend API** | `8080` | [http://localhost:8080](http://localhost:8080) | Management plane REST API |
| **Swagger UI** | `8080` | [http://localhost:8080/swagger-ui.html](http://localhost:8080/swagger-ui.html) | OpenAPI documentation |
| **Gateway** | `8081` | [http://localhost:8081](http://localhost:8081) | Distributed Rate Limiter Gateway |
| **Prometheus** | `9090` | [http://localhost:9090](http://localhost:9090) | Actuator metrics scraper |
| **Grafana** | `3001` | [http://localhost:3001](http://localhost:3001) | Dashboards (`admin` / `admin`) |
| **PostgreSQL** | `5432` | `localhost:5432` | PostgreSQL database |
| **Redis** | `6379` | `localhost:6379` | Shared Redis state store |

---

## 7. Demo Accounts & Walkthrough Workflow

### Pre-Configured Demo Accounts:
| Role | Username | Password | Privileges |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin` | `admin123` | Full access: create/edit/delete policies, view all keys & logs |
| **Developer** | `developer` | `dev123` | Generate own API keys, test in Playground, view analytics |

### Pre-Configured Demo API Key:
- **Raw Secret Key**: `arl_live_demo1234567890abcdef1234`
- **Assigned Policy**: Token Bucket Burst Tier (10 req/10s, capacity 20, refill 5/s)

---

## 8. Sample cURL Workflow

### 1. Authenticate & Obtain JWT Token
```bash
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "admin123"}'
```

### 2. Generate an API Key (Hashed Storage)
```bash
curl -X POST http://localhost:8080/api/keys \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"name": "My Service Key", "policyId": 1}'
```

### 3. Send Permitted Request Through Gateway
```bash
curl -i -X GET http://localhost:8081/protected-api/data \
  -H "X-API-Key: arl_live_demo1234567890abcdef1234"
```
**Response**:
```http
HTTP/1.1 200 OK
Content-Type: application/json
X-RateLimit-Limit: 20
X-RateLimit-Remaining: 19
X-RateLimit-Reset: 10
X-RateLimit-Algorithm: TOKEN_BUCKET

{
  "status": "success",
  "message": "Protected data payload retrieved successfully",
  "data": { "activeConnections": 1420, "cacheHitRatio": 0.942 }
}
```

### 4. Trigger Rate Limiting (Observe HTTP 429)
Send rapid consecutive requests (or use the Playground's **Burst Test** button):
```bash
for i in {1..25}; do curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8081/protected-api/data -H "X-API-Key: arl_live_demo1234567890abcdef1234"; done
```
**HTTP 429 Response**:
```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json
X-RateLimit-Limit: 20
X-RateLimit-Remaining: 0
Retry-After: 4
X-RateLimit-Algorithm: TOKEN_BUCKET

{
  "status": 429,
  "error": "Too Many Requests",
  "message": "Rate limit exceeded for policy 'Token Bucket Burst Tier'. Please retry after 4 seconds.",
  "algorithm": "TOKEN_BUCKET",
  "limit": 20,
  "remaining": 0,
  "retryAfterSeconds": 4
}
```

---

## 9. Running Tests

### Backend Tests
```bash
./mvn.cmd clean test -pl backend
```
Executes all 18 automated unit and integration tests including:
- Unit tests for Fixed Window, Sliding Window, Token Bucket, and Leaky Bucket.
- Deterministic multi-threaded concurrency tests.
- JWT token validation and password hashing verification.
- MockMvc HTTP endpoint integration tests.

### Gateway Tests
```bash
./mvn.cmd test -pl gateway
```

### Frontend Tests
```bash
cd frontend && npm test
```

---

## 10. Security & Quality Architecture

- **Hashed API Key Storage**: Keys are generated using `SecureRandom` with prefix `arl_live_`. Only the SHA-256 hash is persisted in PostgreSQL; the full key is shown only once upon generation.
- **Strict Production CORS**: `CORS_ALLOWED_ORIGINS` locks both backend and gateway to the exact Vercel production origin (`https://apiratelimiter.vercel.app`) with no wildcards.
- **RBAC Enforcement**: Admin-only policy management, strict per-user API key isolation, and HTTP `403 Forbidden` on unauthorized key revocation.
- **Fail-Open vs. Fail-Closed**: Configurable via `RATE_LIMIT_FAIL_OPEN`. Defaults to `false` (Fail-Closed) to ensure upstream services cannot be flooded when Redis is unavailable.
- **Hardened Health Endpoints**: Production `/actuator/health` uses `show-details: when_authorized` so internal Redis/DB connection details are never exposed publicly.
- **Bounded Metric Labels**: Actuator Prometheus metrics avoid using dynamic parameters or raw API keys as metric labels to prevent metric cardinality explosion.
- **Asynchronous Log Ingestion**: Gateway buffers incoming request logs in a non-blocking queue and batch-flushes to the backend asynchronously, ensuring zero latency overhead on client requests.

---

## 11. Production Environment Variables

Never commit `.env` files or real credentials. Copy `.env.example` for local development or configure these directly in Render and Vercel:

### Backend (`apiratelimiter-backend` — Render)
| Variable | Purpose |
| :--- | :--- |
| `SPRING_PROFILES_ACTIVE` | `prod` (enables strict validation & Flyway) |
| `SPRING_DATASOURCE_URL` | Neon JDBC URL (`jdbc:postgresql://<direct-host>/<db>?sslmode=require`) |
| `SPRING_DATASOURCE_USERNAME` | Neon database username |
| `SPRING_DATASOURCE_PASSWORD` | Neon database password |
| `SPRING_DATA_REDIS_URL` | Upstash TLS Redis URL (`rediss://default:<password>@<host>:6379`) |
| `JWT_SECRET` | Strong 256-bit+ Base64 secret (generated by Render) |
| `JWT_EXPIRATION_MS` | Token lifetime in ms (default `86400000`) |
| `CORS_ALLOWED_ORIGINS` | Exact frontend origin (`https://apiratelimiter.vercel.app`) |
| `RATE_LIMIT_FAIL_OPEN` | `false` (fail-closed) |
| `MANAGEMENT_HEALTH_REDIS_ENABLED` | `true` |

### Gateway (`apiratelimiter-gateway` — Render)
| Variable | Purpose |
| :--- | :--- |
| `SPRING_DATA_REDIS_URL` | Same Upstash TLS Redis URL (`rediss://...`) |
| `BACKEND_INTERNAL_URL` | Deployed backend URL (`https://apiratelimiter-backend.onrender.com`) |
| `CORS_ALLOWED_ORIGINS` | Exact frontend origin (`https://apiratelimiter.vercel.app`) |
| `RATE_LIMIT_FAIL_OPEN` | `false` (fail-closed) |
| `MANAGEMENT_HEALTH_REDIS_ENABLED` | `true` |

### Frontend (`apiratelimiter` — Vercel, Root Directory: `frontend`)
| Variable | Purpose |
| :--- | :--- |
| `VITE_API_URL` | `https://apiratelimiter-backend.onrender.com` |
| `VITE_GATEWAY_URL` | `https://apiratelimiter-gateway.onrender.com` |

---

## 12. Production Verification Snapshot

Verified directly against live cloud URLs (commit `e635940`):
- **Frontend & SPA Routing**: `/`, `/playground`, and `/policies` return HTTP `200` on Vercel (`frontend/vercel.json` rewrites).
- **Health Checks**: Backend & Gateway `/actuator/health` return `200 {"status":"UP"}` with internal details hidden.
- **Auth & RBAC**: Invalid login (`401`), unauthenticated `/api/policies` (`403`), registration & persistence in Neon (`201`), admin/developer JWT login (`200`), unauthorized policy creation (`403`), unauthorized key revocation (`403`).
- **CORS**: Both backend and gateway allow `https://apiratelimiter.vercel.app` (single `Access-Control-Allow-Origin`, `Access-Control-Allow-Credentials`, and `Access-Control-Expose-Headers` headers) and reject unauthorized origins (`403`).
- **All 4 Rate-Limiting Algorithms (Concurrent 7-request burst on Upstash Redis TLS)**:
  - `FIXED_WINDOW`: 5×`200` (`rem=4..0`), 2×`429`
  - `SLIDING_WINDOW`: 5×`200` (`rem=4..0`), 2×`429`
  - `TOKEN_BUCKET`: 5×`200` (`rem=4..0`), 2×`429`, refills cleanly after delay
  - `LEAKY_BUCKET`: 5×`200` (`rem=4..0`), 2×`429`, drains cleanly after delay
- **Revocation & Persistence**: Revoked keys rejected by Gateway (`403`); Neon database preserved seeded/test data across backend redeploys (`DataInitializer: Database already initialized`).

---

## 13. Screenshots

*Add dashboard screenshots (Overview, Rate Limit Policies, API Keys, API Playground showing live HTTP 200 & 429 responses, and Blocked Requests) under `docs/screenshots/` and link them here.*
