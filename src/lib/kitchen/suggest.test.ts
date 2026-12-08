import { History, pickHistory, roundToPack, suggest, usedOf } from './suggest';
import type { KitchenItem, ReqLine, ReqSheet } from '../../types/kitchen';

const item = (p: Partial<KitchenItem> = {}): KitchenItem => ({
  id: 'turmeric', section_id: 's', name_gu: 'હળદર', name_en: 'Turmeric', unit: 'kg', pack_size: 0.5, pack_label: '500 g',
  price: 280, supplier_id: null, grows_with: 'guests', usually: 'we', sort: 0, active: true, ...p,
});
const sheet = (id: string, date: string, guests: number, p: Partial<ReqSheet> = {}): ReqSheet => ({
  id, booking_id: null, title: id, event_type: 'Wedding', event_date: date, meals: [{ label: 'Lunch', guests }], goods_at: '',
  status: 'done', is_history: false, guests_at_final: null, final_at: null, updated_at: '', ...p,
});
const line = (qty: number, p: Partial<ReqLine> = {}): ReqLine => ({
  id: 'l', sheet_id: 's', item_id: 'turmeric', qty, unit: 'kg', price: null, who: 'we', typed: true, outcome: null, outcome_qty: null, ...p,
});
const h = (s: ReqSheet, l?: ReqLine): History => ({ sheet: s, lines: new Map(l ? [['turmeric', l]] : []) });

describe('suggested quantities', () => {
  const past = [h(sheet('a', '2026-11-01', 700), line(2.1)), h(sheet('b', '2026-11-10', 520), line(1.5)), h(sheet('c', '2026-11-20', 400), line(1.2))];

  it('scales the median per 100 guests and rounds up to the pack', () => {
    const s = suggest(item(), [{ label: 'Lunch', guests: 450 }], past, true)!;
    expect(s.per).toBeCloseTo(0.3, 2);
    expect(s.qty).toBe(1.5);
    expect(s.basis).toHaveLength(3);
  });

  it('counts left over and ran short as what was really used', () => {
    expect(usedOf(line(10, { outcome: 'left', outcome_qty: 2 }))).toBe(8);
    expect(usedOf(line(10, { outcome: 'short', outcome_qty: 3 }))).toBe(13);
  });

  it('gives nothing until there are enough finished sheets with the item', () => {
    expect(suggest(item(), [{ label: 'Lunch', guests: 450 }], past.slice(0, 1).concat(h(sheet('d', '2026-11-25', 300)), h(sheet('e', '2026-11-26', 300))), true)).toBeNull();
  });

  it('waits for three sheets even when the company has fewer', () => {
    expect(suggest(item(), [{ label: 'Lunch', guests: 450 }], past.slice(0, 2), true)).toBeNull();
  });

  it('leaves out lines written in another unit', () => {
    const grams = [...past.slice(0, 2), h(sheet('g', '2026-11-30', 400), line(1200, { unit: 'g' }))];
    expect(suggest(item(), [{ label: 'Lunch', guests: 450 }], grams, true)).toBeNull();
  });

  it('prefers the same kind of event and skips drafts', () => {
    const mixed = [...past, h(sheet('x', '2026-12-01', 100, { event_type: 'Vastu' }), line(9)), h(sheet('y', '2026-12-02', 100, { status: 'draft' }), line(9))];
    expect(pickHistory(mixed, 'Wedding').map(x => x.sheet.id)).toEqual(['c', 'b', 'a']);
  });

  it('keeps per-event items at the usual count', () => {
    const tent = item({ id: 'turmeric', grows_with: 'event', pack_size: null });
    expect(suggest(tent, [{ label: 'Dinner', guests: 900 }], past, true)!.qty).toBe(1.5);
  });

  it('rounds to the pack size', () => {
    expect(roundToPack(13.4, 15)).toBe(15);
    expect(roundToPack(1.234, null)).toBe(1.23);
  });
});
