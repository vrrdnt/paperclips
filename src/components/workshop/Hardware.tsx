import { slope } from './clipGeometry';

// The same three planes as the AutoClipper bed. The left corner of the
// lid is the origin. Width goes toward the belt, depth toward the back.
export const leftFace = (x: number, y: number) => `matrix(1 ${slope} 0 1 ${x} ${y})`;
export const rightFace = (x: number, y: number) => `matrix(1 ${-slope} 0 1 ${x} ${y})`;
export const lid = (x: number, y: number) => `matrix(1 ${slope} 1 ${-slope} ${x} ${y})`;

interface BlockProps {
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
  top?: string;
  left?: string;
  right?: string;
}

export function Block({ x, y, width, depth, height, top = 'var(--edge)',
  left = 'var(--metal)', right = 'var(--shade)' }: BlockProps) {
  const drop = slope * width, rise = slope * depth;
  return <g transform={`translate(${x} ${y})`}>
    <path d={`M0 0l${width} ${drop}v${height}L0 ${height}Z`} fill={left} />
    <path d={`M${width} ${drop}l${depth} ${-rise}v${height}l${-depth} ${rise}Z`} fill={right} />
    <path d={`M0 0l${depth} ${-rise} ${width} ${drop} ${-depth} ${rise}Z`} fill={top} />
  </g>;
}

// A vertical axle with a rolled lip. Use the same foreshortening as
// the wire drum on the first machine.
export function Drum({ x, y, r, h, top = 'var(--edge)', side = 'var(--metal)' }: {
  x: number; y: number; r: number; h: number; top?: string; side?: string;
}) {
  const ry = r * slope;
  return <g transform={`translate(${x} ${y})`}>
    <path d={`M${-r} 0v${h}a${r} ${ry} 0 0 0 ${r * 2} 0V0`} fill={side} />
    <ellipse rx={r} ry={ry} fill={top} />
  </g>;
}
