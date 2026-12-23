import { memo, useState } from 'react';
import { Block, Drum, leftFace } from '../workshop/Hardware';
import { at, Reel } from './Cargo';
import { Harvester, WireDrone } from './Craft';
import { Furnace } from './Furnace';
import { distributor, payOut, span, tangent } from './reel';
import { Station } from './Stations';
import { Quarry, Stripes, YardFloor } from './YardFloor';
import { back, BATCH, front, phase, rowState, type Row } from './yard';
import { HANDOFF, type Route } from './transfer';

const metal = 'var(--metal)', shade = 'var(--shade)', edge = 'var(--edge)';

function Bridge({ d }: { d: string }) {
  return <>
    <path d={d} strokeWidth="16" />
    <path d={d} stroke={metal} strokeWidth="10" />
    <path d={d} stroke="var(--copper)" strokeWidth="4" />
  </>;
}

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

const supply = { x: 277, y: 182, r: 43 };
const outlet = tangent(supply, { ...distributor, r: -distributor.r });
const permanent = payOut(supply, outlet.from) + span(outlet.to);

const DrumHousing = memo(function DrumHousing({ loaded }: { loaded: boolean }) {
  return <>
    <Block x={-66} y={0} width={64} depth={68} height={16} top={metal} left={shade} />
    <Drum x={0} y={-6} r={55} h={10} />
    <Drum x={0} y={-19} r={51} h={12} top={shade} side={shade} />
    <Drum x={0} y={-72} r={loaded ? 43 : 24} h={53} top="var(--cut)" side={loaded ? 'var(--cut)' : metal} />
    {loaded && <g data-drawing-coil="" stroke={edge} strokeWidth="2.15">
      {Array.from({ length: 10 }, (_, i) =>
        <path key={i} d={`M-43 ${-26.6 - 4.6 * i}a43 19.78 0 0 0 86 0`} />)}
      <g transform="translate(-277 -204)" data-supply="">
        <path d={permanent} stroke="var(--cut)" strokeWidth="3.8" />
        <path d={permanent} />
      </g>
    </g>}
    <Drum x={0} y={-79} r={52} h={9} top={metal} side={shade} />
    <path d="M-51 -70a51 23.46 0 0 0 102 0" strokeWidth="5" />
    <path d="M-51 -70a51 23.46 0 0 0 102 0" stroke="var(--copper)" strokeWidth="2.5" />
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

const Distributor = memo(function Distributor({ loaded }: { loaded: boolean }) {
  return <g transform={at(distributor)}>
    <Drum x={0} y={-10} r={9} h={27} />
    <path d="M-9 -4a9 4.14 0 0 0 18 0V3a9 4.14 0 0 1-18 0Z" fill="var(--cut)" />
    <ellipse cy="-10" rx="4" ry="2" fill={shade} />
    <path d="M1 -10L7 -8" stroke="var(--accent)" strokeWidth="2.5" />
    {loaded && <path d="M9 -1V2" stroke={edge} strokeWidth="2.15" />}
    <path d="M6 10h9V-2h6V15H6Z" fill={metal} />
    <circle cx="18" cy="11" r="1.4" fill="var(--cut)" stroke="none" />
  </g>;
});

function Shear({ cut }: { cut: number }) {
  return <g transform={at(distributor)}>
    <g data-shear="" transform={`translate(${16 - 9 * cut} 0)`}>
      <path d="M0 1L4 -3H11V5H3Z" fill={edge} />
      <path d="M5 -3h6V5H5Z" fill="var(--accent)" />
    </g>
  </g>;
}

const Reserve = memo(function Reserve() {
  return <g data-reserve="wire" transform="translate(535 217) scale(1.75)">
    <Reel fill={1} turn={20} />
  </g>;
});

// Each detail opens on the selected action and follows the same shift.
// The near row is always the first built. The two rows share one drum.
export const yardViews = {
  live: { box: '0 0 740 470', pose: 0 },
  pass: { box: '7 85 334 212', pose: .425 },
  wind: { box: '146 76 236 263', pose: .89 },
  load: { box: '175 146 315 220', pose: .27 },
  press: { box: '245 178 371 295', pose: .735 },
};

export function FactoryYard({ route, time, view, animate }: {
  route: Route; time: number; view: keyof typeof yardViews; animate: boolean;
}) {
  const live = view === 'live';
  const [opened] = useState(time);
  const offset = animate ? ((time - opened) / BATCH) % 1 : 0;
  const t = live ? phase(animate ? time : HANDOFF) : (1 + yardViews[view].pose + offset) % 1;
  const near = rowState(front, t, route);
  const far = rowState(back, t, route);
  const winding = route.winder === 'working';
  const showInput = live || view === 'pass';
  const showOutput = view !== 'pass';
  return <g strokeWidth="2.1">
    <YardFloor />
    {showInput && <Quarry available={route.source} />}
    {live && <>
      <Furnace row={back} state={far} stored={route.matter && far.harvester} showOre />
      <Spindle row={back} />
      {route.wire && <Reserve />}
    </>}
    <DrawingDrum loaded={winding || route.wire} angle={near.wire.draw + (live ? far.wire.draw : 0)} />
    {live && <>
      <Station row={back} state={far} />
      <Harvester row={back} state={far} />
      <WireDrone row={back} state={far} />
    </>}
    {(showInput || view === 'wind') &&
      <Furnace row={front} state={near} stored={route.matter} showOre={showInput} />}
    {view !== 'pass' && <Spindle row={front} />}
    <Block x={314} y={222} width={24} depth={24} height={8} top={metal} />
    <Distributor loaded={winding || route.wire} />
    {showOutput && <Station row={front} state={near} />}
    <Shear cut={Math.max(near.wire.cut, live ? far.wire.cut : 0)} />
    {showInput && <Harvester row={front} state={near} />}
    {showOutput && <WireDrone row={front} state={near} />}
  </g>;
}
