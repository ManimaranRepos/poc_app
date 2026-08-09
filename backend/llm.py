"""
llm.py - All LLM calls for the Care Management Assistant POC go through this module.
Uses Groq (https://console.groq.com) for fast inference over open-weight models
(Llama 3.x). Swapping providers later only means changing this file.

Env vars:
    GROQ_API_KEY  - required
    GROQ_MODEL    - defaults to llama-3.3-70b-versatile
"""

import os
import json
from concurrent.futures import ThreadPoolExecutor
from groq import Groq

# Backs the parallel dual-lens analysis in generate_call_prep() - two
# independent Groq calls (patient-perspective, clinical-perspective) are
# submitted together and run concurrently rather than one after another.
_executor = ThreadPoolExecutor(max_workers=4)

GROQ_MODEL = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")

_client = None


def get_client() -> Groq:
    global _client
    if _client is None:
        api_key = os.environ.get("GROQ_API_KEY")
        if not api_key:
            raise RuntimeError(
                "GROQ_API_KEY is not set. Get a free key at https://console.groq.com/keys "
                "and set it in your environment or .env file."
            )
        _client = Groq(api_key=api_key)
    return _client


SYSTEM_GUARDRAILS = """You are assisting a licensed care management nurse at a health \
insurance payer. You are NOT a clinician and must never diagnose, prescribe, or make \
medical decisions. Use ONLY the member data provided in the user message - do not invent \
or assume facts that are not present. If information is missing, say so explicitly rather \
than guessing. Every recommendation you produce will be reviewed and approved (or rejected) \
by a human nurse before it is acted on - your job is to draft, not to decide.

Always respond with valid JSON only. No markdown, no commentary, no code fences - just the \
raw JSON object matching the requested schema."""


def _call_llm(task_instruction: str, member_context: dict, output_schema_hint: str) -> dict:
    """
    Shared call pattern: structured context in, structured JSON out.
    """
    client = get_client()

    user_prompt = f"""TASK:
{task_instruction}

MEMBER CONTEXT (JSON):
{json.dumps(member_context, indent=2, default=str)}

Respond with a single JSON object matching this shape:
{output_schema_hint}
"""

    response = client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {"role": "system", "content": SYSTEM_GUARDRAILS},
            {"role": "user", "content": user_prompt},
        ],
        temperature=0.2,
        response_format={"type": "json_object"},
    )

    raw = response.choices[0].message.content
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        # Defensive fallback in case the model wraps JSON in prose despite instructions
        start = raw.find("{")
        end = raw.rfind("}")
        if start != -1 and end != -1:
            return json.loads(raw[start:end + 1])
        raise RuntimeError(f"LLM did not return valid JSON: {raw[:300]}")


# =========================================================
# 9.2 - AI Member Summary
# =========================================================
def summarize_member(member_context: dict) -> dict:
    return _call_llm(
        task_instruction=(
            "Produce a concise clinical/administrative summary of this member for a nurse "
            "who is about to call them. Highlight what matters most first."
        ),
        member_context=member_context,
        output_schema_hint="""{
  "headline_risk_reason": "one sentence, why this member needs outreach now",
  "key_conditions": ["..."],
  "recent_events": ["..."],
  "medication_flags": ["..."],
  "open_care_gaps": ["..."],
  "suggested_call_focus": "one or two sentences"
}""",
    )


# =========================================================
# 9.3 / 9.4 - Intelligent Call Prep + AI Call Script
#
# Implemented as two independent LLM calls run IN PARALLEL (a patient-
# perspective lens and a clinical-perspective lens), then a third call
# that synthesizes both into the final call prep + script. This is the
# "two agents working side by side" pattern applied where it's actually
# useful: neither lens depends on the other's output, so running them
# concurrently is a real latency win, not just an architectural nicety.
# Trade-off worth being explicit about: this is 2 LLM round-trips instead
# of 1 (parallel lens calls, then synthesis) - richer output, roughly 2x
# the latency of the old single-call version, not free.
# =========================================================
def _analyze_patient_perspective(member_context: dict) -> dict:
    """Lens 1: what this looks like from the MEMBER's own point of view -
    not their clinical chart, their lived experience of it."""
    return _call_llm(
        task_instruction=(
            "Analyze this member from THEIR OWN perspective, not a clinician's. "
            "Based only on the data provided, infer what likely matters most to "
            "this person: probable concerns, emotional state, and REAL barriers "
            "to following their care plan (cost, transportation, language, "
            "confusion, fear, distrust, forgetfulness - not just the clinical "
            "label 'non-adherent'). Also suggest how a nurse should approach "
            "them: tone, pacing, what to acknowledge first."
        ),
        member_context=member_context,
        output_schema_hint="""{
  "likely_patient_concerns": ["...", "..."],
  "probable_barriers": ["...", "..."],
  "emotional_state_guess": "...",
  "communication_approach": "..."
}""",
    )


def _analyze_clinical_perspective(member_context: dict) -> dict:
    """Lens 2: what this looks like from a care-management clinical
    standpoint - guideline gaps, risk drivers, indicated actions."""
    return _call_llm(
        task_instruction=(
            "Analyze this member from a care-management CLINICAL perspective. "
            "Based only on the data provided, identify clinically-driven "
            "priorities: guideline/HEDIS-relevant gaps, medication safety "
            "concerns, readmission risk drivers, and what clinical actions are "
            "indicated, ranked by urgency."
        ),
        member_context=member_context,
        output_schema_hint="""{
  "clinical_priorities": ["...", "..."],
  "medication_safety_flags": ["...", "..."],
  "indicated_actions": ["...", "..."]
}""",
    )


def generate_call_prep(member_context: dict, call_purpose: str) -> dict:
    member_context = {**member_context, "call_purpose": call_purpose}
    language = (member_context.get("demographics") or {}).get("language_preference") or "English"
    language_instruction = ""
    if language.strip().lower() != "english":
        language_instruction = (
            f" The member's preferred language is {language}. Write the "
            f"'call_script' section entirely in {language} - the nurse will read "
            f"it aloud to the member and it needs to be understood directly, not "
            f"translated on the fly. Keep every other field (purpose_of_call, "
            f"recommended_questions, likely_concerns, potential_barriers, "
            f"member_preferences_notes) in English, since those are for the "
            f"nurse's internal reference only."
        )

    # Fire both lenses concurrently - neither depends on the other.
    patient_future = _executor.submit(_analyze_patient_perspective, member_context)
    clinical_future = _executor.submit(_analyze_clinical_perspective, member_context)
    patient_view = patient_future.result()
    clinical_view = clinical_future.result()

    synthesis_context = {
        **member_context,
        "patient_perspective_analysis": patient_view,
        "clinical_perspective_analysis": clinical_view,
    }
    prep = _call_llm(
        task_instruction=(
            "Using BOTH analyses provided below (patient_perspective_analysis and "
            "clinical_perspective_analysis), synthesize a single call prep brief "
            "and call script for the nurse. The script's tone and framing should "
            "reflect the patient perspective - address their real barriers and "
            "emotional state, not just recite clinical facts. The priorities and "
            "clinical content should reflect the clinical perspective. Adapt to "
            "the member's age, condition(s), recent hospitalization status, "
            "language preference, and enrolled program." + language_instruction
        ),
        member_context=synthesis_context,
        output_schema_hint="""{
  "purpose_of_call": "...",
  "recommended_questions": ["...", "..."],
  "likely_concerns": ["...", "..."],
  "potential_barriers": ["...", "..."],
  "member_preferences_notes": "...",
  "care_gaps_snapshot": ["..."],
  "estimated_duration_minutes": 10,
  "call_script": {
    "greeting": "...",
    "reason_for_call": "...",
    "medication_questions": "...",
    "symptoms": "...",
    "appointments": "...",
    "education": "...",
    "closing": "..."
  }
}""",
    )
    prep["patient_perspective"] = patient_view
    prep["clinical_perspective"] = clinical_view
    return prep


# =========================================================
# 9.7 - AI Documentation (SOAP note draft)
# =========================================================
def generate_documentation(member_context: dict, transcript_text: str) -> dict:
    context = {**member_context, "call_transcript": transcript_text}
    return _call_llm(
        task_instruction=(
            "Draft a SOAP note and follow-up plan based on the call transcript and member "
            "context below. This is a DRAFT for the nurse to review and edit - it is not "
            "final documentation until a nurse approves it."
        ),
        member_context=context,
        output_schema_hint="""{
  "soap_subjective": "...",
  "soap_objective": "...",
  "soap_assessment": "...",
  "soap_plan": "...",
  "member_concerns": "...",
  "action_items": ["...", "..."],
  "next_followup_date": "YYYY-MM-DD or null"
}""",
    )


# =========================================================
# 9.8 - Next Best Action Recommendation
# =========================================================
def recommend_next_best_actions(member_context: dict) -> dict:
    return _call_llm(
        task_instruction=(
            "Recommend up to 4 next-best-actions for this member's care team, ranked by "
            "priority. Choose only from typical care management actions (e.g. schedule PCP "
            "visit, medication counseling, disease management enrollment, behavioral health "
            "referral, nutrition counseling, transportation assistance, home health referral, "
            "escalate to physician). For each action, explain WHY using only the provided data."
        ),
        member_context=member_context,
        output_schema_hint="""{
  "actions": [
    {
      "action_type": "...",
      "description": "...",
      "reasoning": "...",
      "priority": "high | medium | low"
    }
  ]
}""",
    )
