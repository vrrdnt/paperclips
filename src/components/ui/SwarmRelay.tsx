function WireReel({ active }: { active: boolean }) {
  return <g>
    <path d="M6 52h72M11 55h13m4 0h15m9 0h9" opacity=".6" />
    <path d="M22 38 13 52h18Zm32 0-8 14h17Z" fill="var(--border)" />
    <ellipse cx="25" cy="32" rx="11" ry="16" fill="var(--panel2)" />
    <path d="M25 18H54V46H25c-11 0-11-28 0-28Z" fill="var(--panel)" />
    <g stroke={active ? 'var(--swarm-work)' : 'currentColor'} opacity={active ? 1 : .5}>
      <path d="M29 18c-11 0-11 28 0 28m4-28c-11 0-11 28 0 28m4-28c-11 0-11 28 0 28m4-28c-11 0-11 28 0 28m4-28c-11 0-11 28 0 28m4-28c-11 0-11 28 0 28" />
      <path d="M31 18c24-10 37 20 62 5" strokeWidth="1.5" />
    </g>
    <ellipse cx="54" cy="32" rx="11" ry="16" fill="var(--panel)" />
    <ellipse cx="54" cy="32" rx="8" ry="12" />
    <path d="M54 20v24m-7-17 14 10m0-10L47 37" />
    <path d="M51 29h6v6h-6Zm-37 1h-4v4h4" fill="var(--border2)" />
  </g>;
}

function Computer({ active }: { active: boolean }) {
  return <g transform="translate(283 0)">
    <path d="M-5 52h74m-60 3h22m6 0h8" opacity=".6" />
    <path d="M41 11h18l6 4v37H41Z" fill="var(--border)" />
    <path d="M41 11h17v41H41Z" fill="var(--panel)" />
    <path d="M44 16h11m-11 4h11m-11 4h11m-11 4h11" strokeWidth="1.4" />
    <path d="M46 44h6v4h-6ZM3 20h32l4 5v20H3Z" fill="var(--border)" />
    <path d="M3 20h31v25H3Zm0 25L-2 50v2h37v-2l-1-5" fill="var(--panel)" />
    <path d="M7 24h22v15H7Z" fill="var(--chart-bg)" />
    <path d="M3 48h22m-24 2h15m4 0h8m-2-8h4m-23 0h1" />
    <g stroke={active ? 'var(--swarm-think)' : 'var(--border2)'} strokeWidth="1.8">
      <path d={active ? 'M10 32h3l2-4 3 7 3-5 2 2h3' : 'M10 32h16'} />
      <path d="M45 33h1m4 0h4m-9 5h4m5 0h-1" />
    </g>
  </g>;
}

function Craft({ probe }: { probe: boolean }) {
  return <g>
    {probe ? <>
      <path d="M-19-4h11v8h-11Zm27 0h11v8H8Z" fill="var(--panel)" />
      <path d="M-15-4v8m4-8v8m22-8v8m4-8v8M-19 0h38" strokeWidth=".8" />
      <path d="M0-6v-5m-5-2q5 7 10 0M-7 6l-4 5m18-5 4 5" />
    </> : <>
      <path d="M-17-7v6l10 2m24-8v6L7 1m-14 4-3 5h-3M7 5l3 5h3" />
      <path d="M-25-7h16m18 0h16" strokeWidth="2" />
      <path d="M-20-4h6m28 0h6m-19-2 4-5" />
    </>}
    <path d="M-7-6H7l3 6-4 6H-6l-4-6Z" fill="var(--panel)" strokeWidth="1.5" />
    <path d={probe ? 'M-5 -2H5M-5 2H5' : 'M-5 2l2 -4m2 4 2 -4m2 4 2 -4'} strokeWidth="1.6" />
  </g>;
}

interface Props {
  position: number;
  probe: boolean;
  working: boolean;
  thinking: boolean;
  formation: number;
}

// The formation follows the control. Only the machinery in use lights up.
export function SwarmRelay({ position, probe, working, thinking, formation }: Props) {
  const x = 120 + position * .6;
  return <svg className="swarm-relay" viewBox="0 0 360 62" aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
    {probe
      ? <path d="M8 13h5m-2.5-2.5v5M69 7h3m-1.5-1.5v3M198 13h4m-2-2v4m72-6h1m79 25h1M123 39h1" />
      : <path d="M0 41l15-8 33 6 26-5 10 2 17-6 45 11 17-5 15 6 24-4 15 2 64-13 24 12 32-9 23 7v25H0Z"
          stroke="none" fill="currentColor" opacity=".07" />}
    <path d="M73 48H276M73 44H105m140 0h31" opacity=".5" />
    <path d="M95 48h170" stroke="var(--border2)" strokeWidth="3" strokeDasharray="1 7" />
    <WireReel active={working} />
    <Computer active={thinking} />
    {formation > 0 && <g transform={`translate(${x} 29)`} stroke="var(--swarm-focus)">
      {formation >= 2 && <g transform="translate(-30 -13) scale(.56)"><Craft probe={probe} /></g>}
      {formation >= 3 && <g transform="translate(30 -13) scale(.56)"><Craft probe={probe} /></g>}
      <Craft probe={probe} />
      <path d="M-6 15h12m-9 4h6" strokeWidth="1.7" />
    </g>}
  </svg>;
}
