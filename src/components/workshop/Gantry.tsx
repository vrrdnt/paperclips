import { memo } from 'react';

const outlet = 'matrix(1 -.46 0 1 371 178)';

function Ram({ x, reinforced }: { x: number; reinforced: boolean }) {
  return <g transform={`translate(${x} 0)`}>
    <path d="M-6 -53H6v44H-6Z" fill="var(--edge)" />
    <path d="M1 -53H6v44H1Z" fill="var(--metal)" stroke="none" />
    <path d="M-11 -55H11v26H-11Z" fill="var(--metal)" />
    <path d="M-6 -51v18" stroke="var(--edge)" strokeWidth="3" />
    <path d="M-13 -33H13v7H-13Z" fill="var(--accent)" />
    {reinforced && <>
      <path d="M-14 -56H14v15H-14Z" fill="var(--shade)" />
      <path d="M-10 -50h20M-10 -45h20" stroke="var(--edge)" />
    </>}
  </g>;
}

const Frame = memo(function Frame({ stage, count }: { stage: number; count: number }) {
  return <g className="workshop-gantry" transform={outlet}>
    {/* Two columns underneath a single boxed lintel. */}
    {[10, 115].map(x => <g key={x} transform={`translate(${x} 0)`}>
      <path d="M0 -55l-13 -12v49L0 -6Z" fill="var(--shade)" />
      <path d="M0 -55h12v49H0Z" fill="var(--metal)" />
      <path d="M4 -50v35" stroke="var(--edge)" strokeWidth="2" />
    </g>)}
    <path d="M4 -79l-17 -16h129l17 16Z" fill="var(--edge)" />
    <path d="M4 -79l-17 -16v24L4 -55Z" fill="var(--metal)" />
    <path d="M4 -79h129v24H4Z" fill="var(--accent)" />
    <path d="M12 -60l7 -14m3 14 7 -14m3 14 7 -14m3 14 7 -14" strokeWidth="5" />
    <path d="M62 -75h63v16H62Z" fill="var(--cut)" />
    {Array.from({ length: Math.min(6, count) }, (_, i) =>
      <path key={i} d={`M${69 + 10 * i} -70v6`} stroke="var(--edge)" strokeWidth="5" />)}
    <Ram x={45} reinforced={stage >= 1} />
    <Ram x={91} reinforced={stage >= 1} />
    {stage >= 2 && <g className="workshop-hydraulics">
      <path d="M38 -85v-5Q38 -104 51 -104h24Q88 -104 88 -90v5" fill="none" strokeWidth="9" />
      <path d="M38 -85v-5Q38 -104 51 -104h24Q88 -104 88 -90v5" fill="none" stroke="var(--accent)" strokeWidth="4" />
      <path d="M31 -84v-7h14v7Zm50 0v-7h14v7Z" fill="var(--metal)" />
      <path d="M118 -43h14q14 0 14 15v45q0 10 -10 10h-9" fill="none" strokeWidth="7" />
      <path d="M118 -43h14q14 0 14 15v45q0 10 -10 10h-9" stroke="var(--metal)" fill="none" strokeWidth="3" />
    </g>}
    {stage >= 3 && <g className="workshop-braces">
      <path d="M6 -54h24L6 -30Zm125 0h-24l24 24Z" fill="var(--accent)" />
      <path d="M13 -48h2m107 0h2" strokeWidth="4" />
      <path d="M5 -14h27l-27 -23Zm127 0h-27l27 -23Z" fill="var(--edge)" />
    </g>}
  </g>;
});

export function Gantry({ count, stage, lift }: { count: number; stage: number; lift: number }) {
  return <>
    <g className="workshop-mount" transform={outlet}>
      <path d="M5 -8l-18 -17h127l18 17Z" fill="var(--edge)" />
      <path d="M5 -8l-18 -17v8L5 0Z" fill="var(--metal)" />
      <path d="M5 -8h127V0H5Z" fill="var(--shade)" />
      <path d="M9 -4h7m105 0h7" stroke="var(--edge)" strokeWidth="3" />
      {/* Research can precede the first machine. Fit the rail and sockets
          now, leaving the press empty until a MegaClipper is installed. */}
      {!count && <g className="workshop-sockets">
        {[15, 108].map(x => <g key={x} transform={`translate(${x} 0)`}>
          <path d="M-8 -13v-10H4v10Z" fill="var(--accent)" />
          {stage >= 1 && <path d="M-12 -20h20v-10h-20Zm5 -5h10" fill="var(--metal)" />}
          {stage >= 3 && <path d="M8 -12v-22l15 22Z" fill="var(--accent)" />}
        </g>)}
        {stage >= 2 && <g fill="none">
          <path d="M35 -15v-6q0 -10 10 -10h27q10 0 10 10v6" strokeWidth="9" />
          <path d="M35 -15v-6q0 -10 10 -10h27q10 0 10 10v6" stroke="var(--accent)" strokeWidth="4" />
        </g>}
      </g>}
    </g>
    {count > 0 && <>
      <Frame stage={stage} count={count} />
      <g transform={outlet}>
        <g transform={`translate(0 ${-lift})`}>
          <path d="M23 -18h91v10H23Z" fill="var(--shade)" />
          <path d="M29 -15h79" stroke="var(--edge)" />
          <path d="M35 -12h20v4H35Zm46 0h20v4H81Z" fill="var(--accent)" />
        </g>
      </g>
    </>}
  </>;
}

// The diagram upgrade adds a shaped guide around the bending pins. The
// folding jaws sit above the output belt, clear of the clips on the belt.
export const FormingDie = memo(function FormingDie({ diagrams, twin }: { diagrams: boolean; twin: boolean }) {
  return <g className="workshop-die" transform={outlet}>
    <path d="M19 64l11 10h101l-11 -10Z" fill="var(--edge)" />
    <path d="M19 64l11 10v18L19 82Z" fill="var(--metal)" />
    <path d="M30 74h101v18H30Z" fill="var(--shade)" />
    <path d="M36 79h89" stroke="var(--metal)" strokeWidth="3" />
    {(twin ? [56, 105] : [80]).map(x =>
      <g key={x} transform={`translate(${x} 0)`}>
        <path d="M-10 89H10v12H-10Z" fill="var(--metal)" />
        <path d="M-14 97H14v5H-14Z" fill="var(--edge)" />
      </g>)}
    {diagrams && <g className="workshop-former">
      <path d="M27 6h86v38H27Z" fill="var(--cut)" />
      <path d="M95 34H48a10 10 0 0 1 0 -20h46a7 7 0 0 1 0 14H53a4 4 0 0 1 0 -8h31"
        stroke="var(--edge)" strokeWidth="3" fill="none" />
      <circle cx="44" cy="24" r="3.5" fill="var(--accent)" stroke="none" />
      <circle cx="93" cy="21" r="3.5" fill="var(--accent)" stroke="none" />
    </g>}
  </g>;
});
