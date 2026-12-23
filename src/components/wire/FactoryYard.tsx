import { memo } from 'react';
import { Block, Drum, leftFace, lid } from '../workshop/Hardware';
import { at, Ore, Reel } from './Cargo';
import { Harvester, Matter, WireDrone } from './Craft';
import { Station } from './Stations';
import { Quarry, Stripes, YardFloor } from './YardFloor';
import { back, front, phase, rowState, type Row } from './yard';
import type { Route } from './transfer';

const metal = 'var(--metal)', shade = 'var(--shade)', edge = 'var(--edge)';

function Bridge({ d }: { d: string }) {
  return <>
    <path d={d} strokeWidth="16" />
    <path d={d} stroke={metal} strokeWidth="10" />
    <path d={d} stroke="var(--copper)" strokeWidth="4" />
  </>;
}

const Intake = memo(function Intake({ row, stored }: { row: Row; stored: boolean }) {
  return <>
    <Bridge d={row.rear ? 'M229 127L266 162' : 'M259 203L176 251'} />
    <g transform={at(row.intake)}>
      <Block x={-34} y={3} width={34} depth={34} height={14} />
      <Block x={-40} y={0} width={40} depth={40} height={5} left={shade} />
      <rect transform={lid(-40, 0)} x="6" y="6" width="28" height="28" fill="var(--cut)" />
      {stored && <g data-reserve="matter">
        <g transform="translate(-8 -3) scale(.8)"><Ore /></g>
        <g transform="translate(8 1) scale(.8) rotate(11)"><Ore /></g>
      </g>}
    </g>
  </>;
});

const Spindle = memo(function Spindle({ row }: { row: Row }) {
  return <>
    <Bridge d={row.rear ? 'M280 171L359 144' : 'M272 217L239 293'} />
    <g transform={at(row.spindle)}>
      <Block x={-30} y={4} width={30} depth={30} height={11} top={metal} left={shade} />
      <Drum x={0} y={1} r={24} h={6} top={metal} side={shade} />
      <ellipse rx="18" ry="8" fill="var(--cut)" />
      <ellipse rx="10" ry="4" fill="var(--accent)" />
    </g>
  </>;
});

const DrumHousing = memo(function DrumHousing({ loaded }: { loaded: boolean }) {
  return <>
    <Block x={-66} y={0} width={64} depth={68} height={16} top={metal} left={shade} />
    <Drum x={0} y={-6} r={55} h={10} />
    <Drum x={0} y={-19} r={51} h={12} top={shade} side={shade} />
    <Drum x={0} y={-72} r={loaded ? 43 : 24} h={53} top="var(--cut)" side={loaded ? 'var(--cut)' : metal} />
    {loaded && <g stroke="var(--copper)" strokeWidth="2.65">
      {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M-43 ${-22 - 4.6 * i}a43 19.78 0 0 0 86 0`} />)}
    </g>}
    <Drum x={0} y={-79} r={52} h={9} top={metal} side={shade} />
    <g transform={leftFace(-64, 2)}><Stripes x={8} y={1} count={4} height={9} /></g>
  </>;
});

function DrawingDrum({ angle, loaded }: { angle: number; loaded: boolean }) {
  return <g transform="translate(277 204)">
    <DrumHousing loaded={loaded} />
    <g transform="translate(0 -79) scale(1 .46)">
      <circle r="45" fill={edge} />
      <g data-drum="" transform={`rotate(${angle})`}>
        {[0, 60, 120, 180, 240, 300].map(turn =>
          <path key={turn} transform={`rotate(${turn})`} d="M-10 39L10 39 7 23 -7 23Z" fill={shade} />)}
        <path d="M0 -42V-51" stroke="var(--accent)" strokeWidth="7" />
      </g>
      <circle r="17" fill="var(--accent)" />
    </g>
    <Drum x={0} y={-94} r={11} h={15} side={shade} />
    <ellipse cy="-94" rx="5" ry="2.5" fill="var(--cut)" />
  </g>;
}

const Reserve = memo(function Reserve() {
  return <g data-reserve="wire" transform="translate(535 217) scale(1.75)">
    <Reel fill={1} turn={20} />
  </g>;
});

// Detail views use the same crew, sockets and tooling at a fixed instant.
// The near row is always the first built. The two rows share one drum.
export const yardViews = {
  live: { box: '0 0 740 470', pose: 0 },
  pass: { box: '7 85 334 212', pose: .425 },
  wind: { box: '146 76 236 263', pose: .89 },
  load: { box: '175 146 315 220', pose: .41 },
  press: { box: '245 178 371 295', pose: .735 },
};

export function FactoryYard({ route, time, view }: { route: Route; time: number; view: keyof typeof yardViews }) {
  const live = view === 'live';
  const t = live ? phase(time) : yardViews[view].pose;
  const near = rowState(front, t, route);
  const far = rowState(back, t, route);
  const winding = route.winder === 'working';
  const showInput = live || view === 'pass';
  const showOutput = live || view === 'load' || view === 'press';
  return <g strokeWidth="2.1">
    <YardFloor />
    {showInput && <Quarry available={route.source} />}
    {live && <>
      <Intake row={back} stored={route.matter && far.harvester} />
      <Matter state={far} />
      <Spindle row={back} />
      <Station row={back} state={far} />
      {route.wire && <Reserve />}
    </>}
    {view !== 'press' && <DrawingDrum loaded={winding || route.wire} angle={winding ? t * 360 : 0} />}
    {live && <>
      <Harvester row={back} state={far} />
      <WireDrone row={back} state={far} />
    </>}
    {view !== 'press' && <>
      {(showInput || view === 'wind') && <>
        <Intake row={front} stored={route.matter} />
        {(showInput || near.ore.taking) && <Matter state={near} />}
      </>}
      {view !== 'pass' && <Spindle row={front} />}
    </>}
    {showOutput && <Station row={front} state={near} />}
    {showInput && <Harvester row={front} state={near} />}
    {view !== 'press' && view !== 'pass' && <WireDrone row={front} state={near} />}
  </g>;
}
