import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp, Check, Footprints, MoonStar, Pause, Play, RadioTower, Send, Split, Waves } from "lucide-react";
import { type ArchiveBeat } from "./TidalArchiveScene";
import CasualPortalArt from "./CasualPortalScenes";
import { CasualBurst, CasualSecret, useCasualGame } from "./CasualGame";

/*
 * A feed of playable 3D openings across three distinct, non-generic worlds:
 * Folding City (Monument-Valley × Inception origami puzzle), Gravity Bakery
 * (zero-G sunlit pastel kitchen chaos), and Turbo Toybox (miniature tabletop
 * stunt racing). Every opening runs live in Three.js and reacts to your move.
 */

type Beat = ArchiveBeat;
export type PlayId = "archive" | "rooftop" | "snowball";
type Caption = { kicker: string; title: string; body: string };
type Stat = { label: string; good: boolean };
type Choice = { key: string; move: string; title: string; body: string; trail: string; stats: Stat[]; x: number; y: number; side: "right" | "left" };
type Playable = {
  id: PlayId;
  name: string;
  genre: string;
  story: Record<"arrive" | "signal" | "choose", Caption>;
  /** How long the decision waits before the world takes its default. */
  decideMs: number;
  /** The move the world makes when nobody taps, and how the outcome is introduced then. */
  fallback: string;
  fallbackKicker: string;
  choices: Choice[];
};

// One line of situation per beat. Each world has its own tone, physics, and twist.
const playables: Playable[] = [
  {
    id: "archive", name: "Folding City", genre: "Puzzle",
    story: {
      arrive: { kicker: "Horizon 90°", title: "The street ahead just folded upright.", body: "Houses, trees, and lampposts now hang straight into the sky." },
      signal: { kicker: "Beacon", title: "The red lighthouse sweeps the clouds.", body: "A miniature tram rings twice across the lower viaduct." },
      choose: { kicker: "Shift it", title: "The plaza hinge begins to turn.", body: "Pick your route before the staircase locks vertical." },
    },
    decideMs: 9000,
    fallback: "wave", fallbackKicker: "City folded",
    choices: [
      { key: "wave", move: "Fold street 90°", title: "Gravity flips with the tiles.", body: "You stroll straight up the skyscraper facades and step onto the lighthouse balcony in ten seconds flat.", trail: "You walked up the folded street.", stats: [{ label: "Lighthouse reached", good: true }, { label: "Shortcut unlocked", good: true }, { label: "Vertigo spike", good: false }], x: 700, y: 455, side: "left" },
      { key: "read", move: "Catch the red tram", title: "The tracks curve upside-down.", body: "The tram loops right underneath the island and unveils a hidden turquoise courtyard nobody else has found.", trail: "You rode the inverted tram.", stats: [{ label: "Secret courtyard", good: true }, { label: "Hidden key", good: true }, { label: "Missed the beacon", good: false }], x: 445, y: 540, side: "right" },
      { key: "descend", move: "Dive the mirror pool", title: "The reflection is a doorway.", body: "You emerge on the twin sky-island floating west, looking back at the whole origami city turning in mid-air.", trail: "You crossed through the mirror pool.", stats: [{ label: "Twin island found", good: true }, { label: "Master puzzle", good: true }, { label: "Wet boots", good: false }], x: 470, y: 635, side: "right" },
    ],
  },
  {
    id: "rooftop", name: "Gravity Bakery", genre: "Cozy",
    story: {
      arrive: { kicker: "Zero-G", title: "Gravity just vanished mid-bake.", body: "Donuts, croissants, and the VIP soufflé are floating away." },
      signal: { kicker: "Uh-oh", title: "The soufflé drifts toward the sky.", body: "Sprinkled donuts orbit the oven while the timer ticks down." },
      choose: { kicker: "Grab it", title: "Five seconds till table service.", body: "Save the soufflé before it clears the clouds." },
    },
    decideMs: 5200,
    fallback: "jump", fallbackKicker: "Timer dinged",
    choices: [
      { key: "jump", move: "Lasso it with caramel", title: "Sweetest catch in the sky.", body: "A golden ribbon of warm caramel reels the soufflé straight onto a porcelain plate—sprinkles land on top.", trail: "You lassoed the floating soufflé.", stats: [{ label: "Soufflé saved", good: true }, { label: "Extra caramel", good: true }, { label: "Sticky fingers", good: false }], x: 590, y: 460, side: "right" },
      { key: "zip", move: "Flip the gravity switch", title: "Everything drops in slow-mo.", body: "You catch three glazed donuts on one whisk and slide the soufflé cleanly onto the counter without a wobble.", trail: "You snapped gravity back on.", stats: [{ label: "5-star plating", good: true }, { label: "Zero spills", good: true }, { label: "Teacup cracked", good: false }], x: 470, y: 620, side: "right" },
      { key: "hide", move: "Bounce off the giant donut", title: "Zero-G parkour at its finest.", body: "One springy leap off the strawberry glaze vaults you right above the soufflé—you surf it home like a pro.", trail: "You surfed the zero-G pastries.", stats: [{ label: "Style bonus", good: true }, { label: "Crowd cheered", good: true }, { label: "Pink frosting shoes", good: false }], x: 740, y: 340, side: "left" },
    ],
  },
  {
    id: "snowball", name: "Turbo Toybox", genre: "Racing",
    story: {
      arrive: { kicker: "Final lap", title: "You're neck-and-neck across the desk.", body: "Neon boost pads glow right before the toy-brick jump." },
      signal: { kicker: "Hazard", title: "A giant pencil rolls into lane two.", body: "The mint rival pulls alongside with turbo flames roaring." },
      choose: { kicker: "Boost", title: "The orange ramp launches skyward.", body: "Hit your stunt line before the finish gate." },
    },
    decideMs: 5800,
    fallback: "charge", fallbackKicker: "Ramp hit",
    choices: [
      { key: "charge", move: "Full neon turbo jump", title: "Airborne through all five stars.", body: "Your candy-red buggy clears the giant die by an inch and lands flat on the checkered tape in first place.", trail: "You cleared the desk in 1st.", stats: [{ label: "1st place", good: true }, { label: "All 5 stars", good: true }, { label: "Tires smoking", good: false }], x: 600, y: 475, side: "right" },
      { key: "build", move: "Wall-ride the toy bricks", title: "Gravity-defying overtake.", body: "You bank 80° across the yellow blocks, drop straight ahead of the mint rival, and steal the slipstream.", trail: "You wall-rode the toy bricks.", stats: [{ label: "Clean overtake", good: true }, { label: "Drift king", good: true }, { label: "Paint scratched", good: false }], x: 465, y: 550, side: "right" },
      { key: "truce", move: "Launch off the giant pencil", title: "Double backflip over the gate.", body: "Using the rolling pencil as a kicker sends you soaring above the checkpoint arch for a record stunt score.", trail: "You flipped off the giant pencil.", stats: [{ label: "Stunt record", good: true }, { label: "Photo finish", good: true }, { label: "Wild landing", good: false }], x: 735, y: 615, side: "left" },
    ],
  },
];

/** The first line of each world, which is also what its card in the feed says. */
export const openings = Object.fromEntries(playables.map(p => [p.id, p.story.arrive.title])) as Record<PlayId, string>;

/** Trail entries are versioned with the story, so a returning visitor never sees a line they didn't live. */
const trailId = (world: PlayId, key: string) => `${world}:${key}:4`;

const beats: Beat[] = ["arrive", "signal", "choose", "outcome"];
// Story beats run on their own. The decision waits as long as its world does (Playable.decideMs).
const STORY_MS = 6500;

const mechanics = [
  { beat: "arrive", icon: MoonStar, label: "Arrive" },
  { beat: "signal", icon: RadioTower, label: "Notice" },
  { beat: "choose", icon: Split, label: "Decide" },
  { beat: "outcome", icon: Waves, label: "Live with it" },
] as const;

/** Positions as percentages of the 9:16 reel, which shows canvas x 318.75-881.25. */
const spot = (c: Choice) => ({ x: `${((c.x - 318.75) / 562.5) * 100}%`, y: `${(c.y / 1000) * 100}%` });

function Scene({ world, beat, choice, label }: { world: PlayId; beat: Beat; choice: string | null; label: string }): ReactNode {
  return (
    <div
      className="casual-reel-stage"
      data-world={world}
      data-beat={beat}
      data-choice={choice ?? "none"}
      role="img"
      aria-label={label}
    >
      <CasualPortalArt world={world} beat={beat} choice={choice} className="casual-reel-artwork" />
      <span className="casual-reel-atmosphere" aria-hidden="true" />
      <span className="casual-reel-vignette" aria-hidden="true" />
    </div>
  );
}

export default function CasualReel({ request }: { request?: { world: PlayId; nonce: number } }) {
  const { endings, findEnding } = useCasualGame();
  const [worldIndex, setWorldIndex] = useState(0);
  const [beat, setBeat] = useState<Beat>("arrive");
  const [choiceKey, setChoiceKey] = useState<string | null>(null);
  const [auto, setAuto] = useState(false);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const [reduce, setReduce] = useState(false);
  const [round, setRound] = useState(0);
  const [sent, setSent] = useState<"idle" | "copied" | "failed">("idle");
  const player = useRef<HTMLDivElement>(null);
  const world = playables[worldIndex];
  const index = beats.indexOf(beat);
  const choice = world.choices.find(c => c.key === choiceKey) ?? null;

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => { setReduce(motion.matches); if (motion.matches) setPaused(true); };
    sync();
    motion.addEventListener("change", sync);
    // A challenge link opens the world it was sent from.
    const requested = playables.findIndex(p => p.id === new URLSearchParams(window.location.search).get("play"));
    if (requested > 0) setWorldIndex(requested);
    const node = player.current;
    const observer = node ? new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: .55 }) : null;
    if (node && observer) observer.observe(node);
    return () => { motion.removeEventListener("change", sync); observer?.disconnect(); };
  }, []);

  // Only moves the player made themselves join the trail; a default the world took is not theirs.
  useEffect(() => {
    if (beat !== "outcome" || !choice || auto) return;
    const timer = window.setTimeout(() => findEnding(trailId(world.id, choice.key), choice.trail), 1400);
    return () => window.clearTimeout(timer);
  }, [beat, choice, auto, world.id, findEnding]);

  // Under reduced motion nothing moves on by itself, so the decision never times out.
  const timed = (b: Beat) => b === "choose" ? !reduce : b !== "outcome";
  const beatMs = (b: Beat) => b === "choose" ? world.decideMs : STORY_MS;
  const playing = inView && !paused && timed(beat);

  const go = (next: Beat) => {
    if (next === "outcome" && !choiceKey) next = "choose";
    if (next !== "outcome") { setChoiceKey(null); setAuto(false); }
    setBeat(next);
    setRound(r => r + 1);
    setSent("idle");
  };
  const forward = () => { if (index < 2) go(beats[index + 1]); };
  const back = () => {
    if (beat === "outcome") { go("choose"); return; }
    if (index > 0) go(beats[index - 1]); else setRound(r => r + 1);
  };
  const choose = (key: string, byWorld = false) => { setChoiceKey(key); setAuto(byWorld); setBeat("outcome"); setRound(r => r + 1); };
  const advance = () => { if (beat === "choose") choose(world.fallback, true); else forward(); };
  const switchWorld = (next: number) => {
    setWorldIndex((next + playables.length) % playables.length);
    setChoiceKey(null);
    setAuto(false);
    setBeat("arrive");
    setRound(r => r + 1);
    setSent("idle");
    setPaused(reduce);
  };

  // A card in the feed opens its world here.
  useEffect(() => {
    if (!request) return;
    const next = playables.findIndex(p => p.id === request.world);
    if (next >= 0) switchWorld(next);
    // switchWorld only reads state that is current on each request, so it is not a dependency.
  }, [request]);

  async function challenge() {
    const url = new URL("/realms", window.location.origin);
    url.searchParams.set("entry", "casual");
    url.searchParams.set("play", world.id);
    url.hash = "casual-signal";
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url.toString());
      setSent("copied");
    } catch {
      setSent("failed");
    }
  }

  const caption = choice && beat === "outcome"
    ? { kicker: auto ? `${world.fallbackKicker} · ${choice.move}` : choice.move, title: choice.title, body: choice.body }
    : world.story[beat === "outcome" ? "choose" : beat];
  const nextWorld = playables[(worldIndex + 1) % playables.length];
  // The trail holds what this browser has lived through in this world, and nothing else.
  const trail = world.choices.filter(c => endings.includes(trailId(world.id, c.key)));

  return <section id="casual-signal" className="casual-reel-section" aria-labelledby="casual-reel-heading">
    <div className="product-container casual-reel-layout">
      <div className="casual-reel-intro">
        <p className="casual-eyebrow">Play an opening</p>
        <h2 id="casual-reel-heading">Feels like a reel. <span>Plays like a game.</span></h2>
        <p>A city folding upright. A bakery losing gravity. A tabletop race going airborne.</p>
      </div>

      <div className="casual-reel-column">
        <div ref={player} className="casual-reel" data-world={world.id} data-beat={beat} data-choice={choiceKey ?? "none"} data-playing={playing}>
          <div className="casual-reel-screen" key={world.id}>
            <Scene world={world.id} beat={beat} choice={choiceKey} label={`${world.name}. ${caption.title} ${caption.body}`} />
            <div className="casual-reel-scrim" aria-hidden="true" />

            <div className="casual-reel-top">
              <div className="casual-reel-segments" aria-hidden="true">
                {beats.map((b, i) => <span key={b} data-state={i < index ? "done" : i === index ? "active" : "next"}>
                  <i key={i === index ? round : undefined} style={i === index && timed(b) ? { animationDuration: `${beatMs(b)}ms`, animationPlayState: playing ? "running" : "paused" } : undefined} onAnimationEnd={i === index && timed(b) ? advance : undefined} />
                </span>)}
              </div>
              <div className="casual-reel-meta">
                <span className="casual-reel-avatar" data-world={world.id} aria-hidden="true" />
                <p><strong>{world.name}</strong><span>{world.genre}</span></p>
                {timed(beat) && <button type="button" className="casual-reel-icon" onClick={() => setPaused(p => !p)} aria-label={paused ? "Play the opening" : "Pause the opening"}>{paused ? <Play size={16} fill="currentColor" aria-hidden="true" /> : <Pause size={16} fill="currentColor" aria-hidden="true" />}</button>}
              </div>
            </div>

            {index < 2 && <>
              <button type="button" className="casual-reel-tap casual-reel-tap-back" onClick={back} aria-label="Previous scene" />
              <button type="button" className="casual-reel-tap casual-reel-tap-next" onClick={forward} aria-label="Next scene" />
              {world.id === "archive" && <CasualSecret id="bottle" className="casual-bottle" label="An origami compass floating near the plaza">
                <svg viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(-12 20 20)"><polygon points="20,4 25,15 36,20 25,25 20,36 15,25 4,20 15,15" fill="#fff3b0" stroke="#f96256" strokeWidth="1.5" /><circle cx="20" cy="20" r="3.2" fill="#1d4ed8" /></g></svg>
              </CasualSecret>}
            </>}

            {beat === "choose" && <div className="casual-reel-choices" role="group" aria-label="Choose your move">
              {world.choices.map(c => {
                const fallback = c.key === world.fallback;
                return <button key={c.key} type="button" className="casual-reel-hotspot" data-side={c.side} data-default={fallback} style={{ left: spot(c).x, top: spot(c).y }} onClick={() => choose(c.key)} aria-label={fallback && timed("choose") ? `${c.move} (happens if you don't choose)` : undefined}>
                  <i aria-hidden="true">{fallback && timed("choose") && <svg key={round} className="casual-reel-countdown" viewBox="0 0 40 40" style={{ animationDuration: `${world.decideMs}ms`, animationPlayState: playing ? "running" : "paused" }}><circle cx="20" cy="20" r="17" pathLength={1} /></svg>}</i>
                  <span>{c.move}</span>
                </button>;
              })}
            </div>}

            {choice && beat === "outcome" && <>
              <span className="casual-reel-flash" aria-hidden="true" />
              <CasualBurst x={spot(choice).x} y={spot(choice).y} />
              <ul className="casual-reel-stats" aria-label="What changed">
                {choice.stats.map((stat, i) => <li key={stat.label} data-good={stat.good} style={{ animationDelay: `${700 + i * 220}ms` }}>{stat.good ? <ArrowUp size={12} strokeWidth={3} aria-hidden="true" /> : <ArrowDown size={12} strokeWidth={3} aria-hidden="true" />}{stat.label}</li>)}
              </ul>
            </>}

            <div className="casual-reel-caption" aria-live="polite">
              <div key={`${world.id}-${beat}-${choiceKey ?? "none"}`}>
                <p className="casual-reel-kicker">{caption.kicker}</p>
                <p className="casual-reel-title">{caption.title}</p>
                <p className="casual-reel-body">{caption.body}</p>
                {beat === "outcome" && <div className="casual-reel-after">
                  <button type="button" onClick={() => switchWorld(worldIndex + 1)} aria-label={`Next world: ${nextWorld.name}`}>Next world <ArrowRight size={15} aria-hidden="true" /></button>
                  <button type="button" onClick={back}><Split size={15} aria-hidden="true" />Another way</button>
                  <button type="button" onClick={challenge}>{sent === "copied" ? <Check size={15} aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}{sent === "copied" ? "Link copied" : sent === "failed" ? "Copy failed" : "Send to a friend"}</button>
                </div>}
                {reduce && index < 2 && <button type="button" className="casual-reel-continue" onClick={forward}>Continue</button>}
              </div>
            </div>
          </div>
        </div>

        <div className="casual-reel-switch" role="group" aria-label="Choose a world to play">
          {playables.map((p, i) => <button key={p.id} type="button" aria-pressed={i === worldIndex} onClick={() => switchWorld(i)}>
            <span>{p.name}</span><small>{p.genre}</small>
          </button>)}
        </div>
      </div>

      <ol className="casual-reel-rail" aria-label="How a Realms world plays">
        {mechanics.map((m, i) => {
          const Icon = m.icon;
          return <li key={m.beat} data-active={i === index}>
            <button type="button" onClick={() => go(m.beat)} aria-current={i === index ? "step" : undefined}>
              <span className="casual-reel-rail-icon"><Icon size={18} strokeWidth={2} aria-hidden="true" /></span>
              <span className="casual-reel-rail-label">{m.label}</span>
            </button>
          </li>;
        })}
      </ol>
      <div className="casual-reel-side">
        {trail.length > 0 && <div className="casual-trail">
          <p className="casual-trail-title"><Footprints size={16} aria-hidden="true" />Your trail in {world.name}</p>
          <ul>{trail.map(c => <li key={c.key}>{c.trail}</li>)}</ul>
          {trail.length < world.choices.length && <p className="casual-trail-more">There's another way this one ends.</p>}
        </div>}
      </div>
    </div>
  </section>;
}
