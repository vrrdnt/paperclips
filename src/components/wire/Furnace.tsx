import { memo } from 'react';
import { Block, Drum, leftFace, rightFace } from '../workshop/Hardware';
import { at } from './Cargo';
import { Matter } from './Craft';
import { Stripes } from './YardFloor';
import type { Row, RowState } from './yard';

const steel = 'var(--metal)', shade = 'var(--shade)', cut = 'var(--cut)';
const edge = 'var(--edge)', ceramic = '#ff994c';

// Two insulated outlets feed the same drawing drum. The moving charge
// stays inside the pipe, even after the gripper has returned to the quarry.
function Outlet({ rear, active, flow }: { rear: boolean; active: boolean; flow: number }) {
  const d = rear ? 'M224 125L266 162' : 'M181 250L251 208';
  return <g>
    <path d={d} strokeWidth="20" />
    <path d={d} stroke={steel} strokeWidth="15" />
    <path d={d} strokeWidth="10" />
    <path d={d} stroke={active ? ceramic : shade} strokeWidth="5" />
    {flow > 0 && flow < 1 && <path data-extrusion="" d={d} pathLength="1" stroke="#fff2b8"
      strokeWidth="4" strokeDasharray=".23 1" strokeDashoffset={.23 - 1.23 * flow} />}
    <g transform={rear ? 'translate(247 145) rotate(41)' : 'translate(220 227) rotate(-31)'}>
      {[-4, 4].map(x => <g key={x} transform={`translate(${x} 0)`}>
        <rect x="-2.5" y="-11" width="5" height="22" rx="1" fill={steel} />
        <path d="M0 -9v5" stroke={edge} />
      </g>)}
    </g>
  </g>;
}

const Housing = memo(function Housing({ active, stored }: { active: boolean; stored: boolean }) {
  return <>
    <Block x={-39} y={1} width={39} depth={39} height={17} left={steel} right={shade} />
    <g transform={leftFace(-39, 1)}>
      <path d="M3 4H35V14H3Z" fill={cut} />
      <Stripes x={7} y={5} count={3} width={8} height={7} />
    </g>
    <g transform={rightFace(0, 19)}>
      <path d="M5 4H34V14H5Z" fill={cut} />
      <path d="M10 7v4m6 -4v4m6 -4v4m6 -4v4" stroke={steel} strokeWidth="3" />
      {stored && <path data-reserve="matter" d="M10 7v4m6 -4v4m6 -4v4m6 -4v4"
        stroke="var(--success)" strokeWidth="3" />}
    </g>
    <Drum x={0} y={-3} r={35} h={9} top={shade} side={cut} />
    <Drum x={0} y={-9} r={36} h={6} top={edge} side={steel} />
    <ellipse cy="-9" rx="29" ry="13.34" fill={cut} />
    <ellipse cy="-8" rx="24" ry="10" fill={active ? '#b34720' : shade} />
    <ellipse cy="-6" rx="20" ry="7.8" fill={active ? ceramic : cut} />
    <path d="M-22 -13Q0 -24 22 -13" stroke={active ? '#ffc678' : steel} strokeWidth="2.6" />
    <path d="M-31 -13l-4 -2M-23 -19l-2 -2M31 -13l4 -2M23 -19l2 -2" strokeWidth="3" />
  </>;
});

// The front wall occludes the falling ore. Only the heated outlet and
// three inspection ports brighten during the melt.
const Front = memo(function Front({ active }: { active: boolean }) {
  return <g>
    <path d="M-36 -9A36 16.56 0 0 0 36 -9L29 -9A29 13.34 0 0 1 -29 -9Z" fill={edge} />
    <path d="M-36 -9v6A36 16.56 0 0 0 36 -3v-6A36 16.56 0 0 1 -36 -9Z" fill={steel} />
    <path d="M-29 -2l-2 4M-19 3l-1 4M29 -2l2 4M19 3l1 4" />
    <path d="M-21 12q21 9 42 0" stroke={active ? ceramic : shade} strokeWidth="3" />
    <path d="M-16 11v7M-6 12v8m12 -8v8m10 -9v7" strokeWidth="3" />
  </g>;
});

export function Furnace({ row, state, stored, showOre }: {
  row: Row; state: RowState; stored: boolean; showOre: boolean;
}) {
  const { drawing, flow, heat, taking } = state.ore;
  return <g data-furnace={drawing ? 'hot' : 'idle'}>
    <Outlet rear={row.rear} active={drawing} flow={flow} />
    <g transform={at(row.intake)}>
      <Housing active={drawing} stored={stored} />
      {drawing && <ellipse cy="-6" rx="17" ry="6" fill="#fff4b2" stroke="none" opacity={.32 + heat * .68} />}
    </g>
    {(showOre || taking) && <Matter state={state} />}
    <g transform={at(row.intake)}><Front active={drawing} /></g>
  </g>;
}
