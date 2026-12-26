// Fixed survey grid. Only the ordered prefix changes as a save progresses.
// Adjacent hexagons share edges, including the partial cells at the frame.
const sectors = Array.from({ length: 21 * 10 }, (_, index) => {
  const column = index % 21;
  const x = column * 18;
  const y = Math.floor(index / 21) * 18 + (column % 2) * 9;
  const d = `M${x - 12} ${y}l6-9h12l6 9-6 9h-12Z`;
  const distance = Math.hypot(x - 144, (y - 90) * 1.55);
  return { x, y, d, distance: distance + ((index * 37) % 19) * .7 };
}).filter(cell => cell.y <= 162).sort((a, b) => a.distance - b.distance);

export const surveyGrid = sectors.map(cell => cell.d).join('');
export const surveyOrigin = sectors[0];

export function surveyCoverage(percent: number) {
  const progress = Math.min(100, Math.max(0, percent)) * sectors.length / 100;
  const count = Math.floor(progress);
  // Magnify the first discoveries (as small as 10^-24%). After that,
  // scale the partial hex by the square root so revealed area grows linearly.
  const local = count === 0 ? Math.log10(1 + progress * 1e26) / 26 : Math.sqrt(progress - count);
  const radius = Math.round(local * 90) / 10;
  return { count, radius, complete: count === sectors.length };
}

export function surveyedArea(count: number) {
  return sectors.slice(0, count).map(cell => cell.d).join('');
}

export function surveyFront(count: number) {
  return sectors[count];
}

// Use a private, repeatable sequence, independent of the game and its saves.
// Batch each magnitude into one SVG path rather than mounting thousands of stars.
function galaxy() {
  let seed = 319;
  function roll() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const bands = ['', '', '', ''];
  for (let i = 0; i < 2600; i++) {
    const radius = 155 * Math.pow(roll(), 1.35);
    const theta = 4.6 * Math.log(1 + radius / 30) + (i % 3) * Math.PI * 2 / 3;
    const scatter = 6 + radius * .22;
    const x = radius * Math.cos(theta) + (roll() + roll() - 1) * scatter;
    const y = radius * Math.sin(theta) * .42 + (roll() + roll() - 1) * scatter * .7;
    const band = Math.floor(roll() ** 3 * bands.length);
    bands[band] += `M${(180 + x).toFixed(1)} ${(81 + y - x * .15).toFixed(1)}h.1`;
  }
  return bands;
}

let bands: string[] | undefined;
export function starBands() {
  return bands ??= galaxy();
}
