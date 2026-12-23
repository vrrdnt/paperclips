import { memo } from 'react';

const outlet = 'matrix(1 -.46 0 1 371 178)';

// Research fits the AutoClipper with a mounting rail and sockets. The
// complete MegaClipper replaces this assembly when the first one is bought.
export const MountingRail = memo(function MountingRail({ stage }: { stage: number }) {
  return <g className="workshop-mount" transform={outlet}>
    <path d="M5 -8l-18 -17h127l18 17Z" fill="var(--edge)" />
    <path d="M5 -8l-18 -17v8L5 0Z" fill="var(--metal)" />
    <path d="M5 -8h127V0H5Z" fill="var(--shade)" />
    <path d="M9 -4h7m105 0h7" stroke="var(--edge)" strokeWidth="3" />
    <g className="workshop-sockets">
      {[15, 108].map(x => <g key={x} transform={`translate(${x} 0)`}>
        <path d="M-8 -13v-10H4v10Z" fill="var(--accent)" />
        {stage >= 1 && <path d="M-12 -20h20v-10h-20Zm5 -5h10" fill="var(--metal)" />}
        {stage >= 3 && <path d="M8 -12v-22l15 22Z" fill="var(--accent)" />}
      </g>)}
      {stage >= 2 && <g fill="none">
        <path d="M35 -15v-6q0 -10 10 -10h27q10 0 10 10v6" strokeWidth="9" />
        <path d="M35 -15v-6q0 -10 10 -10h27q10 0 10 10v6" stroke="var(--accent)" strokeWidth="4" />
      </g>}
    </g>
  </g>;
});

export const FormingDie = memo(function FormingDie() {
  return <g className="workshop-die" transform={outlet}>
    <path d="M19 64l11 10h101l-11 -10Z" fill="var(--edge)" />
    <path d="M19 64l11 10v18L19 82Z" fill="var(--metal)" />
    <path d="M30 74h101v18H30Z" fill="var(--shade)" />
    <path d="M36 79h89" stroke="var(--metal)" strokeWidth="3" />
    <path d="M70 89h20v12H70Z" fill="var(--metal)" />
    <path d="M66 97h28v5H66Z" fill="var(--edge)" />
    <g className="workshop-former">
      <path d="M27 6h86v38H27Z" fill="var(--cut)" />
      <path d="M95 34H48a10 10 0 0 1 0 -20h46a7 7 0 0 1 0 14H53a4 4 0 0 1 0 -8h31"
        stroke="var(--edge)" strokeWidth="3" fill="none" />
      <circle cx="44" cy="24" r="3.5" fill="var(--accent)" stroke="none" />
      <circle cx="93" cy="21" r="3.5" fill="var(--accent)" stroke="none" />
    </g>
  </g>;
});
