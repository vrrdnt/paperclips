import { expect, it } from 'vitest';
import { createSnapshot, holdingId } from '../src/store/snapshot';
import { createGameStore } from '../src/store/useGameStore';
import { makeInitialState } from '../src/game/state';
import { displayMessage, MAX_READOUTS } from '../src/game/messages';
import { fixtureNames, loadFixture } from './fixtures';
import { tick } from '../src/game/loop';

it('keeps snapshots independent while retaining unchanged subtrees', () => {
  const state = makeInitialState();
  const before = createSnapshot(state);
  state.projectFlags[1] = 1;
  state.qChips[0] = 0.5;
  const after = createSnapshot(state, before);
  expect(before.projectFlags[1]).toBeUndefined();
  expect(before.qChips[0]).toBe(0);
  expect(after.projectFlags[1]).toBe(1);
  expect(after.readouts).toBe(before.readouts);
  expect(createSnapshot(state, after)).toBe(after);
});

it('bounds the log without discarding the newest messages', () => {
  const state = makeInitialState();
  for (let i = 0; i < 2000; i++) displayMessage(state, String(i));
  expect(state.readouts).toHaveLength(MAX_READOUTS);
  expect(state.readouts[0]).toBe('1999');
});

it.each(fixtureNames)('publishes every non-combat field independently in %s', name => {
  const state = loadFixture(name);
  const before = createSnapshot(state);
  const original = structuredClone(before);
  for (let i = 0; i < 500; i++) tick(state);
  const { battles: _battles, ...expected } = state;
  const { battleReport: _report, ...published } = createSnapshot(state, before);
  expect(published).toStrictEqual(expected);
  expect(before).toStrictEqual(original);
});

it('distinguishes removed, undefined and inherited keys even when a record keeps its size', () => {
  const state = makeInitialState();
  state.projectFlags = { 1: 1, 2: 1 };
  const first = createSnapshot(state);
  state.projectFlags = { 1: 1, 3: 1 };
  const second = createSnapshot(state, first);
  expect(second.projectFlags).toStrictEqual({ 1: 1, 3: 1 });
  expect(first.projectFlags).toStrictEqual({ 1: 1, 2: 1 });
  const flags = JSON.parse('{"1":1,"__proto__":{}}');
  state.projectFlags = flags;
  const third = createSnapshot(state, second);
  expect(Object.getPrototypeOf(third.projectFlags)).toBe(Object.prototype);
  expect(Object.keys(third.projectFlags)).toEqual(['1', '__proto__']);
  expect(Reflect.get(third.projectFlags, '__proto__')).not.toBe(Object.prototype);
  expect(Reflect.get(third.projectFlags, '__proto__')).not.toBe(Reflect.get(flags, '__proto__'));
  expect(createSnapshot(state, third)).toBe(third);
  const record = { ['__proto__']: {}, next: undefined };
  Object.assign(state, { projectFlags: record });
  const last = createSnapshot(state, third);
  expect(last.projectFlags).toStrictEqual(record);
  expect(Object.keys(last.projectFlags)).toEqual(['__proto__', 'next']);
});

it('tracks edits, insertion, removal and movement inside nested arrays', () => {
  const state = makeInitialState();
  const stock = { symbol: 'A', price: 7, prevPrice: 6, amount: 2, profit: 1, age: 0, val: 14 };
  state.stocks = [{ ...stock, priceHistory: [5, 6, 7] }, { ...stock, symbol: 'B', priceHistory: [] }];
  const before = createSnapshot(state);
  state.stocks[1].priceHistory.push(9);
  const after = createSnapshot(state, before);
  expect(before.stocks[1].priceHistory).toEqual([]);
  expect(after.stocks[0]).toBe(before.stocks[0]);
  expect(after.stocks[1].priceHistory).toEqual([9]);
  state.stocks.shift();
  const smaller = createSnapshot(state, after);
  expect(smaller.stocks).toEqual(state.stocks);
  expect(smaller.stocks[0]).not.toBe(state.stocks[0]);
  expect(after.stocks).toHaveLength(2);
});

it('keeps identical lots distinct through a quote, sale and repurchase without saving an ID', () => {
  const state = makeInitialState();
  const stock = { symbol: 'AL', price: 7, prevPrice: 6, amount: 2, profit: 1, age: 0, val: 14, priceHistory: [6, 7] };
  state.stocks = [structuredClone(stock), structuredClone(stock)];
  const raw = JSON.stringify(state);
  const first = createSnapshot(state);
  const [a, b] = first.stocks.map(holdingId);
  expect(a).not.toEqual(b);
  expect(JSON.stringify(state)).toEqual(raw);
  expect(first.stocks).toStrictEqual(state.stocks);
  expect(createSnapshot(state, first)).toBe(first);
  state.stocks.shift();
  state.stocks.push(structuredClone(stock));
  const second = createSnapshot(state, first);
  expect(second.stocks).toStrictEqual(first.stocks);
  expect(second.stocks).not.toBe(first.stocks);
  expect(holdingId(second.stocks[0])).toBe(b);
  expect([a, b]).not.toContain(holdingId(second.stocks[1]));
  expect(first.stocks.map(holdingId)).toEqual([a, b]);
  state.stocks[0].price = 9;
  const third = createSnapshot(state, second);
  expect(holdingId(third.stocks[0])).toBe(b);
  expect(second.stocks[0].price).toBe(7);
  expect(third.stocks[1]).toBe(second.stocks[1]);
});

it('publishes one complete chart frame on a replacement, even for an identical save', () => {
  const store = createGameStore();
  const state = makeInitialState();
  const { publish } = store.getState();
  publish(state, 'replace');
  state.funds = 20;
  publish(state, 'sample');
  expect(store.getState().histories.revenue).toEqual([0, 20]);
  const frames: number[][] = [];
  store.subscribe(({ histories }) => frames.push(histories.revenue));
  publish(state, 'replace');
  publish(state, 'update');
  expect(frames).toEqual([[20]]);
  state.funds = 21;
  publish(state, 'update');
  expect(store.getState().snap?.funds).toBe(21);
  expect(store.getState().histories.revenue).toEqual([20]);
});

it('bounds all chart histories without mutating previously published frames', () => {
  const store = createGameStore();
  const state = makeInitialState();
  const { publish } = store.getState();
  publish(state, 'update');
  const initial = store.getState().histories;
  for (let i = 1; i <= 100; i++) {
    state.funds = i;
    publish(state, 'sample');
  }
  expect(initial.revenue).toEqual([0]);
  const { histories } = store.getState();
  for (const series of Object.values(histories)) expect(series).toHaveLength(80);
  expect(histories.revenue).toEqual(Array.from({ length: 80 }, (_, i) => i + 21));
});

it('reuses full flat histories while allowing prices, progress and commands to change independently', () => {
  const store = createGameStore();
  const state = makeInitialState(4);
  const { publish } = store.getState();
  for (let i = 0; i < 80; i++) publish(state, 'sample');
  const initial = store.getState();
  for (let i = 0; i < 100; i++) publish(state, 'sample');
  expect(store.getState()).toBe(initial);
  state.clips++;
  publish(state, 'sample', .5);
  expect(store.getState().histories).toBe(initial.histories);
  expect(store.getState().snap?.clips).toBe(1);
  expect(store.getState().offlineProgress).toBe(.5);
  state.wireCost++;
  publish(state, 'update');
  expect(store.getState().histories).toBe(initial.histories);
  publish(state, 'sample');
  const moved = store.getState().histories;
  expect(moved.portfolio).toBe(initial.histories.portfolio);
  expect(moved.revenue).toBe(initial.histories.revenue);
  expect(moved.wireCost).toEqual([...initial.histories.wireCost.slice(1), state.wireCost]);
  for (let i = 0; i < 79; i++) publish(state, 'sample');
  const settled = store.getState().histories;
  expect(settled.wireCost).toEqual(Array(80).fill(state.wireCost));
  publish(state, 'sample');
  expect(store.getState().histories).toBe(settled);
  publish(state, 'replace');
  expect(store.getState().histories.wireCost).toEqual([state.wireCost]);
});

it('publishes the layout key and offline controls in the same frame as the save', () => {
  const store = createGameStore();
  const state = makeInitialState();
  const { publish } = store.getState();
  const frames: [number, number | null, number | undefined][] = [];
  store.subscribe(({ revision, offlineProgress, snap }) => frames.push([revision, offlineProgress, snap?.clips]));
  publish(state, 'replace', 0);
  publish(state, 'update', .5);
  publish(state, 'update', .5);
  state.clips = 10;
  publish(state, 'replace');
  publish(state, 'replace');
  expect(frames).toEqual([[1, 0, 0], [1, .5, 0], [2, null, 10], [3, null, 10]]);
});

it('keeps a stable display behind the progress meter and publishes the completed run atomically', () => {
  const store = createGameStore();
  const state = makeInitialState(7);
  state.projectFlags[42] = 1;
  const { publish } = store.getState();
  publish(state, 'replace', .01);
  const first = store.getState();
  for (let batch = 2; batch < 100; batch++) {
    state.clips = batch * 2;
    state.funds = batch;
    state.ticks = batch * 100;
    state.clipsSold = batch;
    publish(state, batch % 2 ? 'update' : 'sample', batch / 100);
    const frame = store.getState();
    expect(frame.snap).toBe(first.snap);
    expect(frame.sales).toBe(first.sales);
    expect(frame.histories).toBe(first.histories);
    expect(frame.offlineProgress).toBe(batch / 100);
  }
  const pending = store.getState();
  publish(state, 'update', .99);
  expect(store.getState()).toBe(pending);
  const frames: Array<[number | null, number | undefined]> = [];
  store.subscribe(frame => frames.push([frame.offlineProgress, frame.snap?.clips]));
  publish(state, 'update');
  expect(frames).toEqual([[null, 198]]);
  expect(store.getState().sales?.clipsPerSecond).toBeNull();
  expect(first.snap?.clips).toBe(0);
  publish(state, 'sample');
  expect(store.getState().histories.revenue).toEqual([0, 99]);
  publish(state, 'update', .1);
  publish(makeInitialState(8), 'replace', .2);
  expect(store.getState().snap?.clips).toBe(0);
  expect(store.getState().revision).toBe(2);
});
