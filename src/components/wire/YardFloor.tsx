import { memo } from 'react';
import { Block, leftFace, lid, rightFace } from '../workshop/Hardware';
import { Ore } from './Cargo';

const metal = 'var(--metal)', shade = 'var(--shade)', edge = 'var(--edge)';

export function Stripes({ x, y, count, width = 9, height = 10 }: {
  x: number; y: number; count: number; width?: number; height?: number;
}) {
  return <g transform={`translate(${x} ${y})`}>
    <rect width={count * width + 9} height={height + 4} rx="1.2" fill="var(--cut)" />
    <path d={Array.from({ length: count }, (_, i) => `M${i * width + 4} ${height + 2}l${width - 1} ${-height}`).join('')}
      stroke="var(--accent)" strokeWidth={width * .56} strokeLinecap="butt" />
  </g>;
}

function Guide({ d, ore }: { d: string; ore?: boolean }) {
  return <>
    <path d={d} strokeWidth="19" />
    <path d={d} stroke={metal} strokeWidth="13" />
    <path d={d} stroke={shade} strokeWidth="9" />
    <path d={d} stroke={ore ? 'var(--accent)' : edge} strokeWidth="3" strokeDasharray="5 10" />
  </>;
}

export const YardFloor = memo(function YardFloor() {
  return <>
    <rect transform={lid(13, 265)} width="396" height="347" fill="var(--cut)" stroke="none" opacity=".66" />
    <Block x={29} y={247} width={374} depth={316} height={23} top={metal} left={shade} right="var(--cut)" />
    <Block x={29} y={222} width={374} depth={316} height={25} top={metal} left={shade} />
    <g transform={lid(29, 222)}>
      <rect x="8" y="8" width="358" height="300" rx="2" fill={shade} />
      <rect x="17" y="17" width="340" height="282" fill="#485762" />
      <path d="M15 83H355M15 161H355M15 238H355M104 16V299M191 16V299M271 16V299" strokeWidth="1.5" />
      <path d="M15 85H355M15 163H355M15 240H355M106 16V299M193 16V299M273 16V299"
        stroke={metal} strokeWidth="1.1" opacity=".5" />
      <rect x="23" y="26" width="90" height="14" fill={shade} />
      <rect x="26" y="273" width="114" height="13" fill={shade} />
    </g>
    <g transform={leftFace(29, 222)}>
      <path d="M6 8H366M6 15H366" strokeWidth="1.8" />
      <path d="M0 22H374" stroke={metal} strokeWidth="3" />
      {[0, 1, 2, 3, 4].map(i => <g key={i} transform={`translate(${i * 74 + 8} 0)`}>
        <rect width="11" height="44" rx="1.5" fill={metal} />
        <circle cx="5" cy="7" r="2" fill="var(--cut)" />
        <circle cx="5" cy="35" r="2" fill="var(--cut)" />
        <rect x="18" y="28" width="46" height="8" fill="var(--cut)" />
        <path d="M22 32h12" stroke={i % 2 ? 'var(--accent)' : metal} />
      </g>)}
      <Stripes x={158} y={3} count={6} width={11} height={13} />
    </g>
    <g transform={rightFace(403, 394)}>
      <path d="M6 9H307M6 23H307" strokeWidth="3" />
      {[7, 87, 167, 247].map(x => <g key={x} transform={`translate(${x} 0)`}>
        <rect width="10" height="45" fill={metal} />
        <path d="M20 29v9m7 -9v9m7 -9v9m7 -9v9m7 -9v9m7 -9v9m7 -9v9" strokeWidth="3" />
      </g>)}
    </g>
    <Guide d="M172 149L229 122 300 155M94 225L181 264 265 225" ore />
    <Guide d="M276 202L386 151 448 180M269 200L200 233 200 268 317 323" />
    <g transform={lid(465, 240)}>
      <rect width="67" height="73" rx="4" fill={metal} />
      <rect x="6" y="6" width="55" height="61" rx="2" fill={shade} />
      <path d="M13 12v49m7 -49v49m7 -49v49m7 -49v49m7 -49v49m7 -49v49m7 -49v49" strokeWidth="4" />
    </g>
  </>;
});

export const Quarry = memo(function Quarry({ available }: { available: boolean }) {
  if (!available) return <g fill={shade}>
    <path d="M22 233l57 -29 76 19 -35 28 -42 14Z" />
    <path d="M35 230l48 -20 56 12 -58 23Z" fill="var(--cut)" />
    <path d="M86 164l50 -25 48 18 -52 27Z" />
  </g>;
  return <g data-quarry="">
    <path d="M22 233L39 178 72 157 106 159 120 124 164 111 187 118 214 148 204 167 166 185 155 223 120 251 78 265Z" fill={shade} />
    <path d="M22 233L39 178 72 157 106 159 91 181 60 188 69 215Z" fill={metal} />
    <path d="M40 183L72 157 106 159 88 168 69 166Z" fill={edge} />
    <path d="M106 159L120 124 164 111 132 137 150 152 158 172 132 188Z" fill={metal} />
    <path d="M120 124L164 111 187 118 214 148 183 136 145 143Z" fill={edge} />
    <path d="M157 171L181 144 207 159 178 160 165 184 136 205Z" fill={metal} />
    <path d="M52 230L75 198 106 189 140 207 155 223 120 251 78 265Z" fill={metal} />
    <path d="M75 198L106 189 140 207 106 203 86 212 61 229Z" fill={edge} />
    <path d="M52 230L91 225 118 243 144 217 154 223 120 251 78 265Z" fill={shade} />
    <path d="M48 219l17 -11 -2 -19 31 -5 17 -18 13 -6 17 -21 15 4" stroke="var(--accent)" strokeWidth="4" />
    {[[150, 149, 1.46, -20], [180, 147, 1.31, 10], [167, 157, 1.16, 0],
      [93, 208, 1.47, 17], [108, 222, 1.2, -18], [73, 220, 1.25, 20]].map(([x, y, scale, turn]) =>
      <g key={x} transform={`translate(${x} ${y}) scale(${scale}) rotate(${turn})`}><Ore /></g>)}
  </g>;
});
