import { useRef, useState } from "react";
import { AudioLines, RotateCcw, Shield, Wrench } from "lucide-react";

const plays = {
  repair: {
    label: "Fix the pumps",
    icon: Wrench,
    message: "Emre bought us just enough time. We opened the gate first.",
    winner: "Atlas",
  },
  defend: {
    label: "Back up Emre",
    icon: Shield,
    message: "We held the bridge, but Vega opened the gate while our pumps were down.",
    winner: "Vega",
  },
} as const;

type Move = keyof typeof plays;
type Side = (typeof plays)[Move]["winner"];

function Crest({ team }: { team: Side }) {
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

function Team({ name, score }: { name: Side; score: number }) {
  return (
    <span className="floodgate-team" data-side={name}>
      <Crest team={name} />
      {name} <b>{score}</b>
    </span>
  );
}

// Coordinates on the 1000 × 500 camera plane, from the Atlas bank to Vega.
const beacons = [[152,338], [218,342], [285,346], [353,351], [424,355], [496,360], [571,365], [647,370], [725,375]];

function Field({ move }: { move: Move | null }) {
  const winner = move && plays[move].winner;
  return (
    <div className="floodgate-field" data-move={move}>
      <div className="floodgate-panorama">
        <img
          src="/assets/realms/floodgate.webp"
          alt="A suspension bridge connects two city districts at dusk. The two pumping stations face each other across the floodgate."
          width="1920"
          height="960"
          decoding="async"
          draggable={false}
        />
        <div className="floodgate-position" data-side="Atlas" data-unit="nora">
          <span><Crest team="Atlas" />Nora</span>
        </div>
        <div className="floodgate-position" data-side="Atlas" data-unit="emre">
          <span><Crest team="Atlas" />Emre</span>
        </div>
        <div className="floodgate-position" data-side="Vega" data-unit="vega">
          <span><Crest team="Vega" />Vega</span>
        </div>
        {winner && (
          <svg className="floodgate-power" data-side={winner} viewBox="0 0 1000 500" aria-hidden="true">
            {beacons.map(([x, y], index) => (
              <g
                key={x}
                transform={`translate(${x} ${y})`}
                style={{ animationDelay: `${(winner === "Atlas" ? index : beacons.length - 1 - index) * 90}ms` }}
              >
                <circle r="5" fill="currentColor" />
                <circle r="2" fill="white" />
                <path d="M-6 8H6L13 48H-14Z" fill="currentColor" opacity=".43" />
              </g>
            ))}
          </svg>
        )}
      </div>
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
      <Field move={move} />
      <div className="floodgate-score">
        <Team name="Atlas" score={result?.winner === "Atlas" ? 2 : 1} />
        <span className="floodgate-round">Floodgate <small>Round 3</small></span>
        <Team name="Vega" score={result?.winner === "Vega" ? 2 : 1} />
      </div>
      <div className="floodgate-call">
        <div className="floodgate-message" aria-live="polite" aria-atomic="true">
          {result ? (
            <>
              <strong data-side={result.winner}><Crest team={result.winner} />{result.winner} wins</strong>
              <p>{result.message}</p>
            </>
          ) : (
            <>
              <strong data-side="Atlas"><AudioLines aria-hidden="true" />Nora</strong>
              <p>Vega’s pushing across the bridge. Can Emre hold them off while I fix the pumps?</p>
            </>
          )}
        </div>
        <div ref={actions} className="floodgate-actions">
          {result ? (
            <button type="button" onClick={() => choose(null)}>
              <RotateCcw aria-hidden="true" />Replay round
            </button>
          ) : (
            (["repair", "defend"] as const).map((key) => {
              const Icon = plays[key].icon;
              return (
                <button key={key} data-command={key} type="button" onClick={() => choose(key)}>
                  <Icon aria-hidden="true" />{plays[key].label}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
