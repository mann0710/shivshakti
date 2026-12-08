import type { Booking } from '../../types';
import { differenceInCalendarDays } from 'date-fns';
import { formatDateIST } from '../../lib/ist';

// Shared by Workers and Vessels: which bookings to show and how to name them.
export const lastDay = (b: Pick<Booking, 'event_date' | 'end_date'>) => b.end_date || b.event_date;

export const eventDays = (b: Pick<Booking, 'event_date' | 'end_date'>) =>
  Math.max(1, differenceInCalendarDays(new Date(`${lastDay(b)}T00:00:00`), new Date(`${b.event_date}T00:00:00`)) + 1);

// Multi-day bookings hold workers and vessels on every day in between.
export const overlaps = (a: Pick<Booking, 'event_date' | 'end_date'>, b: Pick<Booking, 'event_date' | 'end_date'>) =>
  a.event_date <= lastDay(b) && b.event_date <= lastDay(a);

export const upcoming = (bookings: Booking[], today: string) =>
  bookings.filter(b => b.status !== 'cancelled' && b.event_date >= today);

export const eventTitle = (b: Booking) => [b.customer?.name, b.event_type].filter(Boolean).join(' · ');

// Name of a booking by id, for shifts and moves that point at one.
export const bookingTitle = (bookings: Map<string, Booking>, id: string | null) => {
  const b = id ? bookings.get(id) : undefined;
  return b ? eventTitle(b) : 'another event';
};

export const eventFacts = (b: Booking) =>
  [formatDateIST(b.event_date, 'dd MMM yyyy'), b.venue, b.guest_count ? `${b.guest_count} guests` : ''].filter(Boolean).join(' · ');
