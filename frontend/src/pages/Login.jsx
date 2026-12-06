import { useState } from "react";
import { login } from "../services/api";

export default function Login({ onSuccess }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(password);
      onSuccess();
    } catch (err) {
      setError(err.detail || err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hero min-vh-100 d-flex align-items-center">
      <div className="container" style={{ maxWidth: 420 }}>
        <form onSubmit={submit} className="card card-body text-dark p-4 shadow">
          <h3 className="mb-1">Auto<span style={{ color: "#f59e0b" }}>Flow</span></h3>
          <p className="text-muted">Enter the access password to continue.</p>
          {error && <div className="alert alert-danger">{error}</div>}
          <input type="password" className="form-control mb-3" placeholder="Access password" autoFocus required
            value={password} onChange={(e) => setPassword(e.target.value)} />
          <button className="btn btn-warning fw-semibold" disabled={busy}>{busy ? "Checking..." : "Enter"}</button>
        </form>
      </div>
    </div>
  );
}
