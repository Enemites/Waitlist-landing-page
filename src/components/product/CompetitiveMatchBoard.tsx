import { useEffect, useRef, useState } from "react";
import { drawFloodgate, project } from "./floodgate";

const plays = {
  repair: {
    label: "Fix the pumps",
    message: "Emre bought us just enough time. We opened the gate first.",
    winner: "Atlas",
  },
  defend: {
    label: "Back up Emre",
    message: "We held the bridge, but Vega opened the gate while our pumps were down.",
    winner: "Vega",
  },
} as const;

type Move = keyof typeof plays;
const gold = "#ffca6f";
const red = "#ff7259";

function Team({ name, score }: { name: "Atlas" | "Vega"; score: number }) {
  const atlas = name === "Atlas";
  return (
    <span className="floodgate-team" style={{ color: atlas ? gold : red }}>
      <svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">
        {atlas ? (
          <path d="M1 27 16 2l15 25h-7L16 13 8 27Zm11 0 4-7 4 7Z" />
        ) : (
          <path d="M0 6h7l9 13 9-13h7L16 30Zm11 0h10l-5 8Z" />
        )}
      </svg>
      {name} <b>{score}</b>
    </span>
  );
}

function Field({ move }: { move: Move | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx) drawFloodgate(ctx);
  }, []);

  const repair = move === "repair";
  const defend = move === "defend";
  const gateColor = repair ? gold : defend ? red : "#fff4dc";
  const pumps = [project(-120, 120), project(128, 120)];
  const gate = project(0, 120);
  const support = [pumps[0], project(-95, 120), project(-95, 0), project(-24, 0)];
  const advance = [project(175, -80), project(95, -80), project(95, 0), project(57, 0)];
  const players = [
    { position: project(-178, 0) },
    { position: project(defend ? 34 : repair ? -95 : -59, 0) },
    { position: pumps[0], route: support, moving: defend },
    { position: project(repair ? -16 : defend ? 91 : 55, 0) },
    { position: advance[0], route: advance, moving: repair },
    { position: pumps[1] },
  ];

  return (
    <div
      className="floodgate-field"
      role="img"
      aria-label="Three gold Atlas players face three red Vega players across the river. Each team can open the floodgate from its own pumps."
    >
      <canvas ref={canvas} width="1520" height="880" />
      <svg className="floodgate-tactics" viewBox="0 0 760 440" aria-hidden="true">
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {!move && <polyline points={support.join(" ")} stroke={gold} strokeWidth="2.5" strokeDasharray="3 8" />}
          {!move && <polyline points={advance.join(" ")} stroke={red} strokeWidth="2.5" strokeDasharray="3 8" />}
          {move && <polyline points={[pumps[repair ? 0 : 1], gate].join(" ")} stroke={gateColor} strokeWidth="4" />}
          <g transform={`translate(${gate})`} stroke={gateColor}>
            <path d="M0 -19 19 0 0 19 -19 0Z" fill="#14171a" strokeWidth="2" />
            <path d="M-6 6V-5H6V6M0-5V6" strokeWidth="3" />
          </g>
        </g>
        {players.map(({ position, route, moving }, i) => (
          <g
            key={i}
            className="floodgate-player"
            style={
              route
                ? {
                    offsetPath: `path("M${route.join(" ")}")`,
                    offsetDistance: moving ? "100%" : "0%",
                    offsetRotate: "0deg",
                    offsetAnchor: "0 0",
                  }
                : { transform: `translate(${position[0]}px, ${position[1]}px)` }
            }
            fill={i < 3 ? gold : red}
            stroke="#160e0b"
            strokeWidth="3"
          >
            {i < 3 ? <circle r="11" /> : <path d="M0-15 14 10H-14Z" strokeLinejoin="round" />}
            {i === 2 && !move && <circle r="19" fill="none" stroke={gold} strokeWidth="2" />}
          </g>
        ))}
      </svg>
      <span className="floodgate-objective" style={{ color: gateColor }}>
        Floodgate
      </span>
      {!move && (
        <>
          <span className="floodgate-nora">Nora</span>
          <span className="floodgate-emre">Emre</span>
        </>
      )}
    </div>
  );
}

export default function CompetitiveMatchBoard() {
  const [move, setMove] = useState<Move | null>(null);
  const result = move && plays[move];
  const actions = useRef<HTMLDivElement>(null);
  function choose(next: Move | null) {
    setMove(next);
    requestAnimationFrame(() => actions.current?.querySelector("button")?.focus({ preventScroll: true }));
  }

  return (
    <div className="competitive-match-board" role="group" aria-label="Floodgate match preview">
      <div className="floodgate-score">
        <Team name="Atlas" score={result?.winner === "Atlas" ? 2 : 1} />
        <span>Round 3</span>
        <Team name="Vega" score={result?.winner === "Vega" ? 2 : 1} />
      </div>
      <Field move={move} />
      <div className="floodgate-call">
        <p aria-live="polite" aria-atomic="true">
          {result ? (
            <>
              <strong style={{ color: result.winner === "Atlas" ? gold : red }}>{result.winner} wins</strong>{" "}
              {result.message}
            </>
          ) : (
            <>
              <strong>Nora</strong> Vega’s pushing across the bridge. Can Emre hold them off while I fix the pumps?
            </>
          )}
        </p>
        <div ref={actions} className="floodgate-actions">
          {result ? (
            <button type="button" onClick={() => choose(null)}>
              Replay round
            </button>
          ) : (
            (["repair", "defend"] as const).map((key) => (
              <button key={key} type="button" onClick={() => choose(key)}>
                {plays[key].label}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
