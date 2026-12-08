import { leadStats } from './leads';

const b = (source: string, status: string, created = '2026-11-05T10:00:00Z', lost = '') => ({ created_at: created, status, lead_source: source, lost_reason: lost }) as any;

it('counts enquiries, bookings and lost reasons by source within the dates', () => {
  const rows = leadStats([b('Referral', 'confirmed'), b('Referral', 'cancelled', undefined, 'Price too high'), b('', 'inquiry'), b('Referral', 'confirmed', '2025-01-01T00:00:00Z')], '2026-04-01', '2027-03-31');
  expect(rows[0]).toEqual({ source: 'Referral', enquiries: 2, booked: 1, rate: 50, lost: { 'Price too high': 1 } });
  expect(rows[1].source).toBe('Not noted');
});
