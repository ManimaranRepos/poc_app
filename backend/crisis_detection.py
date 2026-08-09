"""
crisis_detection.py - Deterministic keyword/phrase screening for call
transcripts.

This is intentionally NOT an LLM call. Escalation for safety-critical
content (suicidal ideation, self-harm, overdose, acute medical distress)
must not depend on a model choosing to mention it in a summary - it needs
to fire the same way every time, be auditable, and never be silently
skipped because a prompt was phrased differently.

This is a floor, not a replacement for clinical judgment: a real program
would layer a validated screening instrument (e.g. Columbia Protocol /
C-SSRS) and route through an actual crisis response protocol. This module
only proves the escalation *pathway* exists and fires reliably.
"""

import re

CRISIS_PATTERNS = [
    (r"\bkill(?:ing)?\s+myself\b", "suicidal ideation"),
    (r"\bsuicid(?:e|al)\b", "suicidal ideation"),
    (r"\bwant(?:ed)?\s+to\s+die\b", "suicidal ideation"),
    (r"\bend(?:ing)?\s+it\s+all\b", "suicidal ideation"),
    (r"\bno\s+reason\s+to\s+live\b", "suicidal ideation"),
    (r"\bhurt(?:ing)?\s+myself\b", "self-harm"),
    (r"\bself[\s-]harm\b", "self-harm"),
    (r"\boverdos(?:e|ing|ed)\b", "overdose risk"),
    (r"\btook\s+(?:too\s+many|extra)\s+pills\b", "overdose risk"),
    (r"\bcan'?t\s+breathe\b", "acute respiratory distress"),
    (r"\bchest\s+pain\b", "possible cardiac event"),
    (r"\bhurt(?:ing)?\s+(?:someone|others|him|her|them)\b", "risk to others"),
]


def screen(transcript_text: str) -> list:
    """Return a list of {matched_text, category} dicts, or [] if the
    transcript contains none of the crisis patterns."""
    if not transcript_text:
        return []
    lowered = transcript_text.lower()
    hits = []
    seen_categories = set()
    for pattern, category in CRISIS_PATTERNS:
        m = re.search(pattern, lowered)
        if m and category not in seen_categories:
            hits.append({"matched_text": m.group(0), "category": category})
            seen_categories.add(category)
    return hits
