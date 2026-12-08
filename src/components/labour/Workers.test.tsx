import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Workers from '../../pages/Workers';
import { RoleContext } from '../../hooks/useRole';
import type { Booking } from '../../types';
import type { Worker, WorkerShift } from '../../types/kitchen';

// Modal checks the screen width.
Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }) });
jest.mock('../../lib/supabase', () => ({ supabase: {} }));
jest.mock('../../lib/ist', () => ({ ...jest.requireActual('../../lib/ist'), todayIST: () => '2026-12-08' }));
jest.mock('../../hooks/useCompany', () => ({ useWorkSettings: () => ({ labour: 'both', vessels: 'both' }) }));
jest.mock('../../hooks/useBookings', () => ({ useBookings: () => ({ data: mockBookings }) }));
jest.mock('../../hooks/useKitchen', () => {
  const mut = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), isPending: false });
  const api = (rows: () => unknown[]) => ({ useList: () => ({ data: rows(), isLoading: false }), useSave: mut, usePatch: mut, useRemove: mut });
  return { workersApi: api(() => mockWorkers), shiftsApi: api(() => mockShifts), equipmentApi: api(() => []), movesApi: api(() => []) };
});

const wk = (id: string, role: Worker['role'], kind: Worker['kind'], rate: number): Worker => ({ id, name: id, mobile: null, role, kind, rate, active: true });
const sh = (id: string, worker_id: string, booking_id: string, rate: number): WorkerShift =>
  ({ id, worker_id, booking_id, work_date: '2026-12-12', days: 1, rate, paid_on: null, paid_mode: '' });
const bk = (id: string, name: string, event_type: string) =>
  ({ id, event_type, event_date: '2026-12-12', venue: 'Hall', guest_count: 400, status: 'confirmed', customer: { name } } as Booking);

const mockWorkers = [wk('Ramesh', 'head_cook', 'regular', 28000), wk('Suresh', 'cook', 'event', 1200), wk('Laxmiben', 'helper', 'event', 600)];
const mockShifts = [sh('1', 'Suresh', 'patel', 1200), sh('2', 'Laxmiben', 'patel', 600), sh('3', 'Suresh', 'shah', 1200)];
const mockBookings = [bk('patel', 'Patel', 'Wedding'), bk('shah', 'Shah', 'Engagement')];

const page = (role: 'owner' | 'support' = 'owner') => render(<RoleContext.Provider value={role}><Workers /></RoleContext.Provider>);

describe('Workers page', () => {
  it('lists workers, flags a double booking and groups unpaid wages', () => {
    page();
    expect(screen.getByText('₹28,000 / month')).toBeInTheDocument();
    expect(screen.getAllByText('₹1,200 / day')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Events' }));
    expect(screen.getByText('2 assigned · Cooks 1 · Helpers 1 · wages ₹1,800')).toBeInTheDocument();
    expect(screen.getByText('Suresh is also on Shah · Engagement that day.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Wages' }));
    expect(screen.getByRole('button', { name: 'Pay all ₹2,400' })).toBeInTheDocument();
  });

  it('opens each dialog', () => {
    page();
    fireEvent.click(screen.getByRole('button', { name: '+ Worker' }));
    expect(screen.getByRole('dialog', { name: 'New worker' })).toHaveTextContent('Pay per day (₹)');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    fireEvent.click(screen.getByRole('button', { name: 'Events' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Change workers' })[0]);
    const assign = screen.getByRole('dialog', { name: 'Workers · Patel · Wedding' });
    expect(assign).toHaveTextContent('Also on Shah · Engagement');
    expect(screen.getByLabelText(/Rate for Suresh/)).toHaveValue(1200);
    expect(screen.queryByLabelText(/Rate for Ramesh/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    fireEvent.click(screen.getByRole('button', { name: 'Wages' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pay all ₹2,400' }));
    expect(screen.getByRole('dialog', { name: 'Pay Suresh' })).toHaveTextContent('2 shifts · ₹2,400 · paid today');
  });

  it('is read-only for support', () => {
    page('support');
    expect(screen.queryByRole('button', { name: '+ Worker' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Wages' }));
    expect(screen.queryByRole('button', { name: /Pay all/ })).toBeNull();
  });
});
