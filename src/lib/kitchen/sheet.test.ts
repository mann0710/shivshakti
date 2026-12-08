import { dayTotals, guestsMoved, looksWrong, mealsFor, perPlate, rescaleMeals, sheetCost } from './sheet';
import type { KitchenItem, ReqLine, ReqSheet } from '../../types/kitchen';

const line = (p: Partial<ReqLine>): ReqLine => ({ id: 'l', sheet_id: 'a', item_id: 'oil', qty: 1, unit: 'L', price: null, who: 'we', typed: true, outcome: null, outcome_qty: null, ...p });
const oil = { id: 'oil', unit: 'L', pack_size: 15, pack_label: '15 L tin', sort: 1 } as KitchenItem;
const sheet = (p: Partial<ReqSheet>) => ({ id: 'a', status: 'final', guests_at_final: 450, meals: [], ...p }) as ReqSheet;

describe('requirement sheet maths', () => {
  it('costs only what we buy and counts lines without a price', () => {
    const c = sheetCost([line({ qty: 45, price: 160 }), line({ qty: 2, who: 'customer', price: 100 }), line({ qty: 3 })]);
    expect(c).toEqual({ total: 7200, noPrice: 1 });
    expect(perPlate(7200, [{ label: 'Lunch', guests: 450 }])).toBe(16);
  });

  it('adds up a day across events and works out packs', () => {
    const rows = dayTotals([sheet({ id: 'a' }), sheet({ id: 'b' })], [line({ qty: 45 }), line({ sheet_id: 'b', qty: 12 }), line({ sheet_id: 'b', qty: 9, who: 'customer' })], [oil]);
    expect(rows[0].total).toBe(57);
    expect(rows[0].bySheet).toEqual({ a: 45, b: 12 });
    expect(rows[0].packs).toBe('4 × 15 L tin');
  });

  it('flags a number ten times the suggestion', () => {
    expect(looksWrong(450, 45)).toBe(true);
    expect(looksWrong(50, 45)).toBe(false);
    expect(looksWrong(50, undefined)).toBe(false);
  });

  it('starts a meal per booking day and rescales meals by share', () => {
    expect(mealsFor({ event_date: '2026-12-16', end_date: '2026-12-18', guest_count: 120 }).map(m => m.date)).toEqual(['2026-12-16', '2026-12-17', '2026-12-18']);
    expect(rescaleMeals([{ label: 'L', guests: 450 }, { label: 'D', guests: 600 }], 450, 480).map(m => m.guests)).toEqual([480, 640]);
  });

  it('notices guests moving after the sheet is final', () => {
    expect(guestsMoved(sheet({}), { guest_count: 480 })).toBe(true);
    expect(guestsMoved(sheet({ status: 'draft' }), { guest_count: 480 })).toBe(false);
  });
});
