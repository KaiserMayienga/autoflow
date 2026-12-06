import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { STATUSES } from "../components/StatusBadge";
import {
  addPart, createInvoice, getRequest, listInventory, listParts, listTechnicians,
  removePart, updateRequest,
} from "../services/api";
import { money } from "../utils";

export default function RequestDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const [req, setReq] = useState(null);
  const [parts, setParts] = useState([]);
  const [items, setItems] = useState([]);
  const [techs, setTechs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [part, setPart] = useState({ item: "", quantity: "1" });
  const [labour, setLabour] = useState("0");

  const load = useCallback(async () => {
    try {
      const [r, p, i, t] = await Promise.all([getRequest(id), listParts(id), listInventory(), listTechnicians()]);
      setReq(r); setParts(p); setItems(i); setTechs(t.filter((x) => x.is_active));
    } catch (e) { setError(e.detail || e.message); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  async function run(fn) {
    setError("");
    try { await fn(); await load(); } catch (e) { setError(e.detail || e.message); }
  }

  async function raiseInvoice() {
    setError("");
    try {
      const inv = await createInvoice({ service_request: Number(id), labour_charge: labour || "0" });
      nav(`/invoices/${inv.id}`);
    } catch (e) { setError(e.detail || e.message); }
  }

  if (loading) return <div className="container py-5"><div className="spinner-border text-warning" /></div>;
  if (!req) return <div className="container py-5"><div className="alert alert-danger">{error || "Request not found."}</div></div>;

  const partsTotal = parts.reduce((s, p) => s + Number(p.line_total), 0);

  return (
    <div className="container py-4">
      <Link to="/dashboard" className="small">&larr; Back to dashboard</Link>
      <h2 className="my-3">Request #{req.id} <small className="text-muted fs-5">{req.service_type}</small></h2>
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-4 mb-4">
        <div className="col-md-6">
          <div className="card shadow-sm h-100"><div className="card-body">
            <h5>Customer and vehicle</h5>
            <p className="mb-1"><strong>{req.customer.full_name}</strong> &middot; {req.customer.phone}</p>
            <p className="mb-1 text-muted">{req.customer.email}</p>
            <p className="mb-1">{req.vehicle.make} {req.vehicle.model} ({req.vehicle.year}) &middot; {req.vehicle.registration}</p>
            <p className="mb-1">Appointment: {req.appointment_date}</p>
            <p className="mb-0 text-muted">{req.description}</p>
          </div></div>
        </div>
        <div className="col-md-6">
          <div className="card shadow-sm h-100"><div className="card-body">
            <h5>Assignment</h5>
            <label className="form-label small mb-1">Status</label>
            <select className="form-select mb-3" value={req.status} onChange={(e) => run(() => updateRequest(id, { status: e.target.value }))}>
              {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <label className="form-label small mb-1">Technician</label>
            <select className="form-select" value={req.technician ?? ""}
              onChange={(e) => run(() => updateRequest(id, { technician: e.target.value ? Number(e.target.value) : null }))}>
              <option value="">Unassigned</option>
              {techs.map((t) => <option key={t.id} value={t.id}>{t.full_name}{t.specialty ? ` (${t.specialty})` : ""}</option>)}
            </select>
          </div></div>
        </div>
      </div>

      <div className="card shadow-sm mb-4"><div className="card-body">
        <h5>Parts used</h5>
        {parts.length === 0 ? <p className="text-muted">No parts recorded yet.</p> : (
          <div className="table-responsive">
            <table className="table align-middle">
              <thead><tr><th>Part</th><th>Qty</th><th>Unit price</th><th>Total</th><th /></tr></thead>
              <tbody>
                {parts.map((p) => (
                  <tr key={p.id}>
                    <td>{p.item_name}</td><td>{p.quantity}</td><td>{money(p.unit_price)}</td><td>{money(p.line_total)}</td>
                    <td className="text-end"><button className="btn btn-outline-danger btn-sm" onClick={() => run(() => removePart(p.id))}>Remove</button></td>
                  </tr>
                ))}
                <tr className="fw-semibold"><td colSpan="3" className="text-end">Parts total</td><td colSpan="2">{money(partsTotal)}</td></tr>
              </tbody>
            </table>
          </div>
        )}
        <form className="row g-2" onSubmit={(e) => { e.preventDefault(); run(async () => {
          await addPart({ service_request: Number(id), item: Number(part.item), quantity: Number(part.quantity) });
          setPart({ item: "", quantity: "1" });
        }); }}>
          <div className="col-md-6">
            <select className="form-select" required value={part.item} onChange={(e) => setPart({ ...part, item: e.target.value })}>
              <option value="">Select a part...</option>
              {items.map((i) => <option key={i.id} value={i.id} disabled={i.quantity === 0}>{i.name} - {i.quantity} in stock ({money(i.unit_price)})</option>)}
            </select>
          </div>
          <div className="col-md-2"><input className="form-control" type="number" min="1" required value={part.quantity} onChange={(e) => setPart({ ...part, quantity: e.target.value })} /></div>
          <div className="col-md-2 d-grid"><button className="btn btn-dark">Add part</button></div>
        </form>
      </div></div>

      <div className="card shadow-sm"><div className="card-body">
        <h5>Invoice</h5>
        {req.invoice_id ? (
          <Link to={`/invoices/${req.invoice_id}`} className="btn btn-outline-dark">Open invoice</Link>
        ) : (
          <div className="row g-2 align-items-end">
            <div className="col-md-4">
              <label className="form-label small mb-1">Labour charge (KES)</label>
              <input className="form-control" type="number" min="0" step="0.01" value={labour} onChange={(e) => setLabour(e.target.value)} />
            </div>
            <div className="col-md-3 d-grid"><button className="btn btn-warning fw-semibold" onClick={raiseInvoice}>Create invoice</button></div>
          </div>
        )}
      </div></div>
    </div>
  );
}
