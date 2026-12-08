import type { Booking } from '../../types';
import type { EquipmentMove } from '../../types/kitchen';
import { awaitingReturn, draw, missing, outNow, rentCost, sameDayMoves, stockFor } from './stock';

const mv = (booking_id: string, p: Partial<EquipmentMove>): EquipmentMove =>
  ({ id: booking_id, equipment_id: 'big', booking_id, needed: 0, sent: 0, returned: 0, rented: 0, notes: '', ...p });
const bk = (id: string, event_date: string, end_date?: string) => ({ id, event_date, end_date, status: 'confirmed' } as Booking);

describe('vessel stock', () => {
  it('own 14, Patel needs 12 and Shah 4 the same day: rent 2, a clash', () => {
    const shah = mv('shah', { needed: 4 });
    expect(stockFor({ owned: 14 }, { needed: 12, rented: 0 }, [shah])).toEqual({ othersDraw: 4, available: 10, shortfall: 2, clash: true });
    expect(stockFor({ owned: 14 }, { needed: 12, rented: 2 }, [shah]).shortfall).toBe(0);
  });

  it('short without another event is not a clash', () => {
    expect(stockFor({ owned: 0 }, { needed: 1, rented: 0 }, [])).toMatchObject({ shortfall: 1, clash: false });
  });

  it('rented and returned pieces do not hold our stock', () => {
    expect(draw(mv('a', { needed: 16, sent: 16, rented: 2 }))).toBe(14);
    expect(draw(mv('a', { needed: 16, sent: 16, rented: 2, returned: 14 }))).toBe(0);
    expect(missing(mv('a', { sent: 600, returned: 597 }))).toBe(3);
    expect(outNow([mv('a', { sent: 8 }), mv('b', { sent: 5, returned: 5 })])).toBe(8);
    expect(awaitingReturn(mv('a', { needed: 2, rented: 2 }))).toBe(true);
    expect(awaitingReturn(mv('a', { needed: 2, sent: 2, returned: 2 }))).toBe(false);
  });

  it('rent is pieces × rate × days', () => {
    expect(rentCost([mv('a', { rented: 2 })], new Map([['big', { rent_rate: 150 }]]), 2)).toBe(600);
  });

  it('counts only other bookings whose dates overlap', () => {
    const bookings = [bk('patel', '2026-12-12'), bk('shah', '2026-12-11', '2026-12-12'), bk('mehta', '2026-12-06')];
    const moves = [mv('patel', {}), mv('shah', {}), mv('mehta', {})];
    expect(sameDayMoves(moves, bookings, bookings[0]).map(m => m.booking_id)).toEqual(['shah']);
  });
});
