-- =========================================================
-- AI-Powered Care Management Assistant - POC Schema
-- PostgreSQL 15+
-- =========================================================

DROP TABLE IF EXISTS audit_log CASCADE;
DROP TABLE IF EXISTS crisis_alerts CASCADE;
DROP TABLE IF EXISTS next_best_actions CASCADE;
DROP TABLE IF EXISTS ai_documentation CASCADE;
DROP TABLE IF EXISTS ai_call_prep CASCADE;
DROP TABLE IF EXISTS call_transcripts CASCADE;
DROP TABLE IF EXISTS calls CASCADE;
DROP TABLE IF EXISTS risk_scores CASCADE;
DROP TABLE IF EXISTS care_gaps CASCADE;
DROP TABLE IF EXISTS care_plans CASCADE;
DROP TABLE IF EXISTS medications CASCADE;
DROP TABLE IF EXISTS admissions CASCADE;
DROP TABLE IF EXISTS conditions CASCADE;
DROP TABLE IF EXISTS nurses CASCADE;
DROP TABLE IF EXISTS members CASCADE;

-- =========================================================
-- Core member data
-- =========================================================

CREATE TABLE members (
    member_id           SERIAL PRIMARY KEY,
    first_name           VARCHAR(100) NOT NULL,
    last_name            VARCHAR(100) NOT NULL,
    dob                  DATE NOT NULL,
    gender               VARCHAR(20),
    language_preference  VARCHAR(50) DEFAULT 'English',
    phone                VARCHAR(20),
    address_line1        VARCHAR(200),
    city                 VARCHAR(100),
    state                VARCHAR(2),
    zip                  VARCHAR(10),
    pcp_name             VARCHAR(150),
    plan_type            VARCHAR(50),         -- e.g. Medicare Advantage, Medicaid, Commercial
    enrolled_programs    TEXT[],              -- e.g. {'Diabetes Management','CHF Program'}
    source_system        VARCHAR(50) DEFAULT 'seed_data', -- seed_data, fhir_sync, etc.
    consent_to_contact   BOOLEAN DEFAULT true,
    do_not_call          BOOLEAN DEFAULT false,
    preferred_contact_time VARCHAR(20) DEFAULT 'anytime',
    created_at           TIMESTAMP DEFAULT now()
);

CREATE TABLE conditions (
    condition_id     SERIAL PRIMARY KEY,
    member_id        INT NOT NULL REFERENCES members(member_id) ON DELETE CASCADE,
    icd_code         VARCHAR(10),
    description      VARCHAR(255),
    diagnosed_date   DATE,
    status           VARCHAR(20) DEFAULT 'active',  -- active, resolved
    is_sensitive       BOOLEAN DEFAULT false,          -- behavioral health / substance use -> masked by default in UI
    sensitive_category   VARCHAR(30)                      -- 'behavioral_health', 'substance_use'
);

CREATE TABLE admissions (
    admission_id           SERIAL PRIMARY KEY,
    member_id              INT NOT NULL REFERENCES members(member_id) ON DELETE CASCADE,
    admission_type         VARCHAR(20) NOT NULL,     -- inpatient, ER, observation
    facility                VARCHAR(150),
    admit_date              DATE NOT NULL,
    discharge_date           DATE,
    primary_diagnosis        VARCHAR(255),
    readmission_risk_score   NUMERIC(4,1),            -- 0-100
    discharge_disposition    VARCHAR(100)              -- e.g. Home, SNF
);

CREATE TABLE medications (
    medication_id      SERIAL PRIMARY KEY,
    member_id           INT NOT NULL REFERENCES members(member_id) ON DELETE CASCADE,
    drug_name            VARCHAR(150) NOT NULL,
    dosage               VARCHAR(50),
    frequency            VARCHAR(50),
    prescriber           VARCHAR(150),
    last_fill_date        DATE,
    days_supply           INT,
    refill_due_date        DATE,
    adherence_status       VARCHAR(30) DEFAULT 'unknown' -- adherent, at_risk, non_adherent, unknown
);

CREATE TABLE care_gaps (
    gap_id         SERIAL PRIMARY KEY,
    member_id       INT NOT NULL REFERENCES members(member_id) ON DELETE CASCADE,
    gap_type         VARCHAR(100) NOT NULL,     -- e.g. 'Annual Wellness Visit'
    measure_name      VARCHAR(100),              -- HEDIS measure code/name
    due_date           DATE,
    status              VARCHAR(20) DEFAULT 'open', -- open, closed
    priority             VARCHAR(10) DEFAULT 'medium' -- low, medium, high
);

CREATE TABLE care_plans (
    care_plan_id   SERIAL PRIMARY KEY,
    member_id       INT NOT NULL REFERENCES members(member_id) ON DELETE CASCADE,
    program_name     VARCHAR(150) NOT NULL,
    start_date        DATE,
    status              VARCHAR(20) DEFAULT 'active',
    goals               TEXT
);

CREATE TABLE risk_scores (
    score_id                  SERIAL PRIMARY KEY,
    member_id                 INT NOT NULL REFERENCES members(member_id) ON DELETE CASCADE,
    score_date                 DATE NOT NULL DEFAULT CURRENT_DATE,
    readmission_risk            NUMERIC(4,1),
    medication_adherence_risk    NUMERIC(4,1),
    overall_risk_score            NUMERIC(4,1),
    risk_level                     VARCHAR(10),    -- low, medium, high
    reason                          TEXT,           -- human-readable explanation
    model_version                    VARCHAR(20) DEFAULT 'poc-rules-v1'
);

-- =========================================================
-- Users / Nurses
-- =========================================================

CREATE TABLE nurses (
    nurse_id     SERIAL PRIMARY KEY,
    name          VARCHAR(150) NOT NULL,
    email          VARCHAR(150) UNIQUE,
    role            VARCHAR(50) DEFAULT 'Care Management Nurse',
    team             VARCHAR(100)
);

-- =========================================================
-- Calls & AI-generated content
-- =========================================================

CREATE TABLE calls (
    call_id          SERIAL PRIMARY KEY,
    member_id         INT NOT NULL REFERENCES members(member_id) ON DELETE CASCADE,
    nurse_id           INT REFERENCES nurses(nurse_id),
    scheduled_at         TIMESTAMP,
    started_at            TIMESTAMP,
    ended_at               TIMESTAMP,
    call_type               VARCHAR(50),   -- post-discharge, chronic-disease, med-adherence, wellness
    call_purpose             VARCHAR(255),
    status                     VARCHAR(30) DEFAULT 'scheduled', -- scheduled, completed, no_answer, cancelled
    duration_seconds            INT
);

CREATE TABLE call_transcripts (
    transcript_id   SERIAL PRIMARY KEY,
    call_id          INT NOT NULL REFERENCES calls(call_id) ON DELETE CASCADE,
    speaker           VARCHAR(20),    -- nurse, member
    line_order         INT,
    start_time_sec       NUMERIC(6,1),
    end_time_sec           NUMERIC(6,1),
    text                     TEXT,
    sentiment                 VARCHAR(20),  -- positive, neutral, negative
    clinical_entities           TEXT[]        -- extracted keywords/entities
);

CREATE TABLE ai_call_prep (
    prep_id                  SERIAL PRIMARY KEY,
    call_id                   INT NOT NULL REFERENCES calls(call_id) ON DELETE CASCADE,
    purpose_of_call            TEXT,
    recommended_questions        JSONB,   -- array of strings
    likely_concerns                JSONB,
    potential_barriers               JSONB,
    member_preferences_notes           TEXT,
    care_gaps_snapshot                   JSONB,
    call_script                            JSONB,   -- structured script sections
    estimated_duration_minutes               INT,
    generated_at                              TIMESTAMP DEFAULT now(),
    llm_model                                  VARCHAR(50)
);

CREATE TABLE ai_documentation (
    doc_id             SERIAL PRIMARY KEY,
    call_id             INT NOT NULL REFERENCES calls(call_id) ON DELETE CASCADE,
    soap_subjective       TEXT,
    soap_objective          TEXT,
    soap_assessment           TEXT,
    soap_plan                   TEXT,
    member_concerns               TEXT,
    action_items                     JSONB,
    next_followup_date                 DATE,
    ai_generated_at                      TIMESTAMP DEFAULT now(),
    nurse_edited                           BOOLEAN DEFAULT false,
    nurse_approved                           BOOLEAN DEFAULT false,
    approved_by                                INT REFERENCES nurses(nurse_id),
    approved_at                                  TIMESTAMP
);

CREATE TABLE next_best_actions (
    action_id       SERIAL PRIMARY KEY,
    member_id        INT NOT NULL REFERENCES members(member_id) ON DELETE CASCADE,
    call_id            INT REFERENCES calls(call_id),
    action_type          VARCHAR(100) NOT NULL,  -- e.g. 'Schedule PCP visit'
    description             TEXT,
    reasoning                 TEXT,               -- why the AI suggested this
    priority                    VARCHAR(10) DEFAULT 'medium',
    status                        VARCHAR(20) DEFAULT 'pending', -- pending, accepted, rejected
    recommended_at                  TIMESTAMP DEFAULT now(),
    resolved_by                        INT REFERENCES nurses(nurse_id),
    resolved_at                           TIMESTAMP,
    outcome                                VARCHAR(20),   -- completed, not_completed, no_show (set after acceptance)
    outcome_date                            DATE,
    outcome_notes                            TEXT
);

CREATE TABLE crisis_alerts (
    alert_id         SERIAL PRIMARY KEY,
    member_id        INT NOT NULL REFERENCES members(member_id) ON DELETE CASCADE,
    call_id          INT REFERENCES calls(call_id) ON DELETE SET NULL,
    trigger_snippet  TEXT,
    matched_phrases  TEXT[],
    status           VARCHAR(20) DEFAULT 'open',  -- open, acknowledged
    created_at       TIMESTAMP DEFAULT now(),
    acknowledged_by  INT REFERENCES nurses(nurse_id),
    acknowledged_at  TIMESTAMP
);

-- =========================================================
-- Audit
-- =========================================================

CREATE TABLE audit_log (
    log_id         SERIAL PRIMARY KEY,
    entity_type      VARCHAR(50) NOT NULL,   -- e.g. 'ai_documentation'
    entity_id          INT NOT NULL,
    action                VARCHAR(50) NOT NULL, -- created, updated, approved, rejected
    performed_by            INT REFERENCES nurses(nurse_id),
    performed_at               TIMESTAMP DEFAULT now(),
    details                       JSONB
);

-- =========================================================
-- Helpful indexes
-- =========================================================

CREATE INDEX idx_admissions_member ON admissions(member_id);
CREATE INDEX idx_medications_member ON medications(member_id);
CREATE INDEX idx_care_gaps_member_status ON care_gaps(member_id, status);
CREATE INDEX idx_calls_member ON calls(member_id);
CREATE INDEX idx_calls_nurse ON calls(nurse_id);
CREATE INDEX idx_transcripts_call ON call_transcripts(call_id);
CREATE INDEX idx_nba_member_status ON next_best_actions(member_id, status);
CREATE INDEX idx_risk_scores_member_date ON risk_scores(member_id, score_date DESC);
CREATE INDEX idx_crisis_alerts_status ON crisis_alerts(status);
