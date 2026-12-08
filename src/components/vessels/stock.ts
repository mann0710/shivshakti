import type { Booking } from '../../types';
import type { Equipment, EquipmentCategory, EquipmentMove } from '../../types/kitchen';
import { overlaps } from '../labour/events';

export const CATEGORIES: { id: EquipmentCategory; label: string }[] = [
  { id: 'vessels', label: 'Vessels' },
  { id: 'dinner', label: 'Dinner set' },
  { id: 'crockery', label: 'Crockery' },
  { id: 'tent', label: 'Tent & decor' },
];

const n = (v: unknown) => Number(v) || 0;

// What an event takes from our own stock: the larger of needed and sent, less what was rented in and what came back.
export const draw = (m: Pick<EquipmentMove, 'needed' | 'sent' | 'rented' | 'returned'>) =>
  Math.max(0, Math.max(n(m.needed), n(m.sent)) - n(m.rented) - n(m.returned));

export const missing = (m: Pick<EquipmentMove, 'sent' | 'returned'>) => Math.max(0, n(m.sent) - n(m.returned));

// A line still waiting for pieces to come back (rented ones included).
export const awaitingReturn = (m: Pick<EquipmentMove, 'needed' | 'sent' | 'returned'>) => n(m.returned) < Math.max(n(m.needed), n(m.sent));

// Own pieces still away at events (sent, not rented, not back).
export const outNow = (moves: EquipmentMove[]) => moves.reduce((t, m) => t + Math.max(0, n(m.sent) - n(m.rented) - n(m.returned)), 0);

// Moves of other bookings whose dates overlap this one.
export const sameDayMoves = (moves: EquipmentMove[], bookings: Booking[], booking: Booking) => {
  const ids = new Set(bookings.filter(b => b.id !== booking.id && b.status !== 'cancelled' && overlaps(b, booking)).map(b => b.id));
  return moves.filter(m => ids.has(m.booking_id));
};

// One item on one event's sheet: what is free, how many to rent, and whether another event is the reason.
export const stockFor = (eq: Pick<Equipment, 'owned'>, move: Pick<EquipmentMove, 'needed' | 'rented'>, others: EquipmentMove[]) => {
  const othersDraw = others.reduce((t, m) => t + draw(m), 0);
  const available = Math.max(0, n(eq.owned) - othersDraw);
  const shortfall = Math.max(0, n(move.needed) - n(move.rented) - available);
  return { othersDraw, available, shortfall, clash: shortfall > 0 && othersDraw > 0 };
};

// Rent for one event: rented pieces × rate per day × days the event runs.
export const rentCost = (moves: EquipmentMove[], equipment: Map<string, Pick<Equipment, 'rent_rate'>>, days: number) =>
  moves.reduce((t, m) => t + n(m.rented) * n(equipment.get(m.equipment_id)?.rent_rate) * Math.max(1, days), 0);

// Every line of one event's sheet with its stock picture; theirs = other same-day events holding that item.
export const sheetLines = (booking: Booking, moves: EquipmentMove[], bookings: Booking[], items: Map<string, Equipment>) => {
  const others = sameDayMoves(moves, bookings, booking);
  return moves.filter(m => m.booking_id === booking.id && items.has(m.equipment_id)).map(move => {
    const item = items.get(move.equipment_id)!;
    const theirs = others.filter(o => o.equipment_id === move.equipment_id && draw(o) > 0);
    return { move, item, theirs, ...stockFor(item, move, theirs) };
  });
};
export type SheetLine = ReturnType<typeof sheetLines>[number];
