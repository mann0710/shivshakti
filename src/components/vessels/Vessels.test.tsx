import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Vessels from '../../pages/Vessels';
import { RoleContext } from '../../hooks/useRole';
import type { Booking } from '../../types';
import type { Equipment, EquipmentMove } from '../../types/kitchen';

// Modal checks the screen width.
Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }) });
jest.mock('../../lib/supabase', () => ({ supabase: {} }));
jest.mock('../../lib/ist', () => ({ ...jest.requireActual('../../lib/ist'), todayIST: () => '2026-12-08' }));
jest.mock('../../hooks/useCompany', () => ({ useWorkSettings: () => ({ labour: 'both', vessels: 'both' }) }));
jest.mock('../../hooks/useBookings', () => ({ useBookings: () => ({ data: mockBookings }) }));
jest.mock('../../hooks/useKitchen', () => {
  const mut = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), isPending: false });
  const api = (rows: () => unknown[]) => ({ useList: () => ({ data: rows(), isLoading: false }), useSave: mut, usePatch: mut, useRemove: mut });
  return { workersApi: api(() => []), shiftsApi: api(() => []), equipmentApi: api(() => mockItems), movesApi: api(() => mockMoves) };
});

const bk = (id: string, name: string, event_date: string) =>
  ({ id, event_type: 'Wedding', event_date, venue: 'Hall', guest_count: 400, status: 'confirmed', customer: { name } } as Booking);
const mv = (id: string, booking_id: string, p: Partial<EquipmentMove>): EquipmentMove =>
  ({ id, equipment_id: 'big', booking_id, needed: 0, sent: 0, returned: 0, rented: 0, notes: '', ...p });

const mockItems: Equipment[] = [{ id: 'big', name: 'Big vessels', category: 'vessels', owned: 14, rent_from: 'Om Tent House', rent_rate: 150 }];
const mockBookings = [bk('mehta', 'Mehta', '2026-12-06'), bk('patel', 'Patel', '2026-12-12'), bk('shah', 'Shah', '2026-12-12')];
const mockMoves = [mv('m1', 'mehta', { needed: 8, sent: 8, returned: 5 }), mv('m2', 'patel', { needed: 12 }), mv('m3', 'shah', { needed: 4 })];

const page = (role: 'owner' | 'kitchen' = 'owner') => render(<RoleContext.Provider value={role}><Vessels /></RoleContext.Provider>);

describe('Vessels page', () => {
  it('shows stock, a same-day clash and missing pieces from a past event', () => {
    page();
    expect(screen.getByText('₹150 / day')).toBeInTheDocument();
    expect(screen.getByText('3 · Mehta · Wedding')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Events' }));
    // Mehta is past but still holds 3 pieces, so it stays listed first.
    expect(screen.getByText('3 missing')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Patel · Wedding/ }));
    expect(screen.getByText(/Clash · Big vessels on 12 Dec 2026: need 12 · own 14 · Shah · Wedding need 4 the same day\. Rent 2 from Om Tent House\?/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark 2 rented' })).toBeInTheDocument();
  });

  it('hides rent rates from the kitchen', () => {
    page('kitchen');
    expect(screen.queryByText('₹150 / day')).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Rent rate' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '+ Item' }));
    expect(screen.getByRole('dialog', { name: 'New item' })).toHaveTextContent('Rent from');
    expect(screen.queryByLabelText('Rent per piece per day (₹)')).toBeNull();
  });
});
