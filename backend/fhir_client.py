"""
fhir_client.py - Minimal read-only client for a public HL7 FHIR R4 test
server (default: SMART Health IT's sandbox, https://r4.smarthealthit.org).

This is a REAL, live network integration against an external system this
app doesn't control - not a mock, and different in kind from fhir_import.py
consuming a hand-authored/pre-downloaded Bundle. Verified directly against
the live server before building this (see commit history): its Patient
resources use full state names, not 2-letter codes, and Condition codes are
SNOMED CT, not ICD-10 - fhir_import.py's normalization/fallback logic
accounts for both.

Compliance note: this server hosts only synthetic Synthea-generated test
data (every Patient carries a "synthea-*" meta tag), never real PHI. It's a
shared public demo server we don't control - treat it as occasionally slow,
rate-limited, or unavailable, and its patient roster as unpredictable
(community-contributed, can change without notice).
"""

import os
import httpx

FHIR_SERVER_BASE = os.environ.get("FHIR_SERVER_BASE", "https://r4.smarthealthit.org")
_TIMEOUT = httpx.Timeout(20.0, connect=8.0)
_HEADERS = {"Accept": "application/fhir+json"}

# Resource types pulled per patient when assembling a full Bundle. Coverage
# is frequently empty on public test servers - fhir_import.py already
# defaults plan_type to "Commercial" when no Coverage resource is found.
BUNDLE_RESOURCE_TYPES = ("Condition", "MedicationRequest", "Encounter", "Coverage")


class FhirServerError(Exception):
    """Raised on any failure talking to the external FHIR server - network
    error, timeout, or non-200 response. Callers turn this into a clean
    502 rather than letting it surface as an unhandled crash."""


def _get(path: str, params: dict) -> dict:
    try:
        resp = httpx.get(
            f"{FHIR_SERVER_BASE}{path}", params=params, headers=_HEADERS, timeout=_TIMEOUT
        )
    except httpx.RequestError as e:
        raise FhirServerError(f"Could not reach FHIR server ({FHIR_SERVER_BASE}): {e}") from e
    if resp.status_code != 200:
        raise FhirServerError(
            f"FHIR server returned {resp.status_code} for {path} "
            f"(server may be rate-limiting or temporarily down)"
        )
    return resp.json()


def search_patients(name: str, count: int = 10) -> list:
    """Search the live server for patients by name. Returns lightweight
    candidates for the nurse to pick from before actually importing one."""
    bundle = _get("/Patient", {"name": name, "_count": count})
    candidates = []
    for entry in bundle.get("entry", []):
        p = entry.get("resource", {})
        name_obj = (p.get("name") or [{}])[0]
        given = " ".join(name_obj.get("given", []))
        family = name_obj.get("family", "")
        full_name = f"{given} {family}".strip() or "Unknown"
        candidates.append({
            "external_id": p.get("id"),
            "name": full_name,
            "gender": p.get("gender"),
            "birth_date": p.get("birthDate"),
        })
    return candidates


def fetch_patient_bundle(patient_id: str) -> dict:
    """Pull one patient plus their Condition/MedicationRequest/Encounter/
    Coverage resources from the live server and assemble them into a single
    Bundle in the same shape fhir_import.import_fhir_bundle() already
    expects (same code path as importing a hand-authored sample file)."""
    entries = [{"resource": _get(f"/Patient/{patient_id}", {})}]

    for resource_type in BUNDLE_RESOURCE_TYPES:
        searchset = _get(f"/{resource_type}", {"patient": patient_id, "_count": 20})
        for entry in searchset.get("entry", []):
            if entry.get("resource"):
                entries.append({"resource": entry["resource"]})

    return {"resourceType": "Bundle", "type": "collection", "entry": entries}
