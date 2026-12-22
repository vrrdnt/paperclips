// The small bearing indicator points from the current square to the cursor.
// Positive simulation coordinates run down the chart, just like SVG y.
export function MapCompass({ dx, dy }: { dx: number; dy: number }) {
  const angle = dx || dy ? Math.atan2(dx, -dy) * 180 / Math.PI : 0;
  return (
    <svg viewBox="-40 -40 80 80" className="map-compass" aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth="1" strokeLinejoin="round">
      <circle r="37" fill="var(--console-bg)" />
      <circle r="34" stroke="var(--border2)" />
      <circle r="24" stroke="var(--border2)" strokeDasharray="1 3" />
      {Array.from({ length: 36 }, (_, i) => (
        <path key={i} d={i % 9 === 0 ? 'M0 -34v9' : i % 3 === 0 ? 'M0 -33v5' : 'M0 -33v2'}
          transform={`rotate(${i * 10})`} strokeWidth={i % 9 === 0 ? 2 : 1} />
      ))}
      <path stroke="var(--border2)" d="M-21 0H21M0 -21V21M-14 -14L14 14M14 -14L-14 14" />
      <g transform={`rotate(${angle})`}>
        <path d="M-6 0 0 27 6 0Z" fill="var(--panel2)" />
        <path d="M0 0V27L6 0Z" fill="currentColor" />
        <path d="M-6 0 0 -29 6 0Z" fill="var(--accent)" stroke="var(--accent)" />
        <path d="M0 -26 4 0H0Z" fill="var(--console-bg)" stroke="none" opacity=".4" />
      </g>
      <circle r="4.5" fill="var(--panel)" />
      <circle r="1.5" fill="var(--accent)" stroke="none" />
    </svg>
  );
}
