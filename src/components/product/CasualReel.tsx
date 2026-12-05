import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp, Check, Footprints, MoonStar, Pause, Play, RadioTower, Send, Split, Waves } from "lucide-react";
import { type ArchiveBeat } from "./TidalArchiveScene";
import { PORTAL_ART } from "./CasualPortalScenes";
import { CasualBurst, CasualSecret, useCasualGame } from "./CasualGame";

/*
 * A feed of playable openings: Signal Zero (orbital blackout), Midnight Vault (laser heist),
 * and Crownfall (shattered sky-citadel arena). Every opening runs like a story (segments,
 * tap left or right, pause) and is worth watching without a single tap. At the decision the
 * world keeps moving: the default move's ring fills, and how long it waits is part of the
 * world. A move lands with what it changed, and the moves you made yourself join your trail.
 * Interface stays white on dark; colour belongs to the worlds.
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

// One line of situation per beat. The scenes carry the atmosphere, the tension and its resolution.
const playables: Playable[] = [
  {
    id: "archive", name: "Signal Zero", genre: "Sci-Fi",
    story: {
      arrive: { kicker: "Blackout", title: "The outer airlock just opened.", body: "Someone stands in the cryo-fog—wearing your callsign." },
      signal: { kicker: "Incoming", title: "Your radio cracks with your own voice.", body: "\"Don't touch the blast door. Let me in first.\"" },
      choose: { kicker: "3 seconds", title: "The inner seal starts to hiss.", body: "They raise a plasma cutter toward the lock." },
    },
    decideMs: 9000,
    fallback: "wave", fallbackKicker: "You held position",
    choices: [
      { key: "wave", move: "Cut the cabin gravity", title: "You flip the fight upside down.", body: "Zero-G launches their cutter into the ceiling. In the spin, their visor cracks—it really is you.", trail: "You killed the cabin gravity.", stats: [{ label: "Gravity killed", good: true }, { label: "Visor cracked", good: true }, { label: "Oxygen dropping", good: false }], x: 590, y: 495, side: "right" },
      { key: "read", move: "Vent the airlock", title: "They don't even flinch.", body: "The blast throws them into orbit—and your suit logs a memory timestamped 48 hours from now.", trail: "You vented the double.", stats: [{ label: "Threat ejected", good: true }, { label: "Future log synced", good: true }, { label: "Hull seal damaged", good: false }], x: 755, y: 340, side: "left" },
      { key: "descend", move: "Open the blast door", title: "They hand you a burning drive.", body: "\"No time. We aren't orbiting Earth anymore.\" Behind them, the planet's continents are all wrong.", trail: "You let yourself aboard.", stats: [{ label: "Black-box secured", good: true }, { label: "Secret unlocked", good: true }, { label: "Airlock unsealed", good: false }], x: 465, y: 660, side: "right" },
    ],
  },
  {
    id: "rooftop", name: "Midnight Vault", genre: "Heist",
    story: {
      arrive: { kicker: "00:12 left", title: "Your crew just sealed the vault.", body: "Red lasers sweep the marble floor. You're still inside." },
      signal: { kicker: "Live feed", title: "The getaway van is pulling away.", body: "Through the cracked gold door, the real target is still glowing." },
      choose: { kicker: "Move now", title: "Two beams cross your path.", body: "Lockdown shutters drop in three seconds." },
    },
    decideMs: 3800,
    fallback: "hide", fallbackKicker: "Grid locked",
    choices: [
      { key: "jump", move: "Slide under the sweep", title: "Clean through by a hair.", body: "You snatch the bearer ledger off the plinth and kill the lobby power before the shutters drop.", trail: "You cleared the midnight grid.", stats: [{ label: "Target secured", good: true }, { label: "Ghost bonus", good: true }, { label: "Crew burned", good: false }], x: 532, y: 630, side: "right" },
      { key: "zip", move: "Invert the laser grid", title: "You trapped your own crew.", body: "The override locks their escape elevator in the lobby while the rooftop skylight pops open for you.", trail: "You turned the grid on your crew.", stats: [{ label: "Skylight open", good: true }, { label: "Full payout", good: true }, { label: "Police inbound", good: false }], x: 600, y: 470, side: "left" },
      { key: "hide", move: "Slip into the open vault", title: "Someone beat you here.", body: "A rival thief is already packing the vault—and tosses you a grapple line for a 50/50 split.", trail: "You teamed up with a rival.", stats: [{ label: "Rival allied", good: true }, { label: "Escape gear", good: true }, { label: "Split payout", good: false }], x: 610, y: 280, side: "right" },
    ],
  },
  {
    id: "snowball", name: "Crownfall", genre: "Arena",
    story: {
      arrive: { kicker: "Final 4", title: "The sky-citadel is breaking apart.", body: "One emerald bridge left to the extraction spire." },
      signal: { kicker: "Ambush", title: "Two rivals lock onto your flank.", body: "The bridge pylons crack under their footsteps." },
      choose: { kicker: "Final move", title: "The span snaps behind you.", body: "Ten meters of open sky to the crown." },
    },
    decideMs: 8000,
    fallback: "build", fallbackKicker: "Span gave way",
    choices: [
      { key: "charge", move: "Overcharge & leap", title: "Boots hit obsidian steel.", body: "You clear the rift as the bridge collapses behind you, sending both pursuers into the cloud sea.", trail: "You claimed the crown spire.", stats: [{ label: "Crown claimed", good: true }, { label: "2 rivals out", good: true }, { label: "Thrusters burnt", good: false }], x: 600, y: 360, side: "right" },
      { key: "build", move: "Cut the energy tether", title: "You slingshot above the spire.", body: "The snapped emerald conduit whips you onto the highest tower—full view of the final circle.", trail: "You rode the rift conduit.", stats: [{ label: "High ground", good: true }, { label: "Style clutch", good: true }, { label: "Zero cover", good: false }], x: 746, y: 460, side: "left" },
      { key: "truce", move: "Catch your rival's hand", title: "A sudden 2v2 twist.", body: "You haul them up onto the ledge. Now you hunt the remaining squad together for the crown.", trail: "You forged a rift alliance.", stats: [{ label: "Duo forged", good: true }, { label: "Both alive", good: true }, { label: "Trust fragile", good: false }], x: 498, y: 600, side: "right" },
    ],
  },
];

/** The first line of each world, which is also what its card in the feed says. */
export const openings = Object.fromEntries(playables.map(p => [p.id, p.story.arrive.title])) as Record<PlayId, string>;

/** Trail entries are versioned with the story, so a returning visitor never sees a line they didn't live. */
const trailId = (world: PlayId, key: string) => `${world}:${key}:2`;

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
  const art = PORTAL_ART[world];
  return (
    <div
      className="casual-reel-stage"
      data-world={world}
      data-beat={beat}
      data-choice={choice ?? "none"}
      role="img"
      aria-label={label}
    >
      <img
        src={art.portrait}
        alt=""
        width={900}
        height={1600}
        loading="eager"
        decoding="async"
        draggable={false}
        className="casual-reel-artwork"
        aria-hidden="true"
      />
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
        <p>An airlock opening in the dark. A laser grid closing in. A citadel bridge about to snap.</p>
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
              {world.id === "archive" && <CasualSecret id="bottle" className="casual-bottle" label="A drifting black-box beacon">
                <svg viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(-18 20 20)"><rect x="11" y="10" width="18" height="20" rx="4" fill="#0d1726" stroke="#7dd3fc" strokeWidth="1.6" /><rect x="15" y="15" width="10" height="4" rx="1" fill="#38bdf8" opacity=".9" /><circle cx="20" cy="24" r="2.2" fill="#f87171" /><path d="M20 5v5" stroke="#7dd3fc" strokeWidth="1.6" strokeLinecap="round" /></g></svg>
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
