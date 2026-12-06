import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import InvoiceBadge from "../components/InvoiceBadge";
import { listInvoices } from "../services/api";
import { money } from "../utils";

export default function Invoices() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");

  useEffect(() => {
    listInvoices().then(setRows).catch((e) => setError(e.detail || e.message)).finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => rows.filter((r) => !filter || r.status === filter), [rows, filter]);
  const sum = (st) => rows.filter((r) => r.status === st).reduce((s, r) => s + Number(r.total), 0);

  return (
    <div className="container py-4">
      <h2 className="mb-3">Invoices</h2>
      <div className="row g-3 mb-4">
        {[["Outstanding (issued)", sum("ISSUED")], ["Collected (paid)", sum("PAID")]].map(([l, v]) => (
          <div className="col-md-3" key={l}><div className="card stat-card shadow-sm"><div className="card-body">
            <div className="text-muted small">{l}</div><div className="fs-4 fw-bold">{money(v)}</div>
          </div></div></div>
        ))}
        <div className="col-md-3 ms-md-auto">
          <select className="form-select" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All statuses</option>
            {["DRAFT", "ISSUED", "PAID", "VOID"].map((s) => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>)}
          </select>
        </div>
      </div>
      {error && <div className="alert alert-danger">{error}</div>}
      {loading && <div className="spinner-border text-warning" />}
      {!loading && visible.length === 0 && !error && <div className="alert alert-info">No invoices to show. Create one from a request's detail page.</div>}
      {visible.length > 0 && (
        <div className="table-responsive card shadow-sm">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-dark"><tr><th>Number</th><th>Customer</th><th>Vehicle</th><th>Total</th><th>Status</th><th /></tr></thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id}>
                  <td>{r.number}</td><td>{r.customer_name}</td><td>{r.vehicle_registration}</td>
                  <td>{money(r.total)}</td><td><InvoiceBadge status={r.status} /></td>
                  <td className="text-end"><Link className="btn btn-outline-dark btn-sm" to={`/invoices/${r.id}`}>View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
