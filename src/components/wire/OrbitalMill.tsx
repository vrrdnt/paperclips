import { memo, useState } from 'react';
import { Block } from '../workshop/Hardware';
import { at, Clip, Ore, Reel } from './Cargo';
import {
  Asteroid, Berth, Claw, DrawingHead, Fleet, Harvester, PressBody, Punch, Rail, Rollers, Sky, Socket, Spine,
} from './OrbitalTools';
import { advanceOrbit, lineSpeed, startingPhase, viewTime, type Drive, type Step } from './orbitFlow';
import { contactHeight, orbitalRig, reelSize, unwind, windingRadius, windOn } from './reel';
import { BIN, SPACE_PORT, ease, transfer, type Point, type Route } from './transfer';

const Reserves = memo(function Reserves({ matter, wire }: { matter: boolean; wire: boolean }) {
  return <>
    {matter && <g data-reserve="matter" transform={at(BIN)}>
      <Block x={-16} y={6} width={14} depth={17} height={6} />
      <Ore />
      <path d="M-13 11l9 4" stroke="var(--accent)" strokeWidth="1.8" />
    </g>}
    {wire && <g data-reserve="wire" transform="translate(229 94)">
      <path d="M-3 -18h6V6H-3Z" fill="var(--metal)" />
      <Block x={-16} y={9} width={14} depth={17} height={5} />
      <g transform="scale(.68)"><Reel orbit fill={1} turn={0} /></g>
    </g>}
  </>;
});

function Strand({ d, length = 1, stage = 'press' }: {
  d: string; length?: number; stage?: 'wind' | 'lead' | 'press';
}) {
  return <g data-feed={stage} strokeDasharray={length < 1 ? `${length} 1` : undefined}>
    <path d={d} pathLength="1" strokeWidth="4" />
    <path d={d} pathLength="1" strokeWidth="2.1" stroke="var(--strand)" />
  </g>;
}

function feedPath({ x, y }: Point, radius: number) {
  return `${unwind(x, y, radius)}C${x + 12} ${y} 257 61 265 61L274 59H288`;
}

function ClipBatch({ clip, count }: { clip: Point; count: number }) {
  const spread = ease(clip.x, 313, 334);
  return <g data-cargo="clip" transform={at(clip)}>
    {Array.from({ length: count }, (_, i) => <g key={i}
      transform={`translate(${i * spread * 2} ${(i - (count - 1) / 2) * spread * 18}) scale(1.26)`}>
      <Clip />
    </g>)}
  </g>;
}

export function OrbitalMill({ route, time, view, animate }: {
  route: Route & Drive & { fleet: string }; time: number; view: Step; animate: boolean;
}) {
  const live = view === 'live';
  const speed = lineSpeed(route, view), cruise = live ? route.cruise : 0;
  const [anchor, setAnchor] = useState(() => ({ time, work: startingPhase(view, time), flight: 0, speed, cruise }));
  const clock = advanceOrbit(anchor, time, speed, cruise);
  if (speed !== anchor.speed || cruise !== anchor.cruise) setAnchor(clock);
  const scale = reelSize(route.reelBatch);
  const frame = transfer(viewTime(clock.work, view, animate && speed > 0), route, scale);
  const { t, size, ore, lead, clip, wind, load, fill, press, docked, eject } = frame;
  const mining = route.harvester === 'working';
  const drawing = route.winder === 'working';
  const working = route.factory === 'working';
  const source = live || view === 'pass';
  const delivery = live || view === 'load' || view === 'press';
  const takeOre = live || view === 'pass' || view === 'wind';
  const windReel = view !== 'pass' && view !== 'press';
  // Only full reels headed for storage leave the port. On an active
  // press the emptied lid stays under the incoming reel.
  const carrier = { x: SPACE_PORT.x - 16 * eject, y: SPACE_PORT.y + 33 * eject };
  const quantity = mining ? route.oreBatch : 1;
  const contact = load.y + contactHeight(orbitalRig, wind, scale);
  const radius = windingRadius(orbitalRig, wind) * scale;
  const showReel = windReel || (view === 'press' && frame.incoming);
  return <>
    <Sky fleet={live ? route.fleet : ''} />
    {live && <Fleet count={route.formation} time={animate && cruise ? clock.flight : 0} cruising={cruise > 0} />}
    {source && route.source && <Asteroid />}
    <Spine />
    {source && route.harvester === 'absent' && <Berth x={66} />}
    {view !== 'press' && route.winder === 'absent' && <Berth x={155} />}
    {delivery && route.factory === 'absent' && <Berth x={290} />}
    {takeOre && <Rail from={86} to={142} active={mining || drawing} />}
    {view !== 'pass' && <Rail from={190} to={250} active={drawing} arrows={live || view === 'load'} />}
    {source && <Harvester status={route.harvester} batch={route.oreBatch} />}
    {source && route.harvester !== 'absent' &&
      <Claw extension={mining ? ease(t, 0, 28) - ease(t, 40, 82) : 0} />}
    {view !== 'press' && <DrawingHead status={route.winder} batch={route.reelBatch} />}
    {windReel && <Socket x={196} />}
    {delivery && <Socket x={245} />}
    <Reserves matter={takeOre && route.matter} wire={delivery && route.wire} />
    {takeOre && size > 0 && <g data-cargo="matter" transform={`${at(ore)} scale(${size})`}>
      {quantity > 1 && <g transform="translate(-10 -6) scale(.65)"><Ore /></g>}
      {quantity > 2 && <g transform="translate(-11 6) scale(.62)"><Ore /></g>}
      <Ore />
    </g>}
    {view !== 'press' && route.winder !== 'absent' &&
      <Rollers angle={drawing ? wind * 360 : 0} />}
    {delivery && docked && <g data-docked="" transform={at(carrier)}>
      <Reel orbit seated fill={fill} scale={scale} />
    </g>}
    {showReel && frame.carrying && <g data-cargo="wire" transform={at(load)} opacity={frame.core}>
      <Reel orbit fill={wind} turn={wind * 540} scale={scale} />
    </g>}
    {windReel && drawing && t >= 209 && t <= 280 &&
      <Strand stage="wind" d={`M173 57C182 57 178 ${contact} 196 ${contact}${windOn(196, contact, radius, true)}`} />}
    {delivery && <PressBody status={route.factory} batch={route.clipBatch} />}
    {delivery && lead > 0 && <Strand stage="lead" d={feedPath({ x: load.x, y: contact }, radius)} length={lead} />}
    {delivery && working && (frame.incoming || fill > 0) &&
      <Strand d={feedPath(frame.feed, orbitalRig.full * scale)} />}
    {(live || view === 'press') && clip && <ClipBatch clip={clip} count={route.clipBatch} />}
    {delivery && route.factory !== 'absent' && <Punch lift={18 * press} />}
  </>;
}
