import type { CSSProperties } from "react";

/**
 * Full-bleed atmospheric scenery floating directly on the open white Realms field section:
 * - Casual: mysterious, creative, curiosity-driven — focused diagonal mystical spotlight onto the
 *   east Casual zone, large sculpted keyhole-archway & creative ribbon + origami prisms on the right,
 *   large celestial astrolabe & floating geometric curiosities framing the canvas, misty indigo ridges.
 * - Focused: high-tech precision engineering — architectural blueprint grid, animated 45° PCB
 *   circuit traces with traveling data pulses, gyroscopic HUD rings, micro-telemetry tags (no downward scan).
 * - Competitive: high-stakes competitions — diagonal arena spotlight onto the west peak, waving dual
 *   team banners, tournament bracket crest, and colosseum tiers (no small rising dots/bubbles).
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

function CasualScenery() {
  return (
    <>
      {/* Focused diagonal mystical spotlight aimed squarely at the east Casual zone */}
      <span className="scn-casual-spotlight" />

      {/* Large Left Asset: Sculpted Celestial Astrolabe, Crescent & Enigmatic Keyhole Medallion */}
      <svg className="scn-astrolabe" viewBox="-190 -190 380 380">
        <defs>
          <linearGradient id="scn-astro-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity=".65" />
            <stop offset="52%" stopColor="#06b6d4" stopOpacity=".5" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity=".6" />
          </linearGradient>
          <radialGradient id="scn-astro-core" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#6366f1" stopOpacity=".16" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle r="150" fill="url(#scn-astro-core)" />
        <g className="scn-astro-outer">
          <circle r="158" fill="none" stroke="url(#scn-astro-grad)" strokeWidth="1.8" strokeDasharray="5 10" />
          <circle r="130" fill="none" stroke="#6366f1" strokeOpacity=".28" strokeWidth="1.4" />
          <circle r="102" fill="none" stroke="#06b6d4" strokeOpacity=".25" strokeWidth="1.1" strokeDasharray="16 10" />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <line
              key={deg}
              x1="0"
              y1="-166"
              x2="0"
              y2={deg % 90 === 0 ? "-144" : "-152"}
              stroke="#6366f1"
              strokeOpacity={deg % 90 === 0 ? ".55" : ".32"}
              strokeWidth={deg % 90 === 0 ? "2" : "1.2"}
              transform={`rotate(${deg})`}
            />
          ))}
          {/* Orbiting golden crescent moon */}
          <path d="M124 -12 A15 15 0 1 0 140 8 A11.5 11.5 0 1 1 124 -12 Z" fill="#f59e0b" fillOpacity=".88" />
          {/* Orbiting cyan prism diamond */}
          <polygon points="-130,-10 -121,0 -130,10 -139,0" fill="#06b6d4" fillOpacity=".75" />
        </g>
        <g className="scn-astro-inner">
          <polygon points="0,-82 82,0 0,82 -82,0" fill="#6366f1" fillOpacity=".05" stroke="#8b5cf6" strokeOpacity=".42" strokeWidth="1.6" />
          <polygon points="0,-62 62,0 0,62 -62,0" fill="none" stroke="#f59e0b" strokeOpacity=".45" strokeWidth="1.2" transform="rotate(45)" />
        </g>
        {/* Prominent enigmatic keyhole emblem */}
        <circle cx="0" cy="-12" r="14" fill="#eef2ff" stroke="#6366f1" strokeOpacity=".75" strokeWidth="2" />
        <path d="M-6 -1 L-11 30 H11 L6 -1 Z" fill="#eef2ff" stroke="#6366f1" strokeOpacity=".75" strokeWidth="2" strokeLinejoin="round" />
      </svg>

      {/* Large Right Asset: Mysterious Floating Archway Portal, Creative Ribbon, Large Origami Prisms & Curiosity Constellation */}
      <svg className="scn-constellation" viewBox="0 0 420 420">
        <defs>
          <linearGradient id="scn-ribbon-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity=".18" />
            <stop offset="45%" stopColor="#8b5cf6" stopOpacity=".65" />
            <stop offset="78%" stopColor="#06b6d4" stopOpacity=".62" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity=".45" />
          </linearGradient>
          <linearGradient id="scn-door-glow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e0e7ff" stopOpacity=".9" />
            <stop offset="55%" stopColor="#cffafe" stopOpacity=".65" />
            <stop offset="100%" stopColor="#fef3c7" stopOpacity=".8" />
          </linearGradient>
          <linearGradient id="scn-prism-face-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#818cf8" stopOpacity=".35" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity=".12" />
          </linearGradient>
          <linearGradient id="scn-prism-face-b" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity=".38" />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity=".1" />
          </linearGradient>
        </defs>

        {/* Sweeping creative iridescent brushstroke ribbon */}
        <path
          className="scn-creative-ribbon"
          d="M24 316 C 88 214, 152 276, 224 166 C 276 86, 344 134, 404 48"
          fill="none"
          stroke="url(#scn-ribbon-grad)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M46 336 C 118 242, 176 290, 248 184 C 296 112, 356 148, 408 78"
          fill="none"
          stroke="#6366f1"
          strokeOpacity=".22"
          strokeWidth="1.6"
          strokeDasharray="6 8"
          strokeLinecap="round"
        />

        {/* Large Mysterious Floating Portal Archway */}
        <g className="scn-arch-portal" transform="translate(268 170)">
          {/* Outer mystic aura frame */}
          <path
            d="M-54 88 V-18 A54 54 0 0 1 54 -18 V88 Z"
            fill="none"
            stroke="#6366f1"
            strokeOpacity=".28"
            strokeWidth="1.6"
            strokeDasharray="5 7"
          />
          {/* Sculpted glowing portal doorway */}
          <path
            d="M-40 76 V-14 A40 40 0 0 1 40 -14 V76 Z"
            fill="url(#scn-door-glow)"
            stroke="#6366f1"
            strokeOpacity=".62"
            strokeWidth="2"
          />
          {/* Inner stepped curiosity threshold */}
          <path
            d="M-24 76 V-8 A24 24 0 0 1 24 -8 V76"
            fill="none"
            stroke="#06b6d4"
            strokeOpacity=".55"
            strokeWidth="1.4"
          />
          {/* Floating golden spark / key inside doorway */}
          <path
            d="M0 -18 L5 -5 L18 0 L5 5 L0 18 L-5 5 L-18 0 L-5 -5 Z"
            fill="#f59e0b"
            fillOpacity=".88"
          />
          {/* Floating threshold steps */}
          <line x1="-50" y1="84" x2="50" y2="84" stroke="#6366f1" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" />
          <line x1="-34" y1="93" x2="34" y2="93" stroke="#8b5cf6" strokeOpacity=".3" strokeWidth="1.6" strokeLinecap="round" />
        </g>

        {/* Large Faceted Floating Origami Crystal Prism */}
        <g className="scn-prism">
          <polygon points="116,96 150,136 116,176 82,136" fill="url(#scn-prism-face-a)" stroke="#6366f1" strokeOpacity=".6" strokeWidth="1.8" />
          <polygon points="116,96 150,136 116,176" fill="url(#scn-prism-face-b)" />
          <line x1="116" y1="96" x2="116" y2="176" stroke="#6366f1" strokeOpacity=".55" strokeWidth="1.3" />
          <line x1="82" y1="136" x2="150" y2="136" stroke="#06b6d4" strokeOpacity=".45" strokeWidth="1.1" />
        </g>

        {/* Secondary Floating Creative Polyhedron */}
        <g className="scn-prism scn-prism--alt">
          <polygon points="354,282 378,308 354,334 330,308" fill="#fef3c7" fillOpacity=".75" stroke="#f59e0b" strokeOpacity=".75" strokeWidth="1.8" />
          <line x1="354" y1="282" x2="354" y2="334" stroke="#f59e0b" strokeOpacity=".55" strokeWidth="1.2" />
        </g>

        {/* Mysterious Constellation Graph */}
        <path
          d="M52 72 L138 48 L216 94 M138 48 L116 136 L196 220"
          fill="none"
          stroke="#6366f1"
          strokeOpacity=".28"
          strokeWidth="1.4"
          strokeDasharray="4 6"
        />
        {[
          { x: 52, y: 72, c: "#6366f1", r: 5 },
          { x: 138, y: 48, c: "#06b6d4", r: 6 },
          { x: 216, y: 94, c: "#f59e0b", r: 5 },
          { x: 196, y: 220, c: "#8b5cf6", r: 5 },
        ].map((n, i) => (
          <g key={i} className="scn-const-node" style={{ animationDelay: `${i * -0.6}s` }}>
            <circle cx={n.x} cy={n.y} r={n.r * 2.2} fill={n.c} fillOpacity=".16" />
            <circle cx={n.x} cy={n.y} r={n.r} fill={n.c} fillOpacity=".82" />
          </g>
        ))}

        {/* Expressive Curiosity Question-Mark Glyphs */}
        <text x="166" y="128" className="scn-curiosity-glyph" fill="#6366f1">?</text>
        <text x="352" y="142" className="scn-curiosity-glyph scn-curiosity-glyph--sm" fill="#f59e0b">?</text>
        <text x="150" y="294" className="scn-curiosity-glyph scn-curiosity-glyph--md" fill="#06b6d4">?</text>
      </svg>

      {/* Misty twilight indigo horizon ridges */}
      <svg className="scn-ridges" viewBox="0 0 1440 220" preserveAspectRatio="none">
        <defs>
          <linearGradient id="scn-ridge-front" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#faf9ff" />
            <stop offset="100%" stopColor="#ffffff" />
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
      {/* Architectural tech blueprint coordinate matrix (no downward scan animation) */}
      <div className="scn-tech-grid" />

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

function CompetitiveScenery() {
  return (
    <>
      {/* Diagonal championship spotlight toward the contested west peak */}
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
