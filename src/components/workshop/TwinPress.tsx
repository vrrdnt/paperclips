import { memo, type ReactNode } from 'react';
import { clipPath, lane } from './clipGeometry';

// Coordinates in the plane of the outlet. A unit towards the viewer
// moves one right and .92 down here: the cabinet's -.46 shear turns that
// into the same +.46 slope as the conveyor. Paint the far lane first.
// The tooling sits ten units behind the mouth. An additional four
// units bring the center of each shaft in line with its port on the roof.
const dies = [32 + lane(true, 1), 32 + lane(true, 0)];
const groove = clipPath(true, 0, 0, true);

// The cylinder caps emerge through the roof above the two piston rods.
// The hydraulic upgrade feeds each cap from the same rear manifold.
export function Crown({ hydraulic }: { hydraulic: boolean }) {
  const hose = 'M-30 -13.4l4 1.84q3 1.38 6 -2.62t9 -1.24l6 2.76q5 2.3 5 7';
  return <>
    <path d="M-44 -245h95l13 11.96h-95Z" fill="var(--shade)" />
    <path d="M-33 -241h79m-74 4h79" stroke="var(--metal)" />
    {hydraulic && <g className="workshop-hydraulics">
      <path d="M-8 -219h76l11 10H3Z" fill="var(--cut)" opacity=".25" stroke="none" />
      <path d="M4 -219l-12 -11h67l12 11Z" fill="var(--edge)" />
      <path d="M4 -219l-12 -11v10l12 11Z" fill="var(--metal)" />
      <path d="M4 -219h67v10H4Z" fill="var(--shade)" />
      <path d="M30 -214h13" stroke="var(--metal)" strokeWidth="3" />
      <path d="M6 -224h1m8 0h1m8 0h1m8 0h1m8 0h1m8 0h1" stroke="var(--metal)" strokeWidth="3" />
    </g>}
    {dies.map(x => <g key={x} transform={`matrix(1 .46 0 1 ${x - 14} -186.88)`}>
      <ellipse cy="1" rx="14" ry="6" fill="var(--shade)" />
      <path d="M-11 -6v6a11 5 0 0 0 22 0v-6" fill="var(--metal)" />
      <ellipse cy="-6" rx="11" ry="5" fill="var(--edge)" />
      {hydraulic ? <>
        <path d={hose} strokeWidth="9" fill="none" />
        <path d={hose} strokeWidth="5" stroke="var(--accent)" fill="none" />
        <path d="M-34 -17l6 2.76v6l-6 -2.76Z" fill="var(--metal)" />
        <path d="M-5 -9h10v4a5 2 0 0 1 -10 0Z" fill="var(--shade)" />
        <path d="M-2 -7h4" stroke="var(--metal)" />
      </> : <path d="M-4 -6h8" strokeWidth="3" />}
    </g>)}
  </>;
}

interface CastingProps {
  className?: string;
  top: number;
  width: number;
  height: number;
  depth: number;
  front: number;
  face: string;
  children?: ReactNode;
}

function Casting({ className, top, width, height, depth, front, face, children }: CastingProps) {
  const left = -width / 2;
  const rise = depth * .92;
  return <g className={className} transform={`translate(${front} ${front * .92 - top})`}>
    <path d={`M${left} 0l-${depth} -${rise}h${width}l${depth} ${rise}Z`} fill="var(--edge)" />
    <path d={`M${left} 0l-${depth} -${rise}v${height}l${depth} ${rise}Z`} fill="var(--metal)" />
    <rect x={left} width={width} height={height} fill={face} />
    {children}
  </g>;
}

const Housing = memo(function Housing({ reinforced }: { reinforced: boolean }) {
  return <Pair><g transform="matrix(1 .46 0 1 -4 -3.68)">
    {/* The barrel runs up through the crosshead. Only the rod slides. */}
    <path d="M-12 -118v38a12 5 0 0 0 24 0v-38" fill="var(--metal)" />
    <path d="M-6 -114v31" stroke="var(--edge)" strokeWidth="5" />
    <path d="M7 -114v31" stroke="var(--shade)" strokeWidth="4" />
    <path d="M-15 -116v8a15 5 0 0 0 30 0v-8" fill="var(--shade)" />
    <path d="M-13 -86a13 5 0 0 0 26 0v8a13 5 0 0 1 -26 0Z" fill="var(--accent)" />
    <path d="M-9 -81l4 1.5" stroke="white" strokeWidth="2" opacity=".6" />
    {reinforced && <g className="workshop-collar">
      <path d="M-16 -97a16 6 0 0 0 32 0v11a16 6 0 0 1 -32 0Z" fill="var(--shade)" />
      <path d="M-11 -89v3m9 0v3m10 -4v3" stroke="var(--edge)" strokeWidth="3" />
    </g>}
  </g></Pair>;
});

function Anvil() {
  return <g className="workshop-anvil">
    <Casting top={7} width={32} depth={20} height={10} front={4} face="var(--shade)" />
    <Casting className="workshop-seat" top={14} width={36} depth={25} height={7} front={8} face="var(--metal)">
      <path d="M-11 3h22" stroke="var(--accent)" strokeWidth="3" />
    </Casting>
    {/* Undo the cabinet shear for the paperclip-shaped recess on the bed. */}
    <path transform="matrix(1 .46 0 1 -4 -16.38) scale(.84)" d={groove} stroke="#fff" fill="none" strokeWidth="2.5" />
    <path transform="matrix(1 .46 0 1 -4 -17.68) scale(.84)" d={groove} stroke="var(--shade)" fill="none" strokeWidth="2.5" />
  </g>;
}

function Punch() {
  return <>
    <Casting className="workshop-shoe" top={21} width={28} depth={16} height={7} front={4} face="var(--edge)" />
    <Casting top={31} width={32} depth={20} height={10} front={6} face="var(--shade)">
      <path d="M-4 5h8" stroke="var(--accent)" strokeWidth="3" />
      <path d="M-10 5h1M9 5h1" stroke="var(--edge)" strokeWidth="3" />
      <path d="M-20 2l-12 -11" stroke="var(--shade)" />
    </Casting>
    {/* The circular shaft and retaining ring are drawn in screen space. */}
    <g transform="matrix(1 .46 0 1 -4 -3.68)">
      <path d="M-10 -36v5a10 4 0 0 0 20 0v-5" fill="var(--shade)" />
      <ellipse cy="-36" rx="10" ry="4" fill="var(--metal)" />
      <path d="M-7 -77v41a7 3 0 0 0 14 0v-41" fill="var(--metal)" />
      <path d="M-3 -75v39" stroke="var(--edge)" strokeWidth="4" />
      <path d="M4 -76v39" stroke="var(--shade)" strokeWidth="2" />
    </g>
  </>;
}

function Pair({ children, className }: { children: ReactNode; className?: string }) {
  return <>{dies.map(x => <g key={x} className={className} transform={`translate(${x} 0)`}>
    {children}
  </g>)}</>;
}

// Keep the castings off the frame clock. Only move the two shadows and
// translate the pair of punches, even when the press is being inspected.
const bed = <g>
  <path d="M32 -1l-31 -28.52h102L134 -1Z" fill="var(--shade)" />
  <path d="M32 -1h102v9H32Z" fill="var(--metal)" />
  <path d="M45 3h24m22 0h24" stroke="var(--cut)" strokeWidth="3" />
</g>;
const shadows = <Pair>
  <path d="M-6 -69h15v30h15v21H-9l-18 -17v-6h21Z" fill="var(--cut)" stroke="none" opacity=".75" />
</Pair>;
const anvils = <Pair><Anvil /></Pair>;
const contact = <Pair>
  <path d="M-11 -11l-14 -12.88H2l14 12.88Z" fill="var(--cut)" stroke="none" />
</Pair>;
const punches = <Pair className="workshop-ram"><Punch /></Pair>;

// Each quarter turn advances the belt by one pitch. At bottom dead
// center the shoes meet the beds 14 units above the conveyor.
export function TwinPress({ angle, reinforced }: { angle: number; reinforced: boolean }) {
  const lift = 12.5 * (1 + Math.cos(angle * 4 * Math.PI / 180));
  return <>
    {bed}
    <g transform="translate(-10 -9.2)">
      <g transform={`translate(6 ${5 - lift})`}>{shadows}</g>
      {anvils}
      <g className="workshop-contact" transform={`translate(${lift * .1} ${lift * -.04})`}
        opacity={.7 - lift * .02}>{contact}</g>
      <g className="workshop-die" transform={`translate(0 ${-lift})`}>{punches}</g>
      <Housing reinforced={reinforced} />
    </g>
  </>;
}
