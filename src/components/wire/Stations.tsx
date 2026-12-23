import { memo, useId } from 'react';
import { Conveyor } from '../workshop/Conveyor';
import { Block, Drum, leftFace, lid, rightFace } from '../workshop/Hardware';
import { MegaClipper, MegaTools } from '../workshop/MegaClipper';
import { at, Reel } from './Cargo';
import { Carrier } from './Craft';
import { payOut, span, tangent, yardRig } from './reel';
import { Stripes } from './YardFloor';
import { SCALE, type Row, type RowState } from './yard';

const metal = 'var(--metal)', shade = 'var(--shade)', edge = 'var(--edge)';

// A fixed bed for the original twin press. Both the press and its
// incoming wire use workshop coordinates under one scale transform.
const Bed = memo(function Bed({ built }: { built: boolean }) {
  return <>
    <Block x={214} y={246} width={173} depth={168} height={23} top={metal} left={shade} />
    <g transform={leftFace(214, 246)}>
      <Stripes x={11} y={4} count={5} width={10} height={11} />
      <path d="M99 5v11m8 -11v11m8 -11v11m8 -11v11m8 -11v11m8 -11v11m8 -11v11" stroke={metal} strokeWidth="4" />
    </g>
    <rect transform={lid(253, 251)} width="134" height="145" fill="var(--cut)" rx="3" />
    {built ? <MegaClipper stage={0} drive={0} diagrams={false} feed={null} />
      : <g transform={lid(253, 251)} fill={shade}>
        <rect x="4" y="4" width="126" height="137" />
        <path d="M9 25V10H25M107 10H124V25M9 120V135H25M107 135H124V120" stroke={metal} strokeWidth="4" />
        <path d="M42 72H92M67 47V97" stroke={metal} strokeWidth="5" />
      </g>}
    <Drum x={196} y={247} r={53} h={11} side={shade} />
    <Drum x={196} y={232} r={47} h={14} top={shade} side={shade} />
    <Drum x={196} y={222} r={31} h={10} top={metal} side={shade} />
    <Drum x={196} y={211} r={12} h={12} />
    <ellipse cx="196" cy="211" rx="6" ry="3" fill="var(--cut)" />
  </>;
});

const Tray = memo(function Tray({ rear }: { rear: boolean }) {
  return <g data-output-tray="" transform={rear ? 'translate(582 244)' : 'translate(459 412)'}>
    {!rear && <>
      <path d="M-37 -24L17 1l12 26 -66 -31Z" fill={shade} />
      <path d="M-32 -21l10 -5 55 25 -10 6Z" fill={metal} />
      <path d="M14 -44l58 27 5 18 -61 -27Z" fill={shade} />
      <path d="M13 -43l11 -5 55 25 -9 6Z" fill={metal} />
    </>}
    <Block x={0} y={0} width={54} depth={79} height={20} />
    <g transform={lid(0, 0)}>
      <rect x="6" y="6" width="42" height="67" fill="var(--cut)" />
      <path d="M6 6L25 25H48L48 6Z" fill={shade} />
    </g>
    <g transform={rightFace(54, 24.84)}>
      <path d="M9 5v9m6 -9v9m6 -9v9m6 -9v9m6 -9v9m6 -9v9m6 -9v9m6 -9v9m6 -9v9m6 -9v9m6 -9v9" stroke={metal} />
    </g>
    <g transform={leftFace(0, 0)}><Stripes x={5} y={3} count={4} width={8} /></g>
  </g>;
});

const feedScale = 3.5;
const outlet = { x: 196, y: 195 + feedScale * yardRig.bottom, r: feedScale * yardRig.full };
// Leave the idler on the exact line through the MegaClipper's pinch
// rolls (310, 212.38). Only the parts touching steel can curve.
const guide = { x: 269, y: 212.38 - 41 * .46 + Math.SQRT2 * 11 * .46, r: -11 };
const run = tangent(outlet, guide);
const throat = payOut(outlet, run.from) + span(run.to)
  + `A11 5.06 0 0 1 ${guide.x + 11 * Math.SQRT1_2} ${guide.y - 5.06 * Math.SQRT1_2}`
  + 'L349 230.32';

// The back wrap is hidden by the axle, like a real guide roller.
const Guide = memo(function Guide() {
  return <g transform={at(guide)}>
    <Drum x={0} y={36} r={16} h={7} top={metal} side={shade} />
    <Drum x={0} y={-14} r={11} h={50} />
    <path d="M-7 -10v47M-3 -9v49M5 -9v48" stroke={edge} strokeWidth="1.7" />
    <path d="M-11 -5a11 5.06 0 0 0 22 0V5a11 5.06 0 0 1-22 0Z" fill="var(--cut)" />
    <ellipse cy="-14" rx="6.5" ry="3" fill={metal} />
    <ellipse cy="-14" rx="2.5" ry="1.2" fill="var(--cut)" />
  </g>;
});

function Dock({ row, state }: { row: Row; state: RowState }) {
  const mask = useId();
  const { core, stock, seated, feedOffset } = state.wire;
  const y = (core.y - row.plant.y) / SCALE;
  return <>
    {seated && <g>
      <clipPath id={mask}>
        <path d="M150 80H242V230Q196 268 150 230Z" />
      </clipPath>
      <g clipPath={state.pressing ? undefined : `url(#${mask})`}>
        <g data-docked="" transform={`translate(196 ${y}) scale(${feedScale})`}>
          <Reel seated fill={stock} thread={feedOffset === null ? undefined
            : { stage: 'press', d: throat, x: 196, y, scale: feedScale, offset: feedOffset }} />
        </g>
      </g>
    </g>}
    {state.factory && <Guide />}
  </>;
}

const stopped = { offset: 0, shaft: 0, flights: [] };

export function Station({ row, state }: { row: Row; state: RowState }) {
  const belt = state.belt ?? stopped;
  const frame = `${at(row.plant)} scale(${SCALE})`;
  return <>
    {state.factory && <Tray rear={row.rear} />}
    <g transform={frame}>
      <Bed built={state.factory} />
      <Dock row={row} state={state} />
    </g>
    <Carrier row={row} state={state} />
    <g transform={frame}>
      {state.factory && <g data-punch="" data-cargo={state.pressing ? 'clip' : undefined}>
        <MegaTools stage={0} drive={0} angle={belt.shaft} supplied={state.pressing} />
        <Conveyor belt={belt} clips={state.pressing ? 6 : 0} twin />
      </g>}
    </g>
  </>;
}
