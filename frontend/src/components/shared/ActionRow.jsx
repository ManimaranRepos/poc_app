export default function ActionRow({ title, subtitle, badge, onClick }) {
  return (
    <div className="action-row" onClick={onClick} style={onClick ? { cursor: "pointer" } : undefined}>
      <div>
        <strong>{title}</strong>
        {subtitle ? <div className="muted">{subtitle}</div> : null}
      </div>
      {badge}
    </div>
  );
}
