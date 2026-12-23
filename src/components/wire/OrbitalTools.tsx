import { memo } from 'react';
import { Block, Drum, leftFace, lid, rightFace } from '../workshop/Hardware';
import { at } from './Cargo';
import { BIN, SPACE_PORT, SPOOL, type Activity, type Point } from './transfer';

const edge = 'var(--edge)', cut = 'var(--cut)', metal = 'var(--metal)', shade = 'var(--shade)';

function Lamps({ n, active }: { n: number; active: boolean }) {
  return <g strokeWidth="2.7" strokeLinecap="butt">
    <path d="M-2 0H18" strokeWidth="5" />
    {[0, 1, 2].map(i => <path key={i} d={`M${i * 6} 0h4`}
      stroke={i >= n ? 'var(--shade)' : active ? 'var(--success)' : 'var(--metal)'} />)}
  </g>;
}

export const Berth = memo(function Berth({ x, y }: Point) {
  return <g transform={at({ x, y })}>
    <Block x={-20} y={0} width={20} depth={20} height={6} top={metal} />
    <g transform={lid(-20, 0)}>
      <path d="M2 2H18V18H2Z" fill={shade} />
      <path d="M5 5h10M5 10h10M5 15h10" strokeWidth="2.4" />
    </g>
  </g>;
});

export const Socket = memo(function Socket({ press }: { press?: boolean }) {
  const center = press ? SPACE_PORT : SPOOL;
  return <g transform={`translate(${center.x} ${center.y + 15})`}>
    <Block x={-29} y={4} width={29} depth={29} height={7} top={metal} left={shade} />
    <Drum x={0} y={0} r={21} h={5.5} top={metal} side={shade} />
    <ellipse rx="17" ry="7.82" fill={cut} />
    <Drum x={0} y={-1.5} r={7} h={2} top={metal} />
    <ellipse cy="-1.5" rx="3.5" ry="1.6" fill={cut} />
    <path d="M-6 12h12" stroke="var(--strand)" strokeWidth="1.7" />
  </g>;
});

export const Receiver = memo(function Receiver({ active }: { active: boolean }) {
  return <g transform={at(BIN)}>
    <Block x={-23} y={4} width={26} depth={23} height={9} top={metal} />
    <path d="M-15 12l14 6.44" stroke={edge} strokeWidth="2.4" strokeDasharray="2.7 2" />
    <Drum x={0} y={3} r={17} h={5} side={shade} />
    <ellipse cy="3" rx="13" ry="6" fill={cut} />
    <ellipse cy="3" rx="10" ry="4.6" fill={active ? 'var(--accent)' : shade} />
    <ellipse cy="3" rx="14.8" ry="6.8" stroke={edge} strokeDasharray="5.5 3.3" strokeWidth="1.7" />
    <path d="M-15 10Q0 19 15 10" stroke={active ? 'var(--accent)' : shade} strokeWidth="2" />
  </g>;
});

// The low nozzle faces the spindle, leaving a clear span for the wire.
export const DrawingHead = memo(function DrawingHead({ status, batch }: { status: Activity; batch: number }) {
  if (status === 'absent') return <Berth x={151} y={72} />;
  return <g data-draw-bench="">
    <Block x={123} y={76} width={31} depth={37} height={10} top={metal} />
    <Block x={133} y={29} width={21} depth={32} height={49} />
    <g transform={rightFace(154, 38.66)}>
      <path d="M2 5H29V43H2Z" fill={shade} />
      <path d="M9 13H26M9 17H26M9 21H26" strokeWidth="2" />
      <path d="M22 28v9" stroke="var(--strand)" strokeWidth="2.3" />
    </g>
    <Block x={129} y={20} width={25} depth={35} height={12} left="var(--accent)" right="var(--accent)" />
    <g transform={lid(129, 20)}>
      <path d="M5 7H20V27H5Z" fill={shade} />
      <path d="M8 11h9M8 15h9M8 19h9M8 23h9" />
    </g>
    <g transform={rightFace(160, 29)}><Lamps n={batch} active={status === 'working'} /></g>
    <path d="M121 67l15 -7 9 4 -18 9h-6Z" fill={shade} />
    <path d="M116 65l21 -10M120 73l16 -8" stroke={edge} strokeWidth="1.8" />
    <path d="M125 62l9 -4" stroke="var(--accent)" strokeWidth="2" />
    <path d="M139 76l12 -5 11 5v9l-12 5 -11 -5Z" fill={metal} />
    <path d="M139 76l11 5 12 -5M150 81v9" />
    <path d="M153 83l7 -3v4l-7 3Z" fill={cut} />
    <path d="M154 84l4 -2" stroke="var(--strand)" strokeWidth="1.6" />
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
    {[-1, 1].map(dir => <g key={dir} transform={`translate(144 ${57 + 13 * dir}) scale(.92)`}>
      <path d="M-4 -10l8 -4a11.5 11.5 0 0 1 9 21l-9 4Z" fill="var(--metal)" />
      <g transform={`rotate(${dir * angle})`}><Wheel /></g>
    </g>)}
  </g>;
}

// The clip exits along the deck axis before drifting off the station.
export const Slipway = memo(function Slipway() {
  return <g>
    <Block x={304} y={69} width={68} depth={39} height={7} top={shade} left={metal} />
    <g transform={lid(304, 69)}>
      <path d="M2 2H68M2 36H68" strokeWidth="5" />
      <path d="M2 2H68M2 36H68" stroke={edge} strokeWidth="2.5" />
      <path d="M24 19H65" stroke={cut} strokeWidth="6" />
      <path d="M24 19H65" stroke={metal} strokeWidth="2" strokeDasharray="5 5" />
      <path d="M56 3H67M56 35H67" stroke="var(--accent)" strokeWidth="2.5" />
    </g>
  </g>;
});

// The press is open on its near face. The ram runs between the header
// and the steel anvil. The outer gate sits behind the exit lane.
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
    <g transform={leftFace(262, 20)}>
      <circle cx="9" cy="25" r="7" fill="var(--metal)" />
      <circle cx="9" cy="25" r="4.5" fill="var(--cut)" />
      <circle cx="9" cy="25" r="2" fill="var(--accent)" />
    </g>
    <path d="M265 58l6 -3h5v6l-7 3 -5 -2Z" fill="var(--edge)" />
    <path d="M266 60l6 -2h11" strokeWidth="2.5" />
    <path d="M264 60l6 -2v5l-6 2Z" fill="var(--cut)" />
    <g transform="translate(343 60)">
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
