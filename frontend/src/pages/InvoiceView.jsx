import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import InvoiceBadge from "../components/InvoiceBadge";
import { getInvoice, updateInvoice } from "../services/api";
import { money } from "../utils";

export default function InvoiceView() {
  const { id } = useParams();
  const [inv, setInv] = useState(null);
  const [error, setError] = useState("");
  const [labour, setLabour] = useState("0");

  useEffect(() => {
    getInvoice(id).then((d) => { setInv(d); setLabour(d.labour_charge); }).catch((e) => setError(e.detail || e.message));
  }, [id]);

  async function act(body) {
    setError("");
    try { const d = await updateInvoice(id, body); setInv(d); setLabour(d.labour_charge); }
    catch (e) { setError(e.detail || e.message); }
  }

  if (!inv) return <div className="container py-5">{error ? <div className="alert alert-danger">{error}</div> : <div className="spinner-border text-warning" />}</div>;

  return (
    <div className="container py-4" style={{ maxWidth: 820 }}>
      <div className="d-print-none d-flex flex-wrap gap-2 mb-3 align-items-center">
        <Link to="/invoices">&larr; All invoices</Link>
        <div className="ms-auto d-flex gap-2">
          {inv.status === "DRAFT" && <button className="btn btn-primary" onClick={() => act({ status: "ISSUED" })}>Issue invoice</button>}
          {inv.status === "ISSUED" && <button className="btn btn-success" onClick={() => act({ status: "PAID" })}>Mark as paid</button>}
          {["DRAFT", "ISSUED"].includes(inv.status) && <button className="btn btn-outline-danger" onClick={() => act({ status: "VOID" })}>Void</button>}
          <button className="btn btn-outline-dark" onClick={() => window.print()}>Print</button>
        </div>
      </div>
      {error && <div className="alert alert-danger d-print-none">{error}</div>}

      <div className="card shadow-sm"><div className="card-body p-4">
        <div className="d-flex justify-content-between mb-4">
          <div><h3 className="mb-0">Auto<span style={{ color: "#f59e0b" }}>Flow</span></h3><div className="text-muted small">Workshop invoice</div></div>
          <div className="text-end"><h4 className="mb-1">{inv.number}</h4><InvoiceBadge status={inv.status} />
            {inv.issued_at && <div className="small text-muted mt-1">Issued {new Date(inv.issued_at).toLocaleDateString()}</div>}</div>
        </div>
        <p className="mb-4"><strong>Billed to:</strong> {inv.customer_name}<br /><strong>Vehicle:</strong> {inv.vehicle_registration}</p>
        <table className="table">
          <thead><tr><th>Item</th><th className="text-end">Qty</th><th className="text-end">Unit price</th><th className="text-end">Amount</th></tr></thead>
          <tbody>
            {inv.parts.map((p) => (
              <tr key={p.id}><td>{p.item_name}</td><td className="text-end">{p.quantity}</td><td className="text-end">{money(p.unit_price)}</td><td className="text-end">{money(p.line_total)}</td></tr>
            ))}
            <tr><td colSpan="3">Labour</td><td className="text-end">{money(inv.labour_charge)}</td></tr>
          </tbody>
          <tfoot>
            <tr><td colSpan="3" className="text-end">Subtotal</td><td className="text-end">{money(inv.subtotal)}</td></tr>
            <tr><td colSpan="3" className="text-end">VAT ({Number(inv.tax_rate)}%)</td><td className="text-end">{money(inv.tax_amount)}</td></tr>
            <tr className="fw-bold fs-5"><td colSpan="3" className="text-end">Total</td><td className="text-end">{money(inv.total)}</td></tr>
          </tfoot>
        </table>
        {inv.status === "DRAFT" && (
          <div className="d-print-none row g-2 align-items-end border-top pt-3">
            <div className="col-md-4"><label className="form-label small mb-1">Labour charge (KES)</label>
              <input className="form-control" type="number" min="0" step="0.01" value={labour} onChange={(e) => setLabour(e.target.value)} /></div>
            <div className="col-md-3 d-grid"><button className="btn btn-outline-dark" onClick={() => act({ labour_charge: labour || "0" })}>Update labour</button></div>
          </div>
        )}
      </div></div>
    </div>
  );
}
