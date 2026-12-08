// Plain maths for a requirement sheet: amounts, cost per plate, the day's totals and number checks.
import type { Booking } from '../../types';
import type { KitchenItem, Meal, ReqLine, ReqSheet } from '../../types/kitchen';
import { guestsOf } from '../../types/kitchen';

export const lineAmount = (l: Pick<ReqLine, 'qty' | 'price'>) => (Number(l.qty) || 0) * (Number(l.price) || 0);

// What the company pays: lines it buys itself, with a price.
export function sheetCost(lines: ReqLine[]) {
  const ours = lines.filter(l => l.who === 'we' && Number(l.qty) > 0);
  return { total: ours.reduce((s, l) => s + lineAmount(l), 0), noPrice: ours.filter(l => !(Number(l.price) > 0)).length };
}

export const perPlate = (total: number, meals: Meal[]) => {
  const g = guestsOf(meals);
  return g ? Math.round(total / g) : 0;
};

export const filled = (lines: ReqLine[]) => lines.filter(l => Number(l.qty) > 0).length;

// A typed number far from the suggestion: 10× off is usually a slip of a zero.
export const looksWrong = (qty: number, suggested: number | undefined) =>
  !!suggested && qty > 0 && (qty >= suggested * 5 || qty <= suggested / 5);

// Meals a new sheet starts with: one per day of the booking, all with its guests.
export function mealsFor(b: Pick<Booking, 'event_date' | 'end_date' | 'guest_count'>): Meal[] {
  const days: string[] = [];
  const end = b.end_date && b.end_date > b.event_date ? b.end_date : b.event_date;
  for (let d = new Date(`${b.event_date}T00:00:00Z`); d.toISOString().slice(0, 10) <= end && days.length < 14; d.setUTCDate(d.getUTCDate() + 1)) {
    days.push(d.toISOString().slice(0, 10));
  }
  return days.map((date, i) => ({ label: days.length > 1 ? `Day ${i + 1}` : 'Meal', guests: Number(b.guest_count) || 0, date }));
}

// Guests on the booking moved since the sheet was made final.
export const guestsMoved = (sheet: ReqSheet, booking?: Pick<Booking, 'guest_count'>) =>
  sheet.status === 'final' && !!booking && sheet.guests_at_final != null && Number(booking.guest_count) !== sheet.guests_at_final;

// Every meal moved by the same share as the booking's guests (450 → 480 lifts lunch 450 and dinner 600 alike).
export const rescaleMeals = (meals: Meal[], from: number, to: number): Meal[] =>
  meals.map(m => ({ ...m, guests: from ? Math.round((m.guests * to) / from) : to }));

export interface DayRow { item: KitchenItem; bySheet: Record<string, number>; total: number; packs: string }

// One list for a day: what we buy, added up across that day's sheets.
export function dayTotals(sheets: ReqSheet[], lines: ReqLine[], items: KitchenItem[]): DayRow[] {
  const ids = new Set(sheets.map(s => s.id));
  const rows = new Map<string, DayRow>();
  lines.filter(l => ids.has(l.sheet_id) && l.who === 'we' && Number(l.qty) > 0).forEach(l => {
    const item = items.find(i => i.id === l.item_id);
    if (!item) return;
    const r = rows.get(item.id) ?? { item, bySheet: {}, total: 0, packs: '' };
    r.bySheet[l.sheet_id] = (r.bySheet[l.sheet_id] ?? 0) + Number(l.qty);
    r.total += Number(l.qty);
    rows.set(item.id, r);
  });
  return Array.from(rows.values()).map(r => {
    const p = Number(r.item.pack_size);
    return { ...r, total: Math.round(r.total * 100) / 100, packs: p > 0 ? `${Math.ceil(r.total / p - 1e-9)} × ${r.item.pack_label || `${p} ${r.item.unit}`}` : '' };
  }).sort((a, b) => a.item.sort - b.item.sort);
}

// Items worth asking about after the event: the costliest first, typed ones before suggested ones.
export function afterEventPicks(lines: ReqLine[], limit = 25) {
  return lines.filter(l => Number(l.qty) > 0).sort((a, b) => lineAmount(b) - lineAmount(a) || Number(b.typed) - Number(a.typed)).slice(0, limit);
}
