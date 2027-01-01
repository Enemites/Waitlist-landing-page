import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";

export default function CompetitiveMatchBoard() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    let gone = false;
    let dispose: (() => void) | undefined;
    import("./banner-field/field")
      .then(({ mountField }) => {
        if (gone) return;
        dispose = mountField(surface, { reduced });
        setFailed(false);
      })
      .catch(() => {
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      dispose?.();
    };
  }, [reduced]);

  return (
    <div className="competitive-match-board">
      <canvas
        ref={canvas}
        className="banner-canvas"
        tabIndex={failed ? undefined : 0}
        aria-label="Two armies meet on a sculpted bronze field"
        aria-description={
          failed
            ? undefined
            : "Left and right select a golden banner. A, D, up and down aim. Enter sends the formation."
        }
      />
    </div>
  );
}
