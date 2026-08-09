"""
db.py - PostgreSQL connection handling for the Care Management Assistant POC.
Uses a simple psycopg2 connection pool + RealDictCursor so query results
come back as plain dicts (easy to drop straight into JSON responses / prompts).
"""

import os
import psycopg2
from psycopg2 import pool
from psycopg2.extras import RealDictCursor
from contextlib import contextmanager

DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "postgresql://postgres:postgres@localhost:5432/care_mgmt_poc",
)

_pool = None


def _get_pool():
    global _pool
    if _pool is None:
        _pool = psycopg2.pool.SimpleConnectionPool(1, 10, dsn=DATABASE_URL)
    return _pool


@contextmanager
def get_cursor(commit: bool = False):
    """
    Usage:
        with get_cursor() as cur:
            cur.execute("SELECT * FROM members WHERE member_id = %s", (1,))
            row = cur.fetchone()
    """
    conn = _get_pool().getconn()
    try:
        cur = conn.cursor(cursor_factory=RealDictCursor)
        yield cur
        if commit:
            conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        _get_pool().putconn(conn)


def fetch_all(query: str, params: tuple = ()):
    with get_cursor() as cur:
        cur.execute(query, params)
        return cur.fetchall()


def fetch_one(query: str, params: tuple = ()):
    with get_cursor() as cur:
        cur.execute(query, params)
        return cur.fetchone()


def execute(query: str, params: tuple = ()):
    """For INSERT/UPDATE/DELETE. Commits automatically."""
    with get_cursor(commit=True) as cur:
        cur.execute(query, params)


def execute_returning(query: str, params: tuple = ()):
    """For INSERT ... RETURNING id, etc. Commits automatically."""
    with get_cursor(commit=True) as cur:
        cur.execute(query, params)
        return cur.fetchone()


def ensure_schema():
    """Idempotent, additive-only schema fixups so new columns don't require
    a manual psql/DBeaver session against the deployed database."""
    with get_cursor(commit=True) as cur:
        cur.execute(
            "ALTER TABLE members ADD COLUMN IF NOT EXISTS "
            "source_system VARCHAR(50) DEFAULT 'seed_data'"
        )

        # Consent / contactability - enforced at the point of initiating a
        # call, not just displayed. See main.py create_call().
        cur.execute(
            "ALTER TABLE members ADD COLUMN IF NOT EXISTS "
            "consent_to_contact BOOLEAN DEFAULT true"
        )
        cur.execute(
            "ALTER TABLE members ADD COLUMN IF NOT EXISTS "
            "do_not_call BOOLEAN DEFAULT false"
        )
        cur.execute(
            "ALTER TABLE members ADD COLUMN IF NOT EXISTS "
            "preferred_contact_time VARCHAR(20) DEFAULT 'anytime'"
        )

        # Sensitive-category tagging (behavioral health / substance use).
        # This is minimum-necessary UI masking + audit-on-reveal, NOT real
        # role-based access control - this POC has no per-user accounts to
        # hang real RBAC off of. See README Security section.
        cur.execute(
            "ALTER TABLE conditions ADD COLUMN IF NOT EXISTS "
            "is_sensitive BOOLEAN DEFAULT false"
        )
        cur.execute(
            "ALTER TABLE conditions ADD COLUMN IF NOT EXISTS "
            "sensitive_category VARCHAR(30)"
        )
        cur.execute(
            "UPDATE conditions SET is_sensitive = true, sensitive_category = 'substance_use' "
            "WHERE icd_code LIKE 'F1%%'"
        )
        cur.execute(
            "UPDATE conditions SET is_sensitive = true, sensitive_category = 'behavioral_health' "
            "WHERE icd_code LIKE 'F%%' AND icd_code NOT LIKE 'F1%%'"
        )

        # Outcome tracking on next-best-actions - the feedback loop needed
        # to ever validate whether recommendations/risk scores are working.
        cur.execute(
            "ALTER TABLE next_best_actions ADD COLUMN IF NOT EXISTS outcome VARCHAR(20)"
        )
        cur.execute(
            "ALTER TABLE next_best_actions ADD COLUMN IF NOT EXISTS outcome_date DATE"
        )
        cur.execute(
            "ALTER TABLE next_best_actions ADD COLUMN IF NOT EXISTS outcome_notes TEXT"
        )

        # Crisis escalation - deterministic keyword screening on transcripts,
        # separate from and in addition to whatever the LLM notices. See
        # crisis_detection.py.
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS crisis_alerts (
                alert_id         SERIAL PRIMARY KEY,
                member_id        INT NOT NULL REFERENCES members(member_id) ON DELETE CASCADE,
                call_id          INT REFERENCES calls(call_id) ON DELETE SET NULL,
                trigger_snippet  TEXT,
                matched_phrases  TEXT[],
                status           VARCHAR(20) DEFAULT 'open',
                created_at       TIMESTAMP DEFAULT now(),
                acknowledged_by  INT REFERENCES nurses(nurse_id),
                acknowledged_at  TIMESTAMP
            )
            """
        )
        cur.execute(
            "CREATE INDEX IF NOT EXISTS idx_crisis_alerts_status ON crisis_alerts(status)"
        )

        # Dual-lens call prep - stores the two parallel-generated analyses
        # (patient-perspective, clinical-perspective) alongside the
        # synthesized call prep, so the "two agents" work is auditable
        # rather than a hidden intermediate step. See llm.generate_call_prep().
        cur.execute(
            "ALTER TABLE ai_call_prep ADD COLUMN IF NOT EXISTS patient_perspective JSONB"
        )
        cur.execute(
            "ALTER TABLE ai_call_prep ADD COLUMN IF NOT EXISTS clinical_perspective JSONB"
        )

        # Site view counter - one row per page load, public/unauthenticated
        # endpoint (see main.py record_site_view()) so it counts visits to
        # the login screen too, not just authenticated app usage.
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS page_views (
                view_id    SERIAL PRIMARY KEY,
                viewed_at  TIMESTAMP DEFAULT now()
            )
            """
        )
