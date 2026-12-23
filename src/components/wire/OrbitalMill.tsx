import { memo, useId, useState } from 'react';
import { Block } from '../workshop/Hardware';
import { at, Clip, Ore, Reel } from './Cargo';
import { Asteroid, Deck, Fleet, Sky } from './OrbitalDeck';
import { OreProbe, ReelProbe } from './OrbitalProbes';
import { Berth, DrawingHead, PressBody, Punch, Receiver, Rollers, Slipway, Socket } from './OrbitalTools';
import { advanceOrbit, lineSpeed, startingPhase, viewTime, type Drive, type Step } from './orbitFlow';
import { orbitalRig, payOut, reelSize, socket, span, tangent, windingRadius, windSpan, type Thread } from './reel';
import { DIE, SPACE_PORT, SPOOL, transfer, type Point, type Route, type Transfer } from './transfer';

const Reserves = memo(function Reserves({ matter, wire }: { matter: boolean; wire: boolean }) {
  return <>
    {matter && <g data-reserve="matter" transform="translate(220 119)">
      <Block x={-14} y={4} width={14} depth={14} height={6} />
      <g transform="translate(0 -3) scale(.76)"><Ore /></g>
    </g>}
    {wire && <g data-reserve="wire" transform="translate(282 103)">
      <Block x={-14} y={7} width={14} depth={14} height={6} />
      <g transform="scale(.59)"><Reel orbit fill={1} /></g>
    </g>}
  </>;
});

const nozzle = { x: 156, y: 83, r: 0 };
const inlet = { x: 297, y: 60, r: 0 };

function reelAnchor(point: Point, scale: number) {
  return { x: point.x, y: point.y + socket * (1 - scale), scale };
}

function loadThread(frame: Transfer, scale: number): Thread | undefined {
  const { extend, takeUp, close, wind, load } = frame;
  if (!extend || close === 1) return;
  const anchor = reelAnchor(load, scale);
  const target = { x: load.x, y: anchor.y + orbitalRig.bottom * scale, r: windingRadius(orbitalRig, wind) * scale };
  return { stage: 'wind', ...anchor, d: windSpan(nozzle, target, { extend, takeUp, close, fill: wind }, 'left') };
}

function pressThread(offset: number | null, scale: number): Thread | undefined {
  if (offset === null) return;
  const anchor = reelAnchor(SPACE_PORT, scale);
  const source = { x: anchor.x, y: anchor.y + orbitalRig.bottom * scale, r: orbitalRig.full * scale };
  const run = tangent(source, inlet);
  return { stage: 'press', ...anchor, d: payOut(source, run.from) + span(run.to), offset };
}

function Dock({ frame, scale }: { frame: Transfer; scale: number }) {
  const mask = useId();
  const { fill, feedOffset, eject } = frame;
  return <>
    {eject > 0 && <clipPath id={mask}><path d="M224 42H274V94Q249 111 224 94Z" /></clipPath>}
    <g clipPath={eject > 0 ? `url(#${mask})` : undefined}>
      <g data-docked="" transform={at({ x: SPACE_PORT.x, y: SPACE_PORT.y + 46 * eject })}>
        <Reel orbit seated fill={fill} scale={scale} thread={pressThread(feedOffset, scale)} />
      </g>
    </g>
  </>;
}

function Carrier({ frame, scale }: { frame: Transfer; scale: number }) {
  const mask = useId();
  const { core, load, wind, takeUp, close } = frame;
  return <>
    {core < 1 && <clipPath id={mask}>
      <path transform={at(SPOOL)} d="M-24 -50H24V15Q0 34 -24 15Z" />
    </clipPath>}
    <g clipPath={core < 1 ? `url(#${mask})` : undefined}>
      <g data-cargo="wire" transform={at({ x: load.x, y: load.y + 43 * (1 - core) })}>
        <Reel orbit fill={wind} turn={540 * wind + 144 * takeUp + 36 * close}
          scale={scale} thread={loadThread(frame, scale)} />
      </g>
    </g>
  </>;
}

function ClipBatch({ clip, count }: { clip: Point; count: number }) {
  const spread = Math.min(1, (clip.x - DIE.x) / 51);
  return <g data-cargo="clip" transform={at(clip)}>
    {Array.from({ length: count }, (_, i) => <g key={i}
      transform={`translate(${-17 * i * spread} ${-7.82 * i * spread}) scale(1.065)`}>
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
  const frame = transfer(viewTime(clock.work, view, animate && speed > 0), route);
  const { size, ore, clip, wind, press, docked } = frame;
  const mining = route.harvester === 'working';
  const drawing = route.winder === 'working';
  const source = live || view === 'pass';
  const delivery = live || view === 'load' || view === 'press';
  const takeOre = source || view === 'wind';
  const transferReel = view !== 'pass';
  const factory = route.factory !== 'absent';
  const quantity = mining ? route.oreBatch : 1;
  return <>
    <Sky fleet={live ? route.fleet : ''} />
    {live && <Fleet count={route.formation} time={animate && cruise ? clock.flight : 0} cruising={cruise > 0} />}
    <Deck />
    {source && route.source && <Asteroid />}
    {source && mining && <ellipse cx={frame.collector.x} cy="79" rx="22" ry="7"
      stroke="none" fill="var(--cut)" opacity=".45" />}
    {transferReel && drawing && <ellipse cx={frame.magnet.x} cy={108 - .18 * (frame.magnet.x - SPOOL.x)}
      rx="22" ry="8" stroke="none" fill="var(--cut)" opacity=".46" />}
    {view !== 'press' && <DrawingHead status={route.winder} batch={route.reelBatch} />}
    {takeOre && <Receiver active={mining || drawing} />}
    {takeOre && size > 0 && <g data-cargo="matter" transform={`${at(ore)} scale(${size})`}>
      {quantity > 1 && <g transform="translate(-7 -5) scale(.65)"><Ore /></g>}
      {quantity > 2 && <g transform="translate(-8 5) scale(.62)"><Ore /></g>}
      <Ore />
    </g>}
    {view !== 'press' && route.winder !== 'absent' && <Rollers angle={drawing ? wind * 360 : 0} />}
    {source && route.harvester !== 'absent' && <OreProbe frame={frame} batch={route.oreBatch} active={mining} />}
    {delivery && (factory ? <>
      <Slipway />
      <g transform="translate(30 0)"><PressBody status={route.factory} batch={route.clipBatch} /></g>
    </> : <Berth x={319} y={76} />)}
    {transferReel && <Socket />}
    {delivery && <Socket press />}
    {delivery && docked && <Dock frame={frame} scale={scale} />}
    {transferReel && frame.carrying && <Carrier frame={frame} scale={scale} />}
    {transferReel && route.winder !== 'absent' &&
      <ReelProbe frame={frame} batch={route.reelBatch} active={drawing} scale={scale} />}
    <Reserves matter={takeOre && route.matter} wire={delivery && route.wire} />
    {delivery && clip && <ClipBatch clip={clip} count={route.clipBatch} />}
    {delivery && factory && <g transform="translate(30 0)"><Punch lift={18 * press} /></g>}
  </>;
}
