import { memo, type ReactNode } from 'react';
import { lane } from './clipGeometry';

// The front starts 32 units to the left of the conveyor mouth (389, 274).
// Local y=0 is the belt surface, so the two tools line up with its lanes.
const outlet = 'matrix(1 -.46 0 1 357 289)';
const intake = 'matrix(1 .46 0 1 273 250.36)';
const dies = [32 + lane(true, 0), 32 + lane(true, 1)];

const Cabinet = memo(function Cabinet({ stage, supplied }: { stage: number; supplied: boolean }) {
  const light = supplied ? 'var(--success)' : 'var(--danger)';
  return <>
    {/* Deep cast frame. The chamfer on the crown carries over from the
        miniature assembly drawing on the purchase panel. */}
    <g transform={intake}>
      <path d="M0 -158H84V23H0Z" fill="var(--metal)" />
      <path d="M0 -158l18 -32H102l-18 32Z" fill="var(--metal)" />
      <path d="M0 -158H84v36H0Z" fill="var(--accent)" />
      <path d="M0 -158H84v36H0Z" fill="var(--cut)" opacity=".18" />
      <path d="M0 -121H84V16H0Z" fill="var(--shade)" />
      <path d="M0 15H84v8H0Z" fill="var(--accent)" />
    </g>
    <g transform={outlet}>
      <path d="M0 -158l18 -16h130l18 16V23H0Z" fill="var(--shade)" />
      <path d="M18 -174l-84 -77.28H64l84 77.28Z" fill="var(--edge)" />
      <path d="M4 -158l15 -12h126l14 12Z" fill="var(--metal)" stroke="none" />
      <path d="M-43 -244h93l20 18h-93Z" fill="var(--shade)" />
      <path d="M-31 -239h77m-72 5h77" stroke="var(--metal)" />
      <path d="M0 -161h166v39H0Z" fill="var(--accent)" />
      <path d="M2 -159h161" stroke="white" opacity=".65" />
      <path d="M0 -128h166v6H0Z" fill="var(--metal)" />
      <path d="M10 -154h89v20H10Z" fill="var(--cut)" />
      <path d="M14 -136l9 -16m4 16 9 -16m4 16 9 -16m4 16 9 -16m4 16 9 -16m4 16 9 -16"
        stroke="var(--accent)" strokeWidth="6" strokeLinecap="butt" />
      <rect x="109" y="-154" width="47" height="20" rx="3" fill="var(--cut)" />
      <path d="M117 -144h10m10 0h10" stroke={light} strokeWidth="7" />
      <path d="M14 -122h138V0H14Z" fill="var(--cut)" />
      <path d="M15 -122l14 14v96L15 0Z" fill="var(--metal)" />
      <path d="M29 -108h108v96H29Z" fill="var(--shade)" />
      <path d="M24 -97h116M24 -45h116m-116 6h116" fill="none" stroke="var(--metal)" />
      <path d="M29 -12h108l15 12H15Z" fill="var(--metal)" />
      <path d="M8 -4h151v9H8Z" fill="var(--accent)" />
      <path d="M8 8h148v9H8Z" fill="var(--cut)" />
      {[0, 144].map(x => <g key={x} transform={`translate(${x} 0)`}>
        <path d="M0 -122H22V6H0Z" fill="var(--edge)" />
        <path d="M7 -111h8v95H7Z" fill="var(--metal)" />
        <path d="M2 -91h17m-17 6h17m-17 6h17" />
        <path d="M0 -24h22V9H0Z" fill="var(--metal)" />
        <path d="M11 -15v1m0 10v1" strokeWidth="5" />
      </g>)}
      {stage >= 2 && <g className="workshop-hydraulics">
        {/* Supply and return hoses over the roof and around the far post. */}
        <path d="M17 -197v-11q0 -10 10 -10h59q10 0 10 10v11m70 100h8q10 0 10 10v42q0 10 -10 10h-8"
          fill="none" strokeWidth="10" />
        <path d="M17 -197v-11q0 -10 10 -10h59q10 0 10 10v11m70 100h8q10 0 10 10v42q0 10 -10 10h-8"
          fill="none" stroke="var(--accent)" strokeWidth="5" />
        <path d="M10 -195v-10h14v10Zm79 0v-10h14v10Zm77 91h8v14h-8Zm0 62h8v14h-8Z" fill="var(--metal)" />
        <path d="M9 -201h16m63 0h16m66 96v15m0 47v15" stroke="var(--edge)" />
        <path d="M29 -209H75q8 0 8 8v11" strokeWidth="7" fill="none" />
        <path d="M29 -209H75q8 0 8 8v11" strokeWidth="3" stroke="var(--metal)" fill="none" />
        <path d="M25 -213v9h9v-9ZM78 -187h10v-6H78Z" fill="var(--shade)" />
      </g>}
      {stage >= 3 && <g className="workshop-braces" fill="var(--accent)">
        <path d="M0 -121h38L0 -83Zm166 0h-38l38 38Z" />
        <path d="M0 3h38L0 -35Zm166 0h-38l38 -38Z" />
        <path d="M9 -111h2m144 0h2M9 -6h2m144 0h2" strokeWidth="5" />
      </g>}
    </g>
  </>;
});

const Gearbox = memo(function Gearbox({ stage, diagrams }: { stage: number; diagrams: boolean }) {
  return <g transform={intake}>
    {diagrams ? <g className="workshop-former">
      <rect x="6" y="-154" width="72" height="27" rx="3" fill="var(--cut)" />
      <path d="M64 -132H23a9 9 0 0 1 0 -18h39a6 6 0 0 1 0 12H27a3 3 0 0 1 0 -6h25"
        stroke="var(--edge)" strokeWidth="2.8" fill="none" />
      <circle cx="19" cy="-140" r="2.7" fill="var(--accent)" stroke="none" />
      <circle cx="64" cy="-144" r="2.7" fill="var(--accent)" stroke="none" />
    </g> : <path d="M12 -148h60m-60 7h60m-60 7h60" strokeWidth="3.5" />}
    {stage >= 2 && <g className="workshop-cooling" transform="matrix(1 0 .55 -1 9 -162)">
      <path d="M0 0h66v21H0Z" fill="var(--shade)" />
      <path d="M4 10h58m-48 -6v13m9 -13v13m9 -13v13m9 -13v13m9 -13v13" stroke="var(--metal)" strokeWidth="3" />
    </g>}
    {stage >= 1 && <g className="workshop-tensioner">
      <path d="M5 -109h74l-9 48H14Z" fill="var(--metal)" />
      <path d="M8 -104h68" stroke="var(--edge)" strokeWidth="4" />
    </g>}
    {stage >= 3 && <g className="workshop-guard">
      <path d="M1 -116h11v37L5 -63H1Zm82 0H72v105l-8 23h19ZM1 -33h9l8 45H1Z" fill="var(--accent)" />
      <path d="M6 -108v3m72 -3v3m0 102v3M7 -3v3" strokeWidth="3" />
    </g>}
    <path d="M0 -48l10 -6v17L0 -33Z" fill="var(--cut)" />
    {[-93, -27].map(y => <circle key={y} cx="42" cy={y} r="32" fill="var(--metal)" />)}
  </g>;
});

function PinchRolls({ angle, teeth }: { angle: number; teeth: boolean }) {
  return <g className="workshop-rollers" transform={intake}>
    <path d="M70 -62h11v14H70Z" fill="var(--metal)" />
    <path d="M74 -58v6" stroke="var(--edge)" strokeWidth="3" />
    {[-1, 1].map(direction => <g key={direction}
      transform={`translate(37 ${-55 + direction * 33}) rotate(${direction * angle * 2})`}>
      <circle r="30" fill="var(--edge)" />
      <circle r="25" fill="var(--cut)" />
      {teeth && <circle r="26" stroke="var(--accent)" strokeWidth="4" fill="none" strokeDasharray="4 4"
        strokeLinecap="butt" />}
      <path d="M-23 0h46M0 -23v46" stroke="var(--edge)" strokeWidth="5" />
      <circle r="12" fill="var(--metal)" />
      <circle r="8" fill="var(--accent)" />
      <path d="M-3 -2h6" strokeWidth="3" />
    </g>)}
  </g>;
}

const Heads = memo(function Heads({ reinforced }: { reinforced: boolean }) {
  return <g transform={outlet}>
    {dies.map(x => <g key={x} transform={`translate(${x} 0)`}>
      <path d="M-16 -121h32v52H-16Z" fill="var(--metal)" />
      <path d="M-11 -117h6v44h-6Z" fill="var(--edge)" stroke="none" />
      <path d="M-17 -110h34m-34 9h34m-34 9h34" strokeWidth="3" />
      <path d="M-18 -80h36v11h-36Z" fill="var(--accent)" />
      {reinforced && <g className="workshop-collar">
        <path d="M-19 -89h38v13h-38Z" fill="var(--shade)" />
        <path d="M-13 -83h6m6 0h3m6 0h5" stroke="var(--edge)" strokeWidth="3" />
      </g>}
      <path d="M-17 -9l-3 -3h34l3 3Z" fill="var(--metal)" />
      <path d="M-17 -9h34v6h-34Z" fill="var(--edge)" />
      <path d="M-11 -8h22" stroke="var(--accent)" strokeWidth="3" />
    </g>)}
  </g>;
});

interface Props {
  feed: ReactNode;
  stage: number;
  drive: number;
  diagrams: boolean;
  supplied: boolean;
}

export function MegaClipper({ feed, stage, drive, diagrams, supplied }: Props) {
  return <g className="workshop-gantry workshop-mega">
    <Cabinet stage={stage} supplied={supplied} />
    <Gearbox stage={drive} diagrams={diagrams} />
    {feed}
  </g>;
}

// Each quarter turn advances the conveyor by one clip pitch. Both heads
// come down together on the wire, then lift clear of the next pair.
export const MegaTools = memo(function MegaTools({ angle, stage, drive }: Pick<Props, 'stage' | 'drive'> & { angle: number }) {
  const lift = 10 * (1 + Math.cos(angle * 4 * Math.PI / 180));
  return <>
    <PinchRolls angle={angle} teeth={drive >= 1} />
    <g transform={outlet}>
      <g className="workshop-die" transform={`translate(0 ${-lift})`}>
        {dies.map(x => <g key={x} className="workshop-ram" transform={`translate(${x} 0)`}>
          <path d="M-8 -73H8v54H-8Z" fill="var(--metal)" />
          <path d="M-5 -71h6v50h-6Z" fill="var(--edge)" stroke="none" />
          <path d="M-17 -24l-4 -4h34l4 4Z" fill="var(--edge)" />
          <path d="M-17 -24l-4 -4v9l4 4Z" fill="var(--metal)" />
          <path d="M-17 -24h34v9h-34Z" fill="var(--shade)" />
          <path d="M-10 -19h2m16 0h2" stroke="var(--metal)" strokeWidth="3" />
          <path d="M-14 -15h28v6h-28Z" fill="var(--edge)" />
        </g>)}
      </g>
    </g>
    <Heads reinforced={stage >= 1} />
  </>;
});
