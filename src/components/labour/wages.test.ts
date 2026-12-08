import type { Worker, WorkerShift } from '../../types/kitchen';
import { busyElsewhere, eventWageTotal, roleCounts, shiftRate, unpaidByWorker } from './wages';

const sh = (id: string, worker_id: string, booking_id: string, p: Partial<WorkerShift> = {}): WorkerShift =>
  ({ id, worker_id, booking_id, work_date: '2026-12-12', days: 1, rate: 600, paid_on: null, paid_mode: '', ...p });
const wk = (id: string, p: Partial<Worker> = {}): Worker => ({ id, name: id, mobile: null, role: 'helper', kind: 'event', rate: 600, active: true, ...p });

const shifts = [
  sh('1', 'suresh', 'patel', { days: 2, rate: 1200 }),
  sh('2', 'laxmi', 'patel'),
  sh('3', 'suresh', 'shah', { rate: 1200 }),
  sh('4', 'vijay', 'patel', { rate: 500, paid_on: '2026-12-07', paid_mode: 'cash' }),
  sh('5', 'ramesh', 'patel', { rate: 0 }),
];

describe('wages', () => {
  it('totals an event, paid or not', () => {
    expect(eventWageTotal(shifts, 'patel')).toBe(2400 + 600 + 500 + 0);
  });

  it('groups unpaid shifts per worker, biggest first', () => {
    expect(unpaidByWorker(shifts).map(w => [w.workerId, w.total])).toEqual([['suresh', 3600], ['laxmi', 600]]);
  });

  it('counts roles and spots a worker on two events that day', () => {
    const workers = new Map([['suresh', wk('suresh', { role: 'cook' })], ['laxmi', wk('laxmi')], ['vijay', wk('vijay', { role: 'waiter' })], ['ramesh', wk('ramesh', { role: 'head_cook', kind: 'regular' })]]);
    expect(roleCounts(shifts.filter(s => s.booking_id === 'patel'), workers)).toEqual({ cook: 1, helper: 1, waiter: 1, head_cook: 1 });
    expect(busyElsewhere(shifts, 'suresh', '2026-12-12', 'patel').map(s => s.booking_id)).toEqual(['shah']);
  });

  it('starts regular staff at 0 per event, since their rate is monthly', () => {
    expect(shiftRate(wk('r', { kind: 'regular', rate: 28000 }))).toBe(0);
    expect(shiftRate(wk('e', { rate: 1200 }))).toBe(1200);
  });
});
