// What can have a Gujarati name, grouped for Settings › Language, and how each entry stands.
import type { DocSettings } from './docs/settings';

export type SourceTab = 'dishes' | 'courses' | 'sweets' | 'other' | 'documents' | 'app';
export const TABS: { id: SourceTab; label: string }[] = [
  { id: 'dishes', label: 'Dishes' }, { id: 'courses', label: 'Courses & categories' }, { id: 'sweets', label: 'Sweets' },
  { id: 'other', label: 'Packages, events, occasions' }, { id: 'documents', label: 'Document text' }, { id: 'app', label: 'App words' },
];

export interface SourceItem { en: string; where?: string }
export interface Entry extends SourceItem { gu: string; auto: boolean; saved: boolean; builtIn: string }
export type Filter = 'all' | 'missing' | 'check' | 'changed';

interface Named { name: string }
export interface SourceData {
  dishes: (Named & { subcategory?: Named | null })[];
  categories: Named[];
  subcategories: (Named & { category?: Named | null })[];
  sweets: (Named & { category?: string | null })[];
  packages: (Named & { category?: string | null })[];
  eventTypes: Named[];
  occasions: Named[];
  docs: DocSettings;
}

// One entry per distinct English text, first place it was seen kept as the hint.
const uniq = (list: SourceItem[]) => {
  const seen = new Map<string, SourceItem>();
  list.forEach(i => { const en = i.en.trim(); if (en && !seen.has(en)) seen.set(en, { ...i, en }); });
  return Array.from(seen.values());
};

export function sourcesFor(tab: SourceTab, d: SourceData, builtIn: Record<string, string>): SourceItem[] {
  switch (tab) {
    case 'dishes': return uniq(d.dishes.map(x => ({ en: x.name, where: x.subcategory?.name })));
    case 'courses': return uniq([...d.categories.map(c => ({ en: c.name, where: 'Category' })), ...d.subcategories.map(s => ({ en: s.name, where: s.category?.name }))]);
    case 'sweets': return uniq([...d.sweets.map(s => ({ en: s.name, where: s.category ?? undefined })), ...d.sweets.filter(s => s.category).map(s => ({ en: s.category!, where: 'Sweets category' }))]);
    case 'other': return uniq([...d.packages.map(p => ({ en: p.name, where: 'Package' })), ...d.packages.filter(p => p.category).map(p => ({ en: p.category!, where: 'Cuisine' })),
      ...d.eventTypes.map(e => ({ en: e.name, where: 'Event type' })), ...d.occasions.map(o => ({ en: o.name, where: 'Occasion' }))]);
    case 'documents': return uniq([
      { en: d.docs.catering_name, where: 'Name on catering documents' }, { en: d.docs.sweets_name, where: 'Name on sweets bills' },
      { en: d.docs.address, where: 'Shop address' }, { en: d.docs.contact_name, where: 'Contact person' },
      ...d.docs.schedule.flatMap(s => [{ en: s.label, where: 'Payment plan' }, { en: s.when, where: 'Payment plan' }]),
      ...d.docs.extras.map(en => ({ en, where: 'Charged extra on request' })), ...d.docs.terms.map(en => ({ en, where: 'Terms on quotes' })),
      ...d.docs.sweets_terms.map(en => ({ en, where: 'Terms on sweets invoices' })), { en: d.docs.bill_footer, where: 'Sweets bill footer' },
    ]);
    case 'app': return Object.keys(builtIn).map(en => ({ en }));
  }
}

export function entriesFor(items: SourceItem[], saved: Map<string, { gu: string; auto: boolean }>, builtIn: Record<string, string>): Entry[] {
  return items.map(i => {
    const row = saved.get(i.en);
    const base = builtIn[i.en] ?? '';
    return { ...i, gu: row?.gu ?? base, auto: !!row?.auto, saved: !!row, builtIn: base };
  });
}

export function filterEntries(list: Entry[], filter: Filter, query: string): Entry[] {
  const q = query.trim().toLowerCase();
  return list.filter(e => (filter === 'all' || (filter === 'missing' && !e.gu) || (filter === 'check' && e.auto) || (filter === 'changed' && e.saved))
    && (!q || e.en.toLowerCase().includes(q) || e.gu.includes(q) || (e.where ?? '').toLowerCase().includes(q)));
}

export const counts = (list: Entry[]) => ({ all: list.length, missing: list.filter(e => !e.gu).length, check: list.filter(e => e.auto).length, changed: list.filter(e => e.saved).length });
