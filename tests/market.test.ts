import { describe, expect, it } from 'vitest';
import { A } from '../src/game/artifacts';
import { buyAds, setPrice } from '../src/game/actions';
import { tick } from '../src/game/loop';
import { autoClipperOutput, megaClipperOutput } from '../src/game/production';
import { makeInitialState } from '../src/game/state';
import { averageRevenue, marketQuote, REVENUE_WINDOW_SECONDS } from '../src/game/systems/business';
import { estimateSales, sampleSales } from '../src/store/sales';
import { createGameStore } from '../src/store/useGameStore';
import { loadFixture } from './fixtures';

describe('order terms', () => {
  it('distinguishes a positive demand estimate from an order large enough to sell', () => {
    const state = { ...makeInitialState(7), unsoldClips: 10000, margin: .59 };
    expect(marketQuote(state)).toMatchObject({ chancePercent: 0, orderSize: 0, sellingPrice: .58 });
    for (let i = 0; i < 10000; i++) tick(state);
    expect(state.clipsSold).toBe(0);
    expect(state.avgRev).toBeGreaterThan(0);
    expect(averageRevenue(state.incomeTracker)).toBe(0);
    setPrice(state, .58);
    expect(marketQuote(state).orderSize).toBe(1);
    for (let i = 0; i < 10000; i++) tick(state);
    expect(state.clipsSold).toBeGreaterThan(0);
  });

  it('finds the last selling cent across advertising levels, projects and worlds', () => {
    for (const marketingLvl of [1, 2, 11, 26]) {
      for (const marketingEffectiveness of [1, 1.5, 15]) {
        for (const prestigeU of [0, 2, 9]) {
          for (const demandBoost of [1, 5, 50]) {
            const state = { ...makeInitialState(7), marketingLvl, marketingEffectiveness, prestigeU, demandBoost, margin: 1e6 };
            const limit = marketQuote(state).sellingPrice!;
            expect(limit).toBeGreaterThan(0);
            setPrice(state, limit);
            tick(state);
            expect(Math.floor(.7 * Math.pow(state.demand, 1.15))).toBe(1);
            setPrice(state, limit + .01);
            tick(state);
            expect(Math.floor(.7 * Math.pow(state.demand, 1.15))).toBe(0);
          }
        }
      }
    }
  });

  it('includes project effects on the first frame and caps probability without limiting order size', () => {
    const strategy = loadFixture('02-phase1-strategy.json');
    const quote = marketQuote(strategy);
    expect(quote.multiplier).toBe(16.5);
    expect(quote.chancePercent).toBeCloseTo(44);
    expect(quote.orderSize).toBe(54);
    const late = loadFixture('03-phase1-late.json');
    const before = structuredClone(late);
    expect(marketQuote(late)).toMatchObject({ chancePercent: 100, orderSize: 5440 });
    expect(late).toEqual(before);
    buyAds(late);
    const next = marketQuote(late);
    expect(next.multiplier).toBeCloseTo(1.1 ** 6 * 15);
    expect(next.orderSize).toBeGreaterThan(5440);
    tick(late);
    expect(next.orderSize).toBe(Math.floor(.7 * Math.pow(late.demand, 1.15)));
  });
});

describe('RevTracker price estimate', () => {
  it('quotes whole orders at the new price without ticking, mutating the game or using past sales', () => {
    const state = { ...makeInitialState(7), unsoldClips: 1e6, demand: 999, incomeTracker: [999] };
    for (const [price, expected] of [[.10, 5.6], [.25, .64], [.50, .16], [.59, 0]]) {
      setPrice(state, price);
      const before = structuredClone(state);
      expect(estimateSales(state, marketQuote(state))).toBeCloseTo(expected);
      expect(state).toEqual(before);
    }
  });

  it('matches actual deliveries at guaranteed demand, including the cap of ten orders per second', () => {
    const state = loadFixture('03-phase1-late.json');
    state.unsoldClips = 1e7;
    const estimate = estimateSales(state, marketQuote(state));
    const before = state.clipsSold;
    for (let i = 0; i < 100; i++) tick(state);
    expect(estimate).toBe(54400);
    expect(state.clipsSold - before).toBe(estimate);
  });

  it('limits sales to stock and automatic output, including wire and affordable refills', () => {
    const state = { ...makeInitialState(7), margin: .01, wire: 0, funds: 19, wireCost: 20,
      clipmakerLevel: 10, clipperBoost: 2, wireBuyerFlag: 1, wireBuyerStatus: 1 };
    const rate = () => estimateSales(state, marketQuote(state));
    expect(rate()).toBe(0);
    state.unsoldClips = 10;
    expect(rate()).toBe(1);
    state.wire = 50;
    expect(rate()).toBe(6);
    state.funds = 20;
    expect(rate()).toBe(21);
    state.megaClipperLevel = 1;
    expect(rate()).toBe(106);
    state.wireBuyerStatus = 0;
    expect(rate()).toBe(6);
  });

  it('does not forecast more than one automatic wire refill per tick', () => {
    const state = { ...makeInitialState(7), margin: .01, demandBoost: 1000, wire: 0, funds: 1e9,
      megaClipperLevel: 1000, wireSupply: 1000, wireBuyerFlag: 1, wireBuyerStatus: 1 };
    expect(estimateSales(state, marketQuote(state))).toBe(100000);
  });
});

describe('measured sales', () => {
  it('samples actual deliveries independently of prices and drops expired readings', () => {
    const state = { ...makeInitialState(7), projectFlags: { 42: 1 } };
    let series = sampleSales(null, state);
    expect(series?.clipsPerSecond).toBeNull();
    const before = series;
    state.ticks = 99;
    state.clipsSold = 30;
    expect(sampleSales(series, state)).toBe(before);
    state.ticks = 100;
    series = sampleSales(series, state);
    expect(series?.clipsPerSecond).toBe(30);
    expect(before?.readings).toEqual([{ ticks: 0, clipsSold: 0 }]);
    setPrice(state, 1);
    for (let second = 2; second <= 11; second++) {
      state.ticks = second * 100;
      state.clipsSold++;
      series = sampleSales(series, state);
    }
    expect(series?.readings).toHaveLength(REVENUE_WINDOW_SECONDS + 1);
    expect(series?.clipsPerSecond).toBe(1);
    expect(series?.seconds).toBe(10);
    state.ticks += 1050;
    series = sampleSales(series, state);
    expect(series?.clipsPerSecond).toBeNull();
    state.ticks += 125;
    state.clipsSold += 15;
    expect(sampleSales(series, state)?.clipsPerSecond).toBe(12);
  });

  it('never mixes runs or exposes a counter before RevTracker or after the human phase', () => {
    const state = makeInitialState(7);
    const store = createGameStore();
    const { publish } = store.getState();
    const sales = () => store.getState().sales;
    publish(state, 'replace');
    expect(sales()).toBeNull();
    state.projectFlags[42] = 1;
    publish(state, 'update');
    state.ticks += 100;
    state.clipsSold += 5;
    publish(state, 'sample');
    expect(sales()?.clipsPerSecond).toBe(5);
    publish(state, 'replace');
    expect(sales()?.clipsPerSecond).toBeNull();
    state.ticks += 100;
    state.clipsSold += 2;
    publish(state, 'sample');
    expect(sales()?.clipsPerSecond).toBe(2);
    state.ticks = 2;
    publish(state, 'update');
    expect(sales()?.clipsPerSecond).toBeNull();
    state.humanFlag = 0;
    publish(state, 'sample');
    expect(sales()).toBeNull();
  });
});

it('quotes the actual clipper production before a wire shortage, including equipped upgrades', () => {
  const state = Object.assign(makeInitialState(7), {
    wire: 1e9, clipmakerLevel: 3, megaClipperLevel: 2, clipperBoost: 1.25, megaClipperBoost: 1.5,
    activeArtifacts: [A.WURTZITE_FANG, A.LONSDALEITE_CLAW],
  });
  expect(autoClipperOutput(state, 1) * 100).toBeCloseTo(7.5);
  expect(megaClipperOutput(state, 1) * 100).toBe(4500);
  const requested = autoClipperOutput(state) + megaClipperOutput(state);
  tick(state);
  expect(state.clips).toBe(requested);
  expect(state.clipmakerRate).toBeCloseTo(9022.5);
  state.wire = 0;
  tick(state);
  expect(state.clips).toBe(requested);
});
