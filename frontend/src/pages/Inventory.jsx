import { useCallback, useEffect, useMemo, useState } from "react";
import { createItem, listInventory, updateItem } from "../services/api";
import { money } from "../utils";

const EMPTY = { sku: "", name: "", category: "", quantity: "0", reorder_level: "5", unit_price: "" };

export default function Inventory() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [adjust, setAdjust] = useState({});

  const load = useCallback(async () => {
    try { setRows(await listInventory()); setError(""); }
    catch (e) { setError(e.detail || e.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const lowCount = rows.filter((r) => r.low_stock).length;
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => (!lowOnly || r.low_stock) &&
      (!q || r.name.toLowerCase().includes(q) || r.sku.toLowerCase().includes(q)));
  }, [rows, search, lowOnly]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      await createItem({ ...form, quantity: Number(form.quantity), reorder_level: Number(form.reorder_level) });
      setForm(EMPTY);
      await load();
    } catch (err) { setError(err.detail || err.message); }
  }

  async function applyAdjust(item) {
    const n = Number(adjust[item.id]);
    if (!Number.isInteger(n) || n === 0) return;
    setError("");
    try {
      const updated = await updateItem(item.id, { quantity: item.quantity + n });
      setRows((rs) => rs.map((r) => (r.id === item.id ? updated : r)));
      setAdjust({ ...adjust, [item.id]: "" });
    } catch (err) { setError(err.detail || err.message); }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="container py-4">
      <h2 className="mb-3">Inventory</h2>
      {lowCount > 0 && <div className="alert alert-warning">{lowCount} item(s) at or below reorder level.</div>}
      <form onSubmit={submit} className="card card-body shadow-sm mb-4">
        <div className="row g-2">
          <div className="col-md-2"><input className="form-control" placeholder="SKU" required value={form.sku} onChange={set("sku")} /></div>
          <div className="col-md-3"><input className="form-control" placeholder="Name" required value={form.name} onChange={set("name")} /></div>
          <div className="col-md-2"><input className="form-control" placeholder="Category" value={form.category} onChange={set("category")} /></div>
          <div className="col-md-1"><input className="form-control" type="number" min="0" title="Quantity" required value={form.quantity} onChange={set("quantity")} /></div>
          <div className="col-md-1"><input className="form-control" type="number" min="0" title="Reorder level" required value={form.reorder_level} onChange={set("reorder_level")} /></div>
          <div className="col-md-2"><input className="form-control" type="number" min="0" step="0.01" placeholder="Unit price" required value={form.unit_price} onChange={set("unit_price")} /></div>
          <div className="col-md-1 d-grid"><button className="btn btn-warning fw-semibold">Add</button></div>
        </div>
        <div className="form-text">Fields: SKU, name, category, quantity, reorder level, unit price (KES).</div>
      </form>

      <div className="row g-2 mb-3">
        <div className="col-md-6"><input className="form-control" placeholder="Search by name or SKU" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="col-md-3 d-flex align-items-center">
          <div className="form-check"><input id="low" type="checkbox" className="form-check-input" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
            <label htmlFor="low" className="form-check-label">Low stock only</label></div>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {loading && <div className="spinner-border text-warning" />}
      {!loading && visible.length === 0 && !error && <div className="alert alert-info">No inventory items to show.</div>}
      {visible.length > 0 && (
        <div className="table-responsive card shadow-sm">
          <table className="table align-middle mb-0">
            <thead className="table-dark"><tr><th>SKU</th><th>Name</th><th>Category</th><th>In stock</th><th>Reorder at</th><th>Unit price</th><th>Adjust stock</th></tr></thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id}>
                  <td>{r.sku}</td><td>{r.name}</td><td>{r.category || "-"}</td>
                  <td>{r.quantity} {r.low_stock && <span className="badge bg-danger ms-1">Low</span>}</td>
                  <td>{r.reorder_level}</td><td>{money(r.unit_price)}</td>
                  <td style={{ minWidth: 170 }}>
                    <div className="input-group input-group-sm">
                      <input className="form-control" type="number" placeholder="+/- qty" value={adjust[r.id] ?? ""}
                        onChange={(e) => setAdjust({ ...adjust, [r.id]: e.target.value })} />
                      <button className="btn btn-outline-dark" onClick={() => applyAdjust(r)}>Apply</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
