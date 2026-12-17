import { useState } from "preact/hooks";
import { cn } from "../../lib/cn.ts";

const words = ["scan", "compile", "emit"] as const;

/** Decorative word rotation with a stable accessible sentence and explicit playback control. */
export function TextRotateDemo() {
  const [paused, setPaused] = useState(false);
  return (
    <div className="wordspin-demo">
      <p className="wordspin-line">
        <span className="sr-only">WindRust can scan, compile, and emit deterministic CSS.</span>
        <span aria-hidden="true">WindRust can </span>
        <span aria-hidden="true" className={cn("wordspin-window", paused && "wordspin-paused")}>
          <span className="wordspin-track">{words.map(word => <span key={word}>{word}</span>)}</span>
        </span>
        <span aria-hidden="true"> deterministic CSS.</span>
      </p>
      <button type="button" className="button button-outline" onClick={() => setPaused(value => !value)}>{paused ? "Play" : "Pause"}</button>
    </div>
  );
}
