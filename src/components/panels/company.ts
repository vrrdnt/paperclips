import { tr } from '../../i18n';

// The engine invents symbols of one to four letters. Match the first letter
// to a founder and the last to a trade. Preserve this A–Z order so a ticker
// keeps its business on reload, offline and across locales.
const founders = [
  'Alder', 'Beck', 'Calder', 'Darrow', 'Ewell', 'Fenwick', 'Greer',
  'Holt', 'Ives', 'Jarvis', 'Keene', 'Lund', 'Morrow', 'Nash',
  'Orme', 'Pike', 'Quill', 'Reed', 'Sawyer', 'Tate', 'Underwood',
  'Vale', 'Webb', 'Xu', 'Yarrow', 'Zorn',
];
const partners = [
  'Ash', 'Bly', 'Crow', 'Day', 'Ellis', 'Finch', 'Green',
  'Hart', 'Irwin', 'Jones', 'Kent', 'Lane', 'Moss', 'North',
  'Orr', 'Pratt', 'Quick', 'Ray', 'Shaw', 'Truong', 'Upton',
  'Voss', 'Ward', 'Xie', 'Young', 'Zeiss',
];
const towns = [
  'Acreton', 'Bellwater', 'Coalport', 'Drydock', 'Eastbank',
  'Five Locks', 'Greenfell', 'High Bridge', 'Iron Falls', 'Jasper',
  'Knox Ferry', 'Lower Mill', 'Moss End', 'North Cut', 'Old Basin',
  'Port Marrow', 'Quay Hill', 'Red Fork', 'Salt Meadow', 'Twin Ridges',
  'Upper Weir', 'Vale End', 'West Siding', 'Xenia', 'Yew Cross',
  'Zinc Hill',
];
const trades = [
  ['archives', 'paper'], ['bearings', 'gear'], ['cable', 'spool'],
  ['drives', 'gear'], ['electric', 'power'], ['freight', 'freight'],
  ['gauge', 'meter'], ['haulage', 'freight'], ['instruments', 'meter'],
  ['junction', 'power'], ['kraft', 'paper'], ['letterpress', 'paper'],
  ['motors', 'gear'], ['night', 'freight'], ['optics', 'chip'],
  ['punch', 'gear'], ['quartz', 'chip'], ['relays', 'power'],
  ['spring', 'spool'], ['telemetry', 'meter'], ['utilities', 'power'],
  ['vision', 'chip'], ['wire', 'spool'], ['xray', 'meter'],
  ['yard', 'freight'], ['zinc', 'spool'],
] as const;

export type Product = typeof trades[number][1];

export function companyFor(symbol: string) {
  // Older and imported symbols can have punctuation or non-Latin letters.
  // Use the same fallback for them in every language. Keep the simulation's random sequence untouched.
  const letters = symbol.toUpperCase().replace(/[^A-Z]/g, '') || 'A';
  const index = (at: number) => letters.charCodeAt(at) - 65;
  const last = letters.length - 1;
  const founder = founders[index(0)];
  const brand = last < 2 ? founder : tr('company.partners', { founder, partner: partners[index(1)] });
  const [trade, product] = trades[index(last)];
  const town = towns[index(last >= 3 ? 2 : 0)];
  return {
    name: tr(`company.${trade}.name`, { brand }),
    description: tr(`company.${trade}.description`),
    town, product,
  };
}
