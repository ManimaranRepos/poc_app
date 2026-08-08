# AI-Powered Care Management Assistant — POC

Working end-to-end proof of concept: FastAPI + PostgreSQL backend, Groq for all LLM calls
(open-weight Llama models, fast inference), and a single-file vanilla JS frontend (no
build step needed).

This has been tested locally: schema loads cleanly, seed data loads cleanly, and every
non-LLM endpoint (`/worklist`, `/members/{id}`, `/care-gaps`, `/dashboard`) has been verified
against the real database. The LLM endpoints (`/summary`, `/call-prep`, `/generate-documentation`,
`/next-best-actions`) are wired the same way — you just need a Groq API key.

## 1. Get a Groq API key (free)

https://console.groq.com/keys — takes about a minute, no credit card needed for the free tier.

## 2. Option A — Docker Compose (recommended)

```bash
cd poc_app
export GROQ_API_KEY=your_key_here
docker compose up --build
```

- Backend: http://localhost:8000 (docs at http://localhost:8000/docs)
- Frontend: http://localhost:5173
- Postgres: localhost:5432 (schema + seed data load automatically on first start)

## 2. Option B — Run locally without Docker

```bash
# 1. Start Postgres (however you normally do — Postgres.app, brew services, apt, etc.)
createdb care_mgmt_poc
psql care_mgmt_poc -f schema.sql
psql care_mgmt_poc -f seed_data.sql

# 2. Backend
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # then edit .env and add your GROQ_API_KEY
uvicorn main:app --reload --port 8000

# 3. Frontend (any static file server works)
cd ../frontend
python3 -m http.server 5173
```

Then open http://localhost:5173.

## 3. Deploy a public demo link (Render, free)

This repo includes a `render.yaml` blueprint that provisions Postgres, the FastAPI
backend, and the static frontend in one go.

1. Push this repo to GitHub (Render Blueprints deploy from a connected git repo).
2. In the Render dashboard: **New > Blueprint**, pick this repo. Render reads
   `render.yaml` and creates all three services.
3. Render will ask for `GROQ_API_KEY` during setup (it's marked `sync: false` in the
   blueprint, so it's never committed to git) — paste your key from
   https://console.groq.com/keys.
4. Once the `poc-app-db` database is up, load the schema once (Render's managed
   Postgres doesn't auto-run init scripts the way `docker-entrypoint-initdb.d` does
   locally):
   ```bash
   # Copy the "External Database URL" from the poc-app-db page in the Render dashboard
   psql "<external database URL>" -f schema.sql
   psql "<external database URL>" -f seed_data.sql
   ```
5. The frontend calls the backend at `https://poc-app-backend.onrender.com/api` by
   default (see `frontend/index.html`). If Render assigns a different subdomain
   (e.g. because `poc-app-backend` was already taken), update that URL and Render
   will auto-redeploy the static site on push. You can also test any backend URL
   without redeploying by opening the frontend with `?api=https://your-backend-url/api`.
6. Free-tier services spin down after ~15 min idle — the first request after a gap
   takes ~30-50s to wake up. Free Postgres expires after 90 days.

## 4. Try it

1. Click a member in the worklist (Maria Lopez is the highest-risk demo scenario — recent
   CHF admission, unfilled diuretic, no PCP follow-up).
2. Click **Generate AI Summary** — calls Groq, returns a structured summary.
3. Click **Generate Call Prep + Script** — creates a `calls` row and an AI-generated prep +
   script.
4. Paste a mock transcript (or use the one for Maria, see below) and click **Generate SOAP
   Note Draft** — edit the draft, then **Approve & Save**.
5. Click **Get / Refresh Recommendations** under Next Best Actions — accept or reject each
   one.
6. Watch the Dashboard numbers update.

### Sample transcript to paste (member_id = 1, Maria Lopez)

```
nurse: Hi Maria, this is your care team calling to follow up after your hospital stay. Do you have a few minutes?
member: Yes, hi. I've been home a few days, still a bit tired.
nurse: Have you been able to pick up your furosemide, the water pill?
member: No, it's still sitting at the pharmacy. And my ankles have been a little swollen since yesterday.
nurse: Okay, let's get that picked up today and get you scheduled with Dr. Foster this week.
```

## Files

```
poc_app/
├── docker-compose.yml
├── render.yaml            (Render Blueprint: Postgres + backend + static frontend)
├── schema.sql            (copy of the design doc's schema)
├── seed_data.sql          (copy of the design doc's seed data)
├── backend/
│   ├── main.py              (FastAPI app, all endpoints)
│   ├── db.py                  (Postgres connection pool)
│   ├── llm.py                   (Groq calls + prompt templates)
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
└── frontend/
    └── index.html             (single-file demo UI, no build step)
```

## Notes

- Every LLM call goes through `llm.py` — one place to change if you swap providers later.
- Every AI-generated output requires nurse review/approval before being treated as final
  (`nurse_approved` flag on documentation, `accept`/`reject` on next-best-actions) — this
  mirrors the BRD's human-in-the-loop requirement.
- `GROQ_MODEL` defaults to `llama-3.3-70b-versatile`. For faster responses during live demos,
  try `llama-3.1-8b-instant` (lower quality, much lower latency).
- No PHI: all seed data is synthetic. Do not load real member data into this POC environment.
