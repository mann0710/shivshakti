// Suggested quantities from the company's own finished sheets, scaled to this event, with the reason shown.
import type { KitchenItem, Meal, ReqLine, ReqSheet } from '../../types/kitchen';
import { guestsOf } from '../../types/kitchen';

export interface Basis { sheet: string; date: string | null; guests: number; used: number; per: number; note?: string }
export interface Suggestion { qty: number; raw: number; per: number; unitLabel: string; basis: Basis[] }

export const MIN_SHEETS = 3;   // fewer finished sheets than this: no suggestions yet
const LOOK_BACK = 6;           // newest sheets used for one suggestion

// What was really used: the sheet's number corrected by "left over" or "ran short".
export const usedOf = (l: ReqLine) => {
  const q = Number(l.qty) || 0;
  const o = Number(l.outcome_qty) || 0;
  return l.outcome === 'left' ? Math.max(0, q - o) : l.outcome === 'short' ? q + o : q;
};

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// How one sheet scales an item: per 100 guests, per meal, or per event.
const scaleOf = (item: KitchenItem, meals: Meal[]) =>
  item.grows_with === 'guests' || item.grows_with === 'dishes' ? guestsOf(meals) / 100
    : item.grows_with === 'meal' ? Math.max(1, meals.length)
      : 1;

export const unitLabelOf = (item: KitchenItem) =>
  item.grows_with === 'guests' || item.grows_with === 'dishes' ? 'per 100 guests' : item.grows_with === 'meal' ? 'per meal' : 'per event';

// Rounds up to the pack the item is bought in (13.4 L oil in 15 L tins → 15 L).
export const roundToPack = (qty: number, pack: number | null) =>
  pack && pack > 0 ? Math.ceil(qty / pack - 1e-9) * pack : Math.round(qty * 100) / 100;

export interface History { sheet: ReqSheet; lines: Map<string, ReqLine> }

// Finished sheets newest first, same event type preferred when there are enough of them.
export function pickHistory(all: History[], eventType: string): History[] {
  const done = all.filter(h => h.sheet.status !== 'draft' || h.sheet.is_history)
    .sort((a, b) => (b.sheet.event_date ?? '').localeCompare(a.sheet.event_date ?? ''));
  const same = done.filter(h => eventType && h.sheet.event_type === eventType);
  return (same.length >= MIN_SHEETS ? same : done).slice(0, LOOK_BACK);
}

// One item's suggestion for this event, or null when the history has too little of it.
export function suggest(item: KitchenItem, meals: Meal[], history: History[], rounding: boolean): Suggestion | null {
  const basis: Basis[] = [];
  history.forEach(h => {
    const l = h.lines.get(item.id);
    // A line written in another unit (g against kg) would skew the median.
    if (!l || l.qty == null || (l.unit && l.unit !== item.unit)) return;
    const scale = scaleOf(item, h.sheet.meals);
    if (!scale) return;
    const used = usedOf(l);
    basis.push({
      sheet: h.sheet.title || h.sheet.event_type, date: h.sheet.event_date, guests: guestsOf(h.sheet.meals), used, per: used / scale,
      note: l.outcome === 'left' ? 'left over' : l.outcome === 'short' ? 'ran short' : undefined,
    });
  });
  if (basis.length < MIN_SHEETS) return null;
  const per = median(basis.map(b => b.per));
  const raw = per * scaleOf(item, meals);
  return { qty: rounding ? roundToPack(raw, item.pack_size) : Math.round(raw * 100) / 100, raw, per, unitLabel: unitLabelOf(item), basis };
}
