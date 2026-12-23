import { expect, it } from 'vitest';
import { priceTrace } from '../src/components/ui/priceTrace';

const plot = { left: 5, right: 95, top: 1, bottom: 19 };

it('places every quote in time order with the endpoint at the latest price', () => {
  expect(priceTrace([100, 200, 50, 125], plot)).toEqual({
    first: 100, latest: 125, low: 50, high: 200, flat: false, endY: 10,
    points: '5,13 35,1 65,19 95,10',
  });
  expect(priceTrace([20, 20, 22, 19], plot, true)?.points).toBe('5,13 35,13 65,13 65,1 95,1 95,19');
});

it('centers a single quote and does not invent movement from calculation noise', () => {
  expect(priceTrace([25], plot)).toMatchObject({ high: 25, low: 25, points: '5,10 95,10', flat: true });
  expect(priceTrace([0, 0, 0], plot)?.points).toBe('5,10 50,10 95,10');
  expect(priceTrace([.1 + .2, .3], plot)?.flat).toBe(true);
  expect(priceTrace([199.99, 200], plot)?.flat).toBe(false);
  expect(priceTrace([1e300, 2e300], plot)?.points).toBe('5,19 95,1');
});

it('does not present a missing or invalid reading as a zero price', () => {
  for (const samples of [[], [Infinity], [NaN, 20], [10, -Infinity]]) {
    expect(priceTrace(samples, plot)).toBeNull();
  }
});
