import { memo, useId } from 'react';
import { Block, Drum, leftFace, rightFace, lid } from '../workshop/Hardware';
import { at, Ore, Reel } from './Cargo';
import { contactHeight, unwind, windingRadius, windOn, yardRig } from './reel';
import { collectorScale, magnetScale, SCALE, type Row, type RowState } from './yard';

function Rotor({ x, y, paint }: { x: number; y: number; paint: string }) {
  return <g transform={`translate(${x} ${y})`}>
    <Drum x={0} y={4} r={8} h={3} side="var(--shade)" />
    <Drum x={0} y={0} r={11.5} h={4} side={paint} />
    <ellipse rx="9" ry="4" fill="var(--cut)" />
    <path d="M-7 -1l7 1 7 1M-2 2.6l2 -2.6 2 -2.6" stroke="var(--metal)" strokeWidth="2.1" />
    <Drum x={0} y={-1.6} r={3} h={2} />
  </g>;
}

// Both carriers share the same chassis. The orange jaws hold rock and
// the steel magnetic head picks up a reel by its top flange.
const DroneHull = memo(function DroneHull({ wire, paint }: { wire: boolean; paint: string }) {
  return <g strokeWidth="1.25">
    <path d="M-31 -4 -14 -4 -3 1 12 -6H30V1H13L-3 9 -17 2H-31Z" fill="var(--shade)" />
    <path d="M-29 -5h14l12 6 15 -7h16v3H13L-3 5 -16 -1H-29Z" fill="var(--edge)" />
    <Rotor x={27} y={-6} paint={paint} />
    <Drum x={0} y={6} r={9} h={7} side="var(--shade)" />
    <Block x={-18} y={-5} width={19} depth={17} height={11} />
    <g transform={leftFace(-18, -5)}>
      <path d="M0 0H19V4H0Z" fill={paint} />
      <path d="M4 7H14M4 9H14" />
    </g>
    <g transform={rightFace(1, 3.74)}>
      <path d="M0 0H17V4H0Z" fill={paint} />
      <path d="M3 7h10" stroke="var(--cut)" strokeWidth="4" />
      <path d="M4 7h4" stroke={paint} strokeWidth="2" />
    </g>
    {wire ? <>
      <Drum x={0} y={-7.5} r={7} h={2.5} top="var(--metal)" />
      <Drum x={0} y={-10} r={4} h={2.5} side={paint} />
      <path d="M-1 -10.5l2 1" />
    </> : <g transform={lid(-14, -5)}>
      <path d="M1 3H15V11H1Z" fill="var(--cut)" />
      <path d="M4 4v6m4 -6v6m4 -6v6" stroke={paint} strokeWidth="2.2" strokeLinecap="butt" />
    </g>}
    <Rotor x={-28} y={-2} paint={paint} />
  </g>;
});

function Gripper({ open }: { open: number }) {
  return <>
    <path d="M0 9V29" strokeWidth="7" />
    <path d="M0 11V29" stroke="var(--edge)" strokeWidth="4" />
    <rect x="-7" y="25" width="14" height="6" rx="1" fill="var(--metal)" />
    <g transform="translate(0 28)" strokeWidth="1.6">
      {[-1, 1].map(sign => <g key={sign} transform={`scale(${sign} 1)`}>
        <path d="M4 0l9 7v8H7V9L-1 3Z" fill="var(--metal)" transform={`rotate(${-27 * open})`} />
      </g>)}
      <circle r="3.4" fill="var(--accent)" />
    </g>
  </>;
}

export function Harvester({ row, state }: { row: Row; state: RowState }) {
  const { claw, open } = state.ore;
  const scale = collectorScale(row);
  if (!state.harvester) return null;
  return <g data-craft="harvester" data-frame="collector" transform={at(claw)}>
    <g transform={`scale(${scale}) translate(0 -35)`}>
      <Gripper open={open} />
      <DroneHull wire={false} paint={state.harvesting ? 'var(--accent)' : 'var(--metal)'} />
    </g>
  </g>;
}

export function Matter({ state }: { state: RowState }) {
  const { ore, size, taking } = state.ore;
  if (!size) return null;
  return <g data-cargo="matter" data-taking={taking} transform={at(ore)}>
    <g transform={`scale(${1.41 * size}) rotate(15)`}><Ore /></g>
  </g>;
}

function Winding({ row, state }: { row: Row; state: RowState }) {
  const { fill, reel } = state.wire;
  if (!reel || !fill || fill === 1) return null;
  // Run into the bottom turn as the radius grows, clear of both flanges.
  const scale = 3.5 * SCALE;
  const y = reel.y + scale * contactHeight(yardRig, fill);
  const radius = scale * windingRadius(yardRig, fill);
  const drum = unwind(277, 182 + 43 * .46, 43);
  const lead = row.rear ? `C333 201.78 338 183 338 157Q338 ${y}`
    : `C328 201.78 340 208 315 234L281 272Q268 ${y}`;
  const d = `${drum}${lead} ${reel.x} ${y}${windOn(reel.x, y, radius, row.rear)}`;
  return <g data-winding-feed="">
    <path d={d} strokeWidth="6" />
    <path d={d} stroke="var(--edge)" strokeWidth="3" />
  </g>;
}

// Keep the carried reel above the bed but behind its lead and magnet.
export function Carrier({ state }: { state: RowState }) {
  const mask = useId();
  const { reel, fill, carrying, lift } = state.wire;
  if (!reel) return null;
  return <g data-cargo="wire" data-carrying={carrying} transform={at(reel)}>
    {lift > 0 && <clipPath id={mask}><path d="M-28 -32H28V18Q0 43 -28 18Z" /></clipPath>}
    <g clipPath={lift > 0 ? `url(#${mask})` : undefined}>
      <g transform={`translate(0 ${52 * lift}) scale(${3.5 * SCALE})`}>
        <Reel fill={fill} turn={20 + 720 * fill} />
      </g>
    </g>
  </g>;
}

export function WireDrone({ row, state }: { row: Row; state: RowState }) {
  const scale = magnetScale(row);
  if (!state.winder) return null;
  return <g data-craft="wire">
    <Winding row={row} state={state} />
    <g data-frame="winder" transform={at(state.wire.magnet)}>
      <g transform={`translate(0 -23) scale(${scale}) translate(0 -27)`}>
        <path d="M0 10V28" strokeWidth="11" />
        <path d="M0 10V28" stroke="var(--edge)" strokeWidth="7" />
        <Drum x={0} y={21} r={10} h={6} top="var(--metal)" side={state.winding ? 'var(--accent)' : 'var(--shade)'} />
        <DroneHull wire paint="var(--metal)" />
      </g>
    </g>
  </g>;
}
