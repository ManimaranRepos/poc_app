export default function RiskBadge({ level, score }) {
  const safeLevel = level || "medium";
  return (
    <span className={`badge ${safeLevel}`}>
      {score != null ? score : safeLevel.toUpperCase()}
    </span>
  );
}
