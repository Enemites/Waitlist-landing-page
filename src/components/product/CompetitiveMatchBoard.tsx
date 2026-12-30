import { memo, useId } from "react";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const round = (n: number) => Math.round(n * 10) / 10;
const channel = (y: number) => 380 + 52 * Math.sin((y - 262) / 58);
const halfWidth = (y: number) => 83 + 10 * Math.cos(y / 26) + y / 32;

// Stack cross-sections from the far bank to the foreground, like a relief engraving.
// Pin the inner edge of each section to the river so the two banks never intersect.
function ridge(row: number, side: number) {
  const y = row * 4;
  const bank = channel(y) + side * halfWidth(y);
  const points = range(85).map(i => {
    const x = bank + side * i * 5;
    const peak = (cx: number, cy: number, w: number, h: number) =>
      Math.exp(-(((x - cx) / w) ** 2 + ((y - cy) / h) ** 2));
    const relief = 108 * peak(218, 184, 89, 68) + 68 * peak(90, 220, 64, 80)
      + 100 * peak(559, 128, 100, 57) + 80 * peak(670, 324, 114, 72)
      + 65 * peak(220, 509, 108, 84) + 43 * peak(576, 490, 75, 70);
    const rock = 1 + .14 * Math.sin(x / 22 + y / 31) + .06 * Math.cos(x / 8 - y / 17);
    const z = (18 + relief * rock + 5 * Math.sin(x / 30 + y / 23)) * Math.min(i / 4, 1);
    return `${round(x)},${round(y - z)}`;
  });
  return `M${points.join(" ")}V580H380V${y}Z`;
}

// The water covers the cut ends of the relief lines along the river.
function shore(side: number) {
  return range(106).map(i => {
    const y = i * 5;
    return `${round(channel(y) + side * halfWidth(y))},${y}`;
  });
}

function stream(index: number) {
  const position = (index - 16) / 17;
  return "M" + range(106).map(i => {
    const y = i * 5;
    return `${round(channel(y) + position * halfWidth(y) + 2 * Math.sin(i / 3 + index))},${y}`;
  }).join(" ");
}

function Bridge() {
  return (
    <g transform="translate(380 252) skewY(-10)" strokeLinejoin="round">
      {/* Piers, lattice truss and the roadway seen from above. */}
      {[-80, 80].map(x => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path fill="#151718" stroke="#94866c" d="M-9 0H9V46L1 51H-13Z" />
          <path fill="#5d5446" d="M-9 0H0L1 51H-13Z" />
          <path stroke="#bea988" d="M-14 46H2L10 42M-17 54H2m3 0h10" />
        </g>
      ))}
      <path fill="#17191b" stroke="#c2ad8b" d="M-144 0H144V13H-144Z" />
      <path stroke="#b39a76" fill="none" d={`M-144 5${"l6 8 6-8".repeat(24)}`} />
      <path fill="#82715a" stroke="#ffe3ab" d="M-144 5H144L136-8H-152Z" />
      <path stroke="#29221c" strokeWidth="1.6" d="M-146-2H139" />
      {[-8, 5].map((y, plane) => (
        <g key={y} transform={`translate(${plane ? 0 : -8} ${y})`} stroke={plane ? "#f1d5a5" : "#a48e6b"}>
          {[-80, 80].map(x => (
            <g key={x} transform={`translate(${x} 0)`}>
              <path fill="#39332c" d="M-4 0L-2-83H2L4 0Z" />
              <path strokeWidth="3" d="M-4-76H4M-4-70H4" />
              <path strokeWidth="2" d="M0-83V-90" />
            </g>
          ))}
          <path fill="none" strokeWidth="1.8" d="M-144 0Q-104-26-80-76Q0 38 80-76Q104-26 144 0" />
          {range(15).map(i => {
            const x = (i - 7) * 10;
            return <path key={x} opacity=".8" d={`M${x} 0V${round(-19 - 57 * (x / 80) ** 2)}`} />;
          })}
        </g>
      ))}
      {[-80, 80].map(x => <path key={x} stroke="#eed6b4" strokeWidth="3" d={`M${x} -71l-8-13m8 26-8-13`} />)}
    </g>
  );
}

function Squad({ x, y, metal, color }: { x: number; y: number; metal: string; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[[0, -25], [-22, 7], [22, 14]].map(([dx, dy]) => (
        <g key={dx} transform={`translate(${dx} ${dy})`} strokeLinejoin="round">
          <ellipse cx="6" cy="2" rx="24" ry="9" fill="#080808" opacity=".8" />
          <path d="M-16-6V0A16 6 0 0 0 16 0V-6" fill={metal} />
          <ellipse cy="-6" rx="16" ry="6" fill="#171514" stroke={color} />
          <path d="M-12-7Q-4-18-6-28H6Q4-18 12-7Q0 0-12-7" fill={metal} />
          <path d="M-8-28H8M-8-25H8" stroke={color} strokeWidth="1.5" />
          <circle cy="-36" r="9" fill={metal} stroke={color} strokeWidth=".8" />
          <ellipse cx="-3" cy="-40" rx="3" ry="2" fill="#fffae4" opacity=".9" />
        </g>
      ))}
    </g>
  );
}

function CompetitiveMatchBoard() {
  const uid = useId();
  const paint = (name: string) => `url(#${uid}-${name})`;
  const teams = [
    { id: "gold", light: "#ffce72", mid: "#c7802c", dark: "#61330e", x: 162, y: 344, path: "M181 334Q239 333 236 298Q235 286 244 276" },
    { id: "silver", light: "#eee8d9", mid: "#aca594", dark: "#4d4d50", x: 598, y: 188, path: "M574 178Q535 164 531 203L520 226" },
  ];
  return (
    <svg className="competitive-match-board" viewBox="0 0 760 520" role="img"
      aria-label="Two teams of three, in gold and ivory, approach opposite ends of a suspension bridge across a winding river.">
      <defs>
        {teams.map(team => (
          <linearGradient key={team.id} id={`${uid}-${team.id}`}>
            <stop stopColor={team.mid} />
            <stop offset=".28" stopColor={team.light} />
            <stop offset=".56" stopColor={team.mid} />
            <stop offset=".85" stopColor={team.dark} />
            <stop offset="1" stopColor={team.light} />
          </linearGradient>
        ))}
        <linearGradient id={`${uid}-contours`}>
          <stop stopColor="#796547" />
          <stop offset=".4" stopColor="#e6bd7c" />
          <stop offset=".8" stopColor="#827960" />
          <stop offset="1" stopColor="#cec4ab" />
        </linearGradient>
      </defs>
      <g fill="#111213" stroke={paint("contours")} strokeLinejoin="round">
        {range(144).map(row => (
          <path key={row} d={ridge(row, -1) + ridge(row, 1)}
            strokeOpacity={row % 5 ? .38 : .68} strokeWidth={row % 5 ? .95 : 1.35} />
        ))}
      </g>
      <path d={`M${shore(-1).join(" ")}L${shore(1).reverse().join(" ")}Z`} fill="#0c181e" stroke="#a99871" />
      <g fill="none" stroke="#75aab4">
        {range(33).map(i => <path key={i} d={stream(i)} opacity={i % 3 ? .2 : .35} />)}
        {range(9).map(i => (
          <path key={i} d={stream(4 * i)} className="crossing-current" strokeDasharray="12 88" strokeDashoffset={i * 39}
            strokeWidth="1.8" opacity=".55" style={{ animationDelay: `-${i * 1.35}s` }} />
        ))}
      </g>
      <Bridge />
      {teams.map(team => (
        <g key={team.id}>
          <g fill="none" stroke={team.light} strokeLinecap="round">
            <path d={team.path} stroke="#141313" strokeWidth="8" />
            <path d={team.path} strokeWidth="2" strokeDasharray="3 6" />
            <path d={team.path} className="crossing-move" strokeWidth="4" pathLength="100" strokeDasharray="16 105" />
          </g>
          <Squad x={team.x} y={team.y} metal={paint(team.id)} color={team.light} />
        </g>
      ))}
    </svg>
  );
}

export default memo(CompetitiveMatchBoard);
