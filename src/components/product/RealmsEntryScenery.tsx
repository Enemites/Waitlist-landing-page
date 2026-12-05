import type { CSSProperties } from "react";

/**
 * Full-bleed atmospheric scenery floating directly on the open white Realms field section:
 * - Casual: mysterious, creative, curiosity-driven — rotating celestial astrolabe & keyhole portal,
 *   constellation threads, floating origami prisms, curiosity glyphs, iridescent wisps, misty ridges.
 * - Focused: high-tech precision engineering — architectural blueprint dot grid, animated 45° PCB
 *   circuit traces with traveling data pulses, gyroscopic HUD rings, laser scanline, micro-telemetry tags.
 * - Competitive: high-stakes competitions — waving dual team banners, tournament bracket crest,
 *   arena spotlight, colosseum tiers, and rising golden/crimson forge embers.
 */

function ridge(seed: number, base: number, amp: number, width = 1440, height = 220) {
  const points: string[] = [];
  for (let x = -60; x <= width + 60; x += 24) {
    const t = x / width;
    const y =
      base -
      amp *
        (0.6 * Math.pow(Math.abs(Math.sin(t * 4.3 + seed)), 1.6) +
          0.3 * Math.pow(Math.abs(Math.sin(t * 11.1 + seed * 2.3)), 1.3) +
          0.12 * Math.sin(t * 31.3 + seed * 4.1));
    points.push(`${x} ${y.toFixed(1)}`);
  }
  return `M-60 ${height}L${points.join("L")}L${width + 60} ${height}Z`;
}

const wisps = [
  { left: "10%", top: "68%", color: "#6366f1", delay: "-0.3s", dur: "5.2s", size: 6 },
  { left: "17%", top: "48%", color: "#06b6d4", delay: "-2.1s", dur: "6.0s", size: 5 },
  { left: "26%", top: "74%", color: "#f59e0b", delay: "-1.1s", dur: "4.8s", size: 5 },
  { left: "38%", top: "24%", color: "#8b5cf6", delay: "-3.2s", dur: "5.6s", size: 4 },
  { left: "64%", top: "22%", color: "#06b6d4", delay: "-1.7s", dur: "5.4s", size: 5 },
  { left: "78%", top: "62%", color: "#6366f1", delay: "-0.8s", dur: "4.9s", size: 6 },
  { left: "86%", top: "38%", color: "#f59e0b", delay: "-2.6s", dur: "5.8s", size: 5 },
  { left: "92%", top: "68%", color: "#a855f7", delay: "-1.4s", dur: "6.2s", size: 4 },
];

function CasualScenery() {
  return (
    <>
      {/* Left: Mysterious rotating celestial astrolabe + enigmatic keyhole of the unknown */}
      <svg className="scn-astrolabe" viewBox="-160 -160 320 320">
        <defs>
          <linearGradient id="scn-astro-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity=".5" />
            <stop offset="55%" stopColor="#06b6d4" stopOpacity=".35" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity=".45" />
          </linearGradient>
        </defs>
        <g className="scn-astro-outer">
          <circle r="126" fill="none" stroke="url(#scn-astro-grad)" strokeWidth="1.2" strokeDasharray="3 9" />
          <circle r="102" fill="none" stroke="#6366f1" strokeOpacity=".2" strokeWidth="1" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line key={deg} x1="0" y1="-132" x2="0" y2="-118" stroke="#6366f1" strokeOpacity=".32" strokeWidth="1.4" transform={`rotate(${deg})`} />
          ))}
          {/* Orbiting crescent */}
          <path d="M98 -8 A10 10 0 1 0 108 6 A7.5 7.5 0 1 1 98 -8 Z" fill="#f59e0b" fillOpacity=".7" />
        </g>
        <g className="scn-astro-inner">
          <polygon points="0,-68 68,0 0,68 -68,0" fill="none" stroke="#8b5cf6" strokeOpacity=".26" strokeWidth="1.2" />
          <circle r="48" fill="none" stroke="#06b6d4" strokeOpacity=".24" strokeWidth="1" strokeDasharray="6 6" />
        </g>
        {/* Enigmatic keyhole silhouette */}
        <circle cx="0" cy="-7" r="9" fill="#6366f1" fillOpacity=".18" stroke="#6366f1" strokeOpacity=".5" strokeWidth="1.4" />
        <path d="M-4 0 L-7 19 H7 L4 0 Z" fill="#6366f1" fillOpacity=".18" stroke="#6366f1" strokeOpacity=".5" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>

      {/* Right: Creative constellation map + floating origami prisms + curiosity glyphs */}
      <svg className="scn-constellation" viewBox="0 0 340 320">
        <defs>
          <linearGradient id="scn-ribbon-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity=".08" />
            <stop offset="50%" stopColor="#06b6d4" stopOpacity=".45" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity=".12" />
          </linearGradient>
        </defs>
        {/* Creative brushstroke swirl */}
        <path
          className="scn-creative-ribbon"
          d="M28 240 C 78 160, 128 220, 184 134 C 228 66, 282 110, 322 44"
          fill="none"
          stroke="url(#scn-ribbon-grad)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* Mysterious dotted constellation threads */}
        <path
          d="M74 78 L152 54 L236 108 L294 74 M152 54 L178 148 L266 196"
          fill="none"
          stroke="#6366f1"
          strokeOpacity=".22"
          strokeWidth="1.2"
          strokeDasharray="3 5"
        />
        {[
          { x: 74, y: 78, c: "#6366f1", r: 4 },
          { x: 152, y: 54, c: "#06b6d4", r: 5 },
          { x: 236, y: 108, c: "#f59e0b", r: 4.5 },
          { x: 294, y: 74, c: "#8b5cf6", r: 3.5 },
          { x: 178, y: 148, c: "#6366f1", r: 4 },
          { x: 266, y: 196, c: "#06b6d4", r: 4.5 },
        ].map((n, i) => (
          <g key={i} className="scn-const-node" style={{ animationDelay: `${i * -0.6}s` }}>
            <circle cx={n.x} cy={n.y} r={n.r * 2.2} fill={n.c} fillOpacity=".14" />
            <circle cx={n.x} cy={n.y} r={n.r} fill={n.c} fillOpacity=".75" />
          </g>
        ))}
        {/* Floating origami prism */}
        <g className="scn-prism" transform="translate(248 152)">
          <polygon points="0,-16 14,0 0,16 -14,0" fill="#6366f1" fillOpacity=".1" stroke="#6366f1" strokeOpacity=".45" strokeWidth="1.3" />
          <line x1="0" y1="-16" x2="0" y2="16" stroke="#06b6d4" strokeOpacity=".45" strokeWidth="1" />
        </g>
        {/* Subtle curiosity question-mark glyphs */}
        <text x="112" y="128" className="scn-curiosity-glyph" fill="#6366f1">?</text>
        <text x="278" y="138" className="scn-curiosity-glyph scn-curiosity-glyph--sm" fill="#f59e0b">?</text>
      </svg>

      {/* Floating mysterious glowing wisps */}
      <div className="scn-wisps">
        {wisps.map((w, i) => (
          <i
            key={i}
            style={{
              left: w.left,
              top: w.top,
              width: `${w.size}px`,
              height: `${w.size}px`,
              background: w.color,
              animationDelay: w.delay,
              animationDuration: w.dur,
            } as CSSProperties}
          />
        ))}
      </div>

      {/* Misty twilight indigo horizon ridges */}
      <svg className="scn-ridges" viewBox="0 0 1440 220" preserveAspectRatio="none">
        <defs>
          <linearGradient id="scn-ridge-front" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#faf9ff" />
            <stop offset="1" stopColor="#ffffff" />
          </linearGradient>
        </defs>
        <g className="scn-ridge scn-ridge--far">
          <path d={ridge(1.2, 145, 108)} fill="#eef0ff" />
          <path d={ridge(1.2, 145, 108).replace(/Z$/, "")} className="scn-ridge-rim" />
        </g>
        <g className="scn-ridge scn-ridge--mid">
          <path d={ridge(3.4, 178, 76)} fill="#f5f3ff" />
        </g>
        <path d={ridge(5.9, 208, 40)} fill="url(#scn-ridge-front)" />
      </svg>
    </>
  );
}

function FocusedScenery() {
  return (
    <>
      {/* Architectural tech blueprint coordinate matrix */}
      <div className="scn-tech-grid" />
      {/* Sweeping horizontal laser telemetry scanline */}
      <div className="scn-scanline" />

      {/* Left & Right 45° PCB / Circuit trace pathways with traveling data pulses */}
      <svg className="scn-circuits scn-circuits--left" viewBox="0 0 280 540" preserveAspectRatio="xMinYMid meet">
        <path className="scn-trace" d="M0 110 H72 L114 152 H186" />
        <path className="scn-trace scn-trace--pulse" d="M0 110 H72 L114 152 H186" pathLength={1} />
        <circle cx="186" cy="152" r="3.5" className="scn-trace-node" />

        <path className="scn-trace" d="M0 248 H54 L92 210 H148 L174 236" />
        <path className="scn-trace scn-trace--pulse scn-trace--pulse2" d="M0 248 H54 L92 210 H148 L174 236" pathLength={1} />
        <circle cx="174" cy="236" r="3.5" className="scn-trace-node" />

        <path className="scn-trace" d="M0 398 H88 L128 358 H192" />
        <path className="scn-trace scn-trace--pulse scn-trace--pulse3" d="M0 398 H88 L128 358 H192" pathLength={1} />
        <circle cx="192" cy="358" r="3.5" className="scn-trace-node" />
      </svg>

      <svg className="scn-circuits scn-circuits--right" viewBox="0 0 280 540" preserveAspectRatio="xMaxYMid meet">
        <path className="scn-trace" d="M280 128 H206 L166 168 H96" />
        <path className="scn-trace scn-trace--pulse scn-trace--pulse2" d="M280 128 H206 L166 168 H96" pathLength={1} />
        <circle cx="96" cy="168" r="3.5" className="scn-trace-node" />

        <path className="scn-trace" d="M280 278 H222 L182 238 H120" />
        <path className="scn-trace scn-trace--pulse" d="M280 278 H222 L182 238 H120" pathLength={1} />
        <circle cx="120" cy="238" r="3.5" className="scn-trace-node" />

        <path className="scn-trace" d="M280 412 H194 L154 372 H92" />
        <path className="scn-trace scn-trace--pulse scn-trace--pulse3" d="M280 412 H194 L154 372 H92" pathLength={1} />
        <circle cx="92" cy="372" r="3.5" className="scn-trace-node" />
      </svg>

      {/* Crisp minimal tech telemetry HUD labels at outer edges */}
      <div className="scn-hud-tag scn-hud-tag--tl">
        <span className="scn-hud-dot" />
        <span>SYS.LOCK // 48.0°N</span>
      </div>
      <div className="scn-hud-tag scn-hud-tag--tr">
        <span>TELEMETRY // 99.8%</span>
        <span className="scn-hud-dot" />
      </div>

      {/* Central gyroscopic precision telemetry lens */}
      <svg className="scn-lens" viewBox="-400 -400 800 800">
        <circle r="150" className="scn-lens-ring" />
        <circle r="235" className="scn-lens-ring scn-lens-ring--dashed" />
        <circle r="325" className="scn-lens-ring scn-lens-ring--faint" />
        <path d="M-265 -265 H-220 M-265 -265 V-220 M265 -265 H220 M265 -265 V-220 M-265 265 H-220 M-265 265 V220 M265 265 H220 M265 265 V220" className="scn-lens-bracket" />
        <line x1="-360" y1="0" x2="-245" y2="0" className="scn-lens-axis" />
        <line x1="245" y1="0" x2="360" y2="0" className="scn-lens-axis" />
        <line x1="0" y1="-360" x2="0" y2="-245" className="scn-lens-axis" />
        <line x1="0" y1="245" x2="0" y2="360" className="scn-lens-axis" />
      </svg>
    </>
  );
}

const banner = (style: CSSProperties) => style;
const embers = [
  { left: "10%", delay: "-0.4s", dur: "3.1s" },
  { left: "16%", delay: "-1.6s", dur: "2.7s" },
  { left: "23%", delay: "-0.9s", dur: "3.4s" },
  { left: "29%", delay: "-2.2s", dur: "2.9s" },
  { left: "35%", delay: "-1.1s", dur: "2.8s" },
  { left: "43%", delay: "-2.5s", dur: "3.3s" },
  { left: "54%", delay: "-0.7s", dur: "3.0s" },
  { left: "63%", delay: "-1.9s", dur: "3.5s" },
  { left: "72%", delay: "-0.5s", dur: "2.9s" },
  { left: "81%", delay: "-1.4s", dur: "3.2s" },
  { left: "89%", delay: "-2.1s", dur: "2.8s" },
];

function CompetitiveScenery() {
  return (
    <>
      {/* Diagonal championship spotlight toward the contested peak */}
      <span className="scn-spotlight" />

      {/* Colosseum stadium tiers at bottom */}
      <svg className="scn-arena" viewBox="0 0 1440 260" preserveAspectRatio="none">
        {[0, 1, 2, 3].map((i) => (
          <ellipse key={i} cx="720" cy={300} rx={720 - i * 130} ry={190 - i * 34} className={`scn-tier scn-tier--${i}`} />
        ))}
      </svg>

      {/* Left: Dual waving championship banners */}
      <div className="scn-banners">
        <svg className="scn-banner scn-banner--you" viewBox="0 0 60 150" style={banner({ animationDelay: "-.4s" })}>
          <path d="M0 0h60v150l-30-22-30 22Z" />
          <path d="M30 52l12 12-12 12-12-12Z" className="scn-banner-mark" />
        </svg>
        <svg className="scn-banner scn-banner--rival" viewBox="0 0 60 150" style={banner({ animationDelay: "-1.3s" })}>
          <path d="M0 0h60v150l-30-22-30 22Z" />
          <circle cx="30" cy="64" r="10" className="scn-banner-mark scn-banner-mark--ring" />
        </svg>
      </div>

      {/* Right: Tournament championship bracket watermark */}
      <svg className="scn-bracket" viewBox="0 0 240 240">
        <path
          d="M210 34 H158 V86 H210 M158 60 H108 V120 M210 154 H158 V206 H210 M158 180 H108 V120 M108 120 H44"
          fill="none"
          stroke="#b45309"
          strokeOpacity=".24"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="44" cy="120" r="8" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
        <path d="M44 115 L45.6 118.4 L49 120 L45.6 121.6 L44 125 L42.4 121.6 L39 120 L42.4 118.4 Z" fill="#d97706" />
        <circle cx="210" cy="34" r="3.5" fill="#d97706" fillOpacity=".55" />
        <circle cx="210" cy="86" r="3.5" fill="#dc2626" fillOpacity=".55" />
        <circle cx="210" cy="154" r="3.5" fill="#d97706" fillOpacity=".55" />
        <circle cx="210" cy="206" r="3.5" fill="#dc2626" fillOpacity=".55" />
      </svg>

      {/* Rising hot forge embers */}
      <div className="scn-embers">
        {embers.map((e, i) => (
          <i key={i} style={{ left: e.left, animationDelay: e.delay, animationDuration: e.dur } as CSSProperties} />
        ))}
      </div>
      <span className="scn-haze" />
    </>
  );
}

export default function RealmsEntryScenery() {
  return (
    <div className="realms-atmos" aria-hidden="true">
      <div className="realms-atmos-layer realms-atmos-layer--casual"><CasualScenery /></div>
      <div className="realms-atmos-layer realms-atmos-layer--focused"><FocusedScenery /></div>
      <div className="realms-atmos-layer realms-atmos-layer--competitive"><CompetitiveScenery /></div>
    </div>
  );
}
