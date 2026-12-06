import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import StatusBadge, { STATUSES } from "../components/StatusBadge";
import { listRequests, updateRequestStatus } from "../services/api";

export default function Dashboard() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [savingId, setSavingId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRows(await listRequests());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const count = (s) => rows.filter((r) => r.status === s).length;
  const stats = [
    ["Total requests", rows.length],
    ["New", count("NEW")],
    ["In progress", count("IN_PROGRESS")],
    ["Completed", count("COMPLETED")],
  ];

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/\s+/g, "");
    return rows.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (!q) return true;
      return [r.customer.full_name, r.customer.phone, r.vehicle.registration]
        .some((v) => v.toLowerCase().replace(/\s+/g, "").includes(q));
    });
  }, [rows, search, statusFilter]);

  async function changeStatus(id, status) {
    setActionError("");
    setSavingId(id);
    try {
      const updated = await updateRequestStatus(id, status);
      setRows((rs) => rs.map((r) => (r.id === id ? updated : r)));
    } catch (e) {
      setActionError(`Could not update request #${id}: ${e.message}`);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="mb-0">Workshop dashboard</h2>
        <button className="btn btn-outline-dark btn-sm" onClick={load} disabled={loading}>Refresh</button>
      </div>

      <div className="row g-3 mb-4">
        {stats.map(([label, n]) => (
          <div className="col-6 col-md-3" key={label}>
            <div className="card stat-card shadow-sm"><div className="card-body">
              <div className="text-muted small">{label}</div>
              <div className="fs-2 fw-bold">{n}</div>
            </div></div>
          </div>
        ))}
      </div>

      <div className="row g-2 mb-3">
        <div className="col-md-6">
          <input className="form-control" placeholder="Search by customer, phone or registration"
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="col-md-3">
          <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {actionError && <div className="alert alert-warning">{actionError}</div>}
      {loading && <div className="spinner-border text-warning" />}
      {!loading && !error && rows.length === 0 && <div className="alert alert-info">No service requests yet.</div>}
      {!loading && !error && rows.length > 0 && visible.length === 0 &&
        <div className="alert alert-info">No requests match your search or filter.</div>}

      {!loading && visible.length > 0 && (
        <div className="table-responsive card shadow-sm">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-dark">
              <tr>
                <th>ID</th><th>Customer</th><th>Phone</th><th>Vehicle</th><th>Reg.</th>
                <th>Service</th><th>Appointment</th><th>Technician</th><th>Status</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id}>
                  <td><Link to={`/requests/${r.id}`}>#{r.id}</Link></td>
                  <td>{r.customer.full_name}<div className="small text-muted">{r.customer.email}</div></td>
                  <td>{r.customer.phone}</td>
                  <td>{r.vehicle.make} {r.vehicle.model} <span className="text-muted">({r.vehicle.year})</span></td>
                  <td>{r.vehicle.registration}</td>
                  <td>{r.service_type}
                    {r.needs_technician_check && <span className="badge bg-danger ms-1">Safety check</span>}
                    {r.source === "WEBSITE" && <span className="badge bg-info text-dark ms-1">Web</span>}
                    <div className="small text-muted">{r.description}</div></td>
                  <td>{r.appointment_date}</td>
                  <td>{r.technician_name || <span className="text-muted">Unassigned</span>}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>
                    <select className="form-select form-select-sm" value={r.status}
                      disabled={savingId === r.id} onChange={(e) => changeStatus(r.id, e.target.value)}>
                      {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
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
