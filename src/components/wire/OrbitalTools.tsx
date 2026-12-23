import { memo } from 'react';
import { Block, Drum, leftFace, lid, rightFace } from '../workshop/Hardware';
import { Ore } from './Cargo';
import { CYCLE, type Activity } from './transfer';

export const Sky = memo(function Sky({ fleet }: { fleet: string }) {
  return <g stroke="currentColor" strokeWidth="1">
    <g opacity=".45">
      <path d="M4 4h1m17 -11h1m4 12v4m-2 -2h4M99 26h1m17 -22h1m-8 97h1M135 15h1M17 101h1m14 -6h1M48 113h1m44 -29h1M111 34h1m93 -17h1m21 9h1M247 -6v4m-2 -2h4M262 29h1m76 -25h1m15 20h1M345 87h1m22 -48h1M366 5h1M9 94h1m187 2h1m77 4v4m-2 -2h4M172 106h1m138 -16h1" />
      <path d="M-10 118Q79 95 185 137M-10 114Q79 91 202 139M208 134Q326 132 389 77M261 134Q344 126 389 87" opacity=".58" />
    </g>
    {fleet && <>
      <path d="M132 -16Q242 -40 349 -16" opacity=".25" />
      <text x="1" y="-20" fill="var(--text)" stroke="none" fontSize={Math.min(13, 197 / fleet.length)} fontFamily="var(--font-mono)">{fleet}</text>
    </>}
  </g>;
});

// Far above the work plane, exploration probes travel a shallow arc.
// Keep one recognisable silhouette even with only a single launch.
const Scout = memo(function Scout() {
  return <g strokeWidth=".9">
    <path d="M-5 -1 -7 -6 -2 -6 1 -1M-5 1 -7 6 -2 6 1 1" fill="var(--metal)" />
    <path d="M-6 -2H2L8 0 2 2H-6Z" fill="var(--edge)" />
    <path d="M-6 -1V1" stroke="var(--accent)" strokeWidth="2" />
    <path d="M2 0h2" />
  </g>;
});

export function Fleet({ count, time, cruising }: { count: number; time: number; cruising: boolean }) {
  const phase = ((time / CYCLE) % 1 + 1) % 1;
  return <g data-fleet={count}>
    {Array.from({ length: count }, (_, i) => {
      const u = (i / count + phase + .5 / count) % 1;
      const offset = count < 4 ? 0 : i % 2 ? 6 : -6;
      const x = 132 + u * 217, y = -16 - 48 * u * (1 - u) + offset;
      return <g data-scout="" key={i} transform={`translate(${x} ${y}) rotate(${24 * u - 12})`}
        opacity={count > 1 ? Math.min(1, u * 16, (1 - u) * 16) : 1}>
        {cruising && <path d="M-9 0h-5" stroke="var(--strand)" opacity=".65" />}
        <Scout />
      </g>;
    })}
  </g>;
}

export const Spine = memo(function Spine() {
  return <g strokeWidth="1.15">
    <path d="M54 69H288V81H54Z" fill="var(--cut)" />
    <path d="M54 70H288M54 80H288" stroke="var(--metal)" strokeWidth="1.8" />
    <path d="M54 70h234" stroke="var(--edge)" strokeDasharray="14 9" strokeWidth="1.2" />
    <path d={'M58 78l' + '8 -6 8 6 '.repeat(14)} stroke="var(--shade)" strokeWidth="2" />
    {[60, 93, 131, 170, 218, 257, 284].map(x => <g key={x} transform={`translate(${x} 75)`}>
      <rect x="-3" y="-7" width="6" height="14" rx="1.5" fill="var(--metal)" />
      <path d="M0 -3v6" strokeWidth="2" />
    </g>)}
  </g>;
});

export const Berth = memo(function Berth({ x }: { x: number }) {
  return <g transform={`translate(${x} 68)`}>
    <Block x={-19} y={-2} width={17} depth={22} height={8} top="var(--metal)" />
    <g transform={lid(-19, -2)}>
      <rect x="3" y="4" width="11" height="14" fill="var(--cut)" />
      <path d="M5 7h7M5 11h7M5 15h7" stroke="var(--shade)" strokeWidth="1.7" />
    </g>
    <path d="M-16 4l10 4.6" strokeWidth="2" />
  </g>;
});

export const Asteroid = memo(function Asteroid() {
  return <g>
    <path d="M-16 22 4 17 22 24 38 40 43 57 34 76 18 90 -5 95 -17 87Z" fill="var(--shade)" />
    <path d="M-16 22 4 17 22 24 12 33 -4 29 -16 38Z" fill="var(--edge)" />
    <path d="M-16 38 -4 29 12 33 22 24 38 40 22 43 10 55 1 52 -16 64Z" fill="var(--metal)" />
    <path d="M-14 79 3 67 15 73 29 60 34 76 18 90 8 82 -13 90Z" fill="var(--metal)" />
    <path d="M-9 45 9 39 17 44 26 39 37 42 29 50 18 51 10 44Z" fill="var(--accent)" />
    <path d="M2 67l10 -9 4 -8m-24 34 10 -9 11 4 16 -13" stroke="var(--accent)" strokeWidth="2.5" />
    <path d="M4 18 12 33 9 39M0 53l2 14M15 73l-2 6M18 90l5 -11 10 -4" />
    <g transform="translate(30 55) scale(.72)"><Ore /></g>
    <g transform="translate(19 60) scale(.48)"><Ore /></g>
  </g>;
});

function Wing({ x, y, wide, lower }: { x: number; y: number; wide: boolean; lower?: boolean }) {
  return <g transform={rightFace(x, y)}>
    <path d={lower ? 'M-2 -18h5V5h-5Z' : 'M-2 -5h5v23h-5Z'} fill="var(--metal)" />
    <g transform={wide ? 'scale(1.32 1)' : undefined}>
      <path d="M-21 -9h39l3 3V7H-18l-3 -3Z" fill="var(--edge)" />
      <path d="M-18 -6H21V7H-18Z" fill="var(--shade)" />
      <path d="M-12 -6V7m6 -13V7M8 -6V7m6 -13V7M-18 .5H21" stroke="var(--metal)" strokeWidth=".85" />
      <path d="M-1 -6H3V7H-1Z" fill="var(--edge)" />
      <path d="M-17 -7.5H16" stroke="var(--accent)" strokeWidth="1.5" />
    </g>
  </g>;
}

function Lamps({ n, active }: { n: number; active: boolean }) {
  return <g strokeWidth="2.7" strokeLinecap="butt">
    <path d="M-2 0H18" strokeWidth="5" />
    {[0, 1, 2].map(i => <path key={i} d={`M${i * 6} 0h4`}
      stroke={i >= n ? 'var(--shade)' : active ? 'var(--success)' : 'var(--metal)'} />)}
  </g>;
}

// Side-by-side jaws on the mining satellite open into a clear cargo lane.
export const Harvester = memo(function Harvester({ status, batch }: { status: Activity; batch: number }) {
  if (status === 'absent') return null;
  return <g data-craft="harvester">
    <Wing x={68} y={15} wide={batch > 1} />
    <Wing x={68} y={97} lower wide={batch > 1} />
    <Block x={54} y={29} width={18} depth={16} height={52} />
    <g transform={leftFace(54, 29)}>
      <path d="M0 0H18V10H0ZM0 41H18V51H0Z" fill="var(--accent)" />
      <path d="M4 4v3m5 -3v3m5 -3v3M4 45v3m5 -3v3m5 -3v3" strokeWidth="2" />
    </g>
    <g transform={rightFace(72, 37)}>
      <path d="M3 4H13V47H3Z" fill="var(--cut)" />
      <path d="M6 7h5M6 42h5" stroke="var(--metal)" strokeWidth="2" />
    </g>
    <path d="M46 44H85L95 49V64L85 69H46Z" fill="var(--cut)" />
    <path d="M51 45h34l8 4M51 67h34l8 -4" stroke="var(--edge)" strokeWidth="2" />
    <path d="M55 49H86M55 63H86" stroke="var(--shade)" />
    <path d="M44 61H95" stroke="var(--metal)" strokeWidth="1.5" />
    <path d="M46 61H95" stroke="var(--edge)" strokeDasharray="4 6" />
    <path d="M64 52l3 3 -3 3m7 -6 3 3 -3 3" stroke="var(--metal)" />
    <g transform={leftFace(57, 25)}><Lamps n={batch} active={status === 'working'} /></g>
  </g>;
});

export function Claw({ extension }: { extension: number }) {
  return <g data-jaws="">
    {[false, true].map(bottom => <g key={String(bottom)} transform={bottom ? 'translate(0 112) scale(1 -1)' : undefined}>
      <path d="M58 33H44L31 44 35 48 47 39H58Z" fill="var(--metal)" />
      <path d="M46 36H57" stroke="var(--edge)" strokeWidth="2.2" />
      <g transform={`rotate(${extension * -25} 46 36)`}>
        <path d="M49 37 37 49 30 49 34 42 43 33Z" fill="var(--accent)" />
        <path d="M46 36l-9 9" stroke="var(--ore-glint)" strokeWidth="1.8" />
      </g>
      <circle cx="46" cy="36" r="4.5" fill="var(--shade)" />
      <circle cx="46" cy="36" r="2" fill="var(--edge)" />
    </g>)}
  </g>;
}

export const DrawingHead = memo(function DrawingHead({ status, batch }: { status: Activity; batch: number }) {
  if (status === 'absent') return null;
  return <g data-craft="wire">
    <Wing x={160} y={14} wide={batch > 1} />
    <Wing x={160} y={98} lower wide={batch > 1} />
    <Block x={140} y={30} width={17} depth={23} height={54} />
    <g transform={rightFace(157, 38)}>
      <path d="M0 0H23V9H0ZM0 44H23V54H0Z" fill="var(--accent)" />
      <path d="M4 47v4m5 -4v4m5 -4v4m5 -4v4" strokeWidth="2" />
      <g transform="translate(3.5 4.5)"><Lamps n={batch} active={status === 'working'} /></g>
    </g>
    <path d="M135 45H163L171 50V62L163 67H135Z" fill="var(--cut)" />
    <path d="M166 47 178 52V61L166 66 160 63V50Z" fill="var(--metal)" />
    <path d="M166 54 178 52V61L166 66Z" fill="var(--shade)" />
    <path d="M170 55l6 -1v5l-6 2Z" fill="var(--cut)" />
    {status === 'working' && <g stroke="var(--copper)" strokeWidth="1.7">
      <path d="M168 53l8 -2M168 63l8 -2" />
      <path d="M163 52v9" strokeWidth="2.6" />
    </g>}
  </g>;
});

const Wheel = memo(function Wheel() {
  return <g>
    <circle r="11.5" fill="var(--edge)" />
    <circle r="9" fill="var(--shade)" />
    <path d="M0 -8V8M-8 0H8" stroke="var(--metal)" strokeWidth="2.6" />
    <circle r="4.2" fill="var(--accent)" />
    <circle r="1.5" fill="var(--cut)" />
  </g>;
});

export function Rollers({ angle }: { angle: number }) {
  return <g data-rollers="">
    {[-1, 1].map(dir => <g key={dir} transform={`translate(150 ${56 + 15 * dir})`}>
      <path d="M-4 -10l8 -4a11.5 11.5 0 0 1 9 21l-9 4Z" fill="var(--metal)" />
      <g transform={`rotate(${dir * angle})`}><Wheel /></g>
    </g>)}
  </g>;
}

export const Rail = memo(function Rail({ from, to, active, arrows = true }: {
  from: number; to: number; active: boolean; arrows?: boolean;
}) {
  return <g>
    <path d={`M${from} 61H${to}M${from} 68H${to}`} strokeWidth="4" />
    <path d={`M${from} 60H${to}M${from} 67H${to}`} stroke="var(--metal)" strokeWidth="1.6" />
    <path d={`M${from} 68H${to}`} stroke="var(--edge)" strokeDasharray="3 5" />
    {arrows && <g transform={`translate(${(from + to) / 2} 32)`}
      stroke={active ? 'var(--accent)' : 'var(--shade)'} strokeWidth="2.8">
      <path d="M-6 -4l5 4 -5 4M1 -4l5 4 -5 4" />
    </g>}
  </g>;
});

export const Socket = memo(function Socket({ x }: { x: number }) {
  return <g transform={`translate(${x} 71)`}>
    <Drum x={0} y={0} r={18} h={4.5} top="var(--metal)" side="var(--shade)" />
    <ellipse rx="14" ry="6.4" fill="var(--cut)" />
    <ellipse rx="8" ry="3.6" fill="var(--metal)" />
    <path d="M-6 10h12" stroke="var(--accent)" strokeWidth="2" />
  </g>;
});

// The press is open on its near face. The ram runs between the header
// and the steel anvil, with a clear exit through the split collar.
export const PressBody = memo(function PressBody({ status, batch }: { status: Activity; batch: number }) {
  if (status === 'absent') return null;
  return <g data-craft="factory">
    <Block x={262} y={20} width={17} depth={42} height={64} />
    <g transform={rightFace(279, 28)}>
      <path d="M1 0H40V61H1Z" fill="var(--cut)" />
      <path d="M5 13H37V47H5Z" fill="var(--shade)" />
      <path d="M22 16V38M29 16V38" stroke="var(--metal)" strokeWidth="3.4" />
    </g>
    <g transform={leftFace(262, 20)}>
      <path d="M3 10H14V57H3Z" fill="var(--cut)" />
      <path d="M6 15h5M6 19h5M6 23h5M6 46h5M6 50h5M6 54h5" stroke="var(--metal)" strokeWidth="1.5" />
    </g>
    <Block x={261} y={70} width={19} depth={43} height={12} />
    <g transform={rightFace(280, 79)}>
      <path d="M3 3H40V9H3Z" fill="var(--cut)" />
      <path d="M6 6h14m5 0h12" stroke="var(--metal)" strokeWidth="2" />
    </g>
    <Block x={275} y={64} width={11} depth={17} height={5} top="var(--metal)" />
    <path d="M265 58l6 -3h5v6l-7 3 -5 -2Z" fill="var(--edge)" />
    <path d="M266 60l6 -2h11" strokeWidth="2.5" />
    <path d="M264 60l6 -2v5l-6 2Z" fill="var(--cut)" />
    <g transform="translate(317 55)">
      <path d="M-3 -10l9 -4 7 5V9l-9 5 -7 -4Z" fill="var(--metal)" />
      <path d="M-3 -10 4 -6 13 -9 6 -14Z" fill="var(--edge)" />
      <path d="M4 -6 13 -9V9L4 14Z" fill="var(--shade)" />
      <path d="M-4 -5l8 4 10 -4V5L4 10 -4 6Z" fill="var(--cut)" />
      <path d="M6 -4l5 -2M6 10l5 -2" stroke="var(--accent)" strokeWidth="1.7" />
    </g>
    <Block x={260} y={17} width={20} depth={43} height={12} left="var(--accent)" right="var(--accent)" />
    <g transform={lid(260, 17)}>
      <path d="M5 7H15V25H5Z" fill="var(--shade)" />
      <path d="M7 10h6m-6 4h6m-6 4h6m-6 4h6" />
    </g>
    <Drum x={302} y={4} r={3.8} h={2} side="var(--shade)" />
    <g transform={leftFace(260, 17)}>
      <path d="M4 4h12M4 8h12" strokeWidth="2" />
    </g>
    <g transform={rightFace(280, 26.2)}>
      <path d="M3 9l4 -6M8 9l4 -6M13 9l4 -6M18 9l4 -6" strokeWidth="2.3" />
      <g transform="translate(25 5.8)"><Lamps n={batch} active={status === 'working'} /></g>
    </g>
  </g>;
});

export function Punch({ lift }: { lift: number }) {
  return <g>
    <Drum x={289} y={28} r={5} h={11 + lift} top="var(--shade)" />
    <path d={`M287 30v${7 + lift}`} stroke="var(--edge)" strokeWidth="2.5" />
    <g data-punch="" transform={`translate(0 ${lift})`}>
      <Block x={275} y={37} width={11} depth={17} height={5} />
      <path d="M288 44l13 -6" stroke="var(--accent)" strokeWidth="2.1" />
      <path d="M279 42l5 2" strokeWidth="1.5" />
    </g>
  </g>;
}
