const COLORS = { DRAFT: "secondary", ISSUED: "primary", PAID: "success", VOID: "dark" };
const LABELS = { DRAFT: "Draft", ISSUED: "Issued", PAID: "Paid", VOID: "Void" };

export default function InvoiceBadge({ status }) {
  return <span className={`badge bg-${COLORS[status] || "light text-dark"}`}>{LABELS[status] || status}</span>;
}
