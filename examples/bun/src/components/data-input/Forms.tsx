import { useState } from "preact/hooks";

/** Small coherent contact form validated by the browser and completed locally. */
export function FormsDemo() {
  const [complete, setComplete] = useState(false);
  return complete ? (
    <div className="alert alert-success" role="status">
      <strong>Request prepared locally.</strong>
      <p>No data left this browser. This demo only proves validation and submit flow.</p>
    </div>
  ) : (
    <form className="form-demo" onSubmit={event => { event.preventDefault(); setComplete(true); }}>
      <label className="form-label">Full name<input className="form-input" name="name" autoComplete="name" required placeholder="Jordan Diaz" /></label>
      <label className="form-label">Email<input className="form-input" name="email" type="email" autoComplete="email" required placeholder="jordan@example.com" /></label>
      <label className="form-label">Topic<select className="form-input" name="topic" required><option value="">Choose one</option><option>Compiler</option><option>Adapter</option><option>Documentation</option></select></label>
      <label className="form-label">Message<textarea className="form-input" name="message" rows={4} minLength={10} required placeholder="Tell us what you are building" /></label>
      <label className="checkbox-label"><input className="checkbox-input" type="checkbox" required /> I understand this demo does not send data.</label>
      <button className="button button-primary" type="submit">Validate and finish locally</button>
    </form>
  );
}
