import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { FieldHandle, FieldStatus } from "./banner-field/field";

const START: FieldStatus = {
  phase: "field",
  atlas: 90,
  vega: 90,
  orders: 0,
  winner: null,
  hint: "Draw a line from an Atlas company.",
};

function Crest({ team }: { team: "Atlas" | "Vega" }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">
      {team === "Atlas" ? (
        <path d="M1 27 16 2l15 25h-7L16 13 8 27Zm11 0 4-7 4 7Z" />
      ) : (
        <path d="M0 6h7l9 13 9-13h7L16 30Zm11 0h10l-5 8Z" />
      )}
    </svg>
  );
}

export default function CompetitiveMatchBoard() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  const [status, setStatus] = useState<FieldStatus>(START);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    let gone = false;
    let handle: FieldHandle | null = null;
    import("./banner-field/field").then(({ mountField }) => {
      if (gone || !canvas.current) return;
      handle = mountField(canvas.current, { reduced: reduce, onStatus: setStatus });
      if (!handle) setFailed(true);
    }).catch(() => { if (!gone) setFailed(true); });
    return () => {
      gone = true;
      handle?.dispose();
    };
  }, [reduce]);

  const atlasShare = status.atlas / Math.max(1, status.atlas + status.vega);

  return (
    <div
      className="competitive-match-board"
      role="group"
      aria-label="Atlas and Vega banner field"
      data-phase={status.phase}
      data-orders={status.orders}
      data-atlas={status.atlas}
      data-vega={status.vega}
    >
      <div className="banner-score">
        <span className="banner-team" data-side="Atlas">
          <Crest team="Atlas" />
          Atlas <b>{status.atlas}</b>
        </span>
        <span className="banner-share" aria-hidden="true">
          <i style={{ width: `${atlasShare * 100}%` }} />
        </span>
        <span className="banner-team" data-side="Vega">
          <Crest team="Vega" />
          Vega <b>{status.vega}</b>
        </span>
      </div>
      <div className="banner-stage">
        <canvas
          ref={canvas}
          className="banner-canvas"
          tabIndex={0}
          aria-label="Draw a line from an Atlas company. Arrow keys choose a company, A and D aim, Enter sends it."
        />
        {failed && (
          <p className="banner-fallback">The field needs WebGL. Atlas and Vega still meet on the same ground, each company following the line it is given.</p>
        )}
      </div>
      <p className="banner-hint" aria-live="polite">{status.hint}</p>
    </div>
  );
}
