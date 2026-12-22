interface Plot {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const round = (value: number) => Math.round(value * 10) / 10;

/** One observation per reading. Treat sub-cent floating-point noise as flat.
 * Hold a quoted wire price until the instant it changes. */
export function priceTrace(samples: readonly number[], plot: Plot, stepped = false) {
  const low = Math.min(...samples);
  const high = Math.max(...samples);
  const range = high - low;
  if (!Number.isFinite(range)) return null;
  const { left, right, top, bottom } = plot;
  const flat = range < 0.005;
  const middle = (top + bottom) / 2;
  const last = samples.length - 1;
  const first = samples[0];
  const latest = samples[last];
  const points: string[] = [];
  let endY = middle;
  if (last === 0) points.push(`${left},${middle}`);
  for (let i = 0; i <= last; i++) {
    const x = i === last ? right : round(left + i / last * (right - left));
    const y = flat ? middle : round(bottom - (samples[i] - low) / range * (bottom - top));
    if (stepped && i && endY !== y) points.push(`${x},${endY}`);
    points.push(`${x},${y}`);
    endY = y;
  }
  return { points: points.join(' '), flat, low, high, first, latest, endY };
}
