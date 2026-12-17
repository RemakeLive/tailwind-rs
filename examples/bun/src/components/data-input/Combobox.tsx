import { useState } from "preact/hooks";

const components = ["Button", "Clipboard", "Datepicker", "Gallery", "Modal", "Table", "Video"] as const;

/** Native datalist-backed suggestions without custom ARIA combobox behavior. */
export function ComboboxDemo() {
  const [selection, setSelection] = useState("");
  return (
    <div className="combobox-demo">
      <label className="form-label" htmlFor="component-choice">Component</label>
      <input id="component-choice" className="form-input" list="component-options" value={selection} onInput={event => setSelection(event.currentTarget.value)} placeholder="Start typing a component" />
      <datalist id="component-options">{components.map(component => <option key={component} value={component} />)}</datalist>
      <p className="demo-note" aria-live="polite">{selection ? `Current value: ${selection}` : "No component selected."}</p>
      <p className="form-help">These are native browser suggestions from a datalist, not a custom ARIA combobox.</p>
    </div>
  );
}
