import { memo } from 'react';
import { Block, Drum, leftFace, lid, rightFace } from '../workshop/Hardware';
import { at } from './Cargo';
import { orbitalRig, socket } from './reel';
import { CYCLE, ease, type Transfer } from './transfer';

const edge = 'var(--edge)', shade = 'var(--shade)', metal = 'var(--metal)';

// A pair of short outboard thrusters keeps the coupler clear below the
// hull. The clamp and cargo stay vertical as the engine pods pivot.
const Hull = memo(function Hull({ wire, batch, active }: { wire: boolean; batch: number; active: boolean }) {
  const stripe = active ? wire ? 'var(--strand)' : 'var(--accent)' : metal;
  return <>
    <path d="M-26 -4H26V1H-26Z" fill={metal} />
    <path d="M-23 -2H23" stroke={stripe} strokeWidth="1.4" />
    <path d="M-23 -5l15 -9H8L23 -5M-19 -3L-8 2H8L19 -3" stroke={metal} strokeWidth="2" />
    <Block x={-15} y={-11} width={14} depth={16} height={12} left={shade} right={metal} />
    <g transform={lid(-15, -11)}>
      <rect x="3" y="3" width="8" height="10" fill={stripe} />
      <path d="M5 5v6m3 -6v6" />
    </g>
    <g transform={leftFace(-15, -11)}>
      <path d="M0 2H14V6H0Z" fill={stripe} />
      <path d="M4 9h6" stroke={metal} />
    </g>
    <g transform={rightFace(-1, -4.56)}>
      <path d="M1 3H15V9H1Z" fill="var(--cut)" />
      {[0, 1, 2].map(i => <path key={i} d={`M${4 + 4 * i} 5v2`} stroke={i < batch ? stripe : shade} strokeWidth="2" />)}
    </g>
  </>;
});

function Thrusters({ bank }: { bank: number }) {
  return <>{[-23, 23].map(x => <g key={x} transform={`translate(${x} -4) rotate(${bank})`}>
    <path d="M-3 5l-2 6h10L3 5" fill={shade} />
    <Drum x={0} y={-2} r={5.5} h={8} top={edge} />
    <ellipse cy="-2" rx="2.4" ry="1.2" fill="var(--cut)" />
    {bank !== 0 && <path d={`M-3 11H3L1 ${13 + Math.abs(bank) / 4}H-1Z`} stroke="none" fill="var(--strand)" />}
  </g>)}</>;
}

function thrust(t: number, from: number, to: number) {
  const u = ease(t, from, to);
  return u === 1 ? 0 : 19 * Math.sin(u * Math.PI * 2);
}

export function OreProbe({ frame, batch, active }: { frame: Transfer; batch: number; active: boolean }) {
  const { t, collector, grapple } = frame;
  const turn = active ? thrust(t, 42, 145) - thrust(t, 174, 420) : 0;
  return <g data-craft="harvester" transform={at(collector)}>
    <path d="M0 -26V-11" strokeWidth="6" />
    <path d="M0 -26V-11" stroke={edge} strokeWidth="3" />
    <g data-jaws="">
      {[-1, 1].map(side => <g key={side} transform={`scale(${side} 1) rotate(${(grapple - 1) * 37} 0 -12)`}>
        <path d="M0 -14H5L14 -6V3L9 7V-3L2 -10H0Z" fill={metal} />
        <path d="M11 -3v6" stroke="var(--accent)" strokeWidth="2" />
      </g>)}
      <circle cy="-12" r="2.8" fill="var(--accent)" />
    </g>
    <g transform="translate(0 -29)">
      <Hull wire={false} batch={batch} active={active} />
      <Thrusters bank={turn} />
    </g>
  </g>;
}

export function ReelProbe({ frame, batch, active, scale }: {
  frame: Transfer; batch: number; active: boolean; scale: number;
}) {
  const { t, magnet } = frame;
  const home = (t + CYCLE - 365) % CYCLE;
  const turn = active ? thrust(t, 280, 360) - thrust(home, 0, 270) : 0;
  const y = socket + (orbitalRig.top - 3 - socket) * scale;
  return <g data-craft="wire" transform={at(magnet)}>
    <g transform={`translate(0 ${y})`}>
      <path d="M0 -19V-4" strokeWidth="6.5" />
      <path d="M0 -19V-4" stroke={metal} strokeWidth="3.5" />
      <Drum x={0} y={-5} r={7} h={5} top={edge} side={active ? 'var(--strand)' : shade} />
      <g transform="translate(0 -21)">
        <Hull wire batch={batch} active={active} />
        <Thrusters bank={turn} />
      </g>
    </g>
  </g>;
}
