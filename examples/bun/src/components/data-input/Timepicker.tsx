import { useState } from "preact/hooks";

/** Native time control with explained bounds and increments. */
export function TimepickerDemo() {
  const [time, setTime] = useState("09:30");
  const [valid, setValid] = useState(true);
  return (
    <div className="time-demo">
      <label className="form-label">Standup time<input
        className="form-input"
        type="time"
        min="08:00"
        max="18:00"
        step={900}
        value={time}
        aria-invalid={!valid}
        aria-describedby="time-status"
        onInput={event => {
          setTime(event.currentTarget.value);
          setValid(event.currentTarget.validity.valid);
        }}
      /><span className="form-help">Available from 08:00 to 18:00 in fifteen-minute increments.</span></label>
      <p id="time-status" className={valid ? "demo-note" : "number-validation"} aria-live="polite">{valid ? `Selected time: ${time || "none"}` : "Choose a time from 08:00 to 18:00 in 15-minute increments."}</p>
    </div>
  );
}
