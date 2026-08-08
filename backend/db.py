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
