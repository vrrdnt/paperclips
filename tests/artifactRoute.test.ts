import { expect, it } from 'vitest';
import { buildGuide, nextMapIndex } from '../src/components/panels/artifactRoute';
import { ARTIFACTS, MAP_SIZE, mapKey } from '../src/game/artifacts';

it('keeps keyboard navigation inside the map and inside each row', () => {
  for (let i = 0; i < MAP_SIZE ** 2; i++) {
    const row = Math.floor(i / MAP_SIZE);
    const col = i % MAP_SIZE;
    const move = (key: string, all = false) => nextMapIndex(i, key, all);
    expect(move('ArrowRight')).toBe(row * MAP_SIZE + Math.min(col + 1, MAP_SIZE - 1));
    expect(move('ArrowLeft')).toBe(row * MAP_SIZE + Math.max(col - 1, 0));
    expect(move('ArrowUp')).toBe(Math.max(0, row - 1) * MAP_SIZE + col);
    expect(move('ArrowDown')).toBe(Math.min(MAP_SIZE - 1, row + 1) * MAP_SIZE + col);
    expect(move('Home')).toBe(row * MAP_SIZE);
    expect(move('End')).toBe((row + 1) * MAP_SIZE - 1);
    expect(move('Home', true)).toBe(0);
    expect(move('End', true)).toBe(MAP_SIZE ** 2 - 1);
    expect(move('Tab')).toBeNull();
    expect(move('Escape')).toBeNull();
  }
});

it('draws a continuous route to unfinished artifact squares and stops when none remain', () => {
  const targets = [...new Set(ARTIFACTS.map(item => mapKey(item.world, item.sim)))];
  expect(buildGuide(1, 1, new Set(targets))).toBeNull();
  for (const [x, y] of [[10, 10], [4, 3], [1, 1], [1, 10]]) {
    const remaining = new Set(targets);
    const completed = new Set<string>();
    for (const target of targets) {
      const origin = mapKey(x, y);
      remaining.delete(origin);
      const guide = buildGuide(x, y, completed);
      if (!remaining.size) expect(guide).toBeNull();
      else {
        if (!guide) throw new Error('Missing route');
        const path = [...guide.path.matchAll(/([ML]) ([\d.]+) ([\d.]+)/g)]
          .map(([, op, a, b]) => ({ op, x: Number(a) + 0.5, y: Number(b) + 0.5 }));
        expect(path[0]).toEqual({ op: 'M', x, y });
        const visited = new Set(path.map(point => mapKey(point.x, point.y)));
        expect([...remaining].every(key => visited.has(key))).toBe(true);
        const stops = [...visited].filter(key => remaining.has(key));
        expect([...guide.stops]).toEqual(stops.map((key, i) => [key, i + 1]));
        expect(guide.next.key).toBe(stops[0]);
        expect(guide.leg[guide.leg.length - 1]).toEqual(guide.next);
        expect(guide.path.startsWith(guide.highlight)).toBe(true);
        if (remaining.has('10:10')) expect(stops[stops.length - 1]).toBe('10:10');
        expect(path.slice(1, -1).some(p => p.x === 10 && p.y === 10)).toBe(false);
        for (let i = 1; i < path.length; i++) {
          const here = path[i], prev = path[i - 1];
          expect(Math.abs(here.x - prev.x) + Math.abs(here.y - prev.y)).toBe(1);
        }
      }
      completed.add(target);
      remaining.delete(target);
    }
  }
});

it('can follow the first move after every run from every nonterminal start without getting stuck', () => {
  const targets = new Set(ARTIFACTS.map(item => mapKey(item.world, item.sim)));
  const end = mapKey(MAP_SIZE, MAP_SIZE);
  targets.delete(end);
  for (let x = 1; x <= MAP_SIZE; x++) for (let y = 1; y <= MAP_SIZE; y++) {
    if (mapKey(x, y) === end) continue;
    let world = x, sim = y;
    const completed = new Set<string>();
    const seen = new Set<string>();
    while (mapKey(world, sim) !== end) {
      const key = mapKey(world, sim);
      const state = `${key}/${completed.size}`;
      if (seen.has(state)) throw new Error(`Route from ${x}:${y} loops at ${key}`);
      seen.add(state);
      const guide = buildGuide(world, sim, completed)!;
      completed.add(key);
      ({ world, sim } = guide.leg[1]);
    }
    expect([...targets].every(key => completed.has(key))).toBe(true);
  }
});

it('gives the right exit projects for the highlighted leg and avoids the final square in transit', () => {
  const completed = new Set(ARTIFACTS.map(item => mapKey(item.world, item.sim)));
  completed.delete('10:6');
  completed.delete('10:10');
  const guide = buildGuide(6, 10, completed)!;
  expect(guide.moves).toEqual([
    { project: 203, arrow: '↑', count: 4 },
    { project: 200, arrow: '→', count: 4 },
  ]);
  expect(guide.leg.some(point => point.key === '10:10')).toBe(false);
  completed.add('10:6');
  completed.delete('6:10');
  const reverse = buildGuide(10, 6, completed)!;
  expect(reverse.moves).toEqual([
    { project: 202, arrow: '←', count: 4 },
    { project: 201, arrow: '↓', count: 4 },
  ]);
  expect(reverse.leg.some(point => point.key === '10:10')).toBe(false);
  expect([...reverse.stops.keys()]).toEqual(['6:10', '10:10']);
});
