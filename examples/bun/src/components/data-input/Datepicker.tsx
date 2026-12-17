import { useState } from "preact/hooks";

/** Native date inputs arranged as a bounded date range. */
export function DatepickerDemo() {
  const [start, setStart] = useState("2026-01-12");
  const [end, setEnd] = useState("2026-01-16");
  const invalidRange = Boolean(start && end && end < start);

  function updateStart(value: string) {
    setStart(value);
    if (end && value && value > end) setEnd("");
  }

  return (
    <div className="date-range-demo">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="form-label">Start date<input className="form-input" type="date" value={start} onInput={event => updateStart(event.currentTarget.value)} /></label>
        <label className="form-label">End date<input className="form-input" type="date" value={end} min={start || undefined} aria-invalid={invalidRange} aria-describedby="date-range-status" onInput={event => setEnd(event.currentTarget.value)} /></label>
      </div>
      <p id="date-range-status" className={invalidRange ? "number-validation" : "demo-note"} aria-live="polite">
        {invalidRange ? `End date must be on or after ${start}.` : <>{start ? `Starts ${start}` : "No start date"}{end ? `; ends ${end}.` : "; no end date selected."}</>}
      </p>
    </div>
  );
}
