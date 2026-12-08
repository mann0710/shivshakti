import { bookingView } from '../../lib/bookingBoard';
import { bookingMenuGroups, BoardActions } from './BookingMenu';

const b = { id: 'b1', customer_id: 'c1', customer: { name: 'Asha', phone: '9876543210' }, event_type: 'Wedding', event_date: '2026-12-20',
  venue: '', guest_count: 200, status: 'confirmed', estimated_cost: 0, created_at: '2026-12-01T10:00:00Z' } as any;
const v = bookingView(b, { quotes: [], invoices: [], payments: [], today: '2026-12-08', value: 0 });
const a = new Proxy({}, { get: () => () => '' }) as BoardActions;
const labels = (money: boolean) => bookingMenuGroups(v, a, false, money).flat().map(i => i.label);
const MONEY = ['Record payment', 'Make quotation', 'Create invoice'];

describe('booking menu money actions', () => {
  it('offers payments, quotes and invoices to people who handle money', () => {
    expect(labels(true)).toEqual(expect.arrayContaining(MONEY));
  });

  it('hides them from kitchen logins but keeps the rest', () => {
    const l = labels(false);
    MONEY.forEach(m => expect(l).not.toContain(m));
    expect(l).toEqual(expect.arrayContaining(['Open event page', 'Edit details', 'Change status']));
  });
});
