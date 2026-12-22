import { expect, it } from 'vitest';
import { parseBatchAmount, parsePrice } from '../src/browser/numericInput';
import { lowerPrice, MIN_CLIP_PRICE, raisePrice, setPrice } from '../src/game/actions';
import { makeInitialState } from '../src/game/state';

it('accepts cents and unambiguous grouped prices from phone keyboards and pastes', () => {
  for (const price of ['.25', ',25', '0,25', ' 0.25 ']) expect(parsePrice(price)).toBe(.25);
  for (const price of ['1,234.56', '1.234,56', '1 234.56', '1\u202f234,56']) expect(parsePrice(price)).toBe(1234.56);
  expect(parsePrice('5,0')).toBe(5);
  expect(parsePrice('1,234')).toBe(1234);
  expect(parsePrice('10000')).toBe(10000);
});

it('recognizes whole-number grouping without changing what the player typed', () => {
  for (const amount of ['1234567', '1,234,567', '1 234 567', ' 1\u00a0234\u00a0567 ']) {
    expect(parseBatchAmount(amount)).toBe(1234567);
  }
  for (const amount of ['0', '1.50', '1,50', '1,000 000', '1.000', '12.']) expect(parseBatchAmount(amount)).toBeNull();
});

it('rejects malformed groups, exponents and numbers beyond the available precision', () => {
  for (const text of ['', ',', '.', '0xff', '1e3', '1e308', '-1', '2 3', '0,999', '3,,000', '2,4,10', '9'.repeat(30)]) {
    expect(parsePrice(text), text).toBeNull();
    expect(parseBatchAmount(text), text).toBeNull();
  }
});

it('protects the price from non-finite cents and keeps one-cent steps above the range', () => {
  const state = makeInitialState(1);
  setPrice(state, 7.23);
  for (const price of [NaN, Infinity, -Infinity, 1e308]) {
    setPrice(state, price);
    expect(state.margin).toBe(7.23);
  }
  raisePrice(state);
  expect(state.margin).toBe(7.24);
  lowerPrice(state);
  expect(state.margin).toBe(7.23);
  setPrice(state, 0);
  lowerPrice(state);
  expect(state.margin).toBe(MIN_CLIP_PRICE);
});
