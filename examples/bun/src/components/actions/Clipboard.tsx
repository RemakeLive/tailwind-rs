import { useState } from "preact/hooks";
import { Button } from "./Button.tsx";

interface CopyFieldProps {
  readonly value: string;
}

/** Read-only command field with native clipboard writing and a manual-copy fallback. */
export function CopyField({ value }: CopyFieldProps) {
  const [status, setStatus] = useState("Ready to copy.");

  async function copyValue() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("Copied");
    } catch {
      setStatus("Select and copy the text manually");
    }
  }

  return (
    <div className="copy-field">
      <label className="form-label" htmlFor="copy-command">Verification command</label>
      <div className="copy-field-row">
        <input id="copy-command" className="form-input copy-field-input" readOnly value={value} onFocus={event => event.currentTarget.select()} />
        <Button type="button" onClick={copyValue}>Copy</Button>
      </div>
      <p className="copy-field-status" aria-live="polite">{status}</p>
    </div>
  );
}

export function ClipboardDemo() {
  return <CopyField value="bun run verify" />;
}
