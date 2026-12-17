import { useState } from "preact/hooks";

/** Native date inputs arranged as a bounded date range. */
export function DatepickerDemo() {
  const [start, setStart] = useState({ text: "2026-01-12", timestamp: Date.UTC(2026, 0, 12) });
  const [end, setEnd] = useState({ text: "2026-01-16", timestamp: Date.UTC(2026, 0, 16) });
  // Empty or incomplete native date input reports NaN, so these comparisons are naturally false.
  const invalidRange = end.timestamp < start.timestamp;

  function updateStart(input: HTMLInputElement) {
    const next = { text: input.value, timestamp: input.valueAsNumber };
    setStart(next);
    if (next.timestamp > end.timestamp) setEnd({ text: "", timestamp: Number.NaN });
  }

  return (
    <div className="date-range-demo">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="form-label">Start date<input className="form-input" type="date" value={start.text} onInput={event => updateStart(event.currentTarget)} /></label>
        <label className="form-label">End date<input className="form-input" type="date" value={end.text} min={start.text || undefined} aria-invalid={invalidRange} aria-describedby="date-range-status" onInput={event => setEnd({ text: event.currentTarget.value, timestamp: event.currentTarget.valueAsNumber })} /></label>
      </div>
      <p id="date-range-status" className={invalidRange ? "number-validation" : "demo-note"} aria-live="polite">
        {invalidRange ? `End date must be on or after ${start.text}.` : <>{start.text ? `Starts ${start.text}` : "No start date"}{end.text ? `; ends ${end.text}.` : "; no end date selected."}</>}
      </p>
    </div>
  );
}
