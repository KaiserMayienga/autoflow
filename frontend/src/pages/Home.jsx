import { Link } from "react-router-dom";

const steps = [
  ["Tell us about you and your vehicle", "Contact and vehicle details in one short form."],
  ["Pick a service and a date", "Choose what you need and when you can bring the car in."],
  ["We take it from there", "The workshop sees your request instantly and updates its progress."],
];

export default function Home() {
  return (
    <>
      <section className="hero text-center">
        <div className="container">
          <h1 className="display-4 fw-bold">Book your vehicle service <span className="accent">without the phone tag</span></h1>
          <p className="lead my-4">AutoFlow puts every service request in one place, from first enquiry to completed job.</p>
          <Link to="/request" className="btn btn-warning btn-lg fw-semibold me-2">Request a service</Link>
          <Link to="/services" className="btn btn-outline-light btn-lg">See services</Link>
        </div>
      </section>
      <section className="container py-5">
        <div className="row g-4">
          {steps.map(([t, d], i) => (
            <div className="col-md-4 text-center" key={t}>
              <div className="step-num mb-3">{i + 1}</div>
              <h5>{t}</h5>
              <p className="text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
