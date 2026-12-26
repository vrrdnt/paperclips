import { ARTIFACTS, MAP_SIZE, mapKey } from '../../game/artifacts';

interface MapPoint {
  world: number;
  sim: number;
  key: string;
}

function pointFor(world: number, sim: number): MapPoint {
  return { world, sim, key: mapKey(world, sim) };
}

function mapDistance(a: MapPoint, b: MapPoint): number {
  return Math.abs(a.world - b.world) + Math.abs(a.sim - b.sim);
}

const terminal = mapKey(MAP_SIZE, MAP_SIZE);

function pathData(path: MapPoint[]) {
  return path.map((point, i) => `${i ? 'L' : 'M'} ${point.world - .5} ${point.sim - .5}`).join(' ');
}

// Both the chart and Projects must point to the same exit. Each square is
// one run away, so group consecutive runs that take the same exit.
function exitProjects(leg: MapPoint[]) {
  const moves: { project: 200 | 201 | 202 | 203; arrow: string; count: number }[] = [];
  for (let i = 1; i < leg.length; i++) {
    const from = leg[i - 1], to = leg[i];
    const project = to.world > from.world ? 200 : to.world < from.world ? 202 : to.sim > from.sim ? 201 : 203;
    const last = moves[moves.length - 1];
    if (last?.project === project) last.count++;
    else moves.push({ project, count: 1, arrow: { 200: '→', 201: '↓', 202: '←', 203: '↑' }[project] });
  }
  return moves;
}

export function buildGuide(world: number, sim: number, completed: ReadonlySet<string>) {
  const start = pointFor(world, sim);
  const targetMap = new Map<string, MapPoint>();
  for (const artifact of ARTIFACTS) {
    const key = mapKey(artifact.world, artifact.sim);
    if (!completed.has(key) && key !== start.key) targetMap.set(key, pointFor(artifact.world, artifact.sim));
  }

  if (!targetMap.size) return null;
  // Prestige exits close at 10:10. A route through it would strand the player.
  const finish = targetMap.get(terminal);
  targetMap.delete(terminal);
  const route = chooseRoute(start, Array.from(targetMap.values()), finish);
  const path = [start];
  for (let i = 0; i < route.length; i++) appendPathSegment(path, route[i], route[i + 1]);

  // Number first visits, including a stop crossed on the way to another one.
  const pending = new Set(route.map(point => point.key));
  const stops = new Map<string, number>();
  let nextIndex = 0;
  path.forEach((point, i) => {
    if (!pending.delete(point.key)) return;
    if (!nextIndex) nextIndex = i;
    stops.set(point.key, stops.size + 1);
  });
  const leg = path.slice(0, nextIndex + 1);
  return { path: pathData(path), stops, next: path[nextIndex], leg, moves: exitProjects(leg), highlight: pathData(leg) };
}

// Score each possible first stop with a continuation independent of the
// player's current square. On an empty square the winning cost falls by one
// per step, and no other cost can fall faster. Stable ties keep the guide
// from reversing course when the next run recalculates it.
function chooseRoute(start: MapPoint, targets: MapPoint[], finish?: MapPoint): MapPoint[] {
  let best = finish ? [finish] : [];
  let bestCost = Infinity;
  for (const first of targets) {
    const tail = optimizeArtifactRoute(first, targets.filter(point => point !== first), finish);
    if (finish) tail.push(finish);
    const cost = mapDistance(start, first) + tail.reduce((sum, point, i) =>
      sum + mapDistance(i === 0 ? first : tail[i - 1], point), 0);
    if (cost < bestCost || (cost === bestCost && mapDistance(start, first) < mapDistance(start, best[0]))) {
      bestCost = cost;
      best = [first, ...tail];
    }
  }
  return best;
}

function optimizeArtifactRoute(start: MapPoint, remaining: MapPoint[], finish?: MapPoint): MapPoint[] {
  const route: MapPoint[] = [];
  let cursor = start;

  while (remaining.length > 0) {
    let bestIndex = 0;
    for (let i = 1; i < remaining.length; i++) {
      const best = remaining[bestIndex];
      const candidate = remaining[i];
      const candidateDistance = mapDistance(cursor, candidate);
      const bestDistance = mapDistance(cursor, best);
      if (
        candidateDistance < bestDistance ||
        (candidateDistance === bestDistance && (candidate.sim - best.sim || candidate.world - best.world) < 0)
      ) {
        bestIndex = i;
      }
    }

    const [next] = remaining.splice(bestIndex, 1);
    route.push(next);
    cursor = next;
  }

  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < route.length - 1; i++) {
      for (let k = i + 1; k < route.length; k++) {
        const beforeA = i === 0 ? start : route[i - 1];
        const beforeB = route[i];
        const afterA = route[k];
        const afterB = route[k + 1] ?? finish;
        const before = mapDistance(beforeA, beforeB) + (afterB ? mapDistance(afterA, afterB) : 0);
        const after = mapDistance(beforeA, afterA) + (afterB ? mapDistance(beforeB, afterB) : 0);
        if (after < before) {
          route.splice(i, k - i + 1, ...route.slice(i, k + 1).reverse());
          improved = true;
        }
      }
    }
  }

  return route;
}

function appendPathSegment(path: MapPoint[], target: MapPoint, nextTarget?: MapPoint): void {
  const start = path[path.length - 1];
  const dx = Math.sign(target.world - start.world), dy = Math.sign(target.sim - start.sim);
  const horizontal = (sim: number) => Array.from({ length: Math.abs(target.world - start.world) },
    (_, i) => pointFor(start.world + dx * (i + 1), sim));
  const vertical = (world: number) => Array.from({ length: Math.abs(target.sim - start.sim) },
    (_, i) => pointFor(world, start.sim + dy * (i + 1)));
  if (!dx || !dy) {
    path.push(...horizontal(start.sim), ...vertical(start.world));
    return;
  }

  // Either bend takes the same number of runs. Keep the line legible by
  // avoiding previously drawn squares, and never pass through the final one.
  const across = [...horizontal(start.sim), ...vertical(target.world)];
  const verticalFirst = [...vertical(start.world), ...horizontal(target.sim)];
  const crossings = (segment: MapPoint[]) => segment.reduce((cost, point) => {
    if (point.key === terminal && point.key !== target.key) return Infinity;
    return path.some(p => p.key === point.key) ? cost + 1 : cost;
  }, 0);
  const difference = crossings(across) - crossings(verticalFirst);
  const worldFirst = nextTarget
    ? mapDistance(pointFor(target.world, start.sim), nextTarget) <= mapDistance(pointFor(start.world, target.sim), nextTarget)
    : Math.abs(target.world - start.world) >= Math.abs(target.sim - start.sim);
  path.push(...(difference < 0 || (difference === 0 && worldFirst) ? across : verticalFirst));
}

// One tab stop for the entire chart. Home and End stay in the row
// unless Control or Command is held. Arrow keys stop at the edges.
export function nextMapIndex(index: number, key: string, wholeMap: boolean): number | null {
  const column = index % MAP_SIZE;
  const last = MAP_SIZE ** 2 - 1;
  switch (key) {
    case 'ArrowLeft': return column === 0 ? index : index - 1;
    case 'ArrowRight': return column === MAP_SIZE - 1 ? index : index + 1;
    case 'ArrowUp': return index < MAP_SIZE ? index : index - MAP_SIZE;
    case 'ArrowDown': return index + MAP_SIZE > last ? index : index + MAP_SIZE;
    case 'Home': return wholeMap ? 0 : index - column;
    case 'End': return wholeMap ? last : index + MAP_SIZE - column - 1;
    default: return null;
  }
}
