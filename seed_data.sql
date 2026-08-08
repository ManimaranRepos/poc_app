-- =========================================================
-- Synthetic test data - AI Care Management Assistant POC
-- All data below is FICTIONAL / synthetic. Do not load real PHI.
-- Run after schema.sql
-- =========================================================

-- =========================================================
-- Nurses
-- =========================================================
INSERT INTO nurses (nurse_id, name, email, role, team) VALUES
(1, 'Jane Whitfield', 'jane.whitfield@payerdemo.com', 'Care Management Nurse', 'Chronic Disease Team'),
(2, 'Marcus Reid', 'marcus.reid@payerdemo.com', 'Care Management Nurse', 'Post-Discharge Team'),
(3, 'Priya Nair', 'priya.nair@payerdemo.com', 'Nurse Supervisor', 'Chronic Disease Team');

-- =========================================================
-- Members (5 scenarios)
-- 1. Maria Lopez     - CHF, recent inpatient admission, high readmission risk
-- 2. Robert Chen      - Diabetes, medication non-adherence, care gaps
-- 3. Dorothy Williams - Elderly, COPD, ER visit, transportation barrier (SDOH)
-- 4. Ahmed Hassan      - Newly enrolled wellness/preventive program, Spanish/Arabic pref example
-- 5. Kevin Brooks        - Behavioral health flag, low engagement history
-- =========================================================

INSERT INTO members (member_id, first_name, last_name, dob, gender, language_preference, phone, address_line1, city, state, zip, pcp_name, plan_type, enrolled_programs) VALUES
(1, 'Maria', 'Lopez', '1958-03-14', 'Female', 'English', '555-010-1001', '142 Birchwood Ln', 'Columbus', 'OH', '43215', 'Dr. Alan Foster', 'Medicare Advantage', ARRAY['CHF Program']),
(2, 'Robert', 'Chen', '1966-11-02', 'Male', 'English', '555-010-1002', '88 Maple Ave', 'Columbus', 'OH', '43220', 'Dr. Susan Reyes', 'Medicare Advantage', ARRAY['Diabetes Management']),
(3, 'Dorothy', 'Williams', '1945-07-22', 'Female', 'English', '555-010-1003', '19 Elm St', 'Dublin', 'OH', '43016', 'Dr. Alan Foster', 'Medicare Advantage', ARRAY['COPD Program']),
(4, 'Ahmed', 'Hassan', '1980-01-30', 'Male', 'Arabic', '555-010-1004', '260 Sunset Blvd', 'Westerville', 'OH', '43081', 'Dr. Lisa Park', 'Commercial', ARRAY['Wellness Program']),
(5, 'Kevin', 'Brooks', '1992-09-09', 'Male', 'English', '555-010-1005', '77 Willow Dr', 'Columbus', 'OH', '43206', 'Dr. Susan Reyes', 'Medicaid', ARRAY['Behavioral Health Outreach']);

-- =========================================================
-- Conditions
-- =========================================================
INSERT INTO conditions (member_id, icd_code, description, diagnosed_date, status) VALUES
(1, 'I50.9', 'Congestive heart failure, unspecified', '2021-05-10', 'active'),
(1, 'I10',   'Essential hypertension', '2018-02-01', 'active'),
(2, 'E11.9', 'Type 2 diabetes mellitus without complications', '2015-06-15', 'active'),
(2, 'E78.5', 'Hyperlipidemia, unspecified', '2017-09-01', 'active'),
(3, 'J44.9', 'Chronic obstructive pulmonary disease, unspecified', '2019-01-20', 'active'),
(3, 'I10',   'Essential hypertension', '2016-03-11', 'active'),
(4, 'Z00.00','Encounter for general adult medical examination', '2026-06-01', 'active'),
(5, 'F32.1', 'Major depressive disorder, single episode, moderate', '2024-11-05', 'active');

-- =========================================================
-- Admissions
-- =========================================================
INSERT INTO admissions (member_id, admission_type, facility, admit_date, discharge_date, primary_diagnosis, readmission_risk_score, discharge_disposition) VALUES
(1, 'inpatient', 'Columbus General Hospital', '2026-07-21', '2026-07-26', 'Acute on chronic CHF exacerbation', 82.0, 'Home with home health'),
(3, 'ER', 'Dublin Community ER', '2026-07-24', '2026-07-24', 'COPD exacerbation, shortness of breath', 58.0, 'Home'),
(5, 'ER', 'Columbus General Hospital', '2026-06-10', '2026-06-10', 'Anxiety / panic symptoms', 30.0, 'Home');

-- =========================================================
-- Medications
-- =========================================================
INSERT INTO medications (member_id, drug_name, dosage, frequency, prescriber, last_fill_date, days_supply, refill_due_date, adherence_status) VALUES
(1, 'Furosemide', '40mg', 'Once daily', 'Dr. Alan Foster', '2026-06-20', 30, '2026-07-20', 'non_adherent'),
(1, 'Metoprolol Succinate', '50mg', 'Once daily', 'Dr. Alan Foster', '2026-07-01', 30, '2026-07-31', 'adherent'),
(2, 'Metformin', '1000mg', 'Twice daily', 'Dr. Susan Reyes', '2026-05-15', 30, '2026-06-14', 'non_adherent'),
(2, 'Atorvastatin', '20mg', 'Once daily', 'Dr. Susan Reyes', '2026-07-10', 30, '2026-08-09', 'adherent'),
(3, 'Tiotropium Inhaler', '18mcg', 'Once daily', 'Dr. Alan Foster', '2026-06-25', 30, '2026-07-25', 'at_risk'),
(4, 'Multivitamin', 'N/A', 'Once daily', 'Dr. Lisa Park', '2026-07-05', 60, '2026-09-03', 'adherent'),
(5, 'Sertraline', '50mg', 'Once daily', 'Dr. Susan Reyes', '2026-06-01', 30, '2026-07-01', 'non_adherent');

-- =========================================================
-- Care Gaps
-- =========================================================
INSERT INTO care_gaps (member_id, gap_type, measure_name, due_date, status, priority) VALUES
(1, 'PCP follow-up post-discharge', 'Transitions of Care (TRC)', '2026-08-02', 'open', 'high'),
(2, 'HbA1c test overdue', 'Comprehensive Diabetes Care (CDC)', '2026-08-15', 'open', 'high'),
(2, 'Diabetic eye exam overdue', 'Comprehensive Diabetes Care (CDC)', '2026-09-01', 'open', 'medium'),
(3, 'Annual Wellness Visit overdue', 'AWV', '2026-08-30', 'open', 'medium'),
(4, 'Colon cancer screening due', 'COL', '2026-10-01', 'open', 'low'),
(5, 'Behavioral health follow-up', 'Follow-Up After ED Visit for Mental Illness (FUM)', '2026-07-24', 'open', 'high');

-- =========================================================
-- Care Plans
-- =========================================================
INSERT INTO care_plans (member_id, program_name, start_date, status, goals) VALUES
(1, 'CHF Program', '2026-07-27', 'active', 'Prevent readmission; daily weight monitoring; medication adherence'),
(2, 'Diabetes Management', '2024-01-15', 'active', 'HbA1c < 8%; medication adherence; annual eye/foot exams'),
(3, 'COPD Program', '2025-02-10', 'active', 'Reduce ER visits; inhaler technique education'),
(5, 'Behavioral Health Outreach', '2026-06-11', 'active', 'Engage member post-ED visit; connect to outpatient behavioral health');

-- =========================================================
-- Risk Scores (drives worklist prioritization)
-- =========================================================
INSERT INTO risk_scores (member_id, score_date, readmission_risk, medication_adherence_risk, overall_risk_score, risk_level, reason) VALUES
(1, '2026-07-27', 82.0, 70.0, 88.0, 'high', 'Hospitalized 5 days ago for CHF; furosemide not refilled; no PCP follow-up scheduled'),
(2, '2026-07-27', 25.0, 65.0, 60.0, 'medium', 'Metformin refill overdue; HbA1c test overdue; no recent admission'),
(3, '2026-07-27', 58.0, 40.0, 65.0, 'medium', 'ER visit 3 days ago for COPD exacerbation; inhaler refill due soon; Annual Wellness Visit overdue'),
(4, '2026-07-27', 5.0, 10.0, 15.0, 'low', 'Newly enrolled wellness member; one preventive screening due, no acute events'),
(5, '2026-07-27', 30.0, 75.0, 70.0, 'high', 'ED visit for anxiety 7 weeks ago; sertraline not refilled; no behavioral health follow-up completed');

-- =========================================================
-- Calls
-- =========================================================
INSERT INTO calls (call_id, member_id, nurse_id, scheduled_at, started_at, ended_at, call_type, call_purpose, status, duration_seconds) VALUES
(1, 1, 2, '2026-07-31 09:00:00', '2026-07-31 09:01:10', '2026-07-31 09:12:40', 'post-discharge', 'Post-discharge follow-up after CHF admission', 'completed', 690),
(2, 2, 1, '2026-07-31 10:00:00', NULL, NULL, 'med-adherence', 'Medication adherence check-in for Metformin', 'scheduled', NULL),
(3, 5, 1, '2026-07-31 11:00:00', '2026-07-31 11:02:00', '2026-07-31 11:09:45', 'chronic-disease', 'Behavioral health follow-up after ED visit', 'completed', 465);

-- =========================================================
-- Call Transcripts (mocked, for call_id = 1: Maria Lopez post-discharge call)
-- =========================================================
INSERT INTO call_transcripts (call_id, speaker, line_order, start_time_sec, end_time_sec, text, sentiment, clinical_entities) VALUES
(1, 'nurse', 1, 0.0, 8.0, 'Hi Maria, this is Marcus calling from your health plan care team, following up after your hospital stay. Do you have a few minutes?', 'neutral', ARRAY['post-discharge follow-up']),
(1, 'member', 2, 8.5, 15.0, 'Oh yes, hi. I''ve been home a few days now, still feeling a bit tired but okay.', 'neutral', ARRAY['fatigue']),
(1, 'nurse', 3, 15.5, 24.0, 'Glad to hear you''re home. Have you been able to weigh yourself each morning like the discharge instructions mentioned?', 'neutral', ARRAY['daily weight monitoring']),
(1, 'member', 4, 24.5, 34.0, 'Honestly no, I lost the little card they gave me with my target weight. And I haven''t picked up my water pill yet, the furosemide, it''s been sitting at the pharmacy.', 'negative', ARRAY['furosemide', 'medication non-adherence']),
(1, 'nurse', 5, 34.5, 45.0, 'Okay, that''s really important, let''s get that sorted today. Are you having any swelling in your legs or shortness of breath right now?', 'neutral', ARRAY['edema', 'shortness of breath']),
(1, 'member', 6, 45.5, 55.0, 'A little swelling in my ankles, yes, since yesterday.', 'negative', ARRAY['ankle edema']),
(1, 'nurse', 7, 55.5, 66.0, 'Thanks for telling me. I''m going to help you get that prescription picked up today and also get you scheduled with Dr. Foster this week.', 'neutral', ARRAY['PCP follow-up']);

-- =========================================================
-- AI Call Prep (for call_id = 1)
-- =========================================================
INSERT INTO ai_call_prep (call_id, purpose_of_call, recommended_questions, likely_concerns, potential_barriers, member_preferences_notes, care_gaps_snapshot, call_script, estimated_duration_minutes, llm_model) VALUES
(1,
 'Post-discharge follow-up 5 days after CHF inpatient admission; confirm medication pickup, daily weight monitoring, and PCP follow-up.',
 '["Have you picked up your furosemide?", "Are you weighing yourself daily?", "Any swelling in your legs or shortness of breath?", "Do you have a follow-up appointment with Dr. Foster scheduled?"]',
 '["Furosemide not yet refilled", "No PCP follow-up scheduled within 7 days of discharge", "Possible early signs of fluid retention"]',
 '["Pharmacy pickup logistics", "Possible transportation needs for PCP visit"]',
 'Prefers morning calls; English speaking.',
 '["Transitions of Care (TRC) - PCP follow-up post-discharge - due 2026-08-02"]',
 '{"greeting": "Introduce self and reason for call", "reason_for_call": "Post-discharge check-in after CHF hospitalization", "medication_questions": "Confirm furosemide and metoprolol pickup and adherence", "symptoms": "Ask about weight, swelling, shortness of breath", "appointments": "Confirm/schedule PCP follow-up within 7 days", "education": "Reinforce daily weight monitoring and low-sodium diet", "closing": "Summarize next steps and confirm callback number"}',
 10,
 'claude-sonnet'
);

-- =========================================================
-- AI Documentation (for call_id = 1, nurse-approved)
-- =========================================================
INSERT INTO ai_documentation (call_id, soap_subjective, soap_objective, soap_assessment, soap_plan, member_concerns, action_items, next_followup_date, nurse_edited, nurse_approved, approved_by, approved_at) VALUES
(1,
 'Member reports feeling tired since discharge. States furosemide has not been picked up from pharmacy. Reports new ankle swelling since yesterday. Denies chest pain.',
 'Discharged 2026-07-26 for CHF exacerbation. Discharge medications include furosemide 40mg daily and metoprolol succinate 50mg daily. No PCP follow-up currently scheduled.',
 'Member at elevated risk for CHF readmission due to unfilled diuretic prescription and new peripheral edema. Medication non-adherence risk identified.',
 'Coordinate same-day pharmacy pickup of furosemide. Schedule PCP follow-up with Dr. Foster within 7 days. Reinforce daily weight monitoring and low-sodium diet education. Re-contact member in 48 hours to confirm symptom status.',
 'Fatigue, new ankle swelling, delayed medication pickup.',
 '["Coordinate pharmacy pickup - furosemide", "Schedule PCP follow-up within 7 days", "Send daily weight log education material", "48-hour callback to reassess symptoms"]',
 '2026-08-02',
 true,
 true,
 2,
 '2026-07-31 09:20:00'
);

-- =========================================================
-- Next Best Actions
-- =========================================================
INSERT INTO next_best_actions (member_id, call_id, action_type, description, reasoning, priority, status, resolved_by, resolved_at) VALUES
(1, 1, 'Medication counseling', 'Coordinate urgent pharmacy pickup of furosemide and confirm understanding of dosing.', 'Diuretic not filled 5 days post-discharge with new peripheral edema present; high readmission risk if untreated.', 'high', 'accepted', 2, '2026-07-31 09:25:00'),
(1, 1, 'Schedule PCP visit', 'Schedule follow-up with Dr. Alan Foster within 7 days of discharge.', 'No transitions-of-care follow-up currently scheduled; care gap open.', 'high', 'accepted', 2, '2026-07-31 09:25:00'),
(1, 1, 'Home health referral', 'Consider home health nurse visit for weight/symptom monitoring.', 'Member reports difficulty tracking daily weight and new symptoms; in-home support could reduce readmission risk.', 'medium', 'pending', NULL, NULL),
(2, NULL, 'Disease management enrollment', 'Reinforce enrollment in Diabetes Management program touchpoints.', 'HbA1c test overdue and Metformin refill overdue; adherence risk trending up.', 'high', 'pending', NULL, NULL),
(3, NULL, 'Nutrition counseling', 'Refer for COPD-appropriate nutrition and breathing technique education.', 'Recent ER visit for COPD exacerbation and overdue Annual Wellness Visit.', 'medium', 'pending', NULL, NULL),
(5, 3, 'Behavioral health referral', 'Connect member to outpatient behavioral health provider following ED visit.', 'ED visit for anxiety 7 weeks ago with no completed outpatient follow-up; sertraline refill overdue.', 'high', 'accepted', 1, '2026-07-31 11:15:00');

-- =========================================================
-- Audit Log (sample entries)
-- =========================================================
INSERT INTO audit_log (entity_type, entity_id, action, performed_by, details) VALUES
('ai_documentation', 1, 'approved', 2, '{"call_id": 1, "member_id": 1, "note": "Nurse edited SOAP plan before approving"}'),
('next_best_actions', 1, 'accepted', 2, '{"action_type": "Medication counseling", "member_id": 1}'),
('next_best_actions', 2, 'accepted', 2, '{"action_type": "Schedule PCP visit", "member_id": 1}'),
('next_best_actions', 6, 'accepted', 1, '{"action_type": "Behavioral health referral", "member_id": 5}');

-- =========================================================
-- Reset sequences after explicit ID inserts
-- =========================================================
SELECT setval('members_member_id_seq', (SELECT MAX(member_id) FROM members));
SELECT setval('nurses_nurse_id_seq', (SELECT MAX(nurse_id) FROM nurses));
SELECT setval('calls_call_id_seq', (SELECT MAX(call_id) FROM calls));
