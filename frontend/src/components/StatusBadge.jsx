export const STATUSES = [
  { value: "NEW", label: "New", color: "primary" },
  { value: "IN_PROGRESS", label: "In Progress", color: "warning text-dark" },
  { value: "COMPLETED", label: "Completed", color: "success" },
  { value: "CANCELLED", label: "Cancelled", color: "secondary" },
];

export default function StatusBadge({ status }) {
  const s = STATUSES.find((x) => x.value === status);
  return <span className={`badge bg-${s ? s.color : "light text-dark"}`}>{s ? s.label : status}</span>;
}
