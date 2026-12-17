import { useState } from "preact/hooks";

const min = 1;
const max = 8;

/** Bounded native number input with labeled increment and decrement controls. */
export function NumberInputDemo() {
  const [quantity, setQuantity] = useState("2");
  const value = Number(quantity);
  const valid = quantity !== "" && Number.isInteger(value) && value >= min && value <= max;

  function adjust(delta: number) {
    const base = Number.isInteger(value) && quantity !== "" ? value : min - delta;
    setQuantity(String(Math.max(min, Math.min(max, base + delta))));
  }

  return (
    <div className="number-input-demo">
      <label className="form-label" htmlFor="quantity">Seats</label>
      <div className="number-input-row">
        <button type="button" className="button button-outline" aria-label="Decrease seats" disabled={valid && value <= min} onClick={() => adjust(-1)}>−</button>
        <input
          id="quantity"
          className="form-input"
          type="number"
          min={min}
          max={max}
          step={1}
          value={quantity}
          aria-invalid={!valid}
          aria-describedby="quantity-status"
          onInput={event => setQuantity(event.currentTarget.value)}
        />
        <button type="button" className="button button-outline" aria-label="Increase seats" disabled={valid && value >= max} onClick={() => adjust(1)}>+</button>
      </div>
      <p id="quantity-status" className={valid ? "demo-note" : "number-validation"} aria-live="polite">{valid ? `${value} seats selected.` : "Enter a whole number from 1 to 8."}</p>
    </div>
  );
}
