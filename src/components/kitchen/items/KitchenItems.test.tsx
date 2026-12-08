import React from 'react';
import { render, screen } from '@testing-library/react';
import type { KitchenItem, KitchenSection, Supplier } from '../../../types/kitchen';
import KitchenItems from '../../../pages/KitchenItems';
import { purchaseText } from './purchaseText';
import { starterRows } from './starterList';

const section: KitchenSection = { id: 's1', name_en: 'Spices', name_gu: '', page: 1, sort: 0 };
const supplier: Supplier = { id: 'p1', name: 'Jalaram Kirana', phone: '9800000031', sells: 'Masala', notes: '' };
const item = (id: string, name_en: string, active = true): KitchenItem => ({
  id, section_id: 's1', name_en, name_gu: '', unit: 'kg', pack_size: null, pack_label: '', price: 280,
  supplier_id: 'p1', grows_with: 'dishes', usually: 'we', sort: 0, active,
});
const mockData: Record<string, unknown[]> = {};

jest.mock('../../../lib/supabase', () => ({ supabase: {} }));

jest.mock('../../../hooks/useKitchen', () => {
  const api = (table: string) => ({
    useList: () => ({ data: mockData[table] ?? [], isLoading: false }),
    useSave: () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), isPending: false }),
    usePatch: () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), isPending: false }),
    useRemove: () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), isPending: false }),
  });
  return {
    sectionsApi: api('sections'), itemsApi: api('items'), suppliersApi: api('suppliers'), supplierEntriesApi: api('entries'),
    duesBySupplier: () => ({}),
  };
});

describe('Items & suppliers', () => {
  it('lists items under their section', () => {
    Object.assign(mockData, { sections: [section], items: [item('i1', 'Turmeric powder')], suppliers: [supplier] });
    render(<KitchenItems />);
    expect(screen.getByText('Spices · 1 item')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Turmeric powder' })).toBeInTheDocument();
    expect(screen.getByText('₹280/kg')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add the starter list' })).toBeNull();
  });

  it('offers the starter list when there are no items', () => {
    Object.assign(mockData, { sections: [], items: [], suppliers: [] });
    render(<KitchenItems />);
    expect(screen.getByRole('button', { name: 'Add the starter list' })).toBeInTheDocument();
  });

  it('builds the starter list, reusing a section that is already there', () => {
    const { sections, items } = starterRows([section]);
    expect(sections.find(s => s.name_en === 'Spices')).toBeUndefined();
    expect(items.filter(i => i.section_id === 's1').length).toBeGreaterThan(0);
    expect(items.every(i => sections.some(s => s.id === i.section_id) || i.section_id === 's1')).toBe(true);
  });

  it('writes the purchase list with only the supplier\'s items in use', () => {
    const text = purchaseText(supplier, [item('i1', 'Cumin'), item('i2', 'Hing', false), { ...item('i3', 'Milk'), supplier_id: null }], 'Shiv Shakti');
    expect(text).toBe('Jalaram Kirana, purchase list from Shiv Shakti:\n• Cumin (kg)');
  });
});
