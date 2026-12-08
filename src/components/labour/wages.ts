import type { Worker, WorkerRole, WorkerShift } from '../../types/kitchen';
import { inr } from '../../lib/money';

export const ROLES: { id: WorkerRole; label: string; many: string }[] = [
  { id: 'head_cook', label: 'Head cook', many: 'Head cooks' },
  { id: 'cook', label: 'Cook', many: 'Cooks' },
  { id: 'helper', label: 'Helper', many: 'Helpers' },
  { id: 'waiter', label: 'Waiter', many: 'Waiters' },
  { id: 'other', label: 'Other', many: 'Others' },
];
export const roleLabel = (r: WorkerRole) => ROLES.find(x => x.id === r)?.label ?? 'Other';

// Regular staff are on monthly pay, so their event shifts start at 0 instead of the monthly figure.
export const shiftRate = (w: Worker) => (w.kind === 'regular' ? 0 : Number(w.rate) || 0);
export const rateText = (w: Worker) => `${inr(w.rate)} / ${w.kind === 'regular' ? 'month' : 'day'}`;

export const shiftAmount = (s: Pick<WorkerShift, 'days' | 'rate'>) => (Number(s.days) || 0) * (Number(s.rate) || 0);
export const sumShifts = (shifts: Pick<WorkerShift, 'days' | 'rate'>[]) => shifts.reduce((t, s) => t + shiftAmount(s), 0);

export const eventWageTotal = (shifts: WorkerShift[], bookingId: string) => sumShifts(shifts.filter(s => s.booking_id === bookingId));

// How many of each role are on one event.
export const roleCounts = (shifts: WorkerShift[], workers: Map<string, Worker>) =>
  shifts.reduce<Partial<Record<WorkerRole, number>>>((m, s) => {
    const r = workers.get(s.worker_id)?.role ?? 'other';
    m[r] = (m[r] ?? 0) + 1;
    return m;
  }, {});

// Unpaid shifts per worker with their total, biggest debt first; ₹0 shifts (regular staff) owe nothing.
export const unpaidByWorker = (shifts: WorkerShift[]) => {
  const map = new Map<string, WorkerShift[]>();
  shifts.filter(s => !s.paid_on && shiftAmount(s) > 0).forEach(s => map.set(s.worker_id, [...(map.get(s.worker_id) ?? []), s]));
  return Array.from(map, ([workerId, list]) => ({ workerId, shifts: list, total: sumShifts(list) })).sort((a, b) => b.total - a.total);
};

// Other events the worker is on for that date.
export const busyElsewhere = (shifts: WorkerShift[], workerId: string, date: string, bookingId: string) =>
  shifts.filter(s => s.worker_id === workerId && s.work_date === date && s.booking_id !== bookingId);
