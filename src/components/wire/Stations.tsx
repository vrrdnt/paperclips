import { memo } from 'react';
import { at, Clip, Ore, Reel } from './Cargo';
import { DOCK, type Activity, type Point, type Transfer } from './transfer';

export const Quarry = memo(function Quarry({ available, orbit, stored, pass }: {
  available: boolean; orbit: boolean; stored: boolean; pass: boolean;
}) {
  return <>
    <g opacity=".5" stroke="currentColor" strokeWidth=".9">
      <path d="M5 111H354m-337 4h26m6 0h13m31 0h20m49 0h36m12 0h4m45 0h22m5 0h11m14 0h33" />
      {orbit ? <path d="M17 45h6m-3 -3v6m192 -32h6m-3 -3v6M79 69h4m-2 -2v4m249 -46h6m-3 -3v6" /> :
        <path d="M3 98l15 -18 29 18 22 -14 16 9 19 -8 42 14 24 -6 11 3 19 -6 24 9 75 -13 56 6V111H3Z"
          stroke="none" fill="currentColor" opacity=".16" />}
    </g>
    {available && <g>
      <path d="M4 110l8 -15 13 -9 11 4 12 -1 9 -7 13 9 10 3 7 16Z" fill="var(--mill-shade)" stroke="currentColor" />
      <path d="M8 108l11 -10 6 1 8 -9 17 6 7 -13 10 11 -5 14Z" fill="var(--mill-metal)" />
      <path d="M13 107l7 -7 10 4 9 -6 12 2 9 -9 14 11 7 7Z" fill="var(--mill-shade)" />
      <g transform="translate(29 95) rotate(25) scale(.64)"><Ore /></g>
      <g transform="translate(63 101) rotate(82) scale(.78)"><Ore /></g>
      <path d="M36 105l6 -4 4 3 4 -2" stroke="var(--accent)" />
    </g>}
    {/* A shared bin catches surplus matter and can feed a lone wire drone. */}
    <path d="M96 96v15h37V96" fill="var(--mill-shade)" />
    <path d="M96 102h37M100 104v6m28 -6v6" stroke="var(--mill-metal)" />
    {stored && <g data-reserve="matter">
      <g transform="translate(103 89) rotate(19) scale(.75)"><Ore /></g>
      <g transform="translate(125 90) rotate(-40) scale(.88)"><Ore /></g>
      <g transform="translate(113 86) scale(.78)"><Ore /></g>
    </g>}
    <path d="M89 90H141l-7 12H96Z" fill="var(--mill-metal)" />
    <path d="M90 91H140" stroke="var(--mill-light)" />
    <path d="M99 96h31" stroke="var(--mill-shade)" strokeWidth="3.5" />
    <path d="M103 96h4m5 0h4m5 0h4" stroke={stored ? 'var(--accent)' : 'var(--mill-metal)'} />
    {!pass && <>
      <path d="M169 104h31v6h-31Z" fill="var(--mill-shade)" />
      <path d="M171 101l4 4h20l4 -4" stroke="currentColor" strokeWidth="2.5" />
      <path d="M211 106h38v14h-38Z" fill="var(--chart-bg)" stroke="none" />
      <path d="M211 111h38" opacity=".5" stroke="currentColor" strokeWidth=".9" />
      <path d="M210 110V98h39v12Z" fill="var(--mill-shade)" />
      <path d="M207 102V89h6l6 5h22l6 -5h5v13Z" fill="var(--mill-metal)" />
      <path d="M218 105h10m3 0h4" stroke="currentColor" />
    </>}
  </>;
});

const Press = memo(function Press({ status }: { status: Activity }) {
  if (status === 'absent') return <g stroke="currentColor">
    <path d="M261 109v-7h82v7m-77 -6v-5h8v5m53 0v-5h8v5" fill="var(--mill-shade)" />
    <path d="M271 92V69h57v23" strokeDasharray="3 5" opacity=".6" />
  </g>;
  const paint = status === 'working' ? 'var(--accent)' : 'var(--mill-metal)';
  return <>
    {/* A stepped roof, roof vent and a clear opening for the moving die. */}
    <path d="M300 36V13H312V36" fill="var(--mill-shade)" stroke="currentColor" />
    <path d="M298 12H314v5H298Z" fill="var(--mill-metal)" />
    <path d="M302 21h8m-8 4h8" stroke="currentColor" />
    <path d="M256 107V35l22 -14v13l22 -13v13h14l6 6v67Z" fill="var(--mill-shade)" stroke="currentColor" />
    <path d="M255 35l23 -15m-1 15 23 -15" strokeWidth="3" stroke="var(--mill-light)" />
    <path d="M267 32h6m16 0h6" stroke={paint} strokeWidth="3" />
    <path d="M265 49H309V92H265Z" fill="var(--mill-ink)" />
    <path d="M261 48v42m51 -42v42" stroke="var(--mill-metal)" strokeWidth="4" />
    <path d="M254 36h62v14h-62Z" fill={paint} />
    <path d="M256 38.3h58" stroke="var(--mill-light)" opacity=".8" />
    <path d="M261 46l4 -6m4 6 4 -6m4 6 4 -6" strokeWidth="3" />
    <rect x="290" y="39" width="22" height="7" rx="2" fill="var(--mill-ink)" />
    <path d="M294 42.5h5m4 0h5" stroke={status === 'working' ? 'var(--success)' : 'var(--mill-metal)'} strokeWidth="2.5" />
    <path d="M260 89h57v16H260Zm-4 15h65v6h-65Z" fill="var(--mill-metal)" />
    <path d="M264 98h25m6 0h4m4 0h8" strokeWidth="2.5" />
    <path d="M258 51v15m55 -15v29" stroke="var(--mill-light)" strokeWidth=".9" />
    <path d="M275 84h75a4.7 4.7 0 0 1 0 9.4H275a4.7 4.7 0 0 1 0 -9.4Z" fill="var(--mill-shade)" stroke="currentColor" />
    <path d="M324 94v15m23 -15v15m-26 0h7m15 0h7" stroke="currentColor" />
    <path d="M279 88.5H351" stroke="var(--mill-light)" strokeDasharray=".1 10" strokeWidth="3.5" />
  </>;
});

export function Dock({ frame, running }: { frame: Transfer; running: boolean }) {
  if (!frame.docked) return null;
  return <g transform={at({ x: DOCK.x, y: frame.dockY })} data-docked="">
    <Reel fill={frame.fill} turn={running ? frame.t * 1.5 : 0} />
  </g>;
}

function intoPress(p: Point) {
  return `M${p.x} ${p.y}q14 0 ${253 - p.x} ${73 - p.y}`;
}

export function Stations({ status, frame, stored }: {
  status: Activity; frame: Transfer; stored: boolean;
}) {
  const running = status === 'working';
  const { press, clip } = frame;
  return <>
    <Press status={status} />
    {stored && <g transform="translate(185 96) scale(.72)" data-reserve="wire">
      <Reel fill={1} turn={0} />
    </g>}
    {status !== 'absent' && <>
      {frame.lead > 0 && <path d={intoPress({ x: frame.load.x, y: frame.load.y - 9 })}
        stroke="var(--mill-cable)" strokeWidth="2.2" pathLength="1" strokeDasharray={`${frame.lead} 1`} />}
      {running && <path d={intoPress(frame.feed) + 'H262L275 82H301'}
        stroke="var(--mill-cable)" strokeWidth="2.2" />}
      <path d="M252 67h14v12h-14Z" fill="var(--mill-metal)" />
      <path d="M255 73h8" strokeWidth="3" />
      <rect x="280" y="49" width="14" height={11 + press * 18} fill="var(--mill-metal)" stroke="none" />
      <path d={`M284 50v${8 + press * 18}`} stroke="var(--mill-light)" strokeWidth="3" />
      {clip && <g data-cargo="clip" transform={`${at(clip)} rotate(${clip.angle})`}><Clip /></g>}
      <g data-punch="" transform={`translate(0 ${press * 18})`}>
        <path d="M273 58h28v7h-28Z" fill="var(--mill-light)" />
      </g>
      <path d="M277 50h20v4h-20Z" fill="var(--mill-shade)" stroke="none" />
      <path d="M278 51h15" stroke="var(--mill-light)" strokeWidth="1" />
    </>}
  </>;
}
