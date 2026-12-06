import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { createRequest, getServices } from "../services/api";

const EMPTY = {
  full_name: "", email: "", phone: "", registration: "", make: "", model: "",
  year: "", service_type: "", description: "", appointment_date: "",
};
const today = () => new Date().toISOString().slice(0, 10);

function validate(f) {
  const e = {};
  if (!f.full_name.trim()) e.full_name = "Name is required.";
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = "Enter a valid email address.";
  if (!f.phone.trim()) e.phone = "Phone number is required.";
  if (!f.registration.trim()) e.registration = "Registration is required.";
  if (!f.make.trim()) e.make = "Make is required.";
  if (!f.model.trim()) e.model = "Model is required.";
  const y = Number(f.year);
  if (!Number.isInteger(y) || y < 1950 || y > new Date().getFullYear() + 1)
    e.year = "Enter a realistic year (1950 or later).";
  if (!f.service_type) e.service_type = "Select a service.";
  if (!f.description.trim()) e.description = "Describe the work needed.";
  if (!f.appointment_date || f.appointment_date < today()) e.appointment_date = "Choose today or a future date.";
  return e;
}

// Flatten DRF errors ({customer:{email:[..]}, year:[..]}) into {email:"..", year:".."}
function serverErrors(data) {
  const out = {};
  if (!data || typeof data !== "object") return out;
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === "object" && !Array.isArray(v))
      Object.entries(v).forEach(([k2, v2]) => (out[k2] = [].concat(v2).join(" ")));
    else out[k] = [].concat(v).join(" ");
  }
  return out;
}

export default function RequestForm() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [services, setServices] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [created, setCreated] = useState(null);

  useEffect(() => {
    getServices().then(setServices).catch((e) => setFormError(e.message));
  }, []);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setFormError("");
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    setSubmitting(true);
    try {
      const result = await createRequest({
        customer: { full_name: form.full_name.trim(), email: form.email.trim(), phone: form.phone.trim() },
        vehicle: {
          registration: form.registration.trim(), make: form.make.trim(),
          model: form.model.trim(), year: Number(form.year),
        },
        service_type: form.service_type,
        description: form.description.trim(),
        appointment_date: form.appointment_date,
      });
      setCreated(result); // success only after backend confirmation
      setForm(EMPTY);
    } catch (err) {
      setFormError(err.message);
      setErrors(serverErrors(err.data));
    } finally {
      setSubmitting(false);
    }
  }

  const field = (name, label, { col = "col-md-6", ...props } = {}) => (
    <div className={col}>
      <label htmlFor={name} className="form-label">{label}</label>
      <input id={name} name={name} value={form[name]} onChange={change}
        className={"form-control" + (errors[name] ? " is-invalid" : "")} {...props} />
      {errors[name] && <div className="invalid-feedback">{errors[name]}</div>}
    </div>
  );

  if (created)
    return (
      <div className="card shadow-sm border-success">
        <div className="card-body text-center py-5">
          <h4 className="text-success">Request submitted</h4>
          <p className="mb-1">
            Your service request <strong>#{created.id}</strong> for {created.vehicle.registration} has been received.
          </p>
          <p className="text-muted">Appointment: {created.appointment_date} &middot; Status: {created.status_display}</p>
          <button className="btn btn-dark me-2" onClick={() => setCreated(null)}>Submit another</button>
          <Link className="btn btn-outline-dark" to="/dashboard">View dashboard</Link>
        </div>
      </div>
    );

  return (
    <form onSubmit={submit} noValidate className="card shadow-sm">
      <div className="card-body p-4">
        {formError && <div className="alert alert-danger">{formError}</div>}
        <h5 className="mb-3">Your details</h5>
        <div className="row g-3 mb-4">
          {field("full_name", "Full name", { col: "col-12" })}
          {field("email", "Email", { type: "email" })}
          {field("phone", "Phone", { type: "tel", placeholder: "+254..." })}
        </div>
        <h5 className="mb-3">Vehicle</h5>
        <div className="row g-3 mb-4">
          {field("registration", "Registration", { col: "col-md-3", placeholder: "KDA 123A" })}
          {field("make", "Make", { col: "col-md-3" })}
          {field("model", "Model", { col: "col-md-3" })}
          {field("year", "Year", { col: "col-md-3", type: "number" })}
        </div>
        <h5 className="mb-3">Service</h5>
        <div className="row g-3">
          <div className="col-md-6">
            <label htmlFor="service_type" className="form-label">Service type</label>
            <select id="service_type" name="service_type" value={form.service_type} onChange={change}
              className={"form-select" + (errors.service_type ? " is-invalid" : "")}>
              <option value="">Select a service...</option>
              {services.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
            </select>
            {errors.service_type && <div className="invalid-feedback">{errors.service_type}</div>}
          </div>
          {field("appointment_date", "Preferred appointment date", { type: "date", min: today() })}
          <div className="col-12">
            <label htmlFor="description" className="form-label">Description</label>
            <textarea id="description" name="description" rows="3" value={form.description} onChange={change}
              className={"form-control" + (errors.description ? " is-invalid" : "")} />
            {errors.description && <div className="invalid-feedback">{errors.description}</div>}
          </div>
        </div>
        <button className="btn btn-warning btn-lg mt-4 fw-semibold" disabled={submitting}>
          {submitting ? "Submitting..." : "Submit request"}
        </button>
      </div>
    </form>
  );
}
