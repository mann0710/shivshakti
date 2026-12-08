import { act, renderHook } from '@testing-library/react';
import { useSheetActions } from './useSheetActions';
import type { KitchenItem, ReqSheet } from '../../../types/kitchen';

// A plain function: the test setup resets jest.fn implementations before each test.
const mockSent: any[] = [];
const mockSave = (rows: any[]) => { mockSent.push(rows[0]); return Promise.resolve(rows); };
jest.mock('../../../hooks/useKitchen', () => ({
  linesApi: { useSave: () => ({ mutateAsync: mockSave, isPending: false }) },
  sheetsApi: { usePatch: () => ({ mutateAsync: () => Promise.resolve(), isPending: false }) },
}));
jest.mock('../../../hooks/useCompany', () => ({}));
jest.mock('../../../hooks/useRole', () => ({}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: () => {}, error: () => {} } }));

const item = { id: 'oil', unit: 'L', price: 160, usually: 'we' } as KitchenItem;
const sheet = { id: 's', meals: [] } as unknown as ReqSheet;
const data = { sheet, items: [item], byItem: new Map(), lines: [], suggestions: new Map(), work: { groceries: 'either', rounding: true } } as any;

it('a quick second edit on a new line updates the same row', async () => {
  const { result } = renderHook(() => useSheetActions(data));
  await act(async () => { await result.current.saveItem('oil', { qty: 45 }); });
  await act(async () => { await result.current.saveItem('oil', { who: 'customer' }); });
  const [first, second] = mockSent;
  expect(second.id).toBe(first.id);
  expect(second).toMatchObject({ qty: 45, who: 'customer', unit: 'L', sheet_id: 's' });
});
