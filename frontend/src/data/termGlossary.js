// Static clinical-term glossary for the "Live term assist" panel in Call Prep.
// No backend/LLM call — plain lookup keyed off the member's actual conditions
// (matched by ICD-10 prefix, with a description fallback for hand-entered data).
// Covers the chronic conditions present in this POC's seed data
// (see seed_data.sql: CHF, COPD, Type 2 Diabetes).

const ENTRIES = [
  {
    key: "chf",
    label: "Congestive Heart Failure (CHF)",
    match(condition) {
      const code = (condition.icd_code || "").toUpperCase();
      const desc = (condition.description || "").toLowerCase();
      return code.startsWith("I50") || desc.includes("heart failure");
    },
    synonyms: ["heart failure", "chf", "congestive heart failure", "fluid retention", "ejection fraction"],
    shorthand:
      "Impaired ventricular filling or ejection. Watch daily weight (a gain of 2-3+ lb in a day is a red flag), sodium restriction, and diuretic + beta-blocker adherence.",
    suggestedQuestions: [
      "What has your daily weight trend been since discharge?",
      "Any new or worsening swelling in your legs or ankles?",
      "Are you following a low-sodium diet?",
    ],
  },
  {
    key: "copd",
    label: "Chronic Obstructive Pulmonary Disease (COPD)",
    match(condition) {
      const code = (condition.icd_code || "").toUpperCase();
      const desc = (condition.description || "").toLowerCase();
      return code.startsWith("J44") || desc.includes("chronic obstructive pulmonary");
    },
    synonyms: ["copd", "chronic obstructive pulmonary", "emphysema", "chronic bronchitis", "inhaler"],
    shorthand:
      "Progressive, largely irreversible airflow limitation. Watch for increased sputum volume/color and worsening shortness of breath (exacerbation red flags), and confirm inhaler technique.",
    suggestedQuestions: [
      "Any increase in shortness of breath, wheezing, or sputum color/volume?",
      "Are you using your inhaler(s) as prescribed, and does your technique feel right?",
    ],
  },
  {
    key: "diabetes",
    label: "Type 2 Diabetes Mellitus",
    match(condition) {
      const code = (condition.icd_code || "").toUpperCase();
      const desc = (condition.description || "").toLowerCase();
      return code.startsWith("E11") || desc.includes("type 2 diabetes");
    },
    synonyms: ["diabetes", "type 2 diabetes", "blood sugar", "hba1c", "hypoglycemia", "hyperglycemia"],
    shorthand:
      "Insulin resistance with relative insulin deficiency. Watch HbA1c control, symptoms of hypo/hyperglycemia, and adherence to annual eye/foot exams.",
    suggestedQuestions: [
      "Have you had any blood sugar readings outside your target range recently?",
      "When was your last HbA1c test, and your last eye or foot exam?",
    ],
  },
];

// Deterministic keyword scan of free-typed text (e.g. live call notes), same
// approach as backend/crisis_detection.py's deterministic phrase screening —
// no LLM call, no network round-trip, so it can run on every keystroke.
export function findGlossaryMatchesInText(text) {
  const lower = (text || "").toLowerCase();
  if (!lower.trim()) return [];
  const matched = [];
  for (const entry of ENTRIES) {
    const hit = (entry.synonyms || []).find((s) => lower.includes(s));
    if (hit) matched.push({ ...entry, matchedPhrase: hit });
  }
  return matched;
}

export function getGlossaryEntriesForConditions(conditions = []) {
  const matched = [];
  const seen = new Set();
  for (const condition of conditions) {
    for (const entry of ENTRIES) {
      if (seen.has(entry.key)) continue;
      if (entry.match(condition)) {
        matched.push(entry);
        seen.add(entry.key);
      }
    }
  }
  return matched;
}

export default ENTRIES;
