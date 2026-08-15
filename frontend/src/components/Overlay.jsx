import { useEffect, useState } from "react";

/**
 * Fixed-position right-side slide-in panel over a semi-transparent backdrop.
 * Closes on backdrop click or the explicit close (x) button.
 */
export default function Overlay({ open, onClose, title, children }) {
  const [rendered, setRendered] = useState(open);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      setRendered(true);
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
    const t = setTimeout(() => setRendered(false), 220);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!rendered) return null;

  return (
    <div className="overlay-root" role="presentation">
      <div className="overlay-backdrop" style={{ opacity: visible ? 1 : 0 }} onClick={onClose} />
      <div
        className="overlay-panel"
        style={{ transform: visible ? "translateX(0)" : "translateX(100%)" }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="overlay-panel-header">
          <span className="overlay-panel-title">{title}</span>
          <button type="button" className="overlay-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="overlay-panel-body">{children}</div>
      </div>
    </div>
  );
}
