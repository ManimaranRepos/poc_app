import { useState } from "react";
import { getGlossaryEntriesForConditions } from "../data/termGlossary.js";

/**
 * "Live term assist" — a static glossary lookup (no backend/LLM call) that
 * surfaces a plain-language explainer + suggested questions for whichever of
 * the member's actual conditions we have a glossary entry for.
 */
export default function TermAssistPanel({ conditions }) {
  const [open, setOpen] = useState(false);
  const entries = getGlossaryEntriesForConditions(conditions || []);

  if (!entries.length) return null;

  const triggerLabel =
    entries.length === 1
      ? `◇ Live term assist — ${entries[0].label}`
      : `◇ Live term assist — ${entries.length} clinical terms`;

  return (
    <div className="term-assist-card">
      <button
        type="button"
        className="term-assist-trigger"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        {triggerLabel}
      </button>
      {open && (
        <div className="term-assist-panel open">
          {entries.map((entry) => (
            <div className="card card--ai" key={entry.key} style={{ marginTop: 8 }}>
              <div className="term-title">{entry.label}</div>
              <div className="term-shorthand">{entry.shorthand}</div>
              {entry.suggestedQuestions && entry.suggestedQuestions.length ? (
                <ul className="qa-list">
                  {entry.suggestedQuestions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
