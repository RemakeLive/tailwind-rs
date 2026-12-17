import type { JSX } from "preact";
import { useRef } from "preact/hooks";

/** Pointer-driven card tilt expressed through CSS custom properties. */
export function Hover3DDemo() {
  const cardRef = useRef<HTMLDivElement>(null);

  function updateTilt(event: JSX.TargetedPointerEvent<HTMLDivElement>) {
    const card = cardRef.current;
    if (!card) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    card.style.setProperty("--tilt-x", `${((0.5 - y) * 12).toFixed(2)}deg`);
    card.style.setProperty("--tilt-y", `${((x - 0.5) * 12).toFixed(2)}deg`);
  }

  function resetTilt() {
    const card = cardRef.current;
    card?.style.setProperty("--tilt-x", "0deg");
    card?.style.setProperty("--tilt-y", "0deg");
  }

  return (
    <div className="tilt-stage" onPointerMove={updateTilt} onPointerLeave={resetTilt}>
      <div ref={cardRef} className="tilt-card">
        <span className="eyebrow">Pointer enhancement</span>
        <h3>Inspect every angle</h3>
        <p>The card rotates within twelve degrees while a pointer moves across it. All copy stays visible and keyboard focus does not depend on motion.</p>
      </div>
    </div>
  );
}
