"""
fhir_import.py - Maps a synthetic HL7 FHIR R4 Bundle into this POC's schema.

This is the "connects to a real US healthcare system" story for the demo,
built with zero compliance risk: every bundle fed into this is hand-authored
synthetic data (fictional patients), never real PHI. The mapping logic below
is what a real integration against an EHR's SMART-on-FHIR API (Epic, Cerner,
Athenahealth, etc.) would look like - same resource types, same shape - the
only difference in a production system would be the data source and the
compliance work described in the README.

Supported resource types in the bundle: Patient, Condition, MedicationRequest,
Encounter, Coverage. Anything else is ignored.
"""

from datetime import date, datetime, timedelta

import db

PROGRAM_KEYWORDS = [
    ("diabetes", "Diabetes Management"),
    ("chronic kidney", "CKD Program"),
    ("kidney disease", "CKD Program"),
    ("asthma", "Asthma Management"),
    ("chronic obstructive", "COPD Program"),
    ("heart failure", "CHF Program"),
    ("pregnan", "Maternity Program"),
    ("postpartum", "Maternity Program"),
    ("hypertension", "Hypertension Management"),
]

ENCOUNTER_CLASS_MAP = {
    "IMP": "inpatient",
    "EMER": "ER",
    "AMB": "observation",
    "OBSENC": "observation",
}

# Real FHIR servers return full state names ("Massachusetts"), not the
# 2-letter codes our members.state column (VARCHAR(2)) expects. Discovered
# by testing against the live SMART Health IT sandbox before wiring it up -
# without this, every real-server import would crash on insert.
US_STATE_ABBREV = {
    "alabama": "AL", "alaska": "AK", "arizona": "AZ", "arkansas": "AR",
    "california": "CA", "colorado": "CO", "connecticut": "CT", "delaware": "DE",
    "florida": "FL", "georgia": "GA", "hawaii": "HI", "idaho": "ID",
    "illinois": "IL", "indiana": "IN", "iowa": "IA", "kansas": "KS",
    "kentucky": "KY", "louisiana": "LA", "maine": "ME", "maryland": "MD",
    "massachusetts": "MA", "michigan": "MI", "minnesota": "MN", "mississippi": "MS",
    "missouri": "MO", "montana": "MT", "nebraska": "NE", "nevada": "NV",
    "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
    "north carolina": "NC", "north dakota": "ND", "ohio": "OH", "oklahoma": "OK",
    "oregon": "OR", "pennsylvania": "PA", "rhode island": "RI", "south carolina": "SC",
    "south dakota": "SD", "tennessee": "TN", "texas": "TX", "utah": "UT",
    "vermont": "VT", "virginia": "VA", "washington": "WA", "west virginia": "WV",
    "wisconsin": "WI", "wyoming": "WY", "district of columbia": "DC",
}


def _normalize_state(state: str | None) -> str | None:
    if not state:
        return None
    state = state.strip()
    if len(state) == 2:
        return state.upper()
    return US_STATE_ABBREV.get(state.lower())  # unrecognized -> None, not a guess


def _index_by_type(bundle: dict) -> dict:
    """Group bundle entries by resourceType."""
    by_type: dict = {}
    for entry in bundle.get("entry", []):
        resource = entry.get("resource", {})
        rtype = resource.get("resourceType")
        if rtype:
            by_type.setdefault(rtype, []).append(resource)
    return by_type


def _subject_id(resource: dict) -> str | None:
    ref = resource.get("subject", {}).get("reference", "")
    return ref.split("/")[-1] if ref else None


def _patient_name(patient: dict) -> tuple:
    name = (patient.get("name") or [{}])[0]
    given = " ".join(name.get("given", [])) or "Unknown"
    family = name.get("family") or "Unknown"
    return given, family


def _patient_address(patient: dict) -> dict:
    addr = (patient.get("address") or [{}])[0]
    return {
        "line1": (addr.get("line") or [None])[0],
        "city": addr.get("city"),
        "state": _normalize_state(addr.get("state")),
        "zip": addr.get("postalCode"),
    }


def _icd_coding(condition: dict) -> tuple:
    for coding in condition.get("code", {}).get("coding", []):
        if "icd-10" in coding.get("system", "").lower():
            return coding.get("code"), coding.get("display") or condition["code"].get("text")
    coding = (condition.get("code", {}).get("coding") or [{}])[0]
    return coding.get("code"), coding.get("display") or condition.get("code", {}).get("text")


def _classify_sensitivity(icd_code: str | None) -> tuple:
    """Flag behavioral-health/substance-use conditions for UI masking +
    audit-on-reveal. Same F-code heuristic as db.ensure_schema()'s backfill
    for seed data - kept in sync so newly-imported and pre-existing
    conditions are tagged consistently."""
    if not icd_code:
        return False, None
    code = icd_code.upper()
    if code.startswith("F1"):
        return True, "substance_use"
    if code.startswith("F"):
        return True, "behavioral_health"
    return False, None


def _as_date(value: str | None) -> date | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).date()
    except ValueError:
        return None


def _infer_programs(condition_descriptions: list) -> list:
    text = " ".join(d.lower() for d in condition_descriptions if d)
    return sorted({label for keyword, label in PROGRAM_KEYWORDS if keyword in text})


def _plan_type(coverages: list) -> str:
    if coverages:
        cov_type = coverages[0].get("type", {})
        text = cov_type.get("text") or (cov_type.get("coding") or [{}])[0].get("display")
        if text:
            return text
    return "Commercial"


def import_fhir_bundle(bundle: dict) -> dict:
    """Parse one synthetic FHIR Bundle and insert a new member + related
    records. Returns {"member_id": ..., "risk_level": ...}."""
    by_type = _index_by_type(bundle)
    patients = by_type.get("Patient", [])
    if not patients:
        raise ValueError("Bundle has no Patient resource")
    patient = patients[0]
    patient_id = patient.get("id")

    given, family = _patient_name(patient)
    addr = _patient_address(patient)
    language = (
        (patient.get("communication") or [{}])[0]
        .get("language", {})
        .get("text", "English")
    )
    conditions = [
        c for c in by_type.get("Condition", []) if _subject_id(c) == patient_id
    ] or by_type.get("Condition", [])
    med_requests = [
        m for m in by_type.get("MedicationRequest", []) if _subject_id(m) == patient_id
    ] or by_type.get("MedicationRequest", [])
    encounters = [
        e for e in by_type.get("Encounter", []) if _subject_id(e) == patient_id
    ] or by_type.get("Encounter", [])
    coverages = by_type.get("Coverage", [])

    condition_descriptions = []
    for c in conditions:
        _, display = _icd_coding(c)
        condition_descriptions.append(display or "")
    enrolled_programs = _infer_programs(condition_descriptions)

    member_row = db.execute_returning(
        """
        INSERT INTO members
            (first_name, last_name, dob, gender, language_preference,
             address_line1, city, state, zip, plan_type, enrolled_programs,
             source_system)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'fhir_sync')
        RETURNING member_id
        """,
        (
            given, family, _as_date(patient.get("birthDate")),
            (patient.get("gender") or "unknown").capitalize(),
            language, addr["line1"], addr["city"], addr["state"], addr["zip"],
            _plan_type(coverages), enrolled_programs or None,
        ),
    )
    member_id = member_row["member_id"]

    for c in conditions:
        icd_code, description = _icd_coding(c)
        status = (
            c.get("clinicalStatus", {}).get("coding", [{}])[0].get("code", "active")
        )
        is_sensitive, sensitive_category = _classify_sensitivity(icd_code)
        db.execute(
            """
            INSERT INTO conditions
                (member_id, icd_code, description, diagnosed_date, status,
                 is_sensitive, sensitive_category)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (member_id, icd_code, description, _as_date(c.get("onsetDateTime")), status,
             is_sensitive, sensitive_category),
        )

    for m in med_requests:
        med_concept = m.get("medicationCodeableConcept", {})
        drug_name = med_concept.get("text") or (med_concept.get("coding") or [{}])[0].get("display", "Unknown medication")
        dosage_text = (m.get("dosageInstruction") or [{}])[0].get("text")
        db.execute(
            """
            INSERT INTO medications (member_id, drug_name, dosage, last_fill_date, adherence_status)
            VALUES (%s, %s, %s, %s, 'unknown')
            """,
            (member_id, drug_name, dosage_text, _as_date(m.get("authoredOn"))),
        )

    latest_encounter_date = None
    for e in encounters:
        cls_code = e.get("class", {}).get("code", "AMB")
        admission_type = ENCOUNTER_CLASS_MAP.get(cls_code, "observation")
        period = e.get("period", {})
        admit_date = _as_date(period.get("start")) or date.today()
        discharge_date = _as_date(period.get("end"))
        facility = e.get("serviceProvider", {}).get("display", "Unknown facility")
        reason = (e.get("reasonCode") or [{}])[0].get("text")
        db.execute(
            """
            INSERT INTO admissions
                (member_id, admission_type, facility, admit_date, discharge_date, primary_diagnosis)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (member_id, admission_type, facility, admit_date, discharge_date, reason),
        )
        if latest_encounter_date is None or admit_date > latest_encounter_date:
            latest_encounter_date = admit_date

    # ---- Baseline risk score (simple heuristic - a real system would run
    # this through an actual model; here it just needs to be defensible and
    # visible in the worklist). Counts ACTIVE conditions only - a real FHIR
    # server returns a patient's full lifetime history (mostly resolved
    # childhood/acute conditions), and counting all of it would inflate
    # everyone's score regardless of current health status. ----
    active_condition_count = sum(
        1 for c in conditions
        if c.get("clinicalStatus", {}).get("coding", [{}])[0].get("code", "active") == "active"
    )
    condition_count = active_condition_count
    recent_encounter = bool(
        latest_encounter_date and (date.today() - latest_encounter_date).days <= 14
    )
    score = min(95, condition_count * 15 + (25 if recent_encounter else 0) + 10)
    risk_level = "high" if score >= 70 else "medium" if score >= 40 else "low"
    reason = (
        f"Imported via FHIR sync - {condition_count} active condition(s)"
        + (f", most recent encounter on {latest_encounter_date.isoformat()}" if latest_encounter_date else "")
        + ". Baseline score pending full clinical risk assessment."
    )
    db.execute(
        """
        INSERT INTO risk_scores
            (member_id, readmission_risk, medication_adherence_risk, overall_risk_score,
             risk_level, reason, model_version)
        VALUES (%s, %s, %s, %s, %s, %s, 'fhir-import-v1')
        """,
        (member_id, score, 50.0, score, risk_level, reason),
    )

    if enrolled_programs:
        due = (latest_encounter_date or date.today()) + timedelta(days=30)
        db.execute(
            """
            INSERT INTO care_gaps (member_id, gap_type, measure_name, due_date, priority)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (
                member_id, f"{enrolled_programs[0]} follow-up", "Program enrollment follow-up",
                due, risk_level,
            ),
        )

    db.execute(
        """
        INSERT INTO audit_log (entity_type, entity_id, action, details)
        VALUES ('members', %s, 'fhir_import', %s)
        """,
        (member_id, _json({"fhir_patient_id": patient_id, "conditions": condition_count})),
    )

    return {"member_id": member_id, "risk_level": risk_level, "overall_risk_score": score}


def _json(value):
    import json
    return json.dumps(value, default=str)
