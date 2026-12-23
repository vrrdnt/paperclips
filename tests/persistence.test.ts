import { describe, expect, it } from 'vitest';
import { GamePersistence, SAVE_KEY, BACKUP_KEY } from '../src/game/persistence';
import { exportSave, importSave, serializeSave, SAVE_VERSION } from '../src/game/saveCodec';
import { hydrateGameState } from '../src/game/hydrate';
import { makeInitialState } from '../src/game/state';
import { GameRuntime } from '../src/game/runtime';
import { GameEngine } from '../src/game/engine';
import { tick } from '../src/game/loop';
import { loadFixture } from './fixtures';
import { runTourney, tickTournament } from '../src/game/tournament';
import { tickRevenue } from '../src/game/systems/business';
import { clipClick, qComp, warpToArtifactMapCell } from '../src/game/actions';
import { A } from '../src/game/artifacts';
import { ENDING_CREDITS } from '../src/game/ending';

export function memoryStorage() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }, removeItem: (key: string) => { values.delete(key); } };
}

describe('save validation and compatibility', () => {
  it.each(['e30=', 'bnVsbA==', 'W10=', 'not a save'])('rejects non-save input %s', encoded => {
    expect(() => importSave(encoded)).toThrow();
  });
  it.each(['clips', 'projectFlags', 'strategies', 'qChips', 'battles', 'stocks'])('rejects malformed %s before hydration', key => {
    expect(() => hydrateGameState({ ...makeInitialState(), [key]: 'wrong type' })).toThrow();
  });
  it('ignores unknown properties and never aliases nested imported objects', () => {
    const source = { ...makeInitialState(), unwanted: true };
    const result = hydrateGameState(source);
    result.projectFlags[1] = 1;
    expect(source.projectFlags[1]).toBeUndefined();
    expect(result).not.toHaveProperty('unwanted');
  });
  it('rejects non-numeric project keys and malformed battle rosters', () => {
    const state = makeInitialState();
    expect(() => hydrateGameState({ ...state, projectFlags: { constructor: 1 } })).toThrow(/project flags/i);
    const ship = { x: 0, y: 0, vx: 0, vy: 0, alive: true, side: 'probe' };
    const load = (probeShips: unknown[]) => hydrateGameState({
      ...state, battles: [{ probeShips, drifterShips: [] }],
    });
    expect(() => load([{ ...ship, side: ['probe'] }])).toThrow(/ship/i);
    expect(() => load(Array(201).fill(ship))).toThrow(/battle/i);
    expect(load(Array(200).fill(ship)).battles[0].probeShips).toHaveLength(200);
  });
  it('supports legacy unversioned Base64 exports and Unicode fields', () => {
    const source = loadFixture('06-phase3-space.json');
    source.threnodyDisplayTitle = 'Dürnstein — 星';
    const legacy = Buffer.from(JSON.stringify(source), 'utf8').toString('base64');
    expect(importSave(legacy).threnodyDisplayTitle).toBe(source.threnodyDisplayTitle);
    expect(importSave(exportSave(source)).threnodyDisplayTitle).toBe(source.threnodyDisplayTitle);
  });
  it('rejects future versions rather than silently resetting them', () => {
    const future = Buffer.from(JSON.stringify({ format: 'paperclips', version: 99, state: makeInitialState() })).toString('base64');
    expect(() => importSave(future)).toThrow('Unsupported save version');
  });
  it('migrates documented investment aliases', () => {
    const legacy = { ...makeInitialState(), investRisk: undefined, riskiness: 7, maxPort: 10 };
    const state = hydrateGameState(legacy);
    expect(state.investRisk).toBe('low');
    expect(state.portfolioSize).toBe(10);
  });
  it('repairs short quantum arrays before computation can produce NaN', () => {
    const state = hydrateGameState({ ...makeInitialState(), qChips: [1], nextQchip: 1 });
    qComp(state);
    expect(state.qChips).toHaveLength(10);
    expect(Number.isFinite(state.operations)).toBe(true);
  });
  it('rejects unknown or repeated tournament strategies', () => {
    for (const strategies of [[], ['__proto__'], ['RANDOM', 'RANDOM']]) {
      expect(() => hydrateGameState({ ...makeInitialState(), strategies })).toThrow('strategies');
    }
  });
  it('repairs legacy tournament entrants and duration', () => {
    const state = loadFixture('03-phase1-late.json');
    runTourney(state, state.selectedStrategy);
    state.currentTournament!.strategies = [];
    state.currentTournament!.totalRounds = 0;
    const loaded = hydrateGameState(state);
    expect(loaded.currentTournament!.strategies).toEqual(state.strategies);
    expect(loaded.currentTournament!.totalRounds).toBe(state.strategies.length ** 2);
  });
  it('retains only the ten most recent revenue samples on import and during play', () => {
    const history = [...Array(110).fill(100), ...Array(10).fill(0)];
    const loaded = hydrateGameState({ ...makeInitialState(4), incomeTracker: history });
    expect(loaded.incomeTracker).toEqual(Array(10).fill(0));
    loaded.incomeTracker = history;
    loaded.income = 25;
    tickRevenue(loaded);
    expect(loaded.avgRev).toBe(2.5);
    expect(loaded.incomeTracker).toEqual([...Array(9).fill(0), 25]);
  });

  it('retains the first save format’s unlabeled scorecard without paying it twice', () => {
    const save = {
      ...makeInitialState(5), strategyEngineFlag: 1, yomi: 808, strategies: ['RANDOM', 'GREEDY'],
      currentTournament: {
        stratH: 'GREEDY', stratV: 'GREEDY', payoff: [[4, 7], [0, 2]], results: ['GREEDY: 55.0', 'RANDOM: 32.5'],
      },
    };
    const loaded = hydrateGameState(save);
    expect(loaded.currentTournament).toMatchObject({
      ...save.currentTournament, totalRounds: 4, ticksRemaining: 0, pendingYomi: 0, choiceNames: ['A', 'B'],
    });
    const resumed = importSave(exportSave(loaded));
    for (let i = 0; i < 500; i++) tickTournament(resumed);
    expect(resumed.yomi).toBe(808);
    expect(resumed.currentTournament).toEqual(loaded.currentTournament);
  });

  it('resumes a pending payout saved before the tournament timer or base reward existed', () => {
    const input = {
      ...makeInitialState(5), strategyEngineFlag: 1, yomi: 80,
      currentTournament: {
        stratH: 'RANDOM', stratV: 'RANDOM', payoff: [[4, 7], [0, 2]], results: ['RANDOM: 120'],
        choiceNames: ['raise', 'lower'], pendingYomi: 120,
      },
    };
    const loaded = hydrateGameState(input);
    expect(loaded.currentTournament?.ticksRemaining).toBe(100);
    expect(loaded.currentTournament?.baseYomi).toBeUndefined();
    for (let i = 0; i < 99; i++) tickTournament(loaded);
    expect(loaded.yomi).toBe(80);
    const resumed = importSave(exportSave(loaded));
    tickTournament(resumed);
    tickTournament(resumed);
    expect(resumed.yomi).toBe(200);
  });
  it('restores final credits without awarding them again', () => {
    const state = loadFixture('07-phase3-endgame.json');
    state.milestoneFlag = 20;
    state.endTimer6 = 1000;
    const loaded = hydrateGameState(state);
    for (let i = 0; i < 100; i++) tick(loaded);
    for (const credit of ENDING_CREDITS) expect(loaded.readouts.filter(line => line === credit)).toHaveLength(1);
  });
});

describe('numeric save continuity', () => {
  const stock = { symbol: 'ABC', price: 1e308, amount: 1 };
  it.each([
    ['fractional counter', { ticks: 9.5 }, /game clock/],
    ['negative counter', { ticks: -10 }, /game clock/],
    ['stalled counter', { ticks: 1e20 }, /game clock/],
    ['last exact tick', { ticks: Number.MAX_SAFE_INTEGER }, /game clock/],
    ['memory capacity', { memory: 1e308 }, /computing/],
    ['operations', { standardOps: 1e308, tempOps: 1e308 }, /computing/],
    ['legacy creativity rate', { processors: 1e308, creativitySpeed: undefined }, /computing/],
    ['trust price', { probeTrust: 1e230 }, /Probe trust/],
    ['allocated trust', { probeSpeed: 1e308, probeNav: 1e308 }, /Probe trust/],
    ['combined factories', { factoryLevel: 1e308, partialFactorySpawn: 1e308 }, /factory or drone/],
    ['swarm size', { harvesterLevel: 1e308, wireDroneLevel: 1e308 }, /factory or drone/],
    ['stock quote', { stocks: [{ ...stock, amount: 2, val: 10 }] }, /portfolio/],
    ['legacy holding', { stocks: [{ ...stock, amount: 2 }] }, /portfolio/],
    ['cached portfolio', { stocks: [1, 2].map(price => ({ ...stock, price, val: 1e308 })) }, /portfolio/],
    ['repriced portfolio', { stocks: [1, 2].map(val => ({ ...stock, val })) }, /portfolio/],
    ['cash plus stock', { bankroll: 1e308, stocks: [stock] }, /portfolio/],
    ['clipper price', { clipmakerLevel: 8000 }, /clipper prices/],
    ['mega price', { megaClipperLevel: 11000 }, /clipper prices/],
    ['clip rate', { megaClipperLevel: 2, megaClipperBoost: 1e306 }, /production rates/],
    ['purchase rounding', { funds: 1e308 }, /funds/],
    ['unit price', { margin: 1e308 }, /price/],
    ['demand', { marketingLvl: 10000 }, /demand/],
    ['order size', { marketingLvl: 7000 }, /demand/],
    ['receipts', { income: 1e307 }, /revenue/],
    ['historic average', { incomeTracker: [1e306, 1e306] }, /revenue/],
    ['next receipt', { incomeTracker: [1e306], income: 1e306 }, /revenue/],
  ] as const)('rejects unusable %s even when the source numbers are finite', (_, fields, error) => {
    const raw = JSON.stringify({ ...makeInitialState(7), ...fields });
    expect(() => importSave(Buffer.from(raw).toString('base64'))).toThrow(error);
  });

  it('keeps a fractional late-game fleet, very large resources and a usable clock', () => {
    const state = hydrateGameState({
      ...loadFixture('06-phase3-space.json'), ticks: 1e12 + 99, clips: 1e60, wire: 1e42,
      factoryLevel: 20.5, partialFactorySpawn: 0.25, harvesterLevel: 1e40, wireDroneLevel: 1e40,
    });
    expect(state.factoryLevel).toBe(20.75);
    expect(state.clips).toBe(1e60);
    expect(state.wire).toBe(1e42);
    for (let i = 0; i < 250; i++) tick(state);
    const next = importSave(exportSave(state));
    expect(next.ticks).toBe(1e12 + 349);
    expect(next.clips).toBe(state.clips);
  });

  it('applies legacy revenue migration and trimming before checking receipt totals', () => {
    const { prevIncome: _old, ...state } = makeInitialState(7);
    const restored = hydrateGameState({ ...state, income: 1e307, incomeTracker: [1e307, ...Array(10).fill(2)] });
    expect(restored.prevIncome).toBe(restored.income);
    expect(restored.incomeTracker).toEqual(Array(10).fill(2));
    tickRevenue(restored);
    expect(importSave(exportSave(restored)).incomeTracker).toEqual([...Array(9).fill(2), 0]);
  });

  it('does not rotate good checkpoints or export a clock that cannot run', () => {
    const storage = memoryStorage();
    const runtime = new GameRuntime(makeInitialState(7), new GamePersistence(() => storage), () => 200);
    runtime.initialize();
    runtime.state.clips = 42;
    expect(runtime.save().ok).toBe(true);
    runtime.state.clips = 43;
    expect(runtime.save().ok).toBe(true);
    const records = () => [storage.getItem(SAVE_KEY), storage.getItem(BACKUP_KEY)];
    const before = records();
    const broken = { ...runtime.state, ticks: 9.5, clips: 900 };
    expect(() => runtime.import(Buffer.from(JSON.stringify(broken)).toString('base64'))).toThrow(/game clock/);
    expect(runtime.state.clips).toBe(43);
    expect(records()).toEqual(before);
    runtime.state.ticks = broken.ticks;
    expect(runtime.tryExport()).toBeNull();
    expect(runtime.save('manual')).toMatchObject({ ok: false, detail: { key: 'save.invalidRun' }, canExport: false });
    expect(records()).toEqual(before);
    runtime.state.ticks = 9;
    expect(runtime.save('manual').ok).toBe(true);
    expect(runtime.canExport).toBe(true);
    expect(storage.getItem(BACKUP_KEY)).toBe(before[0]);
  });
});

describe('checkpoint integrity', () => {
  it.each([
    { baseYomi: null }, { pendingYomi: null }, { ticksRemaining: '20' },
    { ticksRemaining: 1, baseYomi: undefined, pendingYomi: undefined },
    { choiceNames: [] }, { results: [{}] }, { stratH: [] },
    { payoff: [[1, 4], [2]] }, { payoff: [[1, 4], [null, 8]] },
  ])('falls back on malformed tournament data and preserves both records on failed import %j', fields => {
    const storage = memoryStorage();
    const good = loadFixture('03-phase1-late.json');
    expect(runTourney(good, 'GREEDY')).toBe(true);
    const backup = serializeSave(good, 200);
    const damaged = JSON.stringify({ ...good, currentTournament: { ...good.currentTournament, ...fields } });
    storage.setItem(SAVE_KEY, damaged);
    storage.setItem(BACKUP_KEY, backup);
    const runtime = new GameRuntime(makeInitialState(7), new GamePersistence(() => storage), () => 200);
    runtime.initialize();
    expect(runtime.state.currentTournament).toEqual(good.currentTournament);
    expect(() => runtime.import(Buffer.from(damaged).toString('base64'))).toThrow(/tournament/i);
    expect(runtime.state.currentTournament).toEqual(good.currentTournament);
    expect(storage.getItem(SAVE_KEY)).toBe(damaged);
    expect(storage.getItem(BACKUP_KEY)).toBe(backup);
    expect(runtime.save().ok).toBe(true);
    expect(storage.getItem(BACKUP_KEY)).toBe(backup);
    expect(importSave(runtime.export()).currentTournament).toEqual(good.currentTournament);
  });

  it.each([0, -1, 1e-321])('repairs a legacy clip price of %s before computing demand', margin => {
    const state = hydrateGameState({ ...makeInitialState(7), margin, clips: 42 });
    expect(state.margin).toBe(0.01);
    for (let i = 0; i < 100; i++) tick(state);
    expect(Number.isFinite(state.demand)).toBe(true);
    expect(importSave(exportSave(state)).clips).toBe(42);
  });

  it('recovers a checkpoint where division by a zero price already left null demand', () => {
    const storage = memoryStorage();
    const state = { ...makeInitialState(7), clips: 42, demand: null, margin: 0 };
    storage.setItem(SAVE_KEY, JSON.stringify({ format: 'paperclips', version: 1, savedAt: 10, state }));
    storage.setItem(BACKUP_KEY, JSON.stringify({ ...state, clips: 23 }));
    const persistence = new GamePersistence(() => storage);
    const loaded = persistence.load();
    expect(loaded.warning).toBeUndefined();
    expect(loaded.savedAt).toBe(10);
    expect(loaded.state).toMatchObject({ margin: 0.01, clips: 42 });
    tick(loaded.state);
    expect(loaded.state.demand).toBe(80);
    expect(persistence.save(loaded.state, 20).ok).toBe(true);
    expect(() => hydrateGameState({ ...state, margin: 0.25 })).toThrow(/demand/i);
    expect(() => hydrateGameState({ ...state, funds: null })).toThrow(/funds/i);
  });

  it('logs one warning across export, automatic and pause saves, and resumes on a valid write', () => {
    const storage = memoryStorage();
    let now = 1000;
    const runtime = new GameRuntime(makeInitialState(), new GamePersistence(() => storage), () => now);
    runtime.initialize();
    runtime.state.clips = 42;
    runtime.save();
    const previous = storage.getItem(SAVE_KEY);
    runtime.state.incomeTracker.push(Infinity);
    expect(runtime.tryExport()).toBeNull();
    expect(runtime.canExport).toBe(false);
    expect(runtime.saveWarning).toMatchObject({ key: 'save.invalidRun' });
    for (let i = 0; i < 6; i++) { now += 500; runtime.step(); }
    runtime.pause();
    expect(storage.getItem(SAVE_KEY)).toBe(previous);
    expect(storage.getItem(BACKUP_KEY)).toBeNull();
    expect(runtime.state.readouts.filter(line => typeof line !== 'string' && line.key === 'save.invalidRun')).toHaveLength(1);
    runtime.resume();
    runtime.state.incomeTracker = [0];
    runtime.state.avgSales = 0;
    runtime.state.avgRev = 0;
    expect(runtime.save('manual').ok).toBe(true);
    expect(runtime.saveWarning).toBeNull();
    expect(runtime.canExport).toBe(true);
    expect(importSave(runtime.tryExport()!).clips).toBe(42);
  });

  it.each([NaN, Infinity, -Infinity])('keeps both checkpoints when a calculation yields %s', number => {
    const storage = memoryStorage();
    const persistence = new GamePersistence(() => storage);
    const state = makeInitialState(7);
    state.clips = 23;
    expect(persistence.save(state, 1).ok).toBe(true);
    state.clips = 42;
    expect(persistence.save(state, 2).ok).toBe(true);
    const primary = storage.getItem(SAVE_KEY);
    const previous = storage.getItem(BACKUP_KEY);
    state.avgRev = number;
    for (const intent of ['auto', 'manual', 'replace'] as const) {
      expect(persistence.save(state, 3, intent)).toMatchObject({
        ok: false, detail: { key: 'save.invalidRun' }, canExport: false,
      });
      expect(storage.getItem(SAVE_KEY)).toBe(primary);
      expect(storage.getItem(BACKUP_KEY)).toBe(previous);
    }
    expect(() => exportSave(state)).toThrow(/invalid value/i);
    expect(new GamePersistence(() => storage).load()).toMatchObject({ state: { clips: 42 }, savedAt: 2 });
    state.avgRev = 0;
    expect(persistence.save(state, 4).ok).toBe(true);
    expect(storage.getItem(BACKUP_KEY)).toBe(primary);
  });

  it('checks nested stock histories and tournament data, but skips transient readouts', () => {
    const state = loadFixture('03-phase1-late.json');
    runTourney(state, state.selectedStrategy);
    const round = state.currentTournament!;
    round.payoff[0][1] = Infinity;
    expect(() => serializeSave(state, 1)).toThrow(/invalid value/i);
    round.payoff[0][1] = 1;
    state.stocks.push({ symbol: 'AB', price: 2, amount: 3, val: 6, age: 7, prevPrice: 1, profit: 1, priceHistory: [1, NaN] });
    expect(() => exportSave(state)).toThrow(/invalid value/i);
    state.stocks.pop();
    state.readouts = [{ key: 'gameHeader.clips', values: { clips: NaN } }];
    expect(serializeSave(state, 1)).not.toContain('readouts');
  });

  it.each([-1, NaN, Infinity])('rejects an unreadable timestamp of %s but leaves export available', time => {
    const storage = memoryStorage();
    const persistence = new GamePersistence(() => storage);
    const state = makeInitialState(7);
    expect(() => serializeSave(state, time)).toThrow(/timestamp/i);
    expect(persistence.save(state, time)).toMatchObject({ ok: false, detail: { key: 'save.invalid.save.timestamp' } });
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    expect(importSave(exportSave(state)).randomState).toBe(7);
  });
});

describe('persistence failures', () => {
  it.each([SAVE_KEY, BACKUP_KEY])('still opens the full %s record if upgrade storage throws', key => {
    const storage = memoryStorage();
    const original = serializeSave({ ...makeInitialState(123), clips: 184561, prestigeS: 3 }, 1000);
    if (key === BACKUP_KEY) storage.setItem(SAVE_KEY, '{broken');
    storage.setItem(key, original);
    let copied: string | null = null;
    const persistence = new GamePersistence(() => storage, {
      capture(raw) { copied = raw; throw new Error('Unavailable'); },
      checkpoint() { throw new Error('Unavailable'); },
      clear() { throw new Error('Unavailable'); },
    });
    const runtime = new GameRuntime(makeInitialState(4), persistence, () => 1000);
    runtime.initialize();
    expect(copied).toBe(original);
    expect(runtime.state).toMatchObject({ clips: 184561, prestigeS: 3, randomState: 123 });
    runtime.pause();
    expect(storage.getItem(SAVE_KEY)).toBe(original);
    expect(runtime.resetAll().ok).toBe(true);
    expect(runtime.state.clips).toBe(0);
  });

  it('forgets the upgrade copy only after an explicit reset has been saved', () => {
    const storage = memoryStorage();
    const previous = serializeSave({ ...makeInitialState(7), clips: 157 }, 1000);
    storage.setItem(SAVE_KEY, previous);
    let recovery: string | null = null;
    let committed: string | null = null;
    const persistence = new GamePersistence(() => storage, {
      capture(raw) { recovery = raw; },
      checkpoint(raw) { committed = raw; },
      clear() { recovery = null; },
    });
    const runtime = new GameRuntime(makeInitialState(9), persistence, () => 1500);
    runtime.initialize();
    expect(runtime.import(exportSave(makeInitialState(10))).ok).toBe(true);
    expect(recovery).toBe(previous);
    expect(committed).toBe(storage.getItem(SAVE_KEY));
    const write = storage.setItem;
    storage.setItem = () => { throw new Error('quota'); };
    expect(runtime.resetAll().ok).toBe(false);
    expect(recovery).toBe(previous);
    expect(committed).toBe(storage.getItem(SAVE_KEY));
    storage.setItem = write;
    expect(runtime.resetAll().ok).toBe(true);
    expect(recovery).toBeNull();
  });

  it('keeps a distinct recovery point when several events save the same checkpoint', () => {
    const storage = memoryStorage();
    const persistence = new GamePersistence(() => storage);
    const state = makeInitialState(123);
    persistence.save(state, 1000);
    const first = storage.getItem(SAVE_KEY);
    state.clips++;
    persistence.save(state, 1000);
    const second = storage.getItem(SAVE_KEY);
    expect(second).not.toBe(first);
    const write = storage.setItem;
    let writes = 0;
    storage.setItem = (key, value) => { writes++; write(key, value); };
    expect(persistence.save(state, 1000).ok).toBe(true);
    expect(storage.getItem(BACKUP_KEY) === first).toBe(true);
    expect(writes).toBe(0);
    expect(persistence.save(state, 1000, 'manual').ok).toBe(true);
    expect(writes).toBe(1);
    expect(storage.getItem(BACKUP_KEY)).toBe(first);
    // A new timestamp still matters to offline progress.
    expect(persistence.save(state, 1200).ok).toBe(true);
    expect(storage.getItem(BACKUP_KEY)).toBe(second);
    expect(JSON.parse(storage.getItem(SAVE_KEY)!).savedAt).toBe(1200);
  });
  it.each([false, true])('restores both checkpoints after a rejected primary write (backup present: %s)', hasBackup => {
    const storage = memoryStorage();
    const persistence = new GamePersistence(() => storage);
    const state = makeInitialState(123);
    if (hasBackup) persistence.save(state, 500);
    persistence.save(state, 1000);
    const before = [storage.getItem(SAVE_KEY), storage.getItem(BACKUP_KEY)];
    const write = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === SAVE_KEY) throw new Error('quota');
      write(key, value);
    };
    state.clips++;
    expect(persistence.save(state, 1500).ok).toBe(false);
    expect(storage.getItem(SAVE_KEY)).toBe(before[0]);
    expect(storage.getItem(BACKUP_KEY) === before[1]).toBe(true);
    storage.setItem = write;
    expect(persistence.save(state, 1500).ok).toBe(true);
    expect(storage.getItem(BACKUP_KEY)).toBe(before[0]);
  });
  it('leaves another tab’s backup intact when a write fails during rotation', () => {
    const storage = memoryStorage();
    const persistence = new GamePersistence(() => storage);
    const state = makeInitialState(123);
    persistence.save(state, 1000);
    const other = serializeSave({ ...state, clips: 24 }, 1200);
    const write = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === SAVE_KEY) {
        write(BACKUP_KEY, other);
        throw new Error('denied');
      }
      write(key, value);
    };
    expect(persistence.save(state, 1500).ok).toBe(false);
    expect(storage.getItem(BACKUP_KEY)).toBe(other);
  });
  it.each([false, true])('keeps the game if the retired timestamp key is blocked (legacy: %s)', legacy => {
    const storage = memoryStorage();
    const read = storage.getItem;
    const state = { ...makeInitialState(), clips: 345 };
    storage.setItem(SAVE_KEY, legacy ? JSON.stringify(state) : serializeSave(state, 1000));
    storage.getItem = key => {
      if (key === 'upc_v2_saved_at') throw new Error('denied');
      return read(key);
    };
    const loaded = new GamePersistence(() => storage).load();
    expect(loaded.state.clips).toBe(345);
    expect(loaded.savedAt).toBe(legacy ? 0 : 1000);
  });
  it('protects a backup that could not be checked on launch', () => {
    const storage = memoryStorage();
    storage.setItem(BACKUP_KEY, serializeSave({ ...makeInitialState(), clips: 345 }, 1000));
    const read = storage.getItem;
    storage.getItem = key => {
      if (key === BACKUP_KEY) throw new Error('temporarily unavailable');
      return read(key);
    };
    const persistence = new GamePersistence(() => storage);
    const loaded = persistence.load();
    expect(loaded.warning).toContain('unavailable');
    storage.getItem = read;
    expect(persistence.save(loaded.state, 2000).ok).toBe(false);
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    expect(persistence.load().state.clips).toBe(345);
  });
  it('refuses stale writes before touching either checkpoint, including an import or reset', () => {
    const storage = memoryStorage();
    const original = serializeSave({ ...makeInitialState(), clips: 99 }, 1000);
    storage.setItem(SAVE_KEY, original);
    const createTab = () => new GameRuntime(makeInitialState(), new GamePersistence(() => storage), () => 2000);
    const first = createTab();
    const second = createTab();
    first.initialize();
    second.initialize();
    first.state.clips = 100;
    first.checkForSaveConflict(SAVE_KEY);
    expect(first.saveWarning).toBeNull();
    second.state.clips = 101;
    expect(second.save().ok).toBe(true);
    const saved = storage.getItem(SAVE_KEY);
    first.checkForSaveConflict('paperclips.theme');
    expect(first.saveWarning).toBeNull();
    first.checkForSaveConflict(SAVE_KEY);
    expect(first.saveWarning).toBeTruthy();
    expect(storage.getItem(SAVE_KEY)).toBe(saved);
    first.pause();
    expect(first.saveWarning).toBeTruthy();
    expect(first.save().ok).toBe(false);
    expect(first.import(exportSave(makeInitialState())).ok).toBe(false);
    expect(first.resetAll().ok).toBe(false);
    expect(storage.getItem(SAVE_KEY)).toBe(saved);
    expect(storage.getItem(BACKUP_KEY)).toBe(original);
    expect(importSave(first.export()).clips).toBe(100);
    const reopened = createTab();
    reopened.initialize();
    expect(reopened.state.clips).toBe(101);
    expect(reopened.save().ok).toBe(true);
    expect(reopened.saveWarning).toBeNull();
  });
  it('respects a storage clear in another tab', () => {
    const storage = memoryStorage();
    const persistence = new GamePersistence(() => storage);
    const state = makeInitialState();
    persistence.save(state, 1);
    storage.removeItem(SAVE_KEY);
    expect(persistence.save(state, 2).ok).toBe(false);
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    expect(storage.getItem(BACKUP_KEY)).toBeNull();
  });
  it('clears a transient failure after a successful write', () => {
    const storage = memoryStorage();
    const runtime = new GameRuntime(makeInitialState(), new GamePersistence(() => storage), () => 1000);
    runtime.initialize();
    const write = storage.setItem;
    storage.setItem = () => { throw new Error('quota'); };
    runtime.save();
    expect(runtime.saveWarning).toBeTruthy();
    storage.setItem = write;
    runtime.save();
    expect(runtime.saveWarning).toBeNull();
  });
  it.each([null, ''])('recovers a backup when the primary record is %j', raw => {
    const storage = memoryStorage();
    if (raw !== null) storage.setItem(SAVE_KEY, raw);
    const previous = serializeSave({ ...makeInitialState(), clips: 123 }, 500);
    storage.setItem(BACKUP_KEY, previous);
    const persistence = new GamePersistence(() => storage);
    const loaded = persistence.load();
    expect(loaded.state.clips).toBe(123);
    expect(loaded.savedAt).toBe(500);
    expect(loaded.warning).toContain('Recovered');
    expect(persistence.save(loaded.state, 1000).ok).toBe(true);
    expect(storage.getItem(BACKUP_KEY)).toBe(previous);
  });
  it('protects a lone unreadable backup from autosaves', () => {
    const storage = memoryStorage();
    storage.setItem(BACKUP_KEY, '{broken');
    const persistence = new GamePersistence(() => storage);
    const loaded = persistence.load();
    expect(persistence.save(loaded.state, 1000).ok).toBe(false);
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    expect(storage.getItem(BACKUP_KEY)).toBe('{broken');
  });
  it('recovers the previous valid checkpoint', () => {
    const storage = memoryStorage();
    const persistence = new GamePersistence(() => storage);
    const state = makeInitialState();
    persistence.save(state, 1000);
    state.clips = 42;
    persistence.save(state, 2000);
    storage.setItem(SAVE_KEY, '{broken');
    const recovered = new GamePersistence(() => storage).load();
    expect(recovered.state.clips).toBe(0);
    expect(recovered.savedAt).toBe(1000);
    expect(recovered.warning).toContain('Recovered');
  });
  it('does not autosave over an unreadable save when no backup works', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, '{broken');
    const persistence = new GamePersistence(() => storage);
    const loaded = persistence.load();
    expect(persistence.save(loaded.state, 1000).ok).toBe(false);
    expect(storage.getItem(SAVE_KEY)).toBe('{broken');
  });
  it.each([
    ['primary', '{"clips":426,"name":"📎', null],
    ['only backup', null, '{"format":"paperclips","version":1,'],
    ['both slots', 'bad primary', 'bad backup'],
    ['empty primary', '', 'bad backup'],
  ] as const)('warns at launch and offers the unreadable %s before any autosave', (_, primary, fallback) => {
    const storage = memoryStorage();
    if (primary !== null) storage.setItem(SAVE_KEY, primary);
    if (fallback !== null) storage.setItem(BACKUP_KEY, fallback);
    let now = 500;
    const runtime = new GameRuntime(makeInitialState(1), new GamePersistence(() => storage), () => now);
    runtime.initialize();
    expect(runtime.saveWarning).toMatchObject({ key: 'save.unreadable' });
    expect(runtime.hasProtectedSave).toBe(true);
    expect(Buffer.from(runtime.exportProtectedSave()!, 'base64').toString('utf8')).toBe(primary || fallback);
    runtime.act(clipClick, 2);
    now += 3000;
    runtime.step();
    expect(runtime.save('manual').ok).toBe(false);
    runtime.pause();
    expect(importSave(runtime.export()).clips).toBe(2);
    expect(storage.getItem(SAVE_KEY)).toBe(primary);
    expect(storage.getItem(BACKUP_KEY)).toBe(fallback);
    const incoming = exportSave({ ...makeInitialState(7), clips: 1600 });
    expect(runtime.import(incoming).ok).toBe(true);
    expect(runtime.state.clips).toBe(1600);
    expect(runtime.saveWarning).toBeNull();
    expect(runtime.exportProtectedSave()).toBeNull();
    expect(storage.getItem(BACKUP_KEY)).toBe(fallback ?? primary);
  });
  it('warns about a denied read immediately and retries without overwriting an unseen save', () => {
    const storage = memoryStorage();
    let denied = true;
    const persistence = new GamePersistence(() => {
      if (denied) throw new Error('denied');
      return storage;
    });
    const runtime = new GameRuntime(makeInitialState(1), persistence, () => 500);
    runtime.initialize();
    expect(runtime.saveWarning).toMatchObject({ key: 'save.browser.storage.is.unavailable.export.your.game.to.keep' });
    expect(runtime.hasProtectedSave).toBe(false);
    expect(runtime.save().ok).toBe(false);
    denied = false;
    const other = serializeSave({ ...makeInitialState(), clips: 608 }, 200);
    storage.setItem(BACKUP_KEY, other);
    expect(runtime.save('manual')).toMatchObject({ ok: false, detail: { key: 'save.changedElsewhere' } });
    expect(storage.getItem(BACKUP_KEY)).toBe(other);
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    storage.removeItem(BACKUP_KEY);
    expect(runtime.save('manual').ok).toBe(true);
    expect(runtime.saveWarning).toBeNull();
  });
  it('keeps normal saves available when a valid fallback repairs a damaged primary', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, '{broken');
    const backup = serializeSave({ ...makeInitialState(3), clips: 108 }, 300);
    storage.setItem(BACKUP_KEY, backup);
    const runtime = new GameRuntime(makeInitialState(1), new GamePersistence(() => storage), () => 500);
    runtime.initialize();
    expect(runtime.state.clips).toBe(108);
    expect(runtime.saveWarning).toBeNull();
    expect(runtime.hasProtectedSave).toBe(false);
    expect(runtime.save().ok).toBe(true);
    expect(storage.getItem(BACKUP_KEY)).toBe(backup);
  });
  it('reports inaccessible storage without crashing', () => {
    const persistence = new GamePersistence(() => { throw new Error('denied'); });
    expect(persistence.load().warning).toContain('unavailable');
    expect(persistence.save(makeInitialState(), 1000).ok).toBe(false);
  });
  it('does not replace the live game or saved data when an import cannot be saved', () => {
    const storage = memoryStorage();
    const before = makeInitialState(); before.clips = 100;
    storage.setItem(SAVE_KEY, serializeSave(before, 1000));
    const persistence = new GamePersistence(() => storage);
    const runtime = new GameRuntime(makeInitialState(), persistence, () => 1000);
    runtime.initialize();
    storage.setItem = () => { throw new Error('quota'); };
    expect(runtime.import(exportSave(makeInitialState())).ok).toBe(false);
    expect(runtime.state.clips).toBe(100);
    expect(JSON.parse(storage.getItem(SAVE_KEY)!).state.clips).toBe(100);
  });
  it('invalid imports do not alter either checkpoint', () => {
    const storage = memoryStorage();
    const runtime = new GameRuntime(makeInitialState(), new GamePersistence(() => storage), () => 1000);
    runtime.initialize(); runtime.state.clips = 100; runtime.save();
    const before = storage.getItem(SAVE_KEY);
    expect(() => runtime.import('e30=')).toThrow();
    expect(runtime.state.clips).toBe(100);
    expect(storage.getItem(SAVE_KEY)).toBe(before);
    expect(storage.getItem(BACKUP_KEY)).toBeNull();
  });
});

describe('opening a save from another version', () => {
  const previous = serializeSave({ ...makeInitialState(8), clips: 174 }, 100);
  const original = JSON.stringify({
    format: 'paperclips', version: SAVE_VERSION + 1, savedAt: 200,
    state: { clips: 15637, futureField: '灯 🔧' },
  });
  const between = serializeSave({ ...makeInitialState(9), prestigeU: 1, resetFlag: 1 }, 100);

  it.each([
    ['a playable backup', original, previous, 174],
    ['a pending new run', original, between, 0],
    ['no fallback', original, null, 0],
    ['only the newer backup', null, original, 0],
    ['a damaged primary', '{broken', original, 0],
    ['two incompatible versions', original, original.replace('15637', '100'), 0],
  ] as const)('protects the original with %s, even on the first frame', (_, primary, backup, clips) => {
    const storage = memoryStorage();
    if (primary !== null) storage.setItem(SAVE_KEY, primary);
    if (backup !== null) storage.setItem(BACKUP_KEY, backup);
    let now = 500;
    const runtime = new GameRuntime(makeInitialState(1), new GamePersistence(() => storage), () => now);
    let writes = 0;
    storage.setItem = () => { writes++; };
    runtime.initialize();
    const recovered = backup === previous || backup === between;
    expect(runtime.saveWarning).toMatchObject({ key: recovered ? 'save.otherVersionBackup' : 'save.otherVersion' });
    expect(runtime.state.clips).toBe(clips);
    if (backup === between) expect(runtime.state.prestigeU).toBe(1);
    runtime.act(clipClick, 3);
    now += 3000;
    runtime.step();
    expect(runtime.save('manual').ok).toBe(false);
    runtime.pause();
    expect(writes).toBe(0);
    expect(storage.getItem(SAVE_KEY)).toBe(primary);
    expect(storage.getItem(BACKUP_KEY)).toBe(backup);
    expect(Buffer.from(runtime.exportProtectedSave()!, 'base64').toString('utf8')).toBe(original);
    expect(importSave(runtime.export()).clips).toBe(clips + 3);
  });

  it.each(['on load', 'after rotation'])('keeps a newer record in the backup slot %s', when => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, previous);
    if (when === 'on load') storage.setItem(BACKUP_KEY, original);
    const persistence = new GamePersistence(() => storage);
    const { state } = persistence.load();
    if (when === 'after rotation') {
      expect(persistence.save(state, 300).ok).toBe(true);
      storage.setItem(BACKUP_KEY, original);
    }
    for (const time of [400, 500, 600]) {
      state.clips++;
      expect(persistence.save(state, time).ok).toBe(true);
      expect(JSON.parse(storage.getItem(SAVE_KEY)!).state.clips).toBe(state.clips);
      expect(storage.getItem(BACKUP_KEY)).toBe(original);
    }
  });

  it('blocks deliberate replacements if a different tab has updated the protected game', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, original);
    storage.setItem(BACKUP_KEY, previous);
    const runtime = new GameRuntime(makeInitialState(1), new GamePersistence(() => storage), () => 500);
    runtime.initialize();
    const changed = original.replace('15637', '15638');
    storage.setItem(SAVE_KEY, changed);
    expect(runtime.import(exportSave(makeInitialState(4)))).toMatchObject({ ok: false, detail: { key: 'save.changedElsewhere' } });
    expect(runtime.resetAll().ok).toBe(false);
    expect(storage.getItem(SAVE_KEY)).toBe(changed);
    expect(storage.getItem(BACKUP_KEY)).toBe(previous);
  });

  it('leaves the original downloadable after failed import and preserves it after successful replacement', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, original);
    storage.setItem(BACKUP_KEY, previous);
    const runtime = new GameRuntime(makeInitialState(1), new GamePersistence(() => storage), () => 500);
    runtime.initialize();
    const write = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === SAVE_KEY) throw new Error('quota');
      write(key, value);
    };
    const incoming = exportSave({ ...makeInitialState(3), clips: 750 });
    expect(runtime.import(incoming).ok).toBe(false);
    expect(runtime.state.clips).toBe(174);
    expect(runtime.hasProtectedSave).toBe(true);
    expect(storage.getItem(SAVE_KEY)).toBe(original);
    expect(storage.getItem(BACKUP_KEY)).toBe(previous);
    storage.setItem = write;
    expect(runtime.import(incoming).ok).toBe(true);
    expect(runtime.hasProtectedSave).toBe(false);
    expect(runtime.exportProtectedSave()).toBeNull();
    expect(runtime.saveWarning).toBeNull();
    expect(runtime.state.clips).toBe(750);
    runtime.act(clipClick);
    expect(runtime.save().ok).toBe(true);
    expect(storage.getItem(BACKUP_KEY)).toBe(original);
  });
});

describe('checkpoints between runs', () => {
  function betweenRuns() {
    return Object.assign(makeInitialState(7), {
      resetFlag: 1, ticks: 5000, clips: 99999, prestigeU: 2, prestigeS: 1,
      completedMapCells: ['1:1', '3:2'], projectFlags: { 222: 1 },
      collectedArtifacts: [A.MARKOVS_BLANKET], activeArtifacts: [A.MARKOVS_BLANKET],
      usedRunArtifactTriggers: [A.MARKOVS_BLANKET],
    });
  }

  it.each([true, false])('starts a pending run before the first frame (active=%s)', active => {
    const storage = memoryStorage();
    const previous = serializeSave(betweenRuns(), 1000);
    storage.setItem(SAVE_KEY, previous);
    const runtime = new GameRuntime(makeInitialState(), new GamePersistence(() => storage), () => 901000);
    const frames: number[] = [];
    runtime.subscribe(s => frames.push(s.clips));
    runtime.initialize(active);
    expect(frames).toEqual([0]);
    expect(runtime.hasPendingWork).toBe(false);
    runtime.resume();
    runtime.step();
    expect(runtime.state).toMatchObject({
      ticks: 0, clips: 0, prestigeU: 2, prestigeS: 1, completedMapCells: ['1:1', '3:2'],
      collectedArtifacts: [A.MARKOVS_BLANKET], activeArtifacts: [A.MARKOVS_BLANKET],
      usedRunArtifactTriggers: [], projectFlags: {},
    });
    const loaded = new GamePersistence(() => storage).load();
    expect(loaded.savedAt).toBe(901000);
    expect(loaded.state.randomState).toBe(runtime.state.randomState);
    expect(loaded.state.resetFlag).not.toBe(1);
    expect(storage.getItem(BACKUP_KEY)).toBe(previous);
  });

  it.each(['import', 'stage', 'ongoing', 'warp', 'reset', 'queued click'])('keeps the last playable checkpoint after %s even if storage takes time', action => {
    const storage = memoryStorage();
    const previous = serializeSave({ ...makeInitialState(1), clips: 42, completedMapCells: ['3:2'] }, 500);
    storage.setItem(SAVE_KEY, previous);
    let now = 1000;
    const writes: string[] = [];
    const write = storage.setItem;
    storage.setItem = (key, value) => {
      writes.push(key);
      now += 4;
      write(key, value);
    };
    const runtime = new GameRuntime(makeInitialState(), new GamePersistence(() => storage), () => now);
    runtime.initialize();
    const frames: number[] = [];
    runtime.subscribe(s => frames.push(s.clips));
    switch (action) {
      case 'import': runtime.import(exportSave(betweenRuns())); break;
      case 'stage': runtime.loadStage(betweenRuns()); break;
      case 'ongoing': runtime.import(exportSave({ ...betweenRuns(), resetFlag: 2 })); break;
      case 'warp': runtime.act(warpToArtifactMapCell, 3, 2); break;
      case 'reset': runtime.resetAll(); break;
      case 'queued click': runtime.state.resetFlag = 1; runtime.act(clipClick); break;
    }
    runtime.save();
    runtime.step();
    expect(frames).toEqual([action === 'ongoing' ? 99999 : 0]);
    expect(writes).toEqual([BACKUP_KEY, SAVE_KEY]);
    expect(storage.getItem(BACKUP_KEY)).toBe(previous);
    const loaded = new GamePersistence(() => storage).load();
    expect(loaded.savedAt).toBe(1000);
    expect(loaded.state.resetFlag).not.toBe(1);
    expect(loaded.state.clips).toBe(runtime.state.clips);
    expect(loaded.state.randomState).toBe(runtime.state.randomState);
    now += 2;
    runtime.step();
    expect(runtime.state.ticks).toBe(loaded.state.ticks + 1);
  });

  it('keeps the previous game if a pending import cannot be saved', () => {
    const storage = memoryStorage();
    const previous = serializeSave({ ...makeInitialState(7), clips: 42 }, 500);
    storage.setItem(SAVE_KEY, previous);
    const runtime = new GameRuntime(makeInitialState(), new GamePersistence(() => storage), () => 1000);
    runtime.initialize();
    storage.setItem = () => { throw new Error('storage unavailable'); };
    expect(runtime.import(exportSave(betweenRuns())).ok).toBe(false);
    expect(runtime.state).toMatchObject({ clips: 42, prestigeU: 0 });
    expect(storage.getItem(SAVE_KEY)).toBe(previous);
    expect(storage.getItem(BACKUP_KEY)).toBe(null);
  });

  it('retains recovery and write warnings when a pending run is earned but cannot be saved', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, 'damaged');
    const fallback = serializeSave(betweenRuns(), 500);
    storage.setItem(BACKUP_KEY, fallback);
    const write = storage.setItem;
    storage.setItem = () => { throw new Error('storage unavailable'); };
    const runtime = new GameRuntime(makeInitialState(), new GamePersistence(() => storage), () => 1000);
    runtime.initialize();
    expect(runtime.state).toMatchObject({ clips: 0, prestigeU: 2 });
    expect(runtime.state.readouts).toContainEqual(expect.objectContaining({ key: 'save.recovered.the.previous.save.because.the.latest.save.could' }));
    expect(runtime.saveWarning).toBeTruthy();
    expect(storage.getItem(BACKUP_KEY)).toBe(fallback);
    storage.setItem = write;
    expect(runtime.save().ok).toBe(true);
    expect(runtime.saveWarning).toBeNull();
    expect(new GamePersistence(() => storage).load().state.clips).toBe(0);
    expect(storage.getItem(BACKUP_KEY)).toBe(fallback);
  });
});

describe('save/resume continuity', () => {
  it.each(['command', 'save'] as const)('finishes prestige atomically at the %s boundary', boundary => {
    const storage = memoryStorage();
    const runtime = new GameRuntime(makeInitialState(), new GamePersistence(() => storage), () => 1000);
    runtime.initialize();
    runtime.state.clips = 1e20;
    runtime.state.prestigeU = 2;
    if (boundary === 'command') runtime.act(state => { state.resetFlag = 1; });
    else { runtime.state.resetFlag = 1; runtime.save(); }
    const loaded = new GamePersistence(() => storage).load().state;
    expect(runtime.state.clips).toBe(0);
    expect(loaded.clips).toBe(0);
    expect(loaded.prestigeU).toBe(2);
    expect(loaded.resetFlag).not.toBe(1);
  });
  it('reloads earned progress without replaying time since the save', () => {
    let now = 1000;
    const storage = memoryStorage();
    const runtime = new GameRuntime(makeInitialState(1), new GamePersistence(() => storage), () => now);
    runtime.initialize();
    now = 1050; runtime.step(); runtime.save();
    expect(runtime.state.ticks).toBe(5);
    now += 30 * 24 * 60 * 60 * 1000;
    const resumed = new GameRuntime(makeInitialState(), new GamePersistence(() => storage), () => now);
    resumed.initialize();
    resumed.step();
    expect(resumed.state.ticks).toBe(5);
    expect(resumed.state.randomState).toBe(runtime.state.randomState);
    now += 50; resumed.step();
    expect(resumed.state.ticks).toBe(10);
  });
  it('keeps tournament progress and random state across a save', () => {
    const state = loadFixture('03-phase1-late.json');
    state.operations = state.standardOps = 150000;
    runTourney(state, state.selectedStrategy);
    for (let i = 0; i < 123; i++) tick(state);
    const resumed = importSave(exportSave(state));
    const engine = new GameEngine(resumed, 1000, () => 0);
    for (let now = 1050; now <= 101000; now += 50) engine.advance(now);
    for (let i = 0; i < 10000; i++) tick(state);
    for (const key of ['tourneyCount', 'yomi', 'randomState', 'currentTournament', 'stocks'] as const) expect(resumed[key]).toEqual(state[key]);
  });
});
