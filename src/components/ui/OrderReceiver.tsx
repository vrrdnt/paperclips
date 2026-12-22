// The needle covers the full 0–100% range. With no whole-clip orders,
// the aerial goes quiet and the mechanical stop stays visible.
export function OrderReceiver({ chance }: { chance: number }) {
  const ink = chance > 0 ? 'var(--accent)' : 'var(--danger)';
  return <svg className="order-receiver" viewBox="0 0 112 92" aria-hidden="true"
    fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    {/* Telescoping aerial, carry handle and rubber feet. */}
    <path d="M6 85h100m-92 3h15m6 0h10m22 0h11" opacity=".45" />
    <path d="M57 30v-8q0-3 3-3h23q3 0 3 3v8" strokeWidth="2.6" />
    <path d="M21 30v-4h6v4m-3-4 7-13" strokeWidth="2" />
    <circle cx="32" cy="11" r="2.2" fill={ink} stroke={ink} />
    {chance > 0 && <path d="M25 6q-4 5 0 10M21 3q-7 8 0 16M39 6q4 5 0 10M43 3q7 8 0 16"
      stroke={ink} strokeWidth="1.7" />}
    <path d="M17 80v5h10v-5m54 0v5h10v-5" fill="var(--border2)" />
    {/* Vented steel cabinet and inset meter. */}
    <path d="M9 33l6-5h84l5 5v43l-4 5H12l-3-4Z" fill="var(--btn-top)" />
    <rect x="9" y="33" width="91" height="48" rx="3" fill="var(--panel2)" />
    <rect x="15" y="38" width="58" height="28" rx="2" fill="var(--chart-bg)" />
    <path d="M22.35 53.5a25 25 0 0 1 43.3 0" stroke="var(--text)" />
    <g transform="translate(44 66)">
      {Array.from({ length: 13 }, (_, i) => <path key={i} transform={`rotate(${10 * i - 60})`}
        d={i % 3 === 0 ? 'M0-25v5' : 'M0-25v2'} />)}
      <path className="order-needle" d="M0 0v-24" stroke={ink} strokeWidth="2.4" transform={`rotate(${chance * 1.2 - 60})`} />
      <path d="M-6 0a6 6 0 0 1 12 0Z" fill="var(--border2)" />
    </g>
    <path d="M78 40h16m-16 4h16m-16 4h16m-16 4h16m-16 4h16" strokeWidth="1.8" />
    <circle cx="86" cy="69" r="8" fill="var(--btn-top)" />
    <path d="m86 69 4-4M16 73h22m4 0h9" strokeWidth="2" />
    <path d="M60 72h11v3H60Z" fill={ink} stroke="none" />
  </svg>;
}
