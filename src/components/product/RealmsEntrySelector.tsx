import { useRef, type CSSProperties, type KeyboardEvent } from "react";
import { ArrowUpRight, Check, Cpu, MousePointerClick, Sparkles, Swords } from "lucide-react";

import { useReducedMotion } from "@/hooks/useReducedMotion";

export type EntryId = "casual" | "focused" | "competitive";

type EntrySelectorProps = {
  value: EntryId;
  onChange: (next: EntryId, source?: "pointer" | "keyboard") => void;
};

/**
 * Three routes across one open topographic realm, listed west to east.
 * No enclosing card frame — the field sits directly on the open white section canvas,
 * with tactile clickable destination nodes and dramatic signature vibe FX per mode:
 * - Competitive: flying championship swords clash with slash trails, shield crest & sparks.
 * - Focused: high-tech gyroscopic HUD, hex core, clamping brackets & outward circuit traces.
 * - Casual: mysterious creative portal rift, astrolabe rings, keyhole spark, prisms & curiosity wisps.
 */
const entries = [
  {
    id: "competitive",
    label: "Competitive",
    reason: "Face another team",
    routes: [
      "M480 440C400 412 356 362 320 304C292 258 276 214 248 180",
      "M12 92C58 90 108 102 156 124C190 140 222 150 248 180",
    ],
    end: { x: 248, y: 172 },
    rival: { x: 12, y: 92 },
    cardPos: { left: "24%", top: "61%" },
  },
  {
    id: "focused",
    label: "Focused",
    reason: "Pursue a field",
    routes: ["M480 440C482 390 506 350 500 300S474 222 480 180"],
    end: { x: 480, y: 165 },
    cardPos: { left: "50%", top: "56%" },
  },
  {
    id: "casual",
    label: "Casual",
    reason: "Follow the unknown",
    routes: [
      "M480 440C508 418 542 410 558 384C576 354 546 330 574 306C604 282 642 320 674 300C706 280 682 252 714 240C730 234 742 232 754 228",
    ],
    end: { x: 754, y: 228 },
    cardPos: { left: "78%", top: "67%" },
  },
] as const;

const TRAILHEAD = { x: 480, y: 440 };

const TRAVEL: Record<EntryId, { seconds: number; ease: string }> = {
  casual: { seconds: 8.5, ease: "cubic-bezier(.45, 0, .55, 1)" },
  focused: { seconds: 3.4, ease: "linear" },
  competitive: { seconds: 2.0, ease: "cubic-bezier(.3, 0, .2, 1)" },
};

function ModeIcon({ id }: { id: EntryId }) {
  if (id === "competitive") return <Swords size={18} strokeWidth={2.2} aria-hidden="true" />;
  if (id === "focused") return <Cpu size={18} strokeWidth={2.2} aria-hidden="true" />;
  return <Sparkles size={18} strokeWidth={2.2} aria-hidden="true" />;
}

function Marker({ id, x, y, selected }: { id: EntryId; x: number; y: number; selected: boolean }) {
  return (
    <g className={`route-pin${selected ? " is-selected" : ""}`}>
      <circle className="route-pin-beacon" cx={x} cy={y} r={selected ? 22 : 16} />
      <circle className="route-pin-halo" cx={x} cy={y} r={11} />
      {id === "focused" ? (
        <path className="route-marker" d={`M${x} ${y - 8}l7.5 12h-15Z`} />
      ) : id === "competitive" ? (
        <path className="route-marker" d={`M${x - 1} ${y + 8}V${y - 14}h14l-4 5.5 4 5.5H${x + 1}V${y + 8}Z`} />
      ) : (
        <circle className="route-marker route-marker--open" cx={x} cy={y} r="6.5" />
      )}
    </g>
  );
}

/** Dramatic mode-switch signature FX anchored to each destination on the open SVG field. */
function ModeVibeBurst({ mode }: { mode: EntryId }) {
  if (mode === "competitive") {
    // High-stakes Arena Clash: sculpted gold & crimson swords sweep in with slash trails, shield crest, 3 shockwaves & 12 sparks
    const cx = 248;
    const cy = 122;
    const sparks = [
      { dx: -54, dy: -42 },
      { dx: 56, dy: -38 },
      { dx: -64, dy: 8 },
      { dx: 66, dy: 12 },
      { dx: -32, dy: -62 },
      { dx: 34, dy: -58 },
      { dx: -44, dy: 40 },
      { dx: 46, dy: 36 },
      { dx: 0, dy: -68 },
      { dx: -60, dy: -16 },
      { dx: 62, dy: -14 },
      { dx: 0, dy: 48 },
    ];
    return (
      <g key="vibe-competitive" className="vibe-fx vibe-fx--competitive" aria-hidden="true">
        <defs>
          <linearGradient id="blade-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fffbeb" />
            <stop offset="55%" stopColor="#fde68a" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
          <linearGradient id="blade-crimson" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff1f2" />
            <stop offset="55%" stopColor="#fecaca" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
        </defs>

        {/* Curved kinetic sword-slash speed arcs */}
        <path className="vibe-slash vibe-slash--left" d={`M${cx - 96} ${cy - 44} Q ${cx - 48} ${cy - 86} ${cx + 22} ${cy - 18}`} pathLength={1} />
        <path className="vibe-slash vibe-slash--right" d={`M${cx + 96} ${cy - 44} Q ${cx + 48} ${cy - 86} ${cx - 22} ${cy - 18}`} pathLength={1} />

        {/* Subtle championship shield emblem blooming behind the crossed blades */}
        <g transform={`translate(${cx} ${cy + 4})`}>
          <path
            className="vibe-shield"
            d="M0 -30 L24 -20 V4 C24 22 12 34 0 40 C-12 34 -24 22 -24 4 V-20 Z"
          />
        </g>

        {/* Triple impact shockwaves */}
        <circle className="vibe-shockwave" cx={cx} cy={cy} r="15" />
        <circle className="vibe-shockwave vibe-shockwave--2" cx={cx} cy={cy} r="15" />
        <circle className="vibe-shockwave vibe-shockwave--3" cx={cx} cy={cy} r="15" />

        {/* Left Champion Gold Sword */}
        <g transform={`translate(${cx} ${cy})`}>
          <g className="vibe-sword vibe-sword--left">
            <g transform="rotate(-44)">
              <path d="M-5.5 16 L-4.2 -50 L0 -66 L4.2 -50 L5.5 16 Z" fill="url(#blade-gold)" stroke="#92400e" strokeWidth="1.5" />
              <path d="M0 -63 L0 16" stroke="#b45309" strokeWidth="1.3" opacity=".75" />
              <path d="M-18 14 L-15 20 H15 L18 14 Z" fill="#d97706" stroke="#78350f" strokeWidth="1.1" />
              <rect x="-3.5" y="20" width="7" height="16" rx="2" fill="#451a03" />
              <circle cx="0" cy="39" r="5" fill="#f59e0b" stroke="#78350f" strokeWidth="1.1" />
            </g>
          </g>
        </g>

        {/* Right Rival Crimson Sword */}
        <g transform={`translate(${cx} ${cy})`}>
          <g className="vibe-sword vibe-sword--right">
            <g transform="rotate(44)">
              <path d="M-5.5 16 L-4.2 -50 L0 -66 L4.2 -50 L5.5 16 Z" fill="url(#blade-crimson)" stroke="#991b1b" strokeWidth="1.5" />
              <path d="M0 -63 L0 16" stroke="#dc2626" strokeWidth="1.3" opacity=".7" />
              <path d="M-18 14 L-15 20 H15 L18 14 Z" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.1" />
              <rect x="-3.5" y="20" width="7" height="16" rx="2" fill="#291212" />
              <circle cx="0" cy="39" r="5" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.1" />
            </g>
          </g>
        </g>

        {/* Blinding clash starburst */}
        <path
          className="vibe-clash-flash"
          d={`M${cx} ${cy - 28} L${cx + 6} ${cy - 6} L${cx + 28} ${cy} L${cx + 6} ${cy + 6} L${cx} ${cy + 28} L${cx - 6} ${cy + 6} L${cx - 28} ${cy} L${cx - 6} ${cy - 6} Z`}
        />

        {/* 12 flying metallic clash sparks */}
        {sparks.map((sp, i) => (
          <line
            key={i}
            className="vibe-spark"
            x1={cx}
            y1={cy}
            x2={cx + sp.dx * 0.34}
            y2={cy + sp.dy * 0.34}
            style={{ "--dx": `${sp.dx}px`, "--dy": `${sp.dy}px`, animationDelay: `${0.2 + i * 0.012}s` } as CSSProperties}
          />
        ))}
      </g>
    );
  }

  if (mode === "focused") {
    // High-Tech Precision HUD: hexagonal neural core, dual counter-rotating telemetry rings, clamping brackets & outward circuit branches
    const cx = 480;
    const cy = 165;
    return (
      <g key="vibe-focused" className="vibe-fx vibe-fx--focused" aria-hidden="true">
        <defs>
          <linearGradient id="focus-laser-v" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0" />
            <stop offset="45%" stopColor="#4f7a0c" stopOpacity=".55" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="focus-laser-h" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#0d9488" stopOpacity="0" />
            <stop offset="50%" stopColor="#10b981" stopOpacity=".6" />
            <stop offset="100%" stopColor="#0d9488" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Dual-axis optical calibration laser beams */}
        <rect className="vibe-focus-beam" x={cx - 1.5} y={14} width="3" height="295" rx="1.5" fill="url(#focus-laser-v)" />
        <rect className="vibe-focus-hbar" x={cx - 125} y={cy - 1.2} width="250" height="2.4" rx="1.2" fill="url(#focus-laser-h)" />

        {/* 4 Outward-drawing precision circuit branches from summit */}
        <g className="vibe-circuit-branches">
          <path className="vibe-circuit-path" d={`M${cx - 46} ${cy - 28} L${cx - 76} ${cy - 58} H${cx - 122}`} pathLength={1} />
          <circle className="vibe-circuit-dot" cx={cx - 122} cy={cy - 58} r="3.8" />

          <path className="vibe-circuit-path" d={`M${cx + 46} ${cy - 28} L${cx + 76} ${cy - 58} H${cx + 122}`} pathLength={1} />
          <circle className="vibe-circuit-dot" cx={cx + 122} cy={cy - 58} r="3.8" />

          <path className="vibe-circuit-path" d={`M${cx - 52} ${cy + 20} L${cx - 82} ${cy + 50} H${cx - 116}`} pathLength={1} />
          <circle className="vibe-circuit-dot" cx={cx - 116} cy={cy + 50} r="3.4" />

          <path className="vibe-circuit-path" d={`M${cx + 52} ${cy + 20} L${cx + 82} ${cy + 50} H${cx + 116}`} pathLength={1} />
          <circle className="vibe-circuit-dot" cx={cx + 116} cy={cy + 50} r="3.4" />
        </g>

        <g transform={`translate(${cx} ${cy})`}>
          {/* Outer segmented telemetry HUD ring (clockwise) */}
          <g className="vibe-reticle-dial">
            <circle r="72" fill="none" stroke="#0d9488" strokeWidth="1.3" strokeDasharray="18 12 4 12" opacity=".6" />
            <circle r="56" fill="none" stroke="#4f7a0c" strokeWidth="1.5" strokeDasharray="3 7" opacity=".75" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <line key={deg} x1="0" y1="-78" x2="0" y2="-66" stroke={deg % 90 === 0 ? "#4f7a0c" : "#0d9488"} strokeWidth={deg % 90 === 0 ? "2" : "1.2"} transform={`rotate(${deg})`} />
            ))}
          </g>

          {/* Inner counter-rotating hexagonal tech core */}
          <g className="vibe-hex-core">
            <polygon points="0,-36 31,-18 31,18 0,36 -31,18 -31,-18" fill="#10b981" fillOpacity=".07" stroke="#10b981" strokeWidth="1.6" />
            <circle r="24" fill="none" stroke="#4f7a0c" strokeWidth="1.2" strokeDasharray="10 6" opacity=".7" />
          </g>

          {/* 4 Clamping corner lock-on brackets */}
          <g className="vibe-brackets">
            <path d="M-50 -28 V-50 H-28" fill="none" stroke="#3f6212" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M28 -50 H50 V-28" fill="none" stroke="#3f6212" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M50 28 V50 H28" fill="none" stroke="#3f6212" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M-28 50 H-50 V28" fill="none" stroke="#3f6212" strokeWidth="2.6" strokeLinecap="round" />
          </g>

          {/* Expanding telemetry radar pulse */}
          <circle className="vibe-focus-pulse" r="20" fill="none" stroke="#10b981" strokeWidth="2" />
        </g>
      </g>
    );
  }

  // Casual: Mysterious · Creative · Curiosity-Driven — enigmatic astrolabe rift, creative brushstroke ribbon, floating prisms, keyhole spark & '?' glyphs
  const cx = 754;
  const cy = 224;
  const curiosities = [
    { x: cx - 64, y: cy - 52, s: 1.15, c: "#6366f1", d: "0.06s", kind: "star" },
    { x: cx + 56, y: cy - 64, s: 1.0, c: "#06b6d4", d: "0.14s", kind: "prism" },
    { x: cx + 76, y: cy - 8, s: 0.9, c: "#f59e0b", d: "0.2s", kind: "star" },
    { x: cx - 76, y: cy - 6, s: 0.9, c: "#8b5cf6", d: "0.18s", kind: "prism" },
    { x: cx + 8, y: cy - 82, s: 1.25, c: "#f59e0b", d: "0.04s", kind: "star" },
  ] as const;

  return (
    <g key="vibe-casual" className="vibe-fx vibe-fx--casual" aria-hidden="true">
      <defs>
        <linearGradient id="casual-arc-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6366f1" stopOpacity="0" />
          <stop offset="35%" stopColor="#8b5cf6" />
          <stop offset="70%" stopColor="#06b6d4" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>

      {/* Sweeping iridescent creative brushstroke ribbon */}
      <path
        className="vibe-casual-arc"
        d="M560 128 C 636 68, 718 118, 864 176"
        fill="none"
        stroke="url(#casual-arc-grad)"
        strokeWidth="3.2"
        strokeLinecap="round"
        pathLength={1}
      />

      {/* Mysterious counter-rotating dimensional portal & creative kaleidoscope */}
      <g transform={`translate(${cx} ${cy})`}>
        <g className="vibe-portal-outer">
          <circle r="54" fill="none" stroke="#6366f1" strokeWidth="1.4" strokeDasharray="3 8" opacity=".7" />
          <circle r="40" fill="none" stroke="#06b6d4" strokeWidth="1.4" strokeDasharray="12 6" opacity=".75" />
          {/* Tiny orbiting crescent */}
          <path d="M51 -6 A6 6 0 1 0 57 4 A4.6 4.6 0 1 1 51 -6 Z" fill="#f59e0b" />
        </g>
        <g className="vibe-portal-inner">
          <polygon points="0,-32 32,0 0,32 -32,0" fill="#6366f1" fillOpacity=".07" stroke="#8b5cf6" strokeWidth="1.4" />
          <polygon points="0,-24 24,0 0,24 -24,0" fill="none" stroke="#f59e0b" strokeWidth="1.1" transform="rotate(45)" opacity=".75" />
        </g>
        {/* Glowing mysterious pulse ring */}
        <circle className="vibe-portal-pulse" r="18" fill="none" stroke="#6366f1" strokeWidth="2" />
      </g>

      {/* Floating curiosity '?' glyph sparks emerging from the rift */}
      <text x={cx - 48} y={cy - 70} className="vibe-casual-q" style={{ animationDelay: "0.14s" } as CSSProperties}>?</text>
      <text x={cx + 68} y={cy - 44} className="vibe-casual-q vibe-casual-q--alt" style={{ animationDelay: "0.24s" } as CSSProperties}>?</text>

      {/* Popping origami prisms & constellation wonder stars */}
      {curiosities.map((st, i) => (
        <g key={i} transform={`translate(${st.x} ${st.y})`}>
          {st.kind === "prism" ? (
            <g className="vibe-casual-star" style={{ animationDelay: st.d } as CSSProperties}>
              <polygon
                points="0,-10 8,0 0,10 -8,0"
                fill={st.c}
                fillOpacity=".22"
                stroke={st.c}
                strokeWidth="1.6"
                transform={`scale(${st.s})`}
              />
            </g>
          ) : (
            <path
              className="vibe-casual-star"
              style={{ animationDelay: st.d } as CSSProperties}
              d="M0 -11 L2.8 -2.8 L11 0 L2.8 2.8 L0 11 L-2.8 2.8 L-11 0 L-2.8 -2.8 Z"
              fill={st.c}
              transform={`scale(${st.s})`}
            />
          )}
        </g>
      ))}
    </g>
  );
}

export default function RealmsEntrySelector({ value, onChange }: EntrySelectorProps) {
  const reduce = useReducedMotion();
  const tabRefs = useRef<Record<EntryId, HTMLButtonElement | null>>({
    casual: null,
    focused: null,
    competitive: null,
  });

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentId: EntryId) {
    const currentIndex = entries.findIndex((entry) => entry.id === currentId);
    let nextIndex: number;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        nextIndex = (currentIndex + 1) % entries.length;
        break;
      case "ArrowLeft":
      case "ArrowUp":
        nextIndex = (currentIndex + entries.length - 1) % entries.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = entries.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const next = entries[nextIndex].id;
    onChange(next, "keyboard");
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="route-selector" data-selected={value}>
      <div className={`route-map-stage route-map-stage--${value}`} data-mode={value}>
        {!reduce && <div key={`wash-${value}`} className={`route-stage-wash route-stage-wash--${value}`} aria-hidden="true" />}
        <div className="route-map">
          <div className="route-map-canvas">
            <div className="route-map-terrain" aria-hidden="true" />
            {entries.map((entry) => (
              <div key={entry.id} className={`route-map-terrain route-map-terrain--${entry.id}`} aria-hidden="true" />
            ))}

            <svg className="route-map-overlay" viewBox="0 0 960 460" aria-hidden="true">
              {entries.map((entry) => {
                const selected = value === entry.id;
                return (
                  <g
                    key={entry.id}
                    className={`route route--${entry.id}${selected ? " is-selected" : ""}`}
                    onClick={() => onChange(entry.id, "pointer")}
                  >
                    {entry.routes.map((d) => (
                      <g key={d}>
                        <path className="route-hit" d={d} />
                        <path className="route-trail" d={d} />
                        <path className="route-casing" d={d} pathLength={1} />
                        <path className="route-line" d={d} pathLength={1} />
                        {selected && !reduce && (
                          <path
                            className="route-pulse"
                            d={d}
                            pathLength={1}
                            style={{
                              "--travel": `${TRAVEL[entry.id].seconds}s`,
                              "--travel-ease": TRAVEL[entry.id].ease,
                            } as CSSProperties}
                          />
                        )}
                      </g>
                    ))}
                    {"rival" in entry && <circle className="route-rival" cx={entry.rival.x} cy={entry.rival.y} r="5.5" />}
                    <Marker id={entry.id} x={entry.end.x} y={entry.end.y} selected={selected} />
                  </g>
                );
              })}

              {!reduce && <ModeVibeBurst mode={value} />}

              <g className="route-start">
                <circle cx={TRAILHEAD.x} cy={TRAILHEAD.y} r="13" className="route-start-ring" />
                <circle cx={TRAILHEAD.x} cy={TRAILHEAD.y} r="4.5" />
              </g>
            </svg>
          </div>

          {/* Unmistakably clickable interactive mode switcher nodes positioned directly on the open field */}
          <div className="route-nodes" role="tablist" aria-label="Choose a Realms mode">
            {entries.map((entry) => {
              const selected = value === entry.id;
              return (
                <button
                  key={entry.id}
                  ref={(node) => {
                    tabRefs.current[entry.id] = node;
                  }}
                  type="button"
                  role="tab"
                  id={`entry-${entry.id}`}
                  aria-selected={selected}
                  aria-controls={`path-${entry.id}`}
                  tabIndex={selected ? 0 : -1}
                  className={`route-node route-node--${entry.id}${selected ? " is-selected" : ""}`}
                  style={{ "--nx": entry.cardPos.left, "--ny": entry.cardPos.top } as CSSProperties}
                  onClick={(event) => onChange(entry.id, event.detail === 0 ? "keyboard" : "pointer")}
                  onKeyDown={(event) => handleKeyDown(event, entry.id)}
                >
                  <span className="route-node-icon">
                    <ModeIcon id={entry.id} />
                  </span>
                  <span className="route-node-copy">
                    <span className="route-node-top">
                      <strong className="route-node-name">{entry.label}</strong>
                      <span className="route-node-state" aria-hidden="true">
                        {selected ? <Check size={12} strokeWidth={3} /> : <ArrowUpRight size={13} strokeWidth={2.4} />}
                      </span>
                    </span>
                    <span className="route-node-reason">{entry.reason}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="route-map-hint" aria-hidden="true">
          <MousePointerClick size={14} strokeWidth={2} />
          <span>Click any destination on the field to switch mode</span>
        </p>
      </div>
    </div>
  );
}
