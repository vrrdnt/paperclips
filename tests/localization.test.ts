import { describe, expect, it } from 'vitest';
import chinese from '../src/i18n/locales/zh-Hans.json';
import { ENGLISH, formatNumber, matchLocale, renderMessage, renderText, validateCatalog, type LocaleCatalog } from '../src/i18n/core';
import { numberValue, compactValue } from '../src/i18n/message';
import { strategyText, choiceText, tournamentSummaryText } from '../src/i18n/gameText';
import { makeInitialState } from '../src/game/state';
import { serializeSave, parseSave, importSave } from '../src/game/saveCodec';
import { SaveFormatError } from '../src/game/saveValidation';
import { runTourney, tickTournament, STRATEGIES } from '../src/game/tournament';
import { formatWithCommas, spellf } from '../src/game/format';
import { autonomousDuration, autonomousDurationText } from '../src/game/offline';
import { tickMilestoneChecks } from '../src/game/systems/progression';
import { PROJECT_BY_ID } from '../src/game/projects';

const french: LocaleCatalog = { locale: 'fr', name: 'Français', direction: 'ltr', numberLocale: 'fr-FR', messages: {
  'sections.projects': 'Projets',
  'strategies.random': 'ALÉATOIRE',
  'choices.swerve': 'dévier',
  'strategy.rankedScore': '{name} : {score} (n° {rank})',
  'time.hours': { one: '{count} heure ', other: '{count} heures ' },
} };

describe('catalogs and presentation', () => {
  it('preserves Chinese project names, strategy labels and four-digit units', () => {
    const zh = chinese as LocaleCatalog;
    expect(validateCatalog(zh)).toEqual([]);
    expect(renderMessage('projects.1.title', {}, zh)).toBe('改进自动回形针机');
    expect(renderText(strategyText('GREEDY'), zh)).toBe('贪婪');
    for (const [n, label] of [[9000, '9,000'], [12345, '1.2万'], [99999999, '1亿'],
      [1e8, '1亿'], [5e27, '5000秭'], [3e55, '3000恒河沙']] as const) {
      expect(formatNumber(compactValue(n), zh)).toBe(label);
    }
    expect(formatNumber(compactValue(1e80), zh)).toContain('E80');
    for (const [id, cost] of [[102, 1e21], [46, 5e27], [132, 5e31]] as const) {
      expect(renderMessage(`projects.${id}.priceTag`, {}, zh)).toContain(formatNumber(compactValue(cost), zh));
    }
  });

  it('validates the English source and a partial catalog', () => {
    expect(validateCatalog(ENGLISH)).toEqual([]);
    expect(validateCatalog(french)).toEqual([]);
    expect(renderMessage('sections.projects', {}, french)).toBe('Projets');
    expect(renderMessage('sections.production', {}, french)).toBe('Production');
  });
  it('allows reordering named values and resolves nested messages at display time', () => {
    const summary = tournamentSummaryText('1. RANDOM: 1500 | 2. A100: 900');
    expect(renderText(summary)).toBe('1. RANDOM: 1500 | 2. A100: 900');
    expect(renderText(summary, french)).toBe('ALÉATOIRE : 1500 (n° 1) | A100 : 900 (n° 2)');
    expect(renderText(strategyText('RANDOM'), french)).toBe('ALÉATOIRE');
    expect(renderText(choiceText('swerve'), french)).toBe('dévier');
    expect(renderText(strategyText('custom legacy label'), french)).toBe('custom legacy label');
  });
  it('uses the selected language plural rules and English rules for fallback text', () => {
    expect(renderMessage('time.hours', { count: 1 }, french)).toBe('1 heure ');
    expect(renderMessage('time.hours', { count: 3 }, french)).toBe('3 heures ');
    const fallback = { ...french, locale: 'zh-Hans', numberLocale: 'zh-CN', messages: {} };
    expect(renderMessage('time.hours', { count: 1 }, fallback)).toBe('1 hour ');
    expect(renderMessage('time.hours', { count: 2 }, fallback)).toBe('2 hours ');
  });
  it('selects plurals from the raw share count and formats the displayed quantity', () => {
    expect(renderMessage('investmentPanel.shares', { count: numberValue(1) })).toBe('1 share');
    expect(renderMessage('investmentPanel.shares', { count: numberValue(12500) })).toBe('12,500 shares');
    expect(renderMessage('time.hours', { count: numberValue(0) }, french)).toBe('0 heure ');
  });
  it('treats markup as plain text and does not recursively expand parameter strings', () => {
    expect(renderMessage('save.invalidField', { field: '<script>{count}</script>' })).toBe('Invalid <script>{count}</script>.');
  });
  it.each([
    { ...french, messages: { bogus: 'unknown' } },
    { ...french, messages: { 'sections.projects': '' } },
    { ...french, messages: { 'time.hours': '{amount} heures' } },
    { ...french, messages: { 'time.hours': { one: '{count} heure' } } },
    { ...french, messages: { 'time.hours': { other: '{count} heures', invalid: '{count} heures' } } },
    { ...french, messages: { 'sections.projects': { other: 'Projets' } } },
    { ...french, direction: 'sideways' },
    { ...french, locale: '../fr' },
  ])('rejects an invalid catalog %#', catalog => { expect(validateCatalog(catalog).length).toBeGreaterThan(0); });
  it('matches regional browser preferences without mixing Simplified and Traditional Chinese', () => {
    expect(matchLocale(['zh-CN'], ['en', 'zh-Hans', 'zh-Hant'])).toBe('zh-Hans');
    expect(matchLocale(['zh-TW'], ['en', 'zh-Hans', 'zh-Hant'])).toBe('zh-Hant');
    expect(matchLocale(['zh-TW', 'en-US'], ['en', 'zh-Hans'])).toBe('en');
    expect(matchLocale(['invalid_tag', 'fr-CA'], ['en', 'fr'])).toBe('fr');
    expect(matchLocale(['en-US'], ['en', 'en-XA'])).toBe('en');
  });
  it('preserves the exact English number notation', () => {
    for (const n of [0, 1.25, -1.25, 9999, 1e6, 1e12, 3e54, Infinity, NaN]) {
      const finite = Number.isFinite(n) ? n : 0;
      expect(formatNumber(numberValue(n))).toBe(formatWithCommas(finite));
      expect(formatNumber(numberValue(n, 2))).toBe(formatWithCommas(finite, 2));
      expect(formatNumber(compactValue(n))).toBe(spellf(finite));
    }
  });
  it('groups only the integer after rounding, including negative values and trailing zeros', () => {
    expect(formatWithCommas(999.999, 2)).toBe('1,000.00');
    expect(formatWithCommas(-999.5)).toBe('-1,000');
    expect(formatWithCommas(-1_234_567.125, 4)).toBe('-1,234,567.1250');
    expect(formatWithCommas(-1e20)).toBe('-100,000,000,000,000,000,000');
    expect(formatWithCommas(1e21, 3)).toBe('1e+21');
    expect(formatWithCommas(Number.MAX_VALUE)).toBe(Number.MAX_VALUE.toString());
    expect(formatWithCommas(-0.001, 2)).toBe('-0.00');
  });
  it('carries rounded thousands into the next named unit and eventually scientific notation', () => {
    expect(spellf(999_949)).toBe('999.9 thousand');
    expect(spellf(999_950)).toBe('1.0 million');
    expect(spellf(-999_999_990)).toBe('-1.0 billion');
    for (let exponent = 6; exponent <= 66; exponent += 3) {
      for (const sign of [-1, 1]) {
        const full = sign * 10 ** exponent;
        expect(spellf(full * .99999)).toBe(spellf(full));
      }
    }
    expect(spellf(9.9999e65)).toBe('1.000e+66');
  });
  it('formats non-English numbers without changing their values or expanding late-game values', () => {
    const n = numberValue(1234.5, 1);
    expect(formatNumber(n, french)).toBe(new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1 }).format(1234.5));
    expect(n.number).toBe(1234.5);
    expect(formatNumber(compactValue(3e54), french).length).toBeLessThan(20);
  });
});

describe('gameplay and save boundary', () => {
  it('resolves project prices and supply logs in the active language without editing a save', () => {
    const state = makeInitialState();
    Object.assign(state, { wireSupply: 1001, standardOps: 5000, operations: 5000 });
    const price = (id: number) => {
      const tag = PROJECT_BY_ID.get(id)!.priceTag;
      return typeof tag === 'function' ? tag(state) : tag;
    };
    const chip = price(51);
    const threnody = price(133);
    PROJECT_BY_ID.get(7)!.effect(state);
    const line = state.readouts[0];
    const saved = serializeSave(state, 123);
    for (const locale of [french, ENGLISH, french]) {
      const format = new Intl.NumberFormat(locale.numberLocale).format;
      expect(renderText(chip, locale)).toBe(`(${format(10000)} ops)`);
      expect(renderText(threnody, locale)).toBe(`(${format(50000)} creat, ${format(20000)} yomi)`);
      expect(renderText(line, locale)).toContain(format(1501.5));
      expect(serializeSave(state, 123)).toBe(saved);
    }
  });
  it('preserves duration wording, including milestone whitespace', () => {
    for (const ms of [0, 500, 1000, 60000, 65000, 1800000]) expect(renderText(autonomousDurationText(ms))).toBe(autonomousDuration(ms));
    const state = makeInitialState();
    Object.assign(state, { milestoneFlag: 1, clips: 500, ticks: 366100 });
    tickMilestoneChecks(state);
    expect(state.readouts.map(line => renderText(line))).toContain('500 clips created in 1 hour 1 minute 1 second');
  });
  it('keeps saves byte-for-byte unchanged when the same state is rendered in another language', () => {
    const state = makeInitialState();
    const saved = serializeSave(state, 123);
    for (const line of state.readouts) renderText(line, french);
    expect(serializeSave(state, 123)).toBe(saved);
    expect(JSON.parse(saved).version).toBe(1);
    expect(JSON.parse(saved).state).not.toHaveProperty('readouts');
    expect(JSON.parse(saved).state).not.toHaveProperty('locale');
  });
  it('ignores imported transient readouts, including untrusted message objects', () => {
    const save = JSON.parse(serializeSave(makeInitialState(), 123));
    save.state.readouts = [{ key: 'invalid', values: { bad: {} } }];
    const loaded = parseSave(JSON.stringify(save));
    expect(loaded.state.readouts).toEqual(makeInitialState().readouts);
  });
  it('keeps strategy IDs and payouts independent of translated log rendering', () => {
    const state = makeInitialState();
    Object.assign(state, { strategyEngineFlag: 1, strategies: [...STRATEGIES], operations: 10000, standardOps: 10000 });
    expect(runTourney(state, 'RANDOM')).toBe(true);
    const earned = state.currentTournament!.pendingYomi;
    state.currentTournament!.ticksRemaining = 1;
    tickTournament(state);
    const saved = serializeSave(state, 123);
    expect(state.readouts.map(line => renderText(line, french)).join('\n')).toContain('ALÉATOIRE');
    expect(state.yomi).toBe(earned);
    expect(state.selectedStrategy).toBe('RANDOM');
    expect(serializeSave(state, 123)).toBe(saved);
    expect(parseSave(saved).state.currentTournament!.stratH).toBe('RANDOM');
  });
  it('retains English Error diagnostics while exposing a translatable import error', () => {
    try { importSave('broken!'); throw new Error('Expected an invalid-save error'); }
    catch (error) {
      expect(error).toBeInstanceOf(SaveFormatError);
      expect(renderText((error as SaveFormatError).localized)).toBe((error as Error).message);
    }
  });
});
