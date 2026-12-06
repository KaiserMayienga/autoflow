import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getServices } from "../services/api";

export default function Services() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getServices().then(setServices).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, []);

  return (
    <div className="container py-5">
      <h2 className="mb-4">Our services</h2>
      {loading && <div className="spinner-border text-warning" />}
      {error && <div className="alert alert-danger">{error}</div>}
      <div className="row g-4">
        {services.map((s) => (
          <div className="col-md-4" key={s.name}>
            <div className="card h-100 shadow-sm">
              <div className="card-body">
                <h5 className="card-title">{s.name}</h5>
                <p className="card-text text-muted">{s.description}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
      {!loading && !error && <Link to="/request" className="btn btn-dark mt-4">Request a service</Link>}
    </div>
  );
}
