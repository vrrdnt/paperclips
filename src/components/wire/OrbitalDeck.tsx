import { memo } from 'react';
import { Block, Drum, leftFace, lid, rightFace } from '../workshop/Hardware';
import { Ore } from './Cargo';
import { CYCLE } from './transfer';

const edge = 'var(--edge)', shade = 'var(--shade)', metal = 'var(--metal)', cut = 'var(--cut)';

export const Sky = memo(function Sky({ fleet }: { fleet: string }) {
  return <g stroke="currentColor" strokeWidth="1">
    <g opacity=".45">
      <path d="M3 -23h1m27 -19h1m43 11h1m77 -10h1m175 -9h1m38 26h5m-2.5 -2.5v5M13 124h1M98 191h1m44 5h1m68 -15v4m-2 -2h4M414 48h1M16 177h1M373 195h1M4 4h1m17 -11h1m4 12v4m-2 -2h4M99 26h1m17 -22h1m-8 97h1M135 15h1M17 101h1m14 -6h1M48 113h1m44 -29h1M111 34h1m93 -17h1m21 9h1M247 -6v4m-2 -2h4M262 29h1m76 -25h1m15 20h1M345 87h1m22 -48h1M366 5h1M9 94h1m187 2h1m77 4v4m-2 -2h4M172 106h1m138 -16h1" />
      <path d="M-15 132Q96 139 150 224M-15 138Q91 143 141 224M244 226Q357 207 446 116M288 224Q391 188 446 125" opacity=".58" />
    </g>
    {fleet && <>
      <path d="M136 -59Q269 -96 402 -59" opacity=".25" />
      <text x="1" y="-65" fill="var(--text)" stroke="none" fontSize={Math.min(13, 197 / fleet.length)} fontFamily="var(--font-mono)">{fleet}</text>
    </>}
  </g>;
});

// Far above the work plane, exploration probes travel a shallow arc.
// Keep one recognisable silhouette even with only a single launch.
const Scout = memo(function Scout() {
  return <g strokeWidth=".9">
    <path d="M-5 -1 -7 -6 -2 -6 1 -1M-5 1 -7 6 -2 6 1 1" fill="var(--metal)" />
    <path d="M-6 -2H2L8 0 2 2H-6Z" fill="var(--edge)" />
    <path d="M-6 -1V1" stroke="var(--accent)" strokeWidth="2" />
    <path d="M2 0h2" />
  </g>;
});

export function Fleet({ count, time, cruising }: { count: number; time: number; cruising: boolean }) {
  const phase = ((time / CYCLE) % 1 + 1) % 1;
  return <g data-fleet={count}>
    {Array.from({ length: count }, (_, i) => {
      const u = (i / count + phase + .5 / count) % 1;
      const offset = count < 4 ? 0 : i % 2 ? 6 : -6;
      const x = 136 + u * 266, y = -59 - 74 * u * (1 - u) + offset;
      return <g data-scout="" key={i} transform={`translate(${x} ${y}) rotate(${24 * u - 12})`}
        opacity={count > 1 ? Math.min(1, u * 16, (1 - u) * 16) : 1}>
        {cruising && <path d="M-9 0h-5" stroke="var(--strand)" opacity=".65" />}
        <Scout />
      </g>;
    })}
  </g>;
}

export const Asteroid = memo(function Asteroid() {
  return <g transform="translate(4 11)">
    <path d="M45 21l6 -3 7 7 -6 4 -6 -2ZM29 100l5 -4 6 3 -1 6 -9 2ZM51 79l6 2 -4 6 -6 -3Z" fill={metal} />
    <path d="M-16 22 4 17 22 24 38 40 43 57 34 76 18 90 -5 95 -17 87Z" fill="var(--shade)" />
    <path d="M-16 22 4 17 22 24 12 33 -4 29 -16 38Z" fill="var(--edge)" />
    <path d="M-16 38 -4 29 12 33 22 24 38 40 22 43 10 55 1 52 -16 64Z" fill="var(--metal)" />
    <path d="M-14 79 3 67 15 73 29 60 34 76 18 90 8 82 -13 90Z" fill="var(--metal)" />
    <path d="M-9 45 9 39 17 44 26 39 37 42 29 50 18 51 10 44Z" fill="var(--accent)" />
    <path d="M2 67l10 -9 4 -8m-24 34 10 -9 11 4 16 -13" stroke="var(--accent)" strokeWidth="2.5" />
    <path d="M4 18 12 33 9 39M0 53l2 14M15 73l-2 6M18 90l5 -11 10 -4" />
    <g transform="translate(30 55) scale(.72)"><Ore /></g>
    <g transform="translate(19 60) scale(.48)"><Ore /></g>
  </g>;
});

// Each solar wing hinges off a truss on the near face of the platform.
function ArrayWing() {
  return <g transform={lid(70, 83)}>
    <rect x="95" y="-46" width="32" height="43" fill={shade} />
    <path d="M100 2V-55M122 2V-55" strokeWidth="7" />
    <path d="M100 2V-55M122 2V-55" stroke={metal} strokeWidth="4" />
    <path d="M103 -37l8 12 8 -12M103 -13l8 -12 8 12" stroke={metal} strokeWidth="3" />
    <rect x="92" y="-12" width="38" height="10" fill={edge} />
    <path d="M103 -7h16" strokeWidth="3" />
    <g transform="translate(59 -87)">
      <rect width="104" height="47" fill={edge} strokeWidth="1.8" rx="2" />
      {[0, 1, 2, 3].map(i => <g key={i} transform={`translate(${3 + 25 * i} 3)`}>
        <rect width="23" height="41" fill="#243c52" />
        <path d="M11.5 0V41M0 10H23M0 20.5H23M0 31H23" stroke={metal} strokeWidth=".75" />
        <path d="M2 39h19" stroke="var(--strand)" strokeWidth="1.4" />
      </g>)}
    </g>
    <rect x="93" y="-45" width="36" height="9" rx="2" fill={metal} />
    <path d="M99 -40h24" strokeWidth="5" />
    <path d="M102 -40h18" stroke="var(--accent)" strokeWidth="2" />
  </g>;
}

function Truss() {
  return <>
    <g transform={leftFace(70, 72)}>
      <rect y="3" width="166" height="22" fill={metal} />
      <path d="M4 6H162V22H4Z" fill={cut} />
      <path d={`M7 19l${'12 -10 12 10 '.repeat(6)}`} stroke={shade} strokeWidth="3.6" />
      {[4, 52, 100, 148].map(x => <g key={x} transform={`translate(${x} 0)`}>
        <rect width="9" height="26" y="1" fill={metal} />
        <path d="M4.5 5v2m0 13v2" strokeWidth="2" />
      </g>)}
      <path d="M17 4h29M67 4H95M115 4h27" stroke="var(--strand)" strokeWidth="1.6" />
    </g>
    <ArrayWing />
  </>;
}

function Relay() {
  return <g transform="translate(278 39)">
    <Block x={-19} y={-6} width={19} depth={19} height={12} top={metal} />
    <Drum x={0} y={-18} h={13} r={12} side={shade} />
    <path d="M-6 -18l11 -23h6L6 -18Z" fill={metal} />
    <path d="M0 -32H-19V-55M-19 -37v-3" strokeWidth="4" />
    <path d="M0 -32H-19V-55" stroke={edge} />
    <circle cx="-19" cy="-56" r="2.4" fill="var(--accent)" />
    <g transform="translate(10 -43) rotate(40)">
      <path d="M-18 0Q0 28 18 0" fill={metal} />
      <ellipse rx="18" ry="6.5" fill={edge} />
      <path d="M-12 1L0 -13 11 1M0 -12V3" />
      <circle cy="-13" r="2.5" fill="var(--accent)" />
    </g>
  </g>;
}

export const Deck = memo(function Deck() {
  return <g data-platform="">
    <Block x={70} y={72} width={166} depth={166} height={26} top="#455562" left={shade} />
    <g transform={lid(70, 72)}>
      <rect x="4" y="4" width="158" height="158" stroke={metal} strokeWidth="2" />
      <path d="M0 58h166M0 112h166M44 0v166M107 0v166" stroke={shade} strokeWidth="2" />
      <path d="M11 39V13h37M113 11h39v44M11 90v56h18" stroke={cut} strokeWidth="7" />
      <path d="M11 39V13h37M113 11h39v44M11 90v56h18" stroke={metal} strokeWidth="4" />
      <path d="M11 39V13h37M113 11h39v44M11 90v56h18" stroke={edge} strokeDasharray="7 6" />
      <g transform="translate(74 68)">
        <rect width="29" height="41" rx="1" fill={shade} />
        <path d="M4 4H25V37H4Z" stroke={metal} strokeWidth="1.3" />
        <path d="M10 16h9m-9 5h9m-9 5h9" strokeWidth="2.2" />
      </g>
      {[0, 1].map(i => <g key={i} transform={`translate(${i ? 118 : 16} ${i ? 74 : 115})`}>
        <rect width="27" height="17" fill={shade} />
        <path d="M4 4v9M9 4v9M14 4v9M19 4v9M24 4v9" strokeWidth="2.3" />
      </g>)}
    </g>
    <Truss />
    <g transform="translate(472 0) scale(-1 1)"><Truss /></g>
    <g transform="translate(236 150)">
      <Block x={-12} y={-4} width={12} depth={12} height={28} top={metal} left={shade} />
      <g transform={rightFace(0, 1.5)}>
        <path d="M3 6h6m-6 6h6m-6 6h6" stroke="var(--accent)" strokeWidth="2" />
      </g>
    </g>
    <Relay />
  </g>;
});
