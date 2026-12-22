interface Props { mega: boolean; running: boolean }

function Die({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`}>
    <path d="M-9 0H9v16H-9Z" fill="var(--panel2)" />
    <path d="M-6 2h12m-12 4h12m-12 4h6M-3 16h6v8h-6Z" />
    <path d="M-7 24H7v4H-7Z" fill="var(--border2)" />
  </g>;
}

function FeedRoll({ x, y, radius }: { x: number; y: number; radius: number }) {
  return <g transform={`translate(${x} ${y})`}>
    <circle r={radius} fill="var(--panel2)" />
    <circle r={radius - 3} />
    <path d={`M${-radius + 4} 0h${2 * radius - 8}M0 ${4 - radius}v${2 * radius - 8}`} />
    <circle r="2.5" fill="var(--accent)" stroke="none" />
  </g>;
}

export function ClipperLine({ mega, running }: Props) {
  const light = running ? 'var(--success)' : 'var(--border2)';
  return <svg className="clipper-line" viewBox="0 0 112 72" aria-hidden="true"
    fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
    <path d="M4 64h104M10 67h19m6 0h8m24 0h22" opacity=".55" />
    <path d="M13 60v4h7v-4m67 0v4h7v-4M10 51h89v9H10Z" fill="var(--btn-top)" />
    <path d="M15 55h2m5 0h11m3 0h3m32 0h5m4 0h14" />
    {mega ? <>
      <path d="M25 51V14L34 6h51l6 8v37h-8V20H33v31Z" fill="var(--btn-top)" />
      <path d="M25 13h66v9H25Z" fill="var(--panel2)" />
      <path d="M30 19l3-4m3 4 3-4m3 4 3-4m3 4 3-4m3 4 3-4" strokeWidth="2" stroke="var(--accent)" />
      <path d="M69 17h4m5 0h6" stroke={light} strokeWidth="3" />
      <Die x={46} y={22} />
      <Die x={70} y={22} />
      <path d="M8 50V21h9v29m73-21h8v15h-8" />
      <FeedRoll x={14} y={23} radius={10} />
      <FeedRoll x={14} y={43} radius={10} />
      <path d="M14 33h12l5 6H19m6 3h7m0-15h-6m57 4h7m-7 5h7" />
    </> : <>
      <path d="M12 51 21 25h3l10 26M46 50V14h28l6 7v29h-7V25H53v25Z" fill="var(--btn-top)" />
      <path d="M42 13h32v9H42Z" fill="var(--panel2)" />
      <path d="M46 19l3-4m3 4 3-4m3 4 3-4" stroke="var(--accent)" strokeWidth="2" />
      <circle cx="68" cy="17.5" r="2.5" fill={light} stroke="none" />
      <Die x={63} y={22} />
      <FeedRoll x={22} y={29} radius={16} />
      <path d="M22 45h16l5 4h10M47 28h5m-5 5h5m-5 5h5" />
      <circle cx="40" cy="41" r="3" />
    </>}
    {/* Wire bed, drive housing and finished clip. */}
    <path d="M27 50h65" stroke="var(--accent)" strokeWidth="2" />
    <path d="M46 51h21v8H46Z" fill="var(--panel)" />
    <path d="M50 55h5m5 0h3" strokeWidth="2" />
    <path d="M80 51h25v6H83m5-4v2m6-2v2m6-2v2" fill="var(--panel2)" />
    {running && <path d="M101 47h-9a3 3 0 0 1 0-6h12a2 2 0 0 1 0 4h-9" stroke="var(--accent)" />}
  </svg>;
}
