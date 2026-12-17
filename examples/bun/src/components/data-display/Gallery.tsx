import { useState } from "preact/hooks";
import { cn } from "../../lib/cn.ts";

export interface GalleryVisual {
  readonly name: string;
  readonly caption: string;
  readonly tone: "brand" | "blue" | "green";
}

export const galleryVisuals: readonly GalleryVisual[] = [
  { name: "Compiler", caption: "Rust-backed scanning and emission", tone: "brand" },
  { name: "Preview", caption: "Preact interactions without a CSS runtime", tone: "blue" },
  { name: "Assets", caption: "Local fixtures bundled deterministically", tone: "green" }
];

const toneClasses = {
  brand: "visual-tile-brand",
  blue: "visual-tile-blue",
  green: "visual-tile-green"
} as const;

export function VisualTile({ visual, large = false }: { readonly visual: GalleryVisual; readonly large?: boolean }) {
  return (
    <span className={cn("visual-tile", toneClasses[visual.tone], large && "visual-tile-large")}>
      <svg viewBox="0 0 120 72" aria-hidden="true" focusable="false">
        <circle cx="25" cy="22" r="11" />
        <rect x="48" y="14" width="52" height="8" rx="4" />
        <rect x="48" y="30" width="38" height="8" rx="4" />
        <path d="M10 64 L42 38 L62 54 L78 42 L110 64 Z" />
      </svg>
      <strong>{visual.name}</strong>
    </span>
  );
}

function Gallery({ hover = false }: { readonly hover?: boolean }) {
  const [active, setActive] = useState(0);
  const visual = galleryVisuals[active];
  return (
    <div className="gallery-demo">
      <div className="gallery-feature" aria-live="polite"><VisualTile visual={visual} large /><p>{visual.caption}</p></div>
      <div className="gallery-picker" role="group" aria-label={hover ? "Preview a visual" : "Choose a visual"}>
        {galleryVisuals.map((item, index) => (
          <button
            key={item.name}
            type="button"
            aria-pressed={index === active}
            aria-label={`Show ${item.name}`}
            className="gallery-thumb"
            onPointerEnter={hover ? () => setActive(index) : undefined}
            onFocus={hover ? () => setActive(index) : undefined}
            onClick={() => setActive(index)}
          >
            <VisualTile visual={item} />
          </button>
        ))}
      </div>
      {hover ? <p className="demo-note">Pointer hover previews visuals; keyboard focus, click, and touch use the same selection.</p> : null}
    </div>
  );
}

export function GalleryDemo() {
  return <Gallery />;
}

export function HoverGalleryDemo() {
  return <Gallery hover />;
}
