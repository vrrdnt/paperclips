import { expect, it } from 'vitest';
import { buildGuidePath, nextMapIndex } from '../src/components/panels/artifactRoute';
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
  expect(buildGuidePath(1, 1, new Set(targets))).toBe('');
  for (const [x, y] of [[10, 10], [4, 3], [1, 1], [1, 10]]) {
    const remaining = new Set(targets);
    const completed = new Set<string>();
    for (const target of targets) {
      const origin = mapKey(x, y);
      remaining.delete(origin);
      const route = buildGuidePath(x, y, completed);
      if (!remaining.size) expect(route).toBe('');
      else {
        const path = [...route.matchAll(/([ML]) ([\d.]+) ([\d.]+)/g)]
          .map(([, op, a, b]) => ({ op, x: Number(a) + 0.5, y: Number(b) + 0.5 }));
        expect(path[0]).toEqual({ op: 'M', x, y });
        const visited = new Set(path.map(point => mapKey(point.x, point.y)));
        expect([...remaining].every(key => visited.has(key))).toBe(true);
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
