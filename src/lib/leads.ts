import type { Booking } from '../types';

export interface LeadRow { source: string; enquiries: number; booked: number; rate: number; lost: Record<string, number> }

// Enquiries made in the dates, by where they came from: how many turned into bookings and why the rest were lost.
export function leadStats(bookings: Pick<Booking, 'created_at' | 'status' | 'lead_source' | 'lost_reason'>[], from: string, to: string): LeadRow[] {
  const rows = new Map<string, LeadRow>();
  bookings.filter(b => b.created_at.slice(0, 10) >= from && b.created_at.slice(0, 10) <= to).forEach(b => {
    const source = b.lead_source || 'Not noted';
    const r = rows.get(source) ?? { source, enquiries: 0, booked: 0, rate: 0, lost: {} };
    r.enquiries += 1;
    if (b.status === 'confirmed' || b.status === 'completed') r.booked += 1;
    if (b.status === 'cancelled' && b.lost_reason) r.lost[b.lost_reason] = (r.lost[b.lost_reason] ?? 0) + 1;
    rows.set(source, r);
  });
  return Array.from(rows.values()).map(r => ({ ...r, rate: Math.round((r.booked / r.enquiries) * 100) })).sort((a, b) => b.enquiries - a.enquiries);
}
