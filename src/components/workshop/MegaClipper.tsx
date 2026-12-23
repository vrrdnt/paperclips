import { memo, type ReactNode } from 'react';
import { Crown, TwinPress } from './TwinPress';

// The front starts 32 units to the left of the conveyor mouth (389, 274).
// Local y=0 is the belt surface, so the two tools line up with its lanes.
const outlet = 'matrix(1 -.46 0 1 357 289)';
const intake = 'matrix(1 .46 0 1 273 250.36)';

const Cabinet = memo(function Cabinet({ stage }: { stage: number }) {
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
      <Crown hydraulic={stage >= 2} />
      {/* The open throat extends 42 units into the cabinet. The far
          wall and floor are visible through the near pair of columns. */}
      <path d="M6 -122h150V7H6Z" fill="var(--cut)" />
      <path d="M21 -122h81v83H21Z" fill="var(--shade)" opacity=".47" />
      <path d="M102 -122h43V0l-43 -38.64Z" fill="var(--shade)" />
      <path d="M109 -122v75l35 32.2v-108Z" fill="var(--cut)" />
      <path d="M120 -112v63l11 10.12v-73.12Z" fill="var(--shade)" />
      <path d="M126 -112v64" stroke="var(--metal)" strokeWidth="4" />
      <path d="M105 -116v72" stroke="var(--metal)" opacity=".55" />
      <path d="M114 -108l24 22.08v11l-24 -22.08Zm0 44 24 22.08v10l-24 -22.08Z" fill="var(--metal)" />
      <path d="M117 -100l17 15.64m-17 28.36 17 15.64" stroke="var(--shade)" strokeWidth="3" />
      <path d="M20 -38.64h82L144 0H20Z" fill="var(--metal)" />
      <path d="M21 -34h78l31 28.52H21Z" fill="var(--shade)" />
      <path d="M8 0h151v9H8Z" fill="var(--accent)" />
      <path d="M8 8h148v9H8Z" fill="var(--cut)" />
      <path d="M17 -122h129v19H17Z" fill="var(--cut)" />
    </g>
  </>;
});

// Paint the near edges last so the upper bearings disappear behind the
// crosshead, and the tools move inside the frame throughout the stroke.
const Front = memo(function Front({ stage, supplied }: { stage: number; supplied: boolean }) {
  const light = supplied ? 'var(--success)' : 'var(--danger)';
  return <>
    <path d="M22 -122h122v14H22Z" fill="var(--cut)" opacity=".38" stroke="none" />
    <path d="M0 -161h166v39H0Z" fill="var(--accent)" />
    <path d="M2 -159h161" stroke="white" opacity=".65" />
    <path d="M0 -128h166v6H0Z" fill="var(--metal)" />
    <path d="M10 -154h89v20H10Z" fill="var(--cut)" />
    <path d="M14 -136l9 -16m4 16 9 -16m4 16 9 -16m4 16 9 -16m4 16 9 -16m4 16 9 -16"
      stroke="var(--accent)" strokeWidth="6" strokeLinecap="butt" />
    <rect x="109" y="-154" width="47" height="20" rx="3" fill="var(--cut)" />
    <path d="M117 -144h10m10 0h10" stroke={light} strokeWidth="7" />
    {[0, 144].map(x => <g key={x} transform={`translate(${x} 0)`}>
      <path d="M0 -122H22V6H0Z" fill="var(--edge)" />
      <path d="M7 -111h8v95H7Z" fill="var(--metal)" />
      <path d="M2 -91h17m-17 6h17m-17 6h17" />
      <path d="M0 -24h22V9H0Z" fill="var(--metal)" />
      <path d="M11 -15v1m0 10v1" strokeWidth="5" />
    </g>)}
    {stage >= 3 && <g className="workshop-braces" fill="var(--accent)">
      <path d="M0 -121h38L0 -83Zm166 0h-38l38 38Z" />
      <path d="M0 3h38L0 -35Zm166 0h-38l38 -38Z" />
      <path d="M9 -111h2m144 0h2M9 -6h2m144 0h2" strokeWidth="5" />
    </g>}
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

interface DriveProps {
  stage: number;
  drive: number;
}

export function MegaClipper({ feed, stage, drive, diagrams }: DriveProps & { feed: ReactNode; diagrams: boolean }) {
  return <g className="workshop-gantry workshop-mega">
    <Cabinet stage={stage} />
    <Gearbox stage={drive} diagrams={diagrams} />
    {feed}
  </g>;
}

export const MegaTools = memo(function MegaTools({ angle, stage, drive, supplied }: DriveProps & { angle: number; supplied: boolean }) {
  return <>
    <PinchRolls angle={angle} teeth={drive >= 1} />
    <g transform={outlet}>
      <TwinPress angle={angle} reinforced={stage >= 1} />
      <Front stage={stage} supplied={supplied} />
    </g>
  </>;
});
