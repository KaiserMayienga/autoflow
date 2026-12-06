import { useCallback, useEffect, useState } from "react";
import { createTechnician, listTechnicians, updateTechnician } from "../services/api";

const EMPTY = { full_name: "", phone: "", specialty: "" };

export default function Technicians() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    try { setRows(await listTechnicians()); setError(""); }
    catch (e) { setError(e.detail || e.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    try { await createTechnician(form); setForm(EMPTY); await load(); }
    catch (err) { setError(err.detail || err.message); }
  }

  async function toggle(t) {
    setError("");
    try {
      const updated = await updateTechnician(t.id, { is_active: !t.is_active });
      setRows((rs) => rs.map((r) => (r.id === t.id ? updated : r)));
    } catch (err) { setError(err.detail || err.message); }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="container py-4">
      <h2 className="mb-3">Technicians</h2>
      <form onSubmit={submit} className="card card-body shadow-sm mb-4">
        <div className="row g-2">
          <div className="col-md-4"><input className="form-control" placeholder="Full name" required value={form.full_name} onChange={set("full_name")} /></div>
          <div className="col-md-3"><input className="form-control" placeholder="Phone" required value={form.phone} onChange={set("phone")} /></div>
          <div className="col-md-3"><input className="form-control" placeholder="Specialty (e.g. Engines)" value={form.specialty} onChange={set("specialty")} /></div>
          <div className="col-md-2 d-grid"><button className="btn btn-warning fw-semibold">Add technician</button></div>
        </div>
      </form>
      {error && <div className="alert alert-danger">{error}</div>}
      {loading && <div className="spinner-border text-warning" />}
      {!loading && rows.length === 0 && !error && <div className="alert alert-info">No technicians yet.</div>}
      {rows.length > 0 && (
        <div className="table-responsive card shadow-sm">
          <table className="table align-middle mb-0">
            <thead className="table-dark"><tr><th>Name</th><th>Phone</th><th>Specialty</th><th>Active jobs</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td>{t.full_name}</td><td>{t.phone}</td><td>{t.specialty || "-"}</td><td>{t.active_jobs}</td>
                  <td><span className={`badge bg-${t.is_active ? "success" : "secondary"}`}>{t.is_active ? "Active" : "Inactive"}</span></td>
                  <td className="text-end"><button className="btn btn-outline-dark btn-sm" onClick={() => toggle(t)}>{t.is_active ? "Deactivate" : "Activate"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
