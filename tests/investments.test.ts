import { describe, expect, it } from 'vitest';
import { investDeposit, investWithdraw } from '../src/game/actions';
import { A } from '../src/game/artifacts';
import { PROJECT_BY_ID } from '../src/game/projects';
import { makeInitialState, type Stock } from '../src/game/state';
import { holdingsValue, portfolioValue, tickInvestmentSell, transferQuote } from '../src/game/systems/investments';

function lot(price: number, amount: number): Stock {
  return { symbol: 'AL', price, prevPrice: price, amount, val: price * amount, age: 2, priceHistory: [price], profit: 0 };
}

describe('investment transfers', () => {
  it('keeps spare cents and both first-transfer bonuses when no money can move', () => {
    const state = makeInitialState(7);
    state.funds = 0.99;
    state.activeArtifacts = [A.MARTINGALES_DEMON, A.MUNGERS_REGRET];
    const before = structuredClone(state);
    investDeposit(state);
    investWithdraw(state);
    expect(state).toEqual(before);
  });

  it('quotes the credit and charges only the whole-dollar principal against the ledger', () => {
    const state = makeInitialState(7);
    state.stocks = [lot(35, 2)];
    state.activeArtifacts = [A.MARTINGALES_DEMON, A.MUNGERS_REGRET];
    state.funds = 12.93;
    expect(transferQuote(state, 'deposit')).toEqual({ principal: 12, credit: 24, bonus: A.MARTINGALES_DEMON });
    investDeposit(state);
    expect(state).toMatchObject({ funds: 0, ledger: -12, bankroll: 24, usedRunArtifactTriggers: [A.MARTINGALES_DEMON] });
    expect(portfolioValue(state)).toBe(94);
    expect(transferQuote(state, 'withdraw')).toEqual({ principal: 24, credit: 48, bonus: A.MUNGERS_REGRET });
    investWithdraw(state);
    expect(state).toMatchObject({ funds: 48, ledger: 36, bankroll: 0, stocks: [lot(35, 2)] });
    expect(transferQuote(state, 'deposit')).toEqual({ principal: 48, credit: 48, bonus: null });
    investDeposit(state);
    expect(transferQuote(state, 'withdraw')).toEqual({ principal: 48, credit: 48, bonus: null });
    investWithdraw(state);
    expect(state).toMatchObject({ funds: 48, ledger: 36, usedRunArtifactTriggers: [A.MARTINGALES_DEMON, A.MUNGERS_REGRET] });
  });

  it('sells only the oldest lot when symbols repeat and keeps project thresholds consistent', () => {
    const state = makeInitialState(7);
    state.stocks = [lot(17, 500), lot(9, 100)];
    state.wire = 0;
    state.wireCost = 10_000;
    state.bankroll = 599;
    expect(holdingsValue(state.stocks)).toBe(9400);
    expect(PROJECT_BY_ID.get(2)!.trigger(state)).toBe(true);
    expect(PROJECT_BY_ID.get(37)!.trigger(state)).toBe(false);
    state.bankroll++;
    expect(PROJECT_BY_ID.get(2)!.trigger(state)).toBe(false);
    expect(PROJECT_BY_ID.get(37)!.trigger(state)).toBe(true);
    state.sellDelay = 4;
    state.randomState = 7;
    tickInvestmentSell(state);
    expect(state.stocks).toEqual([lot(9, 100)]);
    expect(state.bankroll).toBe(9100);
    expect(portfolioValue(state)).toBe(10_000);
    investWithdraw(state);
    expect(state.funds).toBe(9100);
    expect(holdingsValue(state.stocks)).toBe(900);
  });
});
