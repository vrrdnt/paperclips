import { memo } from 'react';

// Stamped into the front rail. Keep a fixed pitch as digits turn over,
// including when one purchase installs several bonus MegaClippers.
const digits = [
  'M0 0H7V13H0Z', 'M1 3L4 0V13M0 13H7', 'M0 0H7V6H0V13H7',
  'M0 0H7V13H0M2 6H7', 'M0 0V7H7M7 0V13', 'M7 0H0V6H7V13H0',
  'M7 0H0V13H7V6H0', 'M0 0H7L2 13', 'M0 0H7V13H0ZM0 6H7', 'M7 6H0V0H7V13H0',
];

export const Counter = memo(function Counter({ count, mega }: { count: number; mega?: boolean }) {
  const value = String(Math.floor(count)).padStart(4, '0');
  return <g className="workshop-counter" data-count={count}
    transform={`matrix(1 .46 0 1 ${mega ? '258 274' : '149 224'})`}>
    <rect x="0" y="2" width="94" height="23" rx="4" fill="var(--shade)" />
    <rect x="25" y="3" width="64" height="21" rx="3" fill="var(--cut)" />
    <g fill="none" stroke="var(--accent)" strokeWidth="3">
      {mega ? <path d="M7 7v11m-2 0h5m6 -11v11m-2 0h5M6 7h13" /> : <>
        <circle cx="13" cy="13.5" r="7" />
        <path d="M13 7v13m-6 -6.5h12" />
      </>}
    </g>
    <g stroke="var(--edge)" fill="none" strokeWidth="2.25">
      {Array.from(value, (digit, i) =>
        <path key={i} d={digits[Number(digit)]} transform={`translate(${53 + 12 * (i - (value.length - 1) / 2)} 7)`} />)}
    </g>
  </g>;
});
