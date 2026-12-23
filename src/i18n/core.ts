import english from './locales/en.json' with { type: 'json' };
import { formatWithCommas, spellf } from '../game/format';
import type { LocalizedText, MessageKey, MessageValue, MessageValues, NumberValue } from './message';

export type Translation = string | Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
export interface LocaleCatalog {
  locale: string;
  name: string;
  direction: 'ltr' | 'rtl';
  numberLocale: string;
  messages: Partial<Record<MessageKey, Translation>>;
}

export const ENGLISH: LocaleCatalog = english as LocaleCatalog;

/** Prefer an exact tag, then a matching language and script (zh-CN -> zh-Hans). */
export function matchLocale(preferences: readonly string[], available: readonly string[]): string {
  for (const preference of preferences) {
    try {
      const locale = new Intl.Locale(preference);
      const exact = available.find(tag => new Intl.Locale(tag).toString() === locale.toString());
      if (exact) return exact;
      const likely = locale.maximize();
      const matches = available.filter(tag => {
        const candidate = new Intl.Locale(tag).maximize();
        return candidate.language === likely.language && candidate.script === likely.script;
      });
      // Pseudo languages must be explicitly selected, never auto-detected for en-US.
      const match = matches.find(tag => tag === locale.language) ?? matches.find(tag => tag !== 'en-XA');
      if (match) return match;
    } catch { /* Ignore invalid browser preferences. */ }
  }
  return 'en';
}
const plurals = new Map<string, Intl.PluralRules>();
const placeholder = /\{([A-Za-z][A-Za-z0-9_]*)\}/g;

// Bind a format once. Repeated readings only look up the active locale.
function numberFormat(options: Intl.NumberFormatOptions) {
  const formats = new Map<string, Intl.NumberFormat>();
  return (n: number, locale: string) => {
    let format = formats.get(locale);
    if (!format) {
      format = new Intl.NumberFormat(locale, options);
      formats.set(locale, format);
    }
    return format.format(n);
  };
}

const grouped = numberFormat({});
const decimal = new Map<number, ReturnType<typeof numberFormat>>();
const compact = numberFormat({ notation: 'compact', maximumFractionDigits: 1 });
const largeCompact = numberFormat({ notation: 'scientific', maximumFractionDigits: 3 });

// CLOT-LIU's Simplified Chinese scale groups digits in fours. Native compact
// formatting stops adding units long before the game's later stages.
const chineseUnits = [
  '', '万', '亿', '兆', '京', '垓', '秭', '穰', '沟', '涧', '正', '载',
  '极', '恒河沙', '阿僧祇', '那由他', '不可思议', '无量', '大数',
];
const chineseMantissa = numberFormat({ maximumFractionDigits: 1, useGrouping: false });

function chineseCompact(n: number, locale: string): string {
  const magnitude = Math.abs(n);
  if (magnitude < 1e4) return grouped(Math.round(n), locale);
  let group = Math.floor(Math.log10(magnitude) / 4);
  if (magnitude / 10 ** (4 * group) >= 9999.95) group++;
  if (group >= chineseUnits.length) return largeCompact(n, locale);
  return chineseMantissa(n / 10 ** (4 * group), locale) + chineseUnits[group];
}

export function formatNumber(value: NumberValue, catalog: LocaleCatalog = ENGLISH): string {
  const n = Number.isFinite(value.number) ? value.number : 0;
  const locale = catalog.numberLocale;
  if (value.style === 'grouped') return grouped(n, locale);
  // Preserve the game's existing English notation, rounding and large-number display.
  if (locale === 'en-US') {
    return value.style === 'compact' ? spellf(n) : formatWithCommas(n, value.decimals);
  }
  if (value.style === 'compact') {
    if (catalog.locale === 'zh-Hans') return chineseCompact(n, locale);
    // CLDR compact units are finite. Do not expand late-game values into dozens of digits.
    return Math.abs(n) >= 1e15 ? largeCompact(n, locale) : compact(n, locale);
  }
  let format = decimal.get(value.decimals);
  if (!format) {
    format = numberFormat({ minimumFractionDigits: value.decimals, maximumFractionDigits: value.decimals });
    decimal.set(value.decimals, format);
  }
  return format(value.decimals ? n : Math.floor(n), locale);
}

const percentOptions = { style: 'unit', unit: 'percent', maximumSignificantDigits: 11 } as const;
const percentage = numberFormat(percentOptions);
const nearCompletion = numberFormat({ ...percentOptions, maximumSignificantDigits: 17 });

/** Already a percent. Significant digits preserve leading zeros and small survey gains. */
export function formatExploration(percent: number, catalog: LocaleCatalog = ENGLISH): string {
  if (percent > 99.9999 && percent < 100) return nearCompletion(percent, catalog.numberLocale);
  return percentage(percent, catalog.numberLocale);
}

const scientific = numberFormat({ notation: 'scientific', minimumFractionDigits: 1, maximumFractionDigits: 3 });

export function formatScientific(value: number, catalog: LocaleCatalog = ENGLISH): string {
  return scientific(value, catalog.numberLocale);
}

const shortFormats = {
  1: { compact, scientific: numberFormat({ notation: 'scientific', maximumFractionDigits: 1 }) },
  2: {
    compact: numberFormat({ notation: 'compact', maximumFractionDigits: 2 }),
    scientific: numberFormat({ notation: 'scientific', maximumFractionDigits: 2 }),
  },
};

/** Space-limited columns retain their full values in the accessible cell labels. */
export function formatShort(value: number, catalog: LocaleCatalog = ENGLISH, decimals: 1 | 2 = 2): string {
  const formats = shortFormats[decimals];
  const format = Math.abs(value) >= 1e15 ? formats.scientific : formats.compact;
  return format(value, catalog.numberLocale);
}

function valueText(value: MessageValue, catalog: LocaleCatalog): string {
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return value;
  if ('items' in value) return value.items.map(item => valueText(item, catalog)).join(value.separator);
  return 'number' in value ? formatNumber(value, catalog) : renderText(value, catalog);
}

export function renderMessage(key: MessageKey, values: MessageValues = {}, catalog: LocaleCatalog = ENGLISH): string {
  let translation = catalog.messages[key] ?? ENGLISH.messages[key];
  if (typeof translation !== 'string') {
    const pluralLocale = catalog.messages[key] == null ? ENGLISH.numberLocale : catalog.numberLocale;
    if (!plurals.has(pluralLocale)) plurals.set(pluralLocale, new Intl.PluralRules(pluralLocale));
    const count = typeof values.count === 'number' ? values.count :
      values.count && typeof values.count === 'object' && 'number' in values.count ? values.count.number : 0;
    translation = translation?.[plurals.get(pluralLocale)!.select(count)] ?? translation?.other;
  }
  const text = translation ?? String(key);
  if (!text.includes('{')) return text;
  return text.replace(placeholder, (token, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name) ? valueText(values[name], catalog) : token);
}

/** Plain strings are legacy/custom diagnostics. Catalog messages resolve only at display time. */
export function renderText(text: LocalizedText, catalog: LocaleCatalog = ENGLISH): string {
  return typeof text === 'string' ? text : renderMessage(text.key, text.values, catalog);
}

export function placeholders(text: string): string[] {
  return [...new Set([...text.matchAll(placeholder)].map(match => match[1]))].sort();
}

export function validateCatalog(value: unknown): string[] {
  const errors: string[] = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ['Catalog must be an object.'];
  const catalog = value as Record<string, unknown>;
  for (const field of ['locale', 'name', 'numberLocale']) {
    if (typeof catalog[field] !== 'string' || !catalog[field].trim()) errors.push(`${field}: expected a nonempty string.`);
  }
  if (!['ltr', 'rtl'].includes(String(catalog.direction))) errors.push('direction: expected ltr or rtl.');
  for (const field of ['locale', 'numberLocale']) {
    try {
      const canonical = Intl.getCanonicalLocales(String(catalog[field]))[0];
      if (canonical !== catalog[field]) errors.push(`${field}: use the canonical language tag ${canonical}.`);
    }
    catch { errors.push(`${field}: invalid language tag.`); }
  }
  if (!catalog.messages || typeof catalog.messages !== 'object' || Array.isArray(catalog.messages)) return [...errors, 'messages: expected an object.'];
  for (const [key, translation] of Object.entries(catalog.messages)) {
    if (!Object.prototype.hasOwnProperty.call(english.messages, key)) { errors.push(`${key}: unknown message key.`); continue; }
    const source = ENGLISH.messages[key as MessageKey]!;
    const expected = placeholders(typeof source === 'string' ? source : source.other);
    const forms = typeof translation === 'string' ? { other: translation } : translation;
    if (!forms || typeof forms !== 'object' || Array.isArray(forms) || typeof forms.other !== 'string') {
      errors.push(`${key}: expected text or plural forms with other.`); continue;
    }
    if (typeof translation !== 'string' && !expected.includes('count')) errors.push(`${key}: plural forms require a count placeholder.`);
    for (const [form, text] of Object.entries(forms)) {
      if (!['zero', 'one', 'two', 'few', 'many', 'other'].includes(form)) errors.push(`${key}.${form}: unknown plural form.`);
      if (typeof text !== 'string' || !text.trim()) { errors.push(`${key}.${form}: expected nonempty text.`); continue; }
      if (JSON.stringify(placeholders(text)) !== JSON.stringify(expected)) errors.push(`${key}.${form}: placeholders must be ${expected.join(', ') || '(none)'}.`);
    }
  }
  return errors;
}
