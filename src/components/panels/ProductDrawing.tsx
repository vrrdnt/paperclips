import { memo } from 'react';
import type { Product } from './company';

const ink = 'var(--text-dim)';
const enamel = 'var(--accent)';
const ground = 'var(--panel2)';

function Illustration({ product }: { product: Product }) {
  switch (product) {
    case 'paper': return <>
      <path d="m8 46 32-14 48 19-33 15L8 48Z" fill={ground} />
      <path d="M8 38v7l47 19 33-15v-8M55 57v7" />
      <path d="m8 38 32-14 48 17-33 16Z" fill={ground} />
      <path d="m14 37 41 16 28-12M14 44l40 16M60 58l24-11" strokeWidth="1" />
      <path d="m16 30 11-11 44 15-10 12Z" fill={ground} />
      <path d="m61 46 9-11c17-21-17-34-21-13l3 5 17 7" fill={ground} />
      <path d="m16 30 44 16 3-13c3-9 8-10 14-8L38 10c-7-2-13 1-17 8Z" fill={ground} />
      <path d="m30 17 26 9-2 5-26-9Z" stroke={enamel} fill={enamel} />
      <path d="m26 26 22 8m-24-5 12 4" />
    </>;
    case 'spool': return <>
      <path d="M22 52v5a25 9 0 0 0 50 0v-5" fill={ground} />
      <ellipse cx="47" cy="52" rx="25" ry="9" />
      <path d="M27 21v29a20 7.5 0 0 0 40 0V21" fill={ground} />
      {[26, 30, 34, 38, 42, 46, 50].map(y =>
        <path key={y} d={`M27 ${y}a20 7.5 0 0 0 40 0`} stroke={enamel} />)}
      <path d="M47 57.5q9 0 16 3.5t21 0" stroke={enamel} />
      <path d="M22 18v5a25 9 0 0 0 50 0v-5" fill={ground} />
      <ellipse cx="47" cy="18" rx="25" ry="9" fill={ground} />
      <ellipse cx="47" cy="18" rx="9" ry="3.5" />
      <path d="M39 12l-6 2m28 7-7 2" strokeWidth="3" />
    </>;
    case 'gear': return <g transform="translate(48 38) rotate(-16)">
      <circle r="24" fill={ground} />
      {Array.from({ length: 12 }, (_, i) =>
        <path key={i} transform={`rotate(${30 * i})`} d="M-5-23l1-7h8l1 7" fill={ground} />)}
      <circle r="18" stroke={enamel} />
      {[0, 60, 120].map(angle =>
        <path key={angle} transform={`rotate(${angle})`} d="M0-16V16" strokeWidth="5" stroke={enamel} />)}
      <circle r="10" fill={ground} />
      <path d="M-5-3 0-6l5 3v6L0 6l-5-3Z" />
    </g>;
    case 'power': return <>
      <path d="m19 60 32-13 26 10-32 14Z" fill={ground} />
      <path d="m20 26 31-13 26 10-32 14Z" fill={ground} />
      <path d="M20 26v31l25 10 32-13V23L45 37Z" fill={ground} />
      <path d="M45 37v30M20 31l25 10 32-13M25 37v17m5-15v17m5-15v17m5-15v17" />
      <path d="m65 34-11 15 8-3-3 11 11-16-8 4Z" stroke={enamel} fill={enamel} />
      {[0, 1, 2].map(i => <g key={i} transform={`translate(${33 + i * 11} ${26 - i * 4.5})`}>
        <path d="M-3 0v-10h6V0q-3 2-6 0Z" fill={ground} />
        <path d="M-5-7H5M-5-4H5" stroke={enamel} />
      </g>)}
    </>;
    case 'freight': return <>
      <path d="M6 63h84M16 66h32m8 0h16M8 49h80v4H8Z" />
      {[22, 32, 64, 74].map(x => <g key={x}>
        <circle cx={x} cy="58" r="5" fill={ground} /><circle cx={x} cy="58" r="1" />
      </g>)}
      <path d="M13 22v27h70V22l-6-6H19Z" fill={ground} />
      <path d="M13 22h70M19 26v19m6-19v19m6-19v19m34-19v19m6-19v19m6-19v19" />
      <path d="M37 23h22v25H37Zm0 0 22 25m0-25L37 48" stroke={enamel} />
      <path d="M2 32h6M4 39h4" />
    </>;
    case 'meter': return <>
      <path d="M42 54v11h12V54M39 60h18M37 65h22" />
      <circle cx="48" cy="33" r="26" fill={ground} />
      <circle cx="48" cy="33" r="21" />
      {Array.from({ length: 11 }, (_, i) => <path key={i} transform={`rotate(${i * 24 - 120} 48 33)`}
        d={i % 5 === 0 ? 'M48 15v5' : 'M48 15v2'} />)}
      <path d="M39 45h18M44 37l16-16" stroke={enamel} strokeWidth="2.7" />
      <circle cx="48" cy="33" r="3.5" fill={ground} stroke={enamel} />
    </>;
    case 'chip': return <>
      <path d="M25 15h41l5 5v41H25Z" fill={ground} />
      <rect x="33" y="23" width="30" height="30" rx="2" />
      {[0, 90, 180, 270].map(angle => <path key={angle} transform={`rotate(${angle} 48 38)`}
        d="M33 15V8m6 7V8m6 7V8m6 7V8m6 7V8m6 7V8" strokeWidth="3" />)}
      <path d="M38 28h20v20H38Zm0 6h20M44 28v20m0-7h14m-7 0v7" stroke={enamel} />
      <circle cx="29" cy="57" r="1" fill={ink} />
    </>;
  }
}

export const ProductDrawing = memo(function ProductDrawing({ product }: { product: Product }) {
  return <svg className="stock-illustration" viewBox="0 0 96 76" aria-hidden="true"
    fill="none" stroke={ink} strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
    <path d="M3 11V3h8m74 0h8v8M3 65v8h8m74 0h8v-8" stroke="var(--border2)" strokeWidth="1.2" />
    <Illustration product={product} />
  </svg>;
});
