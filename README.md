# CloudWise — Service-Model and Cost Advisor

## 1. Project Overview

- **Project Name:** CloudWise
- **Student Name:** Abhyudai Gupta
- **University Roll Number:** `2500320100056`
- **Section:** CSE 11
- **Problem Chosen:** Problem 2 — CloudWise (Service-model and cost advisor)
- **Summary:** Cloud advisor recommending service/deployment models, comparing ABES Cloud costs, and simulating 24-hour auto-scaling.

---

## 2. System Parameters

All system parameters and fictional **ABES Cloud** rate card values are stored in a single configuration file:

- **Config file:** [`src/config/cloudwise.js`](src/config/cloudwise.js)

| Parameter | Value |
| --- | --- |
| Target utilisation | `70%` per instance |
| Minimum instances | `1` at every hour |
| Scale-up delay | `1 hour` (new instance serves traffic only from the next hour) |
| Instances formula | `max(1, ceil(rps / (capacity × 0.70)))` |
| Month basis | `30 days` (`720 hours`) |
| IaaS VM Small (2 vCPU, 4 GB) | `₹4/hour` · `100 req/s` |
| IaaS VM Medium (4 vCPU, 8 GB) | `₹8/hour` · `200 req/s` |
| IaaS VM Large (8 vCPU, 16 GB) | `₹16/hour` · `400 req/s` |
| Reserved IaaS (any size) | `40% off`, charged for all `720 hours` |
| PaaS app instance | `₹6/hour` · `150 req/s` (scales 1 instance at a time) |
| SaaS subscription | `₹150/user/month` · unlimited traffic |
| On-premise server (= VM Large) | `₹2,40,000` over `36 months` + `₹3,000/month` power & upkeep · `400 req/s` |
| Storage | `₹2/GB-month` |
| Data transfer out | `₹5/GB` |

---

## 3. Technical Architecture

![CloudWise Architecture Diagram](docs/architecture.svg)

| Layer | Service / Platform | Cloud Service Model | Why this model & service |
| --- | --- | --- | --- |
| **Frontend (UI)** | Next.js (React + Chart.js) on **Vercel Hobby** | **PaaS** (managed web hosting + CDN) | Zero server management, automatic HTTPS, global edge delivery, free tier. |
| **Backend (API)** | Next.js Route Handlers (`/api/*`, `/health`) on **Vercel Serverless Functions** | **PaaS / FaaS** (serverless compute) | Stateless execution, automatic scale-to-zero and burst scaling, matches repo commit automatically. |
| **Database** | **Neon Postgres** (or Supabase Postgres) | **PaaS** (managed database) | Persistent serverless SQL storage for saved scenarios (`/scenario/{id}`); survives redeploys. |
| **Object Storage** | Not required | N/A | Problem 2 stores structured JSON workload scenarios only, no user-uploaded files. |
| **Source & CI/CD** | **GitHub** (public repository) | **SaaS** (hosted version control & collaboration) | Version history, commit verification via `/health`, and automatic Vercel redeployment. |

**Deployment model:** Public Cloud (free tiers only). The application is completely **stateless**: nothing important is stored in server memory or on the local disk.

---

## 4. Proof of Zero Cost

Free-tier services used:

- **Vercel Hobby** — free personal plan (~100 GB bandwidth, 100 GB-hours functions, 100,000 invocations/month; pauses at limit, never billed).
- **Neon Postgres Free** (or **Supabase Free**) — free serverless PostgreSQL (1 GB / 500 MB storage).
- **GitHub Free** — free public repository.

**Confirmation:** No credit or debit card was entered on any platform, and no paid or pay-as-you-go plan was started.

---

## 5. Scaling to 800 Users

If all 800 students open CloudWise simultaneously:

1. **What works smoothly:** Static assets and pages are cached on Vercel's edge CDN, and `POST /api/estimate` is pure stateless math running in parallel serverless function invocations.
2. **What fails first:** The **free-tier PostgreSQL database** (connection pool limit and cold-start wake-up on Neon/Supabase) if hundreds of students save or list scenarios in the exact same second.
3. **How elasticity handles it:**
   - **Compute layer:** Serverless functions automatically spin up concurrent instances to absorb traffic spikes and scale back to zero afterward.
   - **Database layer:** Enable a serverless **connection pooler** (Neon PgBouncer / Supabase Supavisor), add a short CDN/edge cache for read-only scenario pages (`/scenario/{id}`), and index `created_at` (already created in `db/schema.sql`).
   - **Client offloading:** Cost estimation itself is lightweight and deterministic, so throttling or read replicas protect the DB without dropping calculator traffic.

---

## 6. Setup and API

### Run locally

```bash
git clone <YOUR_PUBLIC_GITHUB_REPO_URL>
cd cloudwise
npm install
cp .env.example .env.local
# Edit .env.local with your ROLL_NO and Neon/Supabase DATABASE_URL
npm run dev
```

Open `http://localhost:3000`.

> Note: The advisor calculator (`POST /api/estimate`) and `GET /health` work even without `DATABASE_URL`. Saving, listing, deleting, and comparing scenarios require a PostgreSQL `DATABASE_URL`. The app runs `CREATE TABLE IF NOT EXISTS scenarios ...` automatically on first DB request (schema also documented in [`db/schema.sql`](db/schema.sql)).

### Environment variables (from `.env.example`)

- `ROLL_NO` — university roll number returned by `GET /health`
- `GIT_COMMIT` — optional commit override (Vercel automatically provides `VERCEL_GIT_COMMIT_SHA`)
- `DATABASE_URL` — PostgreSQL connection string from Neon or Supabase

### API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Returns `{ "roll_no": "...", "problem": 2, "commit": "..." }` |
| `GET` | `/api/config` | Returns the active `SYSTEM_CONFIG`, templates, and recommendation rules |
| `POST` | `/api/estimate` | Accepts workload JSON and returns recommendations, 30-day cost breakdown, 24-hour elasticity simulation, mixed-plan optimization, and break-even data |
| `GET` | `/api/scenarios` | Lists saved scenarios from PostgreSQL |
| `POST` | `/api/scenarios` | Validates, computes, and saves a scenario to PostgreSQL; returns `{ id, shareUrl, ... }` |
| `GET` | `/api/scenarios/{id}` | Returns one saved scenario by ID |
| `DELETE` | `/api/scenarios/{id}` | Deletes a saved scenario by ID |

#### Example `POST /api/estimate` Request

```json
{
  "name": "ABES Campus Food Delivery",
  "users": 800,
  "storageGb": 250,
  "dataOutGb": 600,
  "osControlNeeded": false,
  "dataOnCampus": false,
  "customApp": true,
  "sharedWithColleges": false,
  "trafficCurve": [60, 35, 20, 15, 15, 25, 45, 80, 110, 130, 180, 310, 420, 380, 210, 140, 160, 240, 390, 520, 490, 340, 200, 110]
}
```

### Bonus Features Implemented

1. **Break-even chart** showing cumulative On-Premise vs cheapest Cloud cost from Month 0 to Month 48.
2. **Mixed plan optimizer** automatically finding the cheapest mix of always-on Reserved instances + On-Demand burst instances across all VM sizes.
3. **PDF scenario report export** via clean `@media print` report layout (plus JSON download).

---

## 7. Important Links

- **Live Demo:** https://cloudwisenew.vercel.app/
- **Health Endpoint:** https://cloudwisenew.vercel.app/health
- **GitHub Repository:** https://github.com/AbhyudaiGupta/cloudwise-2500320100056
- **Demo Video (2–3 min):** https://drive.google.com/file/d/16UyIK7rj4mKoOdRGN9CWxp-VDK80VRph/view?usp=sharing

---

## 8. Declaration

I declare that this project is my own individual work, completed within the 48-hour hackathon window, and I can explain every file and line of code.

**AI tools used:** Antigravity (Google DeepMind) — used for project scaffolding, UI styling, calculation engine drafting, architecture diagram SVG generation, README drafting, and local build/endpoint verification. All code has been reviewed so I can explain and modify any file during the viva.
