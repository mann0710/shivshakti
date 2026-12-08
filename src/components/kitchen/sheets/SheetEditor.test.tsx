import React from 'react';
import { render, screen } from '@testing-library/react';
import SheetEditor from './SheetEditor';
import { reqSheetDoc } from '../../../lib/docs/reqSheetDoc';
import type { KitchenItem, KitchenSection, ReqLine, ReqSheet } from '../../../types/kitchen';

const mockSection: KitchenSection = { id: 's1', name_gu: '', name_en: 'Spices & masala', page: 1, sort: 0 };
const mockTurmeric: KitchenItem = { id: 'i1', section_id: 's1', name_gu: '', name_en: 'Turmeric', unit: 'kg', pack_size: 0.5, pack_label: '500 g', price: 280, supplier_id: null, grows_with: 'guests', usually: 'we', sort: 0, active: true };
const mockSalt: KitchenItem = { ...mockTurmeric, id: 'i2', name_en: 'Whole salt', price: 22 };
const meals = (guests: number) => [{ label: 'Lunch', guests }];
const sheet = (id: string, date: string, guests: number, status: ReqSheet['status'] = 'done'): ReqSheet =>
  ({ id, booking_id: null, title: id, event_type: 'Wedding', event_date: date, meals: meals(guests), goods_at: '', status, is_history: false, guests_at_final: null, final_at: null, updated_at: '' });
const line = (sheet_id: string, item_id: string, qty: number): ReqLine => ({ id: `${sheet_id}-${item_id}`, sheet_id, item_id, qty, unit: 'kg', price: 280, who: 'we', typed: true, outcome: null, outcome_qty: null });

const mockSheets = [sheet('now', '2026-12-12', 450, 'draft'), sheet('a', '2026-11-01', 700), sheet('b', '2026-11-10', 520), sheet('c', '2026-11-20', 400)];
const mockLines = [line('now', 'i2', 12), line('a', 'i1', 2.1), line('b', 'i1', 1.5), line('c', 'i1', 1.2)];
let mockRole = 'owner';

// Rows are read when a hook runs, after this file's constants exist.
function mockApi(rows: () => unknown[]) {
  return {
    useList: (f?: { value: string | string[] }) => ({ data: f ? (rows() as ReqLine[]).filter(r => ([] as string[]).concat(f.value).includes(r.sheet_id)) : rows() }),
    useSave: () => ({ mutateAsync: jest.fn(), isPending: false }),
    usePatch: () => ({ mutateAsync: jest.fn(), isPending: false }),
  };
}
jest.mock('../../../hooks/useKitchen', () => ({
  sheetsApi: mockApi(() => mockSheets), itemsApi: mockApi(() => [mockTurmeric, mockSalt]), sectionsApi: mockApi(() => [mockSection]), linesApi: mockApi(() => mockLines), suppliersApi: mockApi(() => []),
}));
jest.mock('../../../hooks/useBookings', () => ({ useBookings: () => ({ data: [] }) }));
jest.mock('../../../hooks/useRole', () => ({ useRole: () => mockRole }));
jest.mock('../../../hooks/useCompany', () => ({ useWorkSettings: () => ({ groceries: 'either', labour: 'both', vessels: 'both', sheetColumns: 'qty_unit', suggestions: 'past', leftovers: true, rounding: true, oldSheets: 'none' }) }));
jest.mock('../../../lib/docs/output', () => ({ printDoc: jest.fn() }));

describe('requirement sheet editor', () => {
  it('shows typed quantities, suggestions from past sheets and the cost to owners', () => {
    mockRole = 'owner';
    render(<SheetEditor id="now" onBack={() => {}} />);
    expect(screen.getByLabelText('Quantity of Whole salt')).toHaveValue(12);
    expect(screen.getByRole('button', { name: 'Suggested 1.5 kg' })).toBeInTheDocument();
    expect(screen.getByText('Cost per plate')).toBeInTheDocument();
    expect(screen.getAllByText('Price').length).toBeGreaterThan(0);
  });

  it('hides prices and money from the kitchen', () => {
    mockRole = 'kitchen';
    render(<SheetEditor id="now" onBack={() => {}} />);
    expect(screen.queryByText('Cost per plate')).toBeNull();
    expect(screen.queryByText('Price')).toBeNull();
    expect(screen.getByText(/Kitchen view/)).toBeInTheDocument();
  });

  it('prints the blank form with every item and the kitchen copy without prices', () => {
    const doc = { sheet: mockSheets[0], sections: [mockSection], items: [mockTurmeric, mockSalt], lines: [mockLines[0]] };
    expect(reqSheetDoc(doc, { prices: false, blank: true }).html).toContain('Turmeric');
    const copy = reqSheetDoc(doc, { prices: false }).html;
    expect(copy).toContain('Whole salt');
    expect(copy).not.toContain('Turmeric');
    expect(copy).not.toContain('₹');
  });
});
