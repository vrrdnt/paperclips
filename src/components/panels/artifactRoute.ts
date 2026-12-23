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

export function buildGuidePath(world: number, sim: number, completed: ReadonlySet<string>): string {
  const start = pointFor(world, sim);
  const targetMap = new Map<string, MapPoint>();
  for (const artifact of ARTIFACTS) {
    const key = mapKey(artifact.world, artifact.sim);
    if (!completed.has(key) && key !== start.key) targetMap.set(key, pointFor(artifact.world, artifact.sim));
  }

  const route = optimizeArtifactRoute(start, Array.from(targetMap.values()));
  const path = [start];
  for (let i = 0; i < route.length; i++) appendPathSegment(path, route[i], route[i + 1]);

  if (path.length < 2) return '';
  return path
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.world - 0.5} ${point.sim - 0.5}`)
    .join(' ');
}

function optimizeArtifactRoute(start: MapPoint, targets: MapPoint[]): MapPoint[] {
  const remaining = [...targets];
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
        const afterB = route[k + 1];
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
  if (!start || start.key === target.key) return;

  const worldStep = Math.sign(target.world - start.world);
  const simStep = Math.sign(target.sim - start.sim);
  const viaWorld = pointFor(target.world, start.sim);
  const viaSim = pointFor(start.world, target.sim);
  const worldFirst = nextTarget
    ? mapDistance(viaWorld, nextTarget) <= mapDistance(viaSim, nextTarget)
    : Math.abs(target.world - start.world) >= Math.abs(target.sim - start.sim);

  let cursorWorld = start.world;
  let cursorSim = start.sim;
  const add = () => {
    const point = pointFor(cursorWorld, cursorSim);
    if (path[path.length - 1].key !== point.key) path.push(point);
  };
  const stepWorld = () => {
    while (cursorWorld !== target.world) {
      cursorWorld += worldStep;
      add();
    }
  };
  const stepSim = () => {
    while (cursorSim !== target.sim) {
      cursorSim += simStep;
      add();
    }
  };

  if (worldFirst) {
    stepWorld();
    stepSim();
  } else {
    stepSim();
    stepWorld();
  }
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
