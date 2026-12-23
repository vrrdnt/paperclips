import { memo } from 'react';

function bearings(outer: number, minor: number, major: number) {
  return Array.from({ length: 36 }, (_, i) => {
    const a = i * Math.PI / 18;
    const point = (r: number) => `${(r * Math.sin(a)).toFixed(1)} ${(r * Math.cos(a)).toFixed(1)}`;
    return `M${point(outer)}L${point(i % 3 ? minor : major)}`;
  }).join('');
}

// Fixed markings on the glass share the idle receiver's bearings. They
// never need repainting as contacts move behind them.
const divisions = bearings(69, 66.5, 63);

const ticks = Array.from({ length: 29 }, (_, i) => {
  const x = (i - 14) * 10;
  const n = x % 50 ? 2 : 5;
  return `M${x} -72v${n}M${x} 72v-${n}` + (Math.abs(x) > 60 ? '' : `M-152 ${x}h${n}M152 ${x}h-${n}`);
}).join('');

export function ReceiverGlass() {
  return <svg viewBox="-155 -75 310 150" className="combat-glass" fill="none" stroke="currentColor" strokeWidth=".5">
    <g opacity=".25">
      <path d={ticks} />
      <circle r="23" /><circle r="46" /><circle r="69" />
      <path d={divisions} />
      <path d="M-148 0H-8M148 0H8M0 -69V-8M0 69V8" strokeDasharray="3 3" />
    </g>
    <path stroke="var(--accent)" strokeWidth="1" opacity=".65"
      d="M-143 -71h-8v8M143 -71h8v8M-143 71h-8v-8M143 71h8v-8M-6 -3v-3h3M6 -3v-3h-3M-6 3v3h3M6 3v3h-3" />
  </svg>;
}

// The stationary radio relay is also the reduced-motion view. No contacts
// are plotted here. All live measurements come from the adjacent report.
const idleMarks = bearings(35, 33, 30);

function Wing({ lower = false }: { lower?: boolean }) {
  return (
    <g transform={lower ? 'scale(1 -1)' : undefined}>
      <path d="M-9 -8v-10m5 10v-10" />
      <path d="M-22 -37H10v20h-32Z" fill="var(--panel)" />
      <path d="M-14 -37v20m8 -20v20m8 -20v20M-22 -27h32" opacity=".85" />
      <path d="M-21 -35h30" stroke="var(--accent)" strokeWidth="1.6" />
    </g>
  );
}

export const ListeningPost = memo(function ListeningPost() {
  return (
    <svg className="listening-post" viewBox="0 0 360 92" aria-hidden="true"
      stroke="currentColor" fill="none" strokeLinejoin="round">
      <path d="M15 15h1m25 9h1m5 46h1m10 -67h1m24 36h1m5 37h1m58 -66h1m19 69h1m30 -16h1m36 -47h1m7 52h1m85 10h1m9 -61h1m10 21h1"
        strokeWidth="1.5" opacity=".7" />
      <path d="M59 56h7m-3.5 -3.5v7M199 14h6m-3 -3v6M343 68h5m-2.5 -2.5v5M85 13h4m-2 -2v4" />
      <path d="M-10 3Q40 94 117 56T272 -8" strokeDasharray="3 5" opacity=".4" />
      <path d="M-2 24Q30 43 38 94H-2" fill="var(--border)" />
      <path d="M-2 29Q25 49 33 94M-2 34Q21 53 29 95M-2 48l7 2 4 9 -2 4 6 5 3 10 7 2 -1 8" opacity=".6" />
      <g transform="translate(120 47) rotate(-12)">
        <Wing /><Wing lower />
        <path d="M-29 -11l9 5V6l-9 5ZM-33 -4l4 2v4l-4 2Z" fill="var(--panel)" />
        <path d="M-20 -9H6l7 4V5l-7 4h-26Z" fill="var(--border)" />
        <path d="M-16 -9V9m20 -18V9M-16 -5H4M-16 5H4M13 -2h5m-5 4h5" />
        <path d="M-13 0h3m2 0h3m2 0h3" strokeWidth="3" stroke="var(--accent)" />
        <path d="M36 -30Q-1 0 36 30Z" fill="var(--panel)" />
        <path d="M36 -22Q0 0 36 22M36 -12Q1 0 36 12M21 -12v24M27 -21v42" opacity=".5" />
        <ellipse cx="36" rx="8" ry="30" fill="var(--console-bg)" stroke="var(--accent)" />
        <path d="M36 -29L61 0L36 29M28 0h34" />
        <path d="M57 -2h6v4h-6Z" fill="var(--accent)" stroke="var(--accent)" />
        <path d="M75 0h45" strokeDasharray="5 3 1 3" opacity=".55" />
      </g>
      <g transform="translate(284 46)">
        <circle r="38" opacity=".5" />
        <circle r="27" opacity=".45" />
        <circle r="14" strokeDasharray="2 2" opacity=".65" />
        <path d={idleMarks} />
        <path d="M-42 0h33M9 0h33M0 -42v33M0 9v33" opacity=".45" />
        <path d="M-8 -3v-5h5M3 -8h5v5M8 3v5H3M-3 8h-5V3" stroke="var(--accent)" strokeWidth="1.5" />
      </g>
    </svg>
  );
});
