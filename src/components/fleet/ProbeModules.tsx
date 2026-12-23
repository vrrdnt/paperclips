// Local coordinates put the mounting face at the origin. Keep all detail
// bounded even when a long-running fleet has an unusually large trust cap.
type Rating = { level: number };
const extension = (points: number) => points / (points + 6);
const metal = 'var(--craft-metal)';
const plate = 'var(--craft-plate)';
const shadow = 'var(--craft-shadow)';
const ink = 'var(--craft-ink)';
const hot = 'var(--accent)';

export function Engines({ level }: Rating) {
  const reach = 18 + 13 * extension(level);
  const count = level >= 6 ? 3 : level >= 2 ? 2 : 1;
  return <g>
    <path d="M1 -21H-7L-12 -14V14L-7 21H1Z" fill={shadow} />
    <path d="M-6 -16V16M-2 -18V18" stroke={metal} />
    {level > 0 && Array.from({ length: count }, (_, i) => {
      const bell = level >= 6 && i !== 1 ? .75 : 1;
      return <g key={i} transform={`translate(-8 ${(i - (count - 1) / 2) * 17}) scale(${bell} ${count === 1 ? 1.32 : 1})`}>
        <path d={`M-5 -5H-12L-${reach} -9V9L-12 5H-5Z`} fill={metal} />
        <path d={`M-8 2H-14L-${reach} 4V8.5L-12 5H-8Z`} fill={shadow} stroke="none" />
        <path d={`M-14 -5L-${reach - 2} -6`} stroke={plate} strokeWidth="2" />
        <path d="M-8 -7H1V7H-8ZM-12 -6H-9V6H-12Z" fill={shadow} />
        <path d="M-5 -5V5M-2 -5V5" stroke={hot} strokeWidth="1.8" />
        <ellipse cx={-reach} rx="3.1" ry="9" fill={ink} />
        <path d={`M-${reach} -5V5`} stroke={hot} strokeWidth="2.5" />
        <path d={`M-${reach + 3} -3h-6m6 6h-9m8 -3h-${7 + 9 * extension(level)}`}
          stroke={hot} strokeWidth="1.2" />
      </g>;
    })}
  </g>;
}

export function Sensors({ level }: Rating) {
  const arm = 10 + 24 * extension(level);
  const r = 10 + 16 * extension(level);
  return <g>
    <path d="M-4 -7H4L9 -4V4L4 7H-4Z" fill={metal} />
    {level > 0 && <>
      <path d={`M5 -3H${arm + 4}V3H5Z`} fill={shadow} />
      <path d={`M9 0H${arm + 2}`} stroke={plate} />
      <path d="M10 -4V4M14 -4V4" stroke={hot} />
      <g transform={`translate(${arm + 3} 0)`}>
        <path d={`M10 -${r}Q-14 0 10 ${r}Z`} fill={metal} />
        <path d={`M10 -${r}Q-6 0 10 ${r}`} fill={shadow} />
        <ellipse cx="10" rx="3.7" ry={r} fill={shadow} />
        <path d={`M9 -${r * .7}V${r * .7}`} stroke={metal} />
        <path d={`M10 -${r * .72}L22 0 10 ${r * .72}M7 0H22`} stroke={plate} strokeWidth="1.2" />
        <rect x="20" y="-2.5" width="5" height="5" rx="1" fill={hot} />
        {level >= 3 && <path d="M30 -6q5 6 0 12" stroke={hot} />}
        {level >= 7 && <path d="M34 -10q8 10 0 20" stroke={hot} />}
      </g>
    </>}
  </g>;
}

export function Replicator({ level }: Rating) {
  if (!level) return null;
  const rise = 4 + 15 * extension(level);
  return <g>
    <rect x="-28" y={-rise - 6} width="56" height={rise + 8} fill={shadow} />
    <path d={`M-23 -${rise + 4}V1M23 -${rise + 4}V1`} stroke={plate} strokeWidth="2" />
    <g transform={`translate(0 -${rise})`}>
      <path d="M-30 -12v12h60v-12M-25 1h50v4h-50Z" fill={metal} />
      <path d="M-29 -2h58" stroke={ink} strokeWidth="2.2" />
      <path d="M-19 -1v-5m36 5v-5" stroke={hot} strokeWidth="2.5" />
      {/* A daughter probe held in the assembly jig. */}
      <g transform={`translate(0 -9) scale(${.68 + .34 * extension(level)})`}>
        <path d="M-15 -4H13L18 -1V2L13 4H-15ZM-17 -2l-6 -2v8l6 -2Z" fill={plate} />
        <path d="M-12 -10h6v20h-6ZM-2 -5h10V5H-2Z" fill={shadow} />
        <path d="M-9 -9V9M1 0h4" stroke={hot} />
        <path d="M18 0h4m1 -4q-5 4 0 8" fill={plate} />
      </g>
      {level >= 3 && <path d="M-31 -10v-9l9 -5h5M31 -10v-9l-9 -5h-5" stroke={metal} strokeWidth="2" />}
    </g>
    <path d="M-17 -3H17" stroke="var(--success)" strokeDasharray="3 3" />
  </g>;
}

export function Shield({ level }: Rating) {
  if (!level) return null;
  const layers = Math.min(4, 1 + Math.floor(level / 3));
  return <g>
    {Array.from({ length: layers }, (_, i) => (
      <g key={i} transform={`translate(${i * 5} 0) scale(1 ${.76 + extension(level) * .4 - i * .06})`}>
        <path d="M-13 -34L4 -22 12 -10V10L4 22 -13 34H-20L-9 15V-15L-20 -34Z" fill={i === layers - 1 ? plate : metal} />
        <path d="M-13 -30L-1 -19 6 -9V9L-1 19 -13 30" fill="none" stroke={ink} strokeWidth="1.2" />
        <path d="M-10 -24l6 7m0 34 -6 7" stroke={hot} strokeWidth="2.3" />
        <path d="M9 -8V8" stroke={shadow} strokeWidth="2" />
      </g>
    ))}
  </g>;
}

export function Fabricator({ level }: Rating) {
  if (!level) return null;
  const tools = level >= 4 ? 2 : 1;
  const size = 5 + 9 * extension(level);
  return <g>
    <path d="M-28 -13L-22 -19H22L28 -13V16H-28Z" fill={metal} />
    <rect x="-23" y="-11" width="46" height="21" rx="1" fill={ink} />
    <path d="M-25 -13H25M-24 12H24" stroke={hot} strokeWidth="2.6" />
    <path d="M-24 -8V8M24 -8V8" stroke={plate} strokeWidth="2" />
    <path d="M-20 8H20" stroke={shadow} strokeWidth="2" />
    {Array.from({ length: tools }, (_, i) => (
      <g key={i} transform={`translate(${tools === 1 ? 0 : i * 21 - 10.5} -10)`}>
        <path d="M-7 0V18M7 0V18" stroke={shadow} strokeWidth="1.5" />
        <path d={`M0 0V${size}`} stroke={metal} strokeWidth="5" />
        <rect x="-8" y={size - 3} width="16" height="4" fill={plate} />
        <path d="M-6 16H6" stroke={metal} strokeWidth="2" />
        <path d="M-4 15H3" stroke="var(--success)" strokeWidth="1" />
      </g>
    ))}
    <path d="M-18 -16h11m14 0h11" stroke={shadow} />
    <path d="M-5 -12l2 -3m2 3 2 -3m2 3 2 -3" strokeWidth="1.7" />
    <path d="M-22 15H22" strokeDasharray="2 4" />
  </g>;
}

export function Collector({ level }: Rating) {
  if (!level) return null;
  const reach = 13 + 24 * extension(level);
  return <g>
    <path d="M-11 -3H8V9L3 12H-6L-11 10Z" fill={shadow} />
    <path d="M-2 7L11 25" strokeWidth="13" />
    <path d="M-2 7L11 25" stroke={metal} strokeWidth="10" />
    <path d={`M10 25H${reach + 5}`} strokeWidth="8" />
    <path d={`M10 25H${reach + 5}`} stroke={plate} strokeWidth="5" />
    <circle cy="7" r="5.2" fill={plate} /><circle cy="7" r="2.1" fill={ink} />
    <circle cx="11" cy="25" r="6.2" fill={metal} />
    <circle cx="11" cy="25" r="2.6" fill={hot} />
    <g transform={`translate(${reach + 6} 25)`}>
      {[-1, 1].map(dir => <g key={dir} transform={`scale(1 ${dir})`}>
        <path d="M-3 0L0 10 17 13 25 6 14 8 6 5 5 0Z" fill={plate} />
        <path d="M4 8l10 2" stroke={hot} strokeWidth="2" />
      </g>)}
      <rect x="-4" y="-5.5" width="9" height="11" rx="1.5" fill={metal} />
      <path d="M0 -2V2" strokeWidth="2" />
    </g>
  </g>;
}

export function WireBay({ level }: Rating) {
  if (!level) return null;
  const r = 5 + 9 * extension(level);
  return <g>
    <path d="M-29 -2V24H29V-2M-19 25v5h38v-5" fill={shadow} />
    <path d="M-26 5V19M26 5V19" stroke={metal} strokeWidth="2" />
    <g transform="translate(0 16)">
      <ellipse cx="-18" rx="5" ry="15" fill={metal} />
      <rect x="-17" y={-r} width="35" height={2 * r} fill={shadow} />
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} d={`M${i * 3.5 - 15} -${r}q-5 ${r} 0 ${2 * r}`} stroke={hot} strokeWidth="2" />
      ))}
      <ellipse cx="17" rx="5.5" ry="15" fill={plate} />
      <ellipse cx="18" rx="3.6" ry="11" fill={shadow} />
      <path d="M18 -5V5" stroke={metal} strokeWidth="2.5" />
    </g>
    <path d={`M-8 ${16 - r}H5L14 0`} stroke={hot} />
  </g>;
}

export function Turret({ level }: Rating) {
  if (!level) return null;
  const length = 21 + 25 * extension(level);
  return <g>
    <path d="M-13 0V-9H14V0M-17 -3H18V2H-17Z" fill={metal} />
    <g transform="translate(0 -15) rotate(-12)">
      <path d={`M6 -3H${length}V3H6Z`} fill={plate} />
      <path d={`M${length - 4} -5h11v10h-11Z`} fill={shadow} />
      <path d={`M${length + 4} -3V3`} stroke={hot} strokeWidth="2.3" />
      {level >= 4 && <path d={`M6 -6H${length - 5}`} stroke={metal} strokeWidth="2" />}
      <path d="M-15 -6L-9 -11H8L18 -5V6H-15Z" fill={metal} />
      <path d="M-15 0H18V6H-15Z" fill={shadow} />
      <path d="M-10 -6H2" stroke={hot} strokeWidth="2.5" />
      <circle r="5.5" fill={plate} /><circle r="1.8" fill={ink} />
    </g>
  </g>;
}
