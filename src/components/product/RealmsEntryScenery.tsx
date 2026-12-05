import type { CSSProperties } from "react";

/**
 * Full-bleed atmospheric scenery around the interactive Realms field selector:
 * - Competitive: glowing gold & crimson arena tiers, waving dual team banners, rising hot embers.
 * - Focused: luminous emerald vertical light shaft, calibrated compass lens rings with degree ticks.
 * - Casual: playful pastel twilight aurora, crescent moon, drifting soft clouds, and misty horizon ridges.
 */

function ridge(seed: number, base: number, amp: number, width = 1440, height = 240) {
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
      <span className="scn-moon" />
      <span className="scn-cloud scn-cloud--a" />
      <span className="scn-cloud scn-cloud--b" />
      <span className="scn-casual-orb scn-casual-orb--1" />
      <span className="scn-casual-orb scn-casual-orb--2" />
      <svg className="scn-ridges" viewBox="0 0 1440 240" preserveAspectRatio="none">
        <defs>
          <linearGradient id="scn-ridge-front" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fafaff" />
            <stop offset="1" stopColor="#ffffff" />
          </linearGradient>
        </defs>
        <g className="scn-ridge scn-ridge--far">
          <path d={ridge(1.2, 150, 120)} fill="#e6effc" />
          <path d={ridge(1.2, 150, 120).replace(/Z$/, "")} className="scn-ridge-rim" />
        </g>
        <g className="scn-ridge scn-ridge--mid">
          <path d={ridge(3.4, 190, 90)} fill="#f3f5fc" />
        </g>
        <path d={ridge(5.9, 226, 48)} fill="url(#scn-ridge-front)" />
      </svg>
    </>
  );
}

function FocusedScenery() {
  return (
    <svg className="scn-lens" viewBox="-400 -400 800 800">
      <circle r="135" className="scn-lens-ring" />
      <circle r="225" className="scn-lens-ring scn-lens-ring--dashed" />
      <circle r="315" className="scn-lens-ring scn-lens-ring--faint" />
      <line x1="-350" y1="0" x2="-240" y2="0" className="scn-lens-axis" />
      <line x1="240" y1="0" x2="350" y2="0" className="scn-lens-axis" />
      <line x1="0" y1="-350" x2="0" y2="-240" className="scn-lens-axis" />
      <line x1="0" y1="240" x2="0" y2="350" className="scn-lens-axis" />
    </svg>
  );
}

const banner = (style: CSSProperties) => style;
const embers = [
  { left: "14%", delay: "-0.4s", dur: "3.2s" },
  { left: "22%", delay: "-1.6s", dur: "2.8s" },
  { left: "29%", delay: "-0.9s", dur: "3.6s" },
  { left: "36%", delay: "-2.2s", dur: "3.1s" },
  { left: "44%", delay: "-1.1s", dur: "2.9s" },
  { left: "62%", delay: "-1.9s", dur: "3.5s" },
  { left: "74%", delay: "-0.6s", dur: "3.0s" },
];

function CompetitiveScenery() {
  return (
    <>
      <svg className="scn-arena" viewBox="0 0 1440 260" preserveAspectRatio="none">
        {[0, 1, 2, 3].map((i) => (
          <ellipse key={i} cx="720" cy={300} rx={720 - i * 130} ry={190 - i * 34} className={`scn-tier scn-tier--${i}`} />
        ))}
      </svg>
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
