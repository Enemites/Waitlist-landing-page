import { useCallback, useEffect, useRef, useState } from "react";
import track from "./floodgate-anchors.json";

const ASSETS = "/assets/realms/floodgate";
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
type Side = (typeof plays)[Move]["winner"];
type Unit = "nora" | "emre" | "vega";
type Anchors = Record<string, number[]>;

const moves = ["repair", "defend"] as const;
const units: { id: Unit; side: Side; name: string }[] = [
  { id: "nora", side: "Atlas", name: "Nora" },
  { id: "emre", side: "Atlas", name: "Emre" },
  { id: "vega", side: "Vega", name: "Vega" },
];
// How long a clip may take to start before the finished position is shown instead.
const START_TIMEOUT = 1500;

function still(name: string) {
  return {
    src: `${ASSETS}/${name}-1920.webp`,
    srcSet: `${ASSETS}/${name}-960.webp 960w, ${ASSETS}/${name}-1920.webp 1920w`,
    sizes: "(max-width: 600px) 150vw, (max-width: 1440px) 94vw, 1328px",
  };
}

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

export default function CompetitiveMatchBoard() {
  const [move, setMove] = useState<Move | null>(null);
  const [settled, setSettled] = useState(false);
  // The clip on screen; null shows a still.
  const [live, setLive] = useState<Move | null>(null);
  const [near, setNear] = useState(false);
  const field = useRef<HTMLDivElement>(null);
  const actions = useRef<HTMLDivElement>(null);
  const labels = useRef<Partial<Record<Unit, HTMLSpanElement | null>>>({});
  const videos = useRef<Partial<Record<Move, HTMLVideoElement | null>>>({});
  const result = move && settled ? plays[move] : null;

  const place = useCallback((anchors: Anchors) => {
    for (const { id } of units) {
      const label = labels.current[id];
      if (!label) continue;
      label.style.left = `${anchors[id][0]}%`;
      label.style.top = `${anchors[id][1]}%`;
    }
  }, []);

  useEffect(() => {
    const el = field.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNear(true);
      observer.disconnect();
    }, { rootMargin: "400px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!move) return;
    const video = videos.current[move];
    const last = track[move][track[move].length - 1];
    let frame = 0;
    let timer = 0;
    let done = false;
    const settle = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      place(last);
      setSettled(true);
    };
    const giveUp = () => {
      if (done) return;
      video?.pause();
      setLive(null);
      settle();
    };
    if (!video || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      settle();
      return;
    }
    // Names ride on their pieces: the render exports where each one is on every frame.
    const follow = () => {
      const index = Math.min(Math.floor(video.currentTime * track.fps), track[move].length - 1);
      place(track[move][index]);
      frame = requestAnimationFrame(follow);
    };
    const begin = () => {
      clearTimeout(timer);
      setLive(move);
      follow();
    };
    video.addEventListener("playing", begin, { once: true });
    video.addEventListener("ended", settle);
    video.currentTime = 0;
    timer = window.setTimeout(giveUp, START_TIMEOUT);
    video.play().catch(giveUp);
    return () => {
      done = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      video.pause();
      video.removeEventListener("playing", begin);
      video.removeEventListener("ended", settle);
    };
  }, [move, place]);

  // The buttons are replaced when a round ends or restarts; keep keyboard focus on the new ones.
  const focusActions = useRef(false);
  useEffect(() => {
    if (!focusActions.current || (move && !settled)) return;
    const active = document.activeElement;
    if (active && active !== document.body && !actions.current?.contains(active)) return;
    actions.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [move, settled]);

  function choose(next: Move) {
    if (move) return;
    focusActions.current = true;
    setMove(next);
  }

  function replay() {
    setMove(null);
    setSettled(false);
    setLive(null);
    place(track.start);
  }

  return (
    <div
      className="competitive-match-board"
      role="group"
      aria-label="Floodgate match preview"
      data-phase={!move ? "ready" : settled ? "settled" : "playing"}
    >
      <div className="floodgate-score">
        <Team name="Atlas" score={result?.winner === "Atlas" ? 2 : 1} />
        <span className="floodgate-round">Floodgate <small>Round 3</small></span>
        <Team name="Vega" score={result?.winner === "Vega" ? 2 : 1} />
      </div>
      <div className="floodgate-field" ref={field}>
        <div className="floodgate-model">
          <img
            {...still("start")}
            alt="A contour model of a river valley. A closed floodgate holds back the river between two pump stations, with a bridge upstream. Atlas has one piece by its pumps and one on the bridge, facing Vega."
            width="1920"
            height="960"
            decoding="async"
            draggable={false}
          />
          {move && settled && !live && (
            <img className="floodgate-outcome" {...still(move)} alt="" width="1920" height="960" draggable={false} />
          )}
          {moves.map((key) => (
            <video
              key={`${key}-${near}`}
              ref={(el) => { videos.current[key] = el; }}
              src={`${ASSETS}/${key}.mp4`}
              data-live={live === key}
              preload={near ? "auto" : "none"}
              width="1600"
              height="800"
              muted
              playsInline
              disablePictureInPicture
              tabIndex={-1}
              aria-hidden="true"
            />
          ))}
          {units.map(({ id, side, name }) => (
            <span
              key={id}
              ref={(el) => { labels.current[id] = el; }}
              className="floodgate-unit"
              data-unit={id}
              data-side={side}
              style={{ left: `${track.start[id][0]}%`, top: `${track.start[id][1]}%` }}
            >
              {name}
            </span>
          ))}
        </div>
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
              <strong data-side="Atlas"><Crest team="Atlas" />Nora</strong>
              <p>Vega’s pushing across the bridge. Can Emre hold them off while I fix the pumps?</p>
            </>
          )}
        </div>
        <div ref={actions} className="floodgate-actions">
          {result ? (
            <button type="button" onClick={replay}>Replay round</button>
          ) : (
            moves.map((key) => (
              <button
                key={key}
                data-command={key}
                data-chosen={move === key}
                aria-disabled={move !== null}
                type="button"
                onClick={() => choose(key)}
              >
                {plays[key].label}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
