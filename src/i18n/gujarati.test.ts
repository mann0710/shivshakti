import strings from './strings.en.json';
import { dictionary, tokens } from './gu';
import { loadDictionary, setOverrides, tr, withGu } from './engine';
import { amountInWordsGu } from './numberWords';
import { localizeHtml } from './html';
import { entriesFor, filterEntries, counts, sourcesFor } from '../lib/translationSources';

const raw: Record<string, string | null> = Object.assign({}, ...[
  require('./gu/ui-app.json'), require('./gu/ui-catering-1.json'), require('./gu/ui-catering-2.json'), require('./gu/ui-docs.json'),
  require('./gu/ui-lib-1.json'), require('./gu/ui-lib-2.json'), require('./gu/ui-settings-1.json'), require('./gu/ui-settings-2.json'),
  require('./gu/ui-sweets-1.json'), require('./gu/ui-sweets-2.json'), require('./gu/extra.json'),
]);
const holes = (s: string) => (s.match(/\{\w+\}/g) || []).sort();
// A hole glued to English letters ("event{1}") is a plural ending that Gujarati drops.
const needed = (key: string) => holes(key.replace(/[A-Za-z]\{\w+\}/g, m => m[0]));
// Reviewed: these holes carry English grammar words only (has/have, is/are, it/them, person/people).
const GRAMMAR_HOLES = new Set(['{0} still {1} no price.', '{0} the same as today and {1} not listed', '{0} still waiting for a decision {1} left out.',
  '{0} without a price {1} empty.', '{0} {1} · catering and sweets in one list', '{0} finished event{1} never invoiced: settle {2} in Invoices.',
  'Nothing paid in full lately. {0} finished event{1} never invoiced: settle {2} in Invoices.',
  'Nothing paid in full yet. {0} finished event{1} never invoiced: settle {2} in Invoices.', 'Team list for events · {0} {1}', '{0} home {1}',
  'Added {0} dish{1}{2}', 'Merge {0} item{1}{2}']);

describe('built-in Gujarati', () => {
  it('has an entry (Gujarati or null) for every string in the app', () => {
    expect(Object.keys(strings).filter(k => !(k in raw))).toEqual([]);
  });

  it('keeps every placeholder that is not a plural ending', () => {
    const bad = Object.entries(dictionary).filter(([k, v]) => !GRAMMAR_HOLES.has(k) && needed(k).some(h => !v.includes(h)));
    expect(bad).toEqual([]);
  });

  it('adds no placeholder the English does not have', () => {
    expect(Object.entries(dictionary).filter(([k, v]) => holes(v).some(h => !k.includes(h)))).toEqual([]);
  });

  it('never writes Credit as udhar or khata', () => {
    expect(Object.values(dictionary).filter(v => /ઉધાર/.test(v))).toEqual([]);
  });
});

describe('engine', () => {
  beforeAll(() => loadDictionary(dictionary, tokens));

  it('translates whole sentences and patterns, leaving names alone', () => {
    expect(tr('gu', 'Save')).not.toBe('Save');
    expect(tr('gu', 'Valid till 5 Dec 2026')).toBe('5 ડિસે 2026 સુધી માન્ય'.replace('ડિસે', tokens.Dec));
    expect(tr('gu', 'Rameshbhai Patel')).toBe('Rameshbhai Patel');
    expect(tr('en', 'Save')).toBe('Save');
  });

  it('keeps the spaces around a translated placeholder and splits notes on ·', () => {
    expect(tr('gu', 'Cash · Paid')).toBe(`${tr('gu', 'Cash')} · ${tr('gu', 'Paid')}`);
    expect(tr('gu', '· Paid')).toBe(`· ${tr('gu', 'Paid')}`);
  });

  it('reads joined fragments, lists, "·" parts and labels with amounts', () => {
    const cases = ['Locks QTN-1 at ₹100, marks the booking Confirmed and records ₹50, then shows the receipt to send.',
      'Handed over to Ramesh · ₹200 stays due', 'Sales · Diwali only', 'Pick sweet', 'Use one price on lunch and dinner',
      'Counted ₹5,000 · Short ₹50 · kept ₹1,000', 'Drafts to send · soonest event first · 3', '· 12 sweets · always on the POS', 'Starters · 101 dishes · pick any 2', "14 quotes don't match their booking", '3 past events are still open.', 'Same price whatever they choose: Lunch ₹200 · Dinner ₹250 a plate → total ₹45,000'];
    // Only names, ids and Latin-kept words may stay English.
    cases.forEach(s => expect(tr('gu', s).replace(/Ramesh|QTN|UPI|POS|Starters/g, '')).not.toMatch(/[A-Za-z]{2,}/));
    expect(tr('gu', 'Pick sweet')).toBe(`${tr('gu', 'sweet')} પસંદ કરો`);
    expect(tr('gu', 'Venue: Ramesh')).toBe(`${tr('gu', 'Venue')}: Ramesh`);
    expect(tr('gu', 'Venue')).not.toBe('Venue');
    // A long "·" key holding a typed name beats a short one; a dropped hole never eats text.
    expect(tr('gu', "QTN-1 accepted · Kavit's booking confirmed")).toContain('Kavitનું');
    expect(tr('gu', 'Added 3 dishes · not in Menu Builder: Paneer')).toContain('Paneer');
  });

  it('reads each owner-named course in a "›" path', () => {
    setOverrides({ 'Main Course': 'મુખ્ય ભોજન', 'Punjabi Sabji': 'પંજાબી શાક' });
    const out = tr('gu', 'Main Course › Punjabi Sabji · 101 dishes · pick any 2');
    setOverrides({});
    expect(out).toMatch(/^મુખ્ય ભોજન › પંજાબી શાક · 101 /);
    expect(tr('gu', 'Rameshbhai › Patel')).toBe('Rameshbhai › Patel');
  });

  it('lets searches find a dish by its Gujarati name', () => {
    expect(withGu('Save')).toContain(tr('gu', 'Save'));
    expect(withGu('Rameshbhai')).toBe('Rameshbhai');
  });
});

describe('amount in words', () => {
  it('reads Indian numbers in Gujarati', () => {
    expect(amountInWordsGu(0)).toBe('રૂપિયા શૂન્ય પૂરા');
    expect(amountInWordsGu(200)).toBe('રૂપિયા બસો પૂરા');
    expect(amountInWordsGu(102750)).toBe('રૂપિયા એક લાખ બે હજાર સાતસો પચાસ પૂરા');
    expect(amountInWordsGu(10.5)).toBe('રૂપિયા દસ અને પચાસ પૈસા પૂરા');
  });
});

describe('Gujarati documents', () => {
  const html = `<!DOCTYPE html><html><head><title>Invoice INV-1</title><style>body{font-family:Inter, sans-serif}.x::before{content:"Total"}</style></head>
    <body><h1>Invoice</h1><p>Rameshbhai Patel</p><div data-words="200">Two hundred rupees only</div><p translate="no">Invoice</p></body></html>`;

  it('translates labels, CSS text and amount in words; adds the font; keeps names and the title', async () => {
    const out = await localizeHtml(html, 'gu');
    expect(out).toContain('lang="gu"');
    expect(out).toContain(`<h1>${tr('gu', 'Invoice')}</h1>`);
    expect(out).toContain('Rameshbhai Patel');
    expect(out).toContain('રૂપિયા બસો પૂરા');
    expect(out).toContain(`content: "${tr('gu', 'Total')}"`);
    expect(out).toContain("'Noto Sans Gujarati', sans-serif");
    expect(out).toContain('<title>Invoice INV-1</title>');
    expect(out).toContain('<p translate="no">Invoice</p>');
    expect(await localizeHtml(out, 'gu')).toBe(out);
    expect(await localizeHtml(html, 'en')).toBe(html);
  });

  it('cannot break out of a style element through a CSS label', async () => {
    setOverrides({ Total: 'x"</style><img src=x onerror=alert(1)>' });
    const out = await localizeHtml(html, 'gu');
    setOverrides({});
    expect(out).not.toContain('<img');
    expect(out).toContain(String.raw`content: "x\22 \3c /style\3e `);
  });
});

describe('names list', () => {
  const data = {
    dishes: [{ name: 'Paneer Tikka', subcategory: { name: 'Starters' } }, { name: 'Paneer Tikka' }, { name: 'Dal' }],
    categories: [], subcategories: [], sweets: [], packages: [], eventTypes: [], occasions: [],
    docs: {} as any,
  };

  it('lists each name once and sorts out missing, auto and saved ones', () => {
    const items = sourcesFor('dishes', data, {});
    expect(items).toEqual([{ en: 'Paneer Tikka', where: 'Starters' }, { en: 'Dal', where: undefined }]);
    const list = entriesFor(items, new Map([['Paneer Tikka', { gu: 'પનીર ટિક્કા', auto: true }]]), {});
    expect(counts(list)).toEqual({ all: 2, missing: 1, check: 1, changed: 1 });
    expect(filterEntries(list, 'missing', '').map(e => e.en)).toEqual(['Dal']);
    expect(filterEntries(list, 'all', 'પનીર').map(e => e.en)).toEqual(['Paneer Tikka']);
  });
});
