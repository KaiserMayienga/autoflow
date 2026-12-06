import RequestForm from "../components/RequestForm";

export default function RequestService() {
  return (
    <div className="container py-5" style={{ maxWidth: 820 }}>
      <h2 className="mb-1">Request a service</h2>
      <p className="text-muted mb-4">Fill in the details below and the workshop will confirm your booking.</p>
      <RequestForm />
    </div>
  );
}
