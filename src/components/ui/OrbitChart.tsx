import { memo } from 'react';

// A fixed star chart sits above the linear progress scale. Its stars are
// independent of the simulation's random stream and stable between frames.
export const OrbitChart = memo(function OrbitChart() {
  return (
    <svg viewBox="0 0 360 54" aria-hidden="true" fill="none" stroke="currentColor">
      <path d="M6 14h1m14 26h1m18 -32h1m2 38h1m72 -21h1m17 -17h1m17 30h1m12 -20h1m51 14h1m14 -21h1m15 31h1m15 -39h1m37 20h1m24 12h1m23 -19h1"
        opacity=".65" strokeWidth="1.5" />
      <path d="M32 15h7m-3.5 -3.5v7M127 42h6m-3 -3v6M210 12h5m-2.5 -2.5v5M344 39h6m-3 -3v6" />
      <path d="M-6 35Q54 91 188 26T374 20" strokeDasharray="3 4" opacity=".6" />
      <g transform="translate(76 26) rotate(-19)">
        <circle r="19" fill="var(--console-bg)" />
        <path d="M-10 -16A19 19 0 1 1-10 16Q14 0 -10 -16" fill="currentColor" stroke="none" opacity=".22" />
        <path d="M-13 -9q13 5 26 0M-16 -5q15 6 32 0M-11 12q12 3 21 0" opacity=".45" />
        <path d="M-19 -5A34 6 0 1 0 19 -5M-19 -3A29 4 0 1 0 19 -3" stroke="var(--accent)" />
      </g>
      <g transform="translate(188 26) rotate(-24)" stroke="var(--accent)" strokeLinejoin="round">
        <path d="M0 -15v30M6 0h9M-6 0h-8" strokeWidth="2" />
        <path d="M7 -6q9 6 0 12ZM-5 -4H5V4H-5Z" fill="var(--accent)" />
        <path d="M-8 -19H8v10H-8ZM-8 9H8v10H-8ZM-8 -14H8M-8 14H8M-3 -19v10m6 0v-10M-3 9v10m6 0V9" />
        <path d="M17 -4q4 4 0 8M21 -6q6 6 0 12" opacity=".65" />
      </g>
      <circle cx="290" cy="33" r="10" />
      <path d="M287 24a10 10 0 0 0 0 18q-10 -9 0 -18" fill="currentColor" />
      <circle cx="306" cy="13" r="3" fill="var(--accent)" stroke="none" />
    </svg>
  );
});
