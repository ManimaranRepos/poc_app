# AI-Powered Care Management Assistant — POC

Working end-to-end proof of concept: FastAPI + PostgreSQL backend, Groq for all LLM calls
(open-weight Llama models, fast inference), and a single-file vanilla JS frontend (no
build step needed).

This has been tested locally: schema loads cleanly, seed data loads cleanly, and every
non-LLM endpoint (`/worklist`, `/members/{id}`, `/care-gaps`, `/dashboard`) has been verified
against the real database. The LLM endpoints (`/summary`, `/call-prep`, `/generate-documentation`,
`/next-best-actions`) are wired the same way — you just need a Groq API key.

## Dual-agent Call Prep

`POST /api/calls/{call_id}/call-prep` runs two independent LLM calls **in
parallel** (`concurrent.futures.ThreadPoolExecutor`, since neither depends on
the other's output):

- a **patient-perspective agent** — infers likely concerns, real adherence
  barriers (cost, transportation, language, fear — not just "non-adherent"),
  and how the nurse should approach the conversation
- a **clinical-perspective agent** — guideline gaps, medication safety flags,
  indicated actions, ranked by urgency

A third call synthesizes both into the final call prep + script: the
script's tone follows the patient lens, its clinical substance follows the
other. Both raw analyses are stored (`ai_call_prep.patient_perspective` /
`clinical_perspective`) and shown in the frontend under a collapsible "How
this was generated" panel — not just an implementation detail, they're meant
to be inspectable.

Trade-off worth being upfront about: this is 2 LLM round-trips instead of 1
(parallel lens calls, then synthesis), so call prep now takes roughly 2x as
long as it used to. The two lens calls genuinely overlap in wall-clock time;
the synthesis step can't start until both finish.

## Security

The whole API (everything under `/api` except `/api/health`) requires HTTP Basic Auth —
set via `DEMO_USERNAME` / `DEMO_PASSWORD`. Without valid credentials, nothing (worklist,
member data, AI output) is reachable, and the static frontend page itself contains no
data — it's just JS until you sign in. Also in place:

- CORS locked to `ALLOWED_ORIGINS` (defaults to the deployed frontend only, not `*`).
- Per-IP rate limiting (60 req/min) on every `/api` route, mitigating both credential
  brute-forcing and runaway LLM cost from a single source.
- Interactive API docs (`/docs`, `/redoc`, `/openapi.json`) are off unless `ENABLE_DOCS=true`.
- Every value from the database or an LLM response is HTML-escaped before being rendered
  in the frontend (prevents stored/reflected XSS via member data or call transcripts).
- All SQL is parameterized (no string-built queries) — no injection surface.
- The backend container runs as a non-root user.
- Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, HSTS)
  are set on every response.

This is demo-grade access control (one shared credential, no per-user accounts/sessions) —
good enough to keep the app from being openly readable by anyone who finds the URL, not a
substitute for real authentication if this ever handles actual member data. The database
itself also accepts connections from any IP (`0.0.0.0/0`) behind Render's generated
password — fine for a POC, but note it if this ever stops being one.

## 1. Get a Groq API key (free)

https://console.groq.com/keys — takes about a minute, no credit card needed for the free tier.

## 2. Option A — Docker Compose (recommended)

```bash
cd poc_app
export GROQ_API_KEY=your_key_here
docker compose up --build
```

- Backend: http://localhost:8000 (docs at http://localhost:8000/docs — enabled locally via `ENABLE_DOCS=true` in docker-compose.yml)
- Frontend: http://localhost:5173 (sign in with `DEMO_USERNAME` / `DEMO_PASSWORD`, defaults to `nurse-demo` / `changeme-local-only`)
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
3. Render will ask for `GROQ_API_KEY` and `DEMO_PASSWORD` during setup (both marked
   `sync: false` in the blueprint, so neither is ever committed to git) — paste your Groq
   key from https://console.groq.com/keys, and pick a real password for `DEMO_PASSWORD`
   (this becomes the login for the whole app, alongside `DEMO_USERNAME`, which defaults to
   `nurse-demo`). Share these credentials only with whoever you want to see the demo.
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

## 4. Simulate a FHIR-connected EHR (synthetic data only)

`POST /api/fhir/import` accepts a synthetic HL7 FHIR R4 Bundle (`Patient`,
`Condition`, `MedicationRequest`, `Encounter`, `Coverage` resources) and maps
it into a new member — the same resource shapes a real SMART-on-FHIR
integration against Epic/Cerner/Athenahealth would return. Three hand-authored
synthetic patients are in `fhir_samples/`. No real patient data is used or
expected anywhere in this flow.

```bash
curl -u nurse-demo:<DEMO_PASSWORD> \
  -X POST https://poc-app-backend.onrender.com/api/fhir/import \
  -H "Content-Type: application/json" \
  --data @fhir_samples/patient_diabetes_ckd.json
```

Repeat for `patient_pediatric_asthma.json` and `patient_maternity.json`.
Imported members show a "🔗 FHIR" tag in the worklist and get a baseline
heuristic risk score (`fhir_import.py`) since no real risk model runs on
synthetic-only data — everything downstream (AI summary, call prep, next
best actions) works on them exactly like the seeded members.

**What this is not:** a real EHR connection would additionally require a
BAA with the EHR vendor, OAuth2/SMART-on-FHIR app registration, and moving
this whole app out of "demo-grade" mode (see the Security section above) —
none of which applies here since every bundle is fictional.

### Live sync (real network integration, still synthetic data)

Beyond importing a file, the app can search and pull **live** from a public
FHIR R4 test server — a real outbound HTTP call to an external system this
app doesn't control, not a mock (`backend/fhir_client.py`):

- `GET /api/fhir/search?name=...` — searches the server (default:
  `https://r4.smarthealthit.org`, SMART Health IT's public sandbox,
  preloaded with Synthea-generated synthetic patients) and returns
  candidates
- `POST /api/fhir/sync/{external_patient_id}` — pulls that patient's
  Condition/MedicationRequest/Encounter/Coverage resources live and runs
  them through the same `fhir_import.py` mapper

Also in the frontend under "🔗 Sync from FHIR Server" — search a name,
click Import. Two things worth knowing:

- It's a **shared public demo server** we don't control — expect it to be
  occasionally slow, rate-limited, or have an unpredictable patient roster
  (community-contributed data that can change).
- Real server data forced two fixes that hand-authored bundles never
  exercised: `state` comes back as a full name ("Massachusetts") rather
  than a 2-letter code, and Condition codes are SNOMED CT, not ICD-10 —
  see `fhir_import.py` for the normalization/fallback logic.

## 5. Clinical & governance features

Added after a "what would a healthcare expert actually require here"
review. Each is real (not just a display element), but scoped to what's
honestly achievable without a full multi-user account system:

- **Crisis escalation.** Every call transcript is screened with a
  deterministic keyword matcher (`crisis_detection.py`) for suicidal
  ideation, self-harm, overdose, and similar risk language — independent of
  whatever the LLM does or doesn't notice. A match creates a `crisis_alerts`
  row and surfaces a persistent red banner across the whole app (not buried
  in Next Best Actions) until a nurse acknowledges it. Try it: paste a
  transcript containing a phrase like *"I don't want to be here anymore"*
  or *"I took extra pills"* into the Documentation tab.
- **Sensitive-condition masking.** Behavioral health and substance-use
  conditions (ICD-10 `F` codes) are hidden by default in the Profile tab
  behind a "Reveal" click, and every reveal is written to `audit_log`. This
  is minimum-necessary display + accountability, **not** real role-based
  access control — this POC has one shared login, not per-nurse accounts,
  so true RBAC isn't achievable here. A production system needs actual
  per-user roles behind this.
- **Outcome tracking.** Accepted Next Best Actions can be marked
  Completed / Not completed / No-show (`outcome`, `outcome_date`,
  `outcome_notes` on `next_best_actions`). The dashboard shows an Action
  Completion Rate. Without this, "accepted" was the last thing the system
  ever recorded about a recommendation — no way to know if it worked.
- **Risk model transparency.** `GET /api/risk-model/distribution` groups
  current risk levels by plan type and state as a starting point for
  spotting skew, and returns a `methodology_note` documenting exactly how
  scores are produced (curated for seed data, a simple heuristic for
  FHIR-imported members). This is not a fairness audit — a real one needs
  demographic fields this POC doesn't collect plus proper statistical
  testing — but it's a real starting point, not a black box.
- **Language-aware call scripts.** `llm.py`'s call-prep prompt now writes
  the `call_script` section (what the nurse reads aloud) in the member's
  `language_preference` when it isn't English, while keeping internal notes
  in English. Ahmed Hassan's seed record is Arabic-preferring — use him to
  see it in action.
- **Consent & contactability.** `members.consent_to_contact`,
  `do_not_call`, and `preferred_contact_time` are editable from the Profile
  tab and **enforced**, not just displayed: `POST /api/calls` returns 403
  if a member has opted out or has no consent on file, blocking call prep
  before it starts.

## 6. Try it

1. Click a member in the worklist (Maria Lopez is the highest-risk demo scenario — recent
   CHF admission, unfilled diuretic, no PCP follow-up).
2. Click **Generate AI Summary** — calls Groq, returns a structured summary.
3. Click **Generate Call Prep + Script** — creates a `calls` row and an AI-generated prep +
   script.
4. Paste a mock transcript (or use the one for Maria, see below) and click **Generate SOAP
   Note Draft** — edit the draft, then **Approve & Save**. The transcript field is manual
   entry in this POC; it's designed to be populated by a live medical speech-to-text
   service in production, e.g. [AWS Transcribe Medical](https://aws.amazon.com/transcribe/medical/).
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
├── fhir_samples/           (synthetic FHIR R4 Bundles for the /api/fhir/import demo)
├── backend/
│   ├── main.py              (FastAPI app, all endpoints)
│   ├── db.py                  (Postgres connection pool)
│   ├── llm.py                   (Groq calls + prompt templates)
│   ├── fhir_import.py             (maps a FHIR Bundle into this schema)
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
