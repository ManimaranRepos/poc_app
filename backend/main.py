"""
main.py - FastAPI backend for the AI-Powered Care Management Assistant POC.

Run locally:
    uvicorn main:app --reload --port 8000

Requires:
    - PostgreSQL running with schema.sql + seed_data.sql loaded
    - GROQ_API_KEY set in the environment (see .env.example)
    - DEMO_PASSWORD set (protects every /api route with HTTP Basic Auth)
"""

import os
import time
import secrets
from collections import defaultdict, deque
from datetime import datetime, date
from typing import Optional, List

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from pydantic import BaseModel
from dotenv import load_dotenv

import db
import llm
import fhir_import
import fhir_client
import crisis_detection

load_dotenv()

# =========================================================
# Config
# =========================================================
DEMO_USERNAME = os.environ.get("DEMO_USERNAME", "nurse-demo")
DEMO_PASSWORD = os.environ.get("DEMO_PASSWORD")  # required - see README

ALLOWED_ORIGINS = [
    o.strip() for o in os.environ.get(
        "ALLOWED_ORIGINS", "https://poc-app-frontend.onrender.com"
    ).split(",") if o.strip()
]

# Interactive API docs leak the whole schema/endpoint surface to anyone who
# finds the URL - keep them off unless explicitly enabled for local dev.
ENABLE_DOCS = os.environ.get("ENABLE_DOCS", "false").lower() == "true"

RATE_LIMIT_REQUESTS = 60   # per RATE_LIMIT_WINDOW_SECONDS, per client IP
RATE_LIMIT_WINDOW_SECONDS = 60

app = FastAPI(
    title="Care Management Assistant POC",
    docs_url="/docs" if ENABLE_DOCS else None,
    redoc_url="/redoc" if ENABLE_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_DOCS else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
    return response


# Simple in-memory per-IP sliding-window rate limit. Good enough for a
# single-instance POC - caps both brute-force login attempts and runaway
# LLM API cost from a single source.
_rate_buckets: dict = defaultdict(deque)


@app.middleware("http")
async def rate_limit(request: Request, call_next):
    if request.url.path.startswith("/api") and request.url.path != "/api/health":
        client_ip = request.client.host if request.client else "unknown"
        now = time.time()
        bucket = _rate_buckets[client_ip]
        while bucket and now - bucket[0] > RATE_LIMIT_WINDOW_SECONDS:
            bucket.popleft()
        if len(bucket) >= RATE_LIMIT_REQUESTS:
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many requests. Please slow down."},
            )
        bucket.append(now)
    return await call_next(request)


# =========================================================
# Auth - HTTP Basic, required on every /api route except /api/health.
# Credentials are compared with constant-time comparison to avoid timing
# side-channels. This is a demo-grade gate (shared credential, no per-user
# sessions) - enough to keep the app from being openly readable/writable by
# anyone who finds the URL, not a substitute for real user accounts.
# =========================================================
_security = HTTPBasic()


def require_auth(credentials: HTTPBasicCredentials = Depends(_security)) -> str:
    if not DEMO_PASSWORD:
        raise HTTPException(
            status_code=500,
            detail="Server misconfigured: DEMO_PASSWORD is not set.",
        )
    valid_user = secrets.compare_digest(credentials.username, DEMO_USERNAME)
    valid_pass = secrets.compare_digest(credentials.password, DEMO_PASSWORD)
    if not (valid_user and valid_pass):
        raise HTTPException(
            status_code=401,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Basic"},
        )
    return credentials.username


router = APIRouter(dependencies=[Depends(require_auth)])


@app.on_event("startup")
def _startup():
    db.ensure_schema()


# =========================================================
# Shared helper: assemble structured member context for prompts
# =========================================================
def get_member_context(member_id: int) -> dict:
    member = db.fetch_one("SELECT * FROM members WHERE member_id = %s", (member_id,))
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")

    conditions = db.fetch_all(
        "SELECT condition_id, icd_code, description, diagnosed_date, status, "
        "is_sensitive, sensitive_category FROM conditions "
        "WHERE member_id = %s", (member_id,)
    )
    admissions = db.fetch_all(
        "SELECT admission_type, facility, admit_date, discharge_date, "
        "primary_diagnosis, readmission_risk_score, discharge_disposition "
        "FROM admissions WHERE member_id = %s ORDER BY admit_date DESC", (member_id,)
    )
    medications = db.fetch_all(
        "SELECT drug_name, dosage, frequency, last_fill_date, refill_due_date, "
        "adherence_status FROM medications WHERE member_id = %s", (member_id,)
    )
    care_gaps = db.fetch_all(
        "SELECT gap_type, measure_name, due_date, status, priority FROM care_gaps "
        "WHERE member_id = %s AND status = 'open'", (member_id,)
    )
    care_plans = db.fetch_all(
        "SELECT program_name, status, goals FROM care_plans WHERE member_id = %s",
        (member_id,)
    )
    latest_risk = db.fetch_one(
        "SELECT overall_risk_score, risk_level, reason, readmission_risk, "
        "medication_adherence_risk FROM risk_scores WHERE member_id = %s "
        "ORDER BY score_date DESC LIMIT 1", (member_id,)
    )
    recent_calls = db.fetch_all(
        """
        SELECT c.call_id, c.call_type, c.status, c.scheduled_at, c.duration_seconds,
               n.name AS nurse_name
        FROM calls c
        LEFT JOIN nurses n ON n.nurse_id = c.nurse_id
        WHERE c.member_id = %s
        ORDER BY c.scheduled_at DESC NULLS LAST
        LIMIT 5
        """,
        (member_id,),
    )

    return {
        "demographics": {
            "first_name": member["first_name"],
            "last_name": member["last_name"],
            "dob": member["dob"],
            "gender": member["gender"],
            "language_preference": member["language_preference"],
            "plan_type": member["plan_type"],
            "enrolled_programs": member["enrolled_programs"],
            "source_system": member["source_system"],
            "phone": member["phone"],
            "address_line1": member["address_line1"],
            "city": member["city"],
            "state": member["state"],
            "zip": member["zip"],
            "pcp_name": member["pcp_name"],
            "consent_to_contact": member["consent_to_contact"],
            "do_not_call": member["do_not_call"],
            "preferred_contact_time": member["preferred_contact_time"],
            "member_since": member["created_at"],
        },
        "conditions": conditions,
        "admissions": admissions,
        "medications": medications,
        "open_care_gaps": care_gaps,
        "care_plans": care_plans,
        "latest_risk_score": latest_risk,
        "recent_calls": recent_calls,
    }


# =========================================================
# Nurse Profile - the counterpart to the member/patient Profile tab.
# Reuses the existing `nurses` table (already seeded, previously only used
# for attribution) plus a rollup of this nurse's own activity.
# =========================================================
@router.get("/api/nurses")
def list_nurses():
    return {"nurses": db.fetch_all(
        "SELECT nurse_id, name, role, team FROM nurses ORDER BY name"
    )}


@router.get("/api/nurses/{nurse_id}")
def get_nurse_profile(nurse_id: int):
    nurse = db.fetch_one("SELECT * FROM nurses WHERE nurse_id = %s", (nurse_id,))
    if not nurse:
        raise HTTPException(status_code=404, detail="Nurse not found")

    calls_stats = db.fetch_one(
        "SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE status = 'completed') AS completed "
        "FROM calls WHERE nurse_id = %s",
        (nurse_id,),
    )
    actions_stats = db.fetch_one(
        "SELECT COUNT(*) FILTER (WHERE status = 'accepted') AS accepted, "
        "COUNT(*) FILTER (WHERE status = 'rejected') AS rejected "
        "FROM next_best_actions WHERE resolved_by = %s",
        (nurse_id,),
    )
    docs_approved = db.fetch_one(
        "SELECT COUNT(*) AS count FROM ai_documentation WHERE approved_by = %s",
        (nurse_id,),
    )
    recent_calls = db.fetch_all(
        """
        SELECT c.call_id, c.call_type, c.status, c.scheduled_at,
               m.member_id, m.first_name, m.last_name
        FROM calls c
        JOIN members m ON m.member_id = c.member_id
        WHERE c.nurse_id = %s
        ORDER BY c.scheduled_at DESC NULLS LAST
        LIMIT 5
        """,
        (nurse_id,),
    )

    return {
        "nurse_id": nurse["nurse_id"],
        "name": nurse["name"],
        "email": nurse["email"],
        "role": nurse["role"],
        "team": nurse["team"],
        "stats": {
            "calls_total": calls_stats["total"],
            "calls_completed": calls_stats["completed"],
            "actions_accepted": actions_stats["accepted"],
            "actions_rejected": actions_stats["rejected"],
            "documentation_approved": docs_approved["count"],
        },
        "recent_calls": recent_calls,
    }


# =========================================================
# Worklist  (BRD 9.1 - Member Prioritization)
# =========================================================
@router.get("/api/worklist")
def get_worklist(nurse_id: Optional[int] = None):
    rows = db.fetch_all(
        """
        SELECT m.member_id, m.first_name, m.last_name, m.plan_type, m.source_system,
               r.overall_risk_score, r.risk_level, r.reason
        FROM members m
        JOIN LATERAL (
            SELECT overall_risk_score, risk_level, reason
            FROM risk_scores rs
            WHERE rs.member_id = m.member_id
            ORDER BY rs.score_date DESC
            LIMIT 1
        ) r ON true
        ORDER BY r.overall_risk_score DESC
        """
    )
    return {"worklist": rows}


# =========================================================
# FHIR sync - imports a synthetic HL7 FHIR R4 Bundle (Patient, Condition,
# MedicationRequest, Encounter, Coverage resources) as a new member. See
# fhir_import.py and fhir_samples/ for the synthetic patients used in the
# demo. No real patient data is ever accepted or expected here.
# =========================================================
@router.post("/api/fhir/import")
def import_fhir(bundle: dict):
    if bundle.get("resourceType") != "Bundle":
        raise HTTPException(status_code=400, detail="Expected a FHIR Bundle resource")
    try:
        result = fhir_import.import_fhir_bundle(bundle)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return result


# ---------------------------------------------------------
# Live FHIR server sync - a real outbound network integration against a
# public HL7 FHIR test server (see fhir_client.py), not a file upload.
# Search first, then sync a specific patient the nurse picked.
# ---------------------------------------------------------
@router.get("/api/fhir/search")
def search_fhir_server(name: str):
    if not name or not name.strip():
        raise HTTPException(status_code=400, detail="name is required")
    try:
        candidates = fhir_client.search_patients(name.strip())
    except fhir_client.FhirServerError as e:
        raise HTTPException(status_code=502, detail=str(e))
    return {"candidates": candidates}


@router.post("/api/fhir/sync/{external_patient_id}")
def sync_fhir_patient(external_patient_id: str):
    try:
        bundle = fhir_client.fetch_patient_bundle(external_patient_id)
    except fhir_client.FhirServerError as e:
        raise HTTPException(status_code=502, detail=str(e))
    try:
        result = fhir_import.import_fhir_bundle(bundle)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return result


# =========================================================
# Member profile
# =========================================================
@router.get("/api/members/{member_id}")
def get_member(member_id: int):
    return get_member_context(member_id)


# =========================================================
# AI Member Summary  (BRD 9.2)
# =========================================================
@router.get("/api/members/{member_id}/summary")
def get_member_summary(member_id: int):
    context = get_member_context(member_id)
    summary = llm.summarize_member(context)
    return {"member_id": member_id, "summary": summary}


@router.delete("/api/members/{member_id}")
def delete_member(member_id: int):
    existing = db.fetch_one("SELECT member_id FROM members WHERE member_id = %s", (member_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Member not found")
    db.execute("DELETE FROM members WHERE member_id = %s", (member_id,))
    return {"member_id": member_id, "status": "deleted"}


class UpdateNameRequest(BaseModel):
    first_name: str
    last_name: str


@router.put("/api/members/{member_id}/name")
def update_member_name(member_id: int, payload: UpdateNameRequest):
    existing = db.fetch_one("SELECT member_id FROM members WHERE member_id = %s", (member_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Member not found")
    db.execute(
        "UPDATE members SET first_name = %s, last_name = %s WHERE member_id = %s",
        (payload.first_name, payload.last_name, member_id),
    )
    return {"member_id": member_id, "first_name": payload.first_name, "last_name": payload.last_name}


# =========================================================
# Consent / contactability - enforced (not just displayed) at the point a
# call is initiated. See create_call() below.
# =========================================================
class ConsentUpdateRequest(BaseModel):
    consent_to_contact: bool
    do_not_call: bool
    preferred_contact_time: str
    nurse_id: int


@router.put("/api/members/{member_id}/consent")
def update_consent(member_id: int, payload: ConsentUpdateRequest):
    existing = db.fetch_one("SELECT member_id FROM members WHERE member_id = %s", (member_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Member not found")
    db.execute(
        """
        UPDATE members
        SET consent_to_contact = %s, do_not_call = %s, preferred_contact_time = %s
        WHERE member_id = %s
        """,
        (payload.consent_to_contact, payload.do_not_call, payload.preferred_contact_time, member_id),
    )
    db.execute(
        """
        INSERT INTO audit_log (entity_type, entity_id, action, performed_by, details)
        VALUES ('members', %s, 'consent_updated', %s, %s)
        """,
        (member_id, payload.nurse_id, _json({
            "consent_to_contact": payload.consent_to_contact,
            "do_not_call": payload.do_not_call,
            "preferred_contact_time": payload.preferred_contact_time,
        })),
    )
    return {"member_id": member_id, "status": "updated"}


# =========================================================
# Sensitive condition reveal - minimum-necessary display: behavioral
# health / substance-use conditions are masked in the UI by default and
# require an explicit, audited action to view. This is NOT real per-user
# access control (this POC has one shared login, not per-nurse accounts) -
# it's a defense-in-depth display + accountability measure that a real
# RBAC layer could sit behind later.
# =========================================================
class RevealRequest(BaseModel):
    nurse_id: int


@router.post("/api/conditions/{condition_id}/reveal")
def reveal_condition(condition_id: int, payload: RevealRequest):
    condition = db.fetch_one(
        "SELECT condition_id, member_id, is_sensitive FROM conditions WHERE condition_id = %s",
        (condition_id,),
    )
    if not condition:
        raise HTTPException(status_code=404, detail="Condition not found")
    db.execute(
        """
        INSERT INTO audit_log (entity_type, entity_id, action, performed_by, details)
        VALUES ('conditions', %s, 'revealed_sensitive', %s, %s)
        """,
        (condition_id, payload.nurse_id, _json({"member_id": condition["member_id"]})),
    )
    return {"condition_id": condition_id, "status": "reveal_logged"}


# =========================================================
# Calls  (BRD 9.3 / 9.4 - Call Prep + Script)
# =========================================================
class CreateCallRequest(BaseModel):
    member_id: int
    nurse_id: int
    call_type: str
    call_purpose: str


@router.post("/api/calls")
def create_call(payload: CreateCallRequest):
    member = db.fetch_one(
        "SELECT do_not_call, consent_to_contact FROM members WHERE member_id = %s",
        (payload.member_id,),
    )
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    if member["do_not_call"] or not member["consent_to_contact"]:
        raise HTTPException(
            status_code=403,
            detail="Cannot initiate contact: member has a do-not-call flag set "
                   "or consent to contact is not on file. Update consent in the "
                   "Profile tab if this is incorrect.",
        )

    row = db.execute_returning(
        """
        INSERT INTO calls (member_id, nurse_id, call_type, call_purpose, status, scheduled_at)
        VALUES (%s, %s, %s, %s, 'scheduled', now())
        RETURNING call_id
        """,
        (payload.member_id, payload.nurse_id, payload.call_type, payload.call_purpose),
    )
    return {"call_id": row["call_id"]}


@router.post("/api/calls/{call_id}/call-prep")
def create_call_prep(call_id: int):
    call = db.fetch_one("SELECT * FROM calls WHERE call_id = %s", (call_id,))
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")

    context = get_member_context(call["member_id"])
    prep = llm.generate_call_prep(context, call["call_purpose"] or "")

    db.execute(
        """
        INSERT INTO ai_call_prep
            (call_id, purpose_of_call, recommended_questions, likely_concerns,
             potential_barriers, member_preferences_notes, care_gaps_snapshot,
             call_script, estimated_duration_minutes, llm_model,
             patient_perspective, clinical_perspective)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """,
        (
            call_id,
            prep.get("purpose_of_call"),
            _json(prep.get("recommended_questions")),
            _json(prep.get("likely_concerns")),
            _json(prep.get("potential_barriers")),
            prep.get("member_preferences_notes"),
            _json(prep.get("care_gaps_snapshot")),
            _json(prep.get("call_script")),
            prep.get("estimated_duration_minutes"),
            os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile"),
            _json(prep.get("patient_perspective")),
            _json(prep.get("clinical_perspective")),
        ),
    )
    return {"call_id": call_id, "prep": prep}


# =========================================================
# Transcript  (BRD 9.6 - mocked / manually entered for POC)
# =========================================================
class TranscriptLine(BaseModel):
    speaker: str
    line_order: int
    text: str
    start_time_sec: Optional[float] = None
    end_time_sec: Optional[float] = None


class TranscriptPayload(BaseModel):
    lines: List[TranscriptLine]


@router.post("/api/calls/{call_id}/transcript")
def add_transcript(call_id: int, payload: TranscriptPayload):
    call = db.fetch_one("SELECT member_id FROM calls WHERE call_id = %s", (call_id,))
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")

    for line in payload.lines:
        db.execute(
            """
            INSERT INTO call_transcripts
                (call_id, speaker, line_order, start_time_sec, end_time_sec, text)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (call_id, line.speaker, line.line_order,
             line.start_time_sec, line.end_time_sec, line.text),
        )

    # Deterministic crisis screening - runs on every transcript regardless
    # of whether documentation gets generated afterward. See crisis_detection.py.
    full_text = " ".join(line.text for line in payload.lines)
    hits = crisis_detection.screen(full_text)
    if hits:
        db.execute(
            """
            INSERT INTO crisis_alerts (member_id, call_id, trigger_snippet, matched_phrases)
            VALUES (%s, %s, %s, %s)
            """,
            (call["member_id"], call_id, full_text[:500], [h["category"] for h in hits]),
        )

    return {"call_id": call_id, "lines_added": len(payload.lines), "crisis_flagged": bool(hits)}


# =========================================================
# AI Documentation  (BRD 9.7 - SOAP note draft + nurse approval)
# =========================================================
@router.post("/api/calls/{call_id}/generate-documentation")
def generate_documentation(call_id: int):
    call = db.fetch_one("SELECT * FROM calls WHERE call_id = %s", (call_id,))
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")

    transcript_rows = db.fetch_all(
        "SELECT speaker, text FROM call_transcripts WHERE call_id = %s ORDER BY line_order",
        (call_id,),
    )
    transcript_text = "\n".join(f"{r['speaker']}: {r['text']}" for r in transcript_rows)

    context = get_member_context(call["member_id"])
    draft = llm.generate_documentation(context, transcript_text)

    row = db.execute_returning(
        """
        INSERT INTO ai_documentation
            (call_id, soap_subjective, soap_objective, soap_assessment, soap_plan,
             member_concerns, action_items, next_followup_date, nurse_approved)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, false)
        RETURNING doc_id
        """,
        (
            call_id,
            draft.get("soap_subjective"),
            draft.get("soap_objective"),
            draft.get("soap_assessment"),
            draft.get("soap_plan"),
            draft.get("member_concerns"),
            _json(draft.get("action_items")),
            draft.get("next_followup_date") or None,
        ),
    )
    return {"doc_id": row["doc_id"], "draft": draft}


class ApproveDocumentationRequest(BaseModel):
    soap_subjective: str
    soap_objective: str
    soap_assessment: str
    soap_plan: str
    member_concerns: Optional[str] = None
    action_items: Optional[List[str]] = None
    next_followup_date: Optional[date] = None
    nurse_id: int
    nurse_edited: bool = False


@router.put("/api/documentation/{doc_id}")
def approve_documentation(doc_id: int, payload: ApproveDocumentationRequest):
    existing = db.fetch_one("SELECT call_id FROM ai_documentation WHERE doc_id = %s", (doc_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Documentation not found")

    db.execute(
        """
        UPDATE ai_documentation SET
            soap_subjective = %s, soap_objective = %s, soap_assessment = %s,
            soap_plan = %s, member_concerns = %s, action_items = %s,
            next_followup_date = %s, nurse_edited = %s, nurse_approved = true,
            approved_by = %s, approved_at = now()
        WHERE doc_id = %s
        """,
        (
            payload.soap_subjective, payload.soap_objective, payload.soap_assessment,
            payload.soap_plan, payload.member_concerns, _json(payload.action_items),
            payload.next_followup_date, payload.nurse_edited, payload.nurse_id, doc_id,
        ),
    )
    db.execute(
        """
        INSERT INTO audit_log (entity_type, entity_id, action, performed_by, details)
        VALUES ('ai_documentation', %s, 'approved', %s, %s)
        """,
        (doc_id, payload.nurse_id, _json({"call_id": existing["call_id"]})),
    )
    return {"doc_id": doc_id, "status": "approved"}


# =========================================================
# Crisis Escalations - see crisis_detection.py. Deliberately kept separate
# from Next Best Actions: these need to interrupt a nurse's workflow, not
# sit in a priority-sorted queue with everything else.
# =========================================================
@router.get("/api/escalations")
def list_escalations(status: str = "open"):
    rows = db.fetch_all(
        """
        SELECT ca.*, m.first_name, m.last_name
        FROM crisis_alerts ca
        JOIN members m ON m.member_id = ca.member_id
        WHERE ca.status = %s
        ORDER BY ca.created_at DESC
        """,
        (status,),
    )
    return {"escalations": rows}


class AcknowledgeEscalationRequest(BaseModel):
    nurse_id: int


@router.put("/api/escalations/{alert_id}/acknowledge")
def acknowledge_escalation(alert_id: int, payload: AcknowledgeEscalationRequest):
    existing = db.fetch_one("SELECT alert_id FROM crisis_alerts WHERE alert_id = %s", (alert_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Escalation not found")
    db.execute(
        """
        UPDATE crisis_alerts
        SET status = 'acknowledged', acknowledged_by = %s, acknowledged_at = now()
        WHERE alert_id = %s
        """,
        (payload.nurse_id, alert_id),
    )
    return {"alert_id": alert_id, "status": "acknowledged"}


# =========================================================
# Next Best Actions  (BRD 9.8)
# =========================================================
@router.post("/api/members/{member_id}/next-best-actions")
def create_next_best_actions(member_id: int, call_id: Optional[int] = None):
    context = get_member_context(member_id)
    result = llm.recommend_next_best_actions(context)

    inserted = []
    for action in result.get("actions", []):
        row = db.execute_returning(
            """
            INSERT INTO next_best_actions
                (member_id, call_id, action_type, description, reasoning, priority, status)
            VALUES (%s, %s, %s, %s, %s, %s, 'pending')
            RETURNING action_id
            """,
            (
                member_id, call_id, action.get("action_type"),
                action.get("description"), action.get("reasoning"),
                action.get("priority", "medium"),
            ),
        )
        inserted.append({**action, "action_id": row["action_id"]})

    return {"member_id": member_id, "actions": inserted}


@router.get("/api/members/{member_id}/next-best-actions")
def list_next_best_actions(member_id: int):
    rows = db.fetch_all(
        "SELECT * FROM next_best_actions WHERE member_id = %s ORDER BY "
        "CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, "
        "recommended_at DESC",
        (member_id,),
    )
    return {"actions": rows}


# Cross-member listing (not nested under a member_id) - powers the
# Dashboard tile drill-down panels in the frontend.
@router.get("/api/next-best-actions")
def list_all_next_best_actions(status: Optional[str] = None):
    if status:
        rows = db.fetch_all(
            """
            SELECT nba.*, m.first_name, m.last_name
            FROM next_best_actions nba
            JOIN members m ON m.member_id = nba.member_id
            WHERE nba.status = %s
            ORDER BY nba.recommended_at DESC
            """,
            (status,),
        )
    else:
        rows = db.fetch_all(
            """
            SELECT nba.*, m.first_name, m.last_name
            FROM next_best_actions nba
            JOIN members m ON m.member_id = nba.member_id
            ORDER BY nba.recommended_at DESC
            """
        )
    return {"actions": rows}


class ResolveActionRequest(BaseModel):
    status: str  # accepted | rejected
    nurse_id: int


@router.put("/api/next-best-actions/{action_id}")
def resolve_action(action_id: int, payload: ResolveActionRequest):
    if payload.status not in ("accepted", "rejected"):
        raise HTTPException(status_code=400, detail="status must be accepted or rejected")

    db.execute(
        """
        UPDATE next_best_actions
        SET status = %s, resolved_by = %s, resolved_at = now()
        WHERE action_id = %s
        """,
        (payload.status, payload.nurse_id, action_id),
    )
    db.execute(
        """
        INSERT INTO audit_log (entity_type, entity_id, action, performed_by)
        VALUES ('next_best_actions', %s, %s, %s)
        """,
        (action_id, payload.status, payload.nurse_id),
    )
    return {"action_id": action_id, "status": payload.status}


# Outcome tracking - the feedback loop needed to ever validate whether a
# next-best-action recommendation (and by extension the risk model behind
# it) actually worked. Without this, "accepted" is the last thing anyone
# ever records about a recommendation.
class ActionOutcomeRequest(BaseModel):
    outcome: str  # completed | not_completed | no_show
    outcome_notes: Optional[str] = None
    nurse_id: int


@router.put("/api/next-best-actions/{action_id}/outcome")
def record_action_outcome(action_id: int, payload: ActionOutcomeRequest):
    if payload.outcome not in ("completed", "not_completed", "no_show"):
        raise HTTPException(status_code=400, detail="outcome must be completed, not_completed, or no_show")
    existing = db.fetch_one("SELECT status FROM next_best_actions WHERE action_id = %s", (action_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Action not found")
    if existing["status"] != "accepted":
        raise HTTPException(status_code=400, detail="Can only record an outcome for an accepted action")

    db.execute(
        """
        UPDATE next_best_actions
        SET outcome = %s, outcome_date = CURRENT_DATE, outcome_notes = %s
        WHERE action_id = %s
        """,
        (payload.outcome, payload.outcome_notes, action_id),
    )
    db.execute(
        """
        INSERT INTO audit_log (entity_type, entity_id, action, performed_by, details)
        VALUES ('next_best_actions', %s, 'outcome_recorded', %s, %s)
        """,
        (action_id, payload.nurse_id, _json({"outcome": payload.outcome})),
    )
    return {"action_id": action_id, "outcome": payload.outcome}


# =========================================================
# Care Gaps  (BRD 9.9 - deterministic, not LLM-based)
# =========================================================
@router.get("/api/care-gaps")
def get_care_gaps(member_id: Optional[int] = None):
    if member_id:
        rows = db.fetch_all(
            "SELECT * FROM care_gaps WHERE member_id = %s ORDER BY priority", (member_id,)
        )
    else:
        rows = db.fetch_all(
            "SELECT cg.*, m.first_name, m.last_name FROM care_gaps cg "
            "JOIN members m ON m.member_id = cg.member_id "
            "WHERE cg.status = 'open' ORDER BY cg.priority"
        )
    return {"care_gaps": rows}


# =========================================================
# Dashboard  (BRD 9.10)
# =========================================================
@router.get("/api/dashboard")
def get_dashboard():
    calls_completed = db.fetch_one(
        "SELECT COUNT(*) AS count FROM calls WHERE status = 'completed'"
    )
    avg_handling_time = db.fetch_one(
        "SELECT AVG(duration_seconds) AS avg_seconds FROM calls WHERE status = 'completed'"
    )
    high_risk_members = db.fetch_one(
        """
        SELECT COUNT(DISTINCT member_id) AS count FROM (
            SELECT DISTINCT ON (member_id) member_id, risk_level
            FROM risk_scores ORDER BY member_id, score_date DESC
        ) latest WHERE risk_level = 'high'
        """
    )
    open_care_gaps = db.fetch_one(
        "SELECT COUNT(*) AS count FROM care_gaps WHERE status = 'open'"
    )
    pending_actions = db.fetch_one(
        "SELECT COUNT(*) AS count FROM next_best_actions WHERE status = 'pending'"
    )
    accepted_actions = db.fetch_one(
        "SELECT COUNT(*) AS count FROM next_best_actions WHERE status = 'accepted'"
    )
    open_escalations = db.fetch_one(
        "SELECT COUNT(*) AS count FROM crisis_alerts WHERE status = 'open'"
    )
    outcome_stats = db.fetch_one(
        """
        SELECT COUNT(*) FILTER (WHERE outcome = 'completed') AS completed, COUNT(*) AS total
        FROM next_best_actions WHERE status = 'accepted' AND outcome IS NOT NULL
        """
    )
    completion_rate = (
        round(100 * outcome_stats["completed"] / outcome_stats["total"], 1)
        if outcome_stats["total"] else None
    )

    return {
        "calls_completed": calls_completed["count"],
        "avg_handling_time_seconds": avg_handling_time["avg_seconds"],
        "high_risk_members": high_risk_members["count"],
        "open_care_gaps": open_care_gaps["count"],
        "pending_next_best_actions": pending_actions["count"],
        "accepted_next_best_actions": accepted_actions["count"],
        "open_escalations": open_escalations["count"],
        "action_completion_rate_pct": completion_rate,
    }


# =========================================================
# Risk model transparency - a starting point for spotting skew across
# plan type / geography, not a full fairness audit. See methodology_note
# in the response; a real deployment needs demographic fields this POC
# doesn't collect (race, ethnicity, disability status) plus proper
# statistical parity testing before any risk model like this touches
# real members.
# =========================================================
@router.get("/api/risk-model/distribution")
def risk_model_distribution():
    rows = db.fetch_all(
        """
        SELECT m.plan_type, m.state, r.risk_level, COUNT(*) AS count
        FROM members m
        JOIN LATERAL (
            SELECT risk_level FROM risk_scores rs
            WHERE rs.member_id = m.member_id
            ORDER BY rs.score_date DESC LIMIT 1
        ) r ON true
        GROUP BY m.plan_type, m.state, r.risk_level
        ORDER BY m.plan_type, m.state, r.risk_level
        """
    )
    return {
        "distribution": rows,
        "methodology_note": (
            "Seeded members use manually curated risk scores (model_version "
            "'poc-rules-v1'). FHIR-imported members use a simple heuristic - "
            "condition_count * 15 + a recency bonus, capped at 95 (model_version "
            "'fhir-import-v1', see fhir_import.py). Neither is a validated "
            "clinical risk model. This endpoint groups current risk_level by "
            "plan_type/state as a starting point for spotting skew - it is not "
            "a fairness audit. A real deployment needs demographic fields this "
            "POC doesn't collect (race, ethnicity, disability status) plus "
            "statistical parity testing before this kind of scoring touches "
            "real members."
        ),
    }


app.include_router(router)


@app.get("/api/health")
def health():
    return {"status": "ok", "time": datetime.utcnow().isoformat()}


# Public/unauthenticated on purpose - counts every page load, including the
# login screen before anyone has entered credentials. Still covered by the
# global rate-limit middleware (applies to all /api paths except /api/health).
@app.post("/api/site-views")
def record_site_view():
    db.execute("INSERT INTO page_views DEFAULT VALUES")
    row = db.fetch_one("SELECT COUNT(*) AS count FROM page_views")
    return {"views": row["count"]}


# =========================================================
# small helper
# =========================================================
def _json(value):
    import json
    if value is None:
        return None
    return json.dumps(value, default=str)
