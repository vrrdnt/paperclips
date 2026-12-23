import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { hydrateGameState } from '../src/game/save';

export const fixtureNames = readdirSync('dev-saves').filter(name => name.endsWith('.json'));
export function loadFixture(name: string) {
  return hydrateGameState(JSON.parse(readFileSync(join('dev-saves', name), 'utf8')));
}

// Never generate an input with the same version of the app that reads it.
export const releasedStages = ['market', 'swarm', 'fleet'] as const;
export function readReleasedSave(stage: typeof releasedStages[number]) {
  return readFileSync(`tests/fixtures/9d2d39a/${stage}.json`, 'utf8').trimEnd();
}
