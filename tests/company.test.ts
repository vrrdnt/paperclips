import { expect, it } from 'vitest';
import { companyFor } from '../src/components/panels/company';

it('keeps one offline company per ticker, including past imports with different capitalization', () => {
  expect(companyFor('FENW')).toMatchObject({ name: 'Fenwick & Ellis Wire', product: 'spool', town: 'North Cut' });
  expect(companyFor('AL')).toMatchObject({ name: 'Alder Letterpress', product: 'paper' });
  expect(companyFor(' al ')).toEqual(companyFor('AL'));
  for (const symbol of ['', 'Ω', '🤖', 'AORD.B', '__proto__']) {
    const profile = companyFor(symbol);
    expect(profile.name).not.toMatch(/undefined|\{/);
    expect(profile.description).toBeTruthy();
    expect(profile.town).toBeTruthy();
  }
});

it('maps every letter to a founder, partner, location and trade', () => {
  const letters = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  const descriptions = new Set<string>();
  const towns = new Set<string>();
  for (const letter of letters) {
    const { name, description, town, product } = companyFor(letter.repeat(4));
    expect(name.startsWith(letter)).toBe(true);
    expect(name).toContain(' & ' + letter);
    expect(name).not.toMatch(/undefined|\{/);
    expect(companyFor(letter).description).toBe(description);
    expect(product).toBeTruthy();
    expect(description).toBeTruthy();
    expect(town).toBeTruthy();
    descriptions.add(description);
    towns.add(town);
  }
  expect(descriptions.size).toBe(26);
  expect(towns.size).toBe(26);
});
