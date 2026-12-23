import { memo } from 'react';

// A schematic itinerary, independent of the simulation's random stream.
// Orbit is magnified while the real reading is below one percent. The
// strip beneath the map always measures the actual, linear percentage.
const worlds = [
  [80, 47], [100, 35], [130, 51], [159, 30], [186, 44], [205, 68],
  [231, 57], [259, 68], [278, 47], [302, 31], [333, 43],
] as const;

const branches = [
  'M80 47L93 67L120 74M93 67L83 83', 'M100 35L96 18L113 12',
  'M130 51L137 65L158 74M137 65L128 84', 'M159 30L143 19L128 24M159 30L172 10',
  'M186 44L201 26L217 32M201 26L199 12', 'M205 68L186 77L173 65',
  'M231 57L241 36L234 18L256 12', 'M259 68L279 78L294 69',
  'M278 47L269 29L279 19', 'M302 31L301 13L320 9', 'M333 43L324 65L342 74',
];

const route = 'M' + worlds.map(p => p.join(' ')).join('L');
const backdrop = Array.from({ length: 157 }, (_, i) => {
  const x = (i * 123.47 + 30 * Math.sin(i * 12.3)) % 359;
  const y = (i * 77.81 + 15 * Math.cos(i * 2.13)) % 91;
  return `M${x.toFixed(1)} ${y.toFixed(1)}h.2`;
}).join('');

const Background = memo(function Background() {
  return <>
    <g stroke="currentColor" opacity=".28">
      <path d={backdrop} strokeWidth="1.3" />
      <path d="M90 2v88M180 2v88M270 2v88M4 46h352" strokeDasharray="1 6" />
      <path d="M4 21v-4h5m341 0h5v4M4 70v4h5m341 0h5v-4" />
    </g>
    <g stroke="currentColor" opacity=".65">
      <path d="M13 13h4m-2 -2v4M32 79h6m-3 -3v6M63 16h4m-2 -2v4M114 57h4m-2 -2v4M152 54h5m-2.5 -2.5v5M215 13h4m-2 -2v4M241 82h4m-2 -2v4M304 54h5m-2.5 -2.5v5M336 19h5m-2.5 -2.5v5" />
      <path d={route} strokeDasharray="3 4" />
    </g>
    <g transform="translate(47 47) rotate(-20)" strokeLinejoin="round">
      <circle r="19" fill="var(--console-bg)" />
      <path d="M-10 -16A19 19 0 1 1-10 16Q14 0 -10 -16" fill="currentColor" stroke="none" opacity=".22" />
      <path d="M-13 -9q13 5 26 0M-16 -5q15 6 32 0M-11 12q12 3 21 0" opacity=".5" />
      <path d="M-19 -5A34 6 0 1 0 19 -5M-19 -3A29 4 0 1 0 19 -3" stroke="var(--accent)" />
      <circle cx="19" cy="-16" r="2.6" fill="currentColor" stroke="none" />
    </g>
  </>;
});

const Systems = memo(function Systems({ reached }: { reached: number }) {
  return <>
    {worlds.map(([x, y], i) => {
      const visited = i <= reached;
      return <g key={x} stroke={visited ? 'var(--success)' : 'currentColor'} opacity={visited ? 1 : .46}>
        <path d={branches[i]} strokeWidth=".9" />
        <path d={branches[i]} pathLength="1" strokeWidth="3.2" strokeDasharray=".01 .98" />
        <g transform={`translate(${x} ${y})`}>
          {i === 3 || i === 7 ? <>
            <circle r={i === 3 ? 9 : 7} fill="var(--console-bg)" />
            {i === 3 ? <>
              <path d="M-6 -6A9 9 0 0 0 -6 6Q4 0 -6 -6Z" fill="currentColor" stroke="none" />
              <path d="M-8 -2q10 -1 15 2m-13 4q5 -1 10 1" />
              <circle cx="-13" cy="6" r="2" />
            </> : <>
              <path d="M2 -7a7 7 0 0 1 0 14Q-5 0 2 -7Z" fill="currentColor" stroke="none" />
              <circle cx="7" cy="-10" r="2" />
            </>}
          </> : i === 10 ? <>
            <circle r="10" fill="var(--console-bg)" strokeDasharray="3 3.28" />
            <path d="M0 -6L2 -2 6 0 2 2 0 6 -2 2 -6 0 -2 -2Z" fill={visited ? 'var(--success)' : 'var(--console-bg)'} />
          </> : <>
            <circle r="3.7" fill="var(--console-bg)" />
            {visited && <circle r="1.8" stroke="none" fill="var(--success)" />}
          </>}
        </g>
      </g>;
    })}
  </>;
});

export const OrbitChart = memo(function OrbitChart({ percent, deployed }: { percent: number; deployed: boolean }) {
  const complete = percent >= 100;
  const local = percent < 1;
  // Unfold the very small initial powers of ten around the home planet.
  const departure = percent > 0 ? Math.min(1, Math.max(.04, 1 + Math.log10(percent) / 26)) : 0;
  const angle = Math.PI * (1 + departure);
  const position = Math.max(0, (percent - 1) / 99 * (worlds.length - 1));
  const leg = Math.min(worlds.length - 2, Math.floor(position));
  const reached = local ? -1 : complete ? worlds.length - 1 : leg;
  const from = worlds[leg], to = worlds[leg + 1];
  const x = local ? 47 + 33 * Math.cos(angle) : from[0] + (to[0] - from[0]) * (position - leg);
  const y = local ? 47 + 32 * Math.sin(angle) : from[1] + (to[1] - from[1]) * (position - leg);
  const trail = local ? '' : worlds.slice(0, leg + 1).map(p => 'L' + p.join(' ')).join('') + `L${x} ${y}`;
  return (
    <svg viewBox="0 0 360 92" aria-hidden="true" fill="none" stroke="currentColor" strokeLinejoin="round"
      strokeLinecap="round" data-region={complete ? 'complete' : local ? 'local' : 'survey'}>
      <Background />
      {percent > 0 && <path d={`M14 47A33 32 0 0 1 ${local ? x : 80} ${local ? y : 47}${trail}`}
        stroke="var(--success)" strokeWidth="1.7" />}
      <Systems reached={reached} />
      {complete ? <g transform="translate(333 43)" stroke="var(--success)" strokeWidth="1.5">
        <circle r="13" />
        <path d="M0 -18v5M0 13v5M-18 0h5m26 0h5" />
      </g> : deployed && <g transform={`translate(${x} ${y}) rotate(-21)`} stroke="var(--accent)" strokeWidth="1.35">
        <path d="M0 -11V11M-8 0H9M6 -4q6 4 0 8" />
        <path d="M-6 -12H6v6H-6ZM-6 6H6v6H-6ZM-4 -3H4V3H-4Z" fill="var(--console-bg)" />
        <path d="M-2 -12v6m4 -6v6M-2 6v6m4 -6v6M-3 0h6" />
      </g>}
    </svg>
  );
});
