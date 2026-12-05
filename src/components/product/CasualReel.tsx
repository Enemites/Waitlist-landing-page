import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp, Check, Footprints, MoonStar, Pause, Play, RadioTower, Send, Split, Waves } from "lucide-react";
import { type ArchiveBeat } from "./TidalArchiveScene";
import CasualPortalArt from "./CasualPortalScenes";
import { CasualBurst, CasualSecret, useCasualGame } from "./CasualGame";

/*
 * A feed of playable openings across three contrasting genres and moods:
 * Last Train 00:04 (rainy midnight mystery), Paper Drift (golden-hour coastal arcade),
 * and Kitchen Chaos (pop-art party meltdown). Every opening runs like a live motion-graphics
 * story reel and reacts immediately to the player's move.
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

// One line of situation per beat. Each world has its own tone, pace, and twist.
const playables: Playable[] = [
  {
    id: "archive", name: "Last Train 00:04", genre: "Mystery",
    story: {
      arrive: { kicker: "00:04 AM", title: "The train stopped at a blank station.", body: "No name on the tiles. Just rain and warm sodium light." },
      signal: { kicker: "Announcement", title: "The PA calls out your name.", body: "A yellow umbrella waits in the open doorway." },
      choose: { kicker: "Doors closing", title: "The chime rings twice.", body: "Red door-lights start to blink." },
    },
    decideMs: 9000,
    fallback: "wave", fallbackKicker: "Chime faded",
    choices: [
      { key: "wave", move: "Step onto the platform", title: "The train vanishes in mist.", body: "Under the yellow umbrella sits a ticket dated ten years ago—stamped with the exact minute you left home.", trail: "You stepped off at 00:04.", stats: [{ label: "Lost ticket found", good: true }, { label: "Memory unlocked", good: true }, { label: "Last train gone", good: false }], x: 590, y: 515, side: "right" },
      { key: "read", move: "Pull the emergency brake", title: "Every station light flares white.", body: "The blank tiles reveal a hidden metro map of stops that only appear between midnight and 00:05.", trail: "You revealed the hidden line.", stats: [{ label: "Secret map", good: true }, { label: "Time paused", good: true }, { label: "Alarm triggered", good: false }], x: 640, y: 265, side: "left" },
      { key: "descend", move: "Stay in the warm carriage", title: "The doors hiss shut behind you.", body: "As the train accelerates into the tunnel, the person with the yellow umbrella is now sitting across from you.", trail: "You stayed aboard past 00:04.", stats: [{ label: "New passenger", good: true }, { label: "Next mystery", good: true }, { label: "No way back", good: false }], x: 470, y: 650, side: "right" },
    ],
  },
  {
    id: "rooftop", name: "Paper Drift", genre: "Arcade",
    story: {
      arrive: { kicker: "Golden hour", title: "Your paper plane caught a gale.", body: "It's carrying a secret note across the whole town." },
      signal: { kicker: "Crosswind", title: "A seagull just locked onto it.", body: "The bakery chimney blasts a warm updraft below." },
      choose: { kicker: "Catch it", title: "One gust left before the harbor.", body: "Steer the glide before it hits the sea." },
    },
    decideMs: 4800,
    fallback: "jump", fallbackKicker: "Gust carried it",
    choices: [
      { key: "jump", move: "Ride the bakery updraft", title: "Sky-high loop over Main Street.", body: "Warm cinnamon air rockets your plane above the roofs—and drops it straight onto their balcony.", trail: "You rode the cinnamon updraft.", stats: [{ label: "Note delivered", good: true }, { label: "Perfect landing", good: true }, { label: "Smells like toast", good: false }], x: 465, y: 550, side: "right" },
      { key: "zip", move: "Thread the clocktower bell", title: "A chime shakes the whole square.", body: "The brass echo scares off the gull and spirals your note onto a dry lily pad in the courtyard.", trail: "You rang the harbor bell.", stats: [{ label: "Gull outsmarted", good: true }, { label: "Style bonus", good: true }, { label: "Whole town looked", good: false }], x: 750, y: 525, side: "left" },
      { key: "hide", move: "Race the gull to the pier", title: "You beat it by a wingtip.", body: "The gull drops a shiny brass key in trade as you snag the letter right off the harbor railing.", trail: "You outflew the harbor gull.", stats: [{ label: "Note saved", good: true }, { label: "Mystery key", good: true }, { label: "Soaked shoes", good: false }], x: 730, y: 310, side: "left" },
    ],
  },
  {
    id: "snowball", name: "Kitchen Chaos", genre: "Party",
    story: {
      arrive: { kicker: "Dinner rush", title: "The VIP critic just sat down.", body: "And your signature soup just caught fire." },
      signal: { kicker: "00:15 left", title: "The waiter's hand is on the door.", body: "Three teammates are yelling three different recipes." },
      choose: { kicker: "Plate it", title: "Flames kiss the range hood.", body: "One move to save the Michelin star." },
    },
    decideMs: 6500,
    fallback: "charge", fallbackKicker: "Timer buzzed",
    choices: [
      { key: "charge", move: "Call it a tableside flambé", title: "The whole dining room gasps.", body: "You march the blazing copper pot straight to Table 4. The critic takes one bite and gives a standing ovation.", trail: "You turned a fire into flambé.", stats: [{ label: "5-star review", good: true }, { label: "Viral moment", good: true }, { label: "Singed eyebrows", good: false }], x: 590, y: 470, side: "right" },
      { key: "build", move: "Douse it with espresso", title: "Accidentally invented a masterpiece.", body: "The smoky coffee glaze caramelizes the broth—three food bloggers immediately ask for the recipe.", trail: "You invented espresso bisque.", stats: [{ label: "New signature dish", good: true }, { label: "Fire out", good: true }, { label: "Barista furious", good: false }], x: 755, y: 325, side: "left" },
      { key: "truce", move: "Serve the dishwasher's ramen", title: "Best bowl the critic ever had.", body: "The dishwasher gets promoted to head chef on the spot, and your crew survives the night with 5 stars.", trail: "You served the secret ramen.", stats: [{ label: "Kitchen saved", good: true }, { label: "New head chef", good: true }, { label: "Ego bruised", good: false }], x: 480, y: 625, side: "right" },
    ],
  },
];

/** The first line of each world, which is also what its card in the feed says. */
export const openings = Object.fromEntries(playables.map(p => [p.id, p.story.arrive.title])) as Record<PlayId, string>;

/** Trail entries are versioned with the story, so a returning visitor never sees a line they didn't live. */
const trailId = (world: PlayId, key: string) => `${world}:${key}:3`;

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
        <p>A phantom train at 00:04. A runaway paper plane. A VIP soup catching fire.</p>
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
              {world.id === "archive" && <CasualSecret id="bottle" className="casual-bottle" label="A stamped metro ticket on the platform">
                <svg viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(-14 20 20)"><rect x="7" y="12" width="26" height="16" rx="3" fill="#fef08a" stroke="#f59e0b" strokeWidth="1.5" /><path d="M15 12v16" stroke="#b45309" strokeWidth="1.2" strokeDasharray="2 2" /><rect x="18" y="16" width="11" height="3" rx="1" fill="#1e293b" opacity=".8" /><rect x="18" y="21" width="7" height="2.5" rx="1" fill="#f43f5e" /></g></svg>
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
