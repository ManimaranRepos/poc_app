import { useState, useEffect } from "react";
import { findGlossaryMatchesInText } from "../data/termGlossary.js";

/**
 * "Live" term assist: a free-text notes field the nurse types/pastes into
 * during the call. Debounce-scanned on every change against the same
 * deterministic glossary synonym list (no LLM, no network call — same
 * approach as backend/crisis_detection.py's phrase screening), so matching
 * clinical terms surface automatically as they're typed, no manual toggle.
 */
export default function LiveCallNotes({ onCopyToTranscript }) {
  const [notes, setNotes] = useState("");
  const [matches, setMatches] = useState([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMatches(findGlossaryMatchesInText(notes)), 400);
    return () => clearTimeout(t);
  }, [notes]);

  function copyToTranscript() {
    onCopyToTranscript(notes);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="term-assist-card">
      <h3 className="section-label">◇ Live call notes</h3>
      <textarea
        rows={3}
        placeholder="Type or paste notes as the call happens — clinical terms are detected automatically below."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      {notes.trim() ? (
        <button type="button" className="secondary" onClick={copyToTranscript} style={{ marginBottom: 10 }}>
          {copied ? "✓ Copied to Documentation" : "→ Copy to Documentation transcript"}
        </button>
      ) : null}
      {matches.map((entry) => (
        <div className="card card--ai" key={entry.key} style={{ marginTop: 8 }}>
          <div className="term-title">◇ Live term assist — member says "{entry.matchedPhrase}"</div>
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
  );
}
