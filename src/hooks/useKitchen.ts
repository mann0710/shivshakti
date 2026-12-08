import { tableHooks } from './useTable';
import type {
  Equipment, EquipmentMove, KitchenItem, KitchenSection, ReqLine, ReqSheet, Supplier, SupplierEntry, Worker, WorkerShift,
} from '../types/kitchen';

// One set of read/save/remove hooks per kitchen table.
export const sectionsApi = tableHooks<KitchenSection>('kitchen_sections', 'sort');
export const itemsApi = tableHooks<KitchenItem>('kitchen_items', 'sort');
export const suppliersApi = tableHooks<Supplier>('suppliers', 'name');
export const supplierEntriesApi = tableHooks<SupplierEntry>('supplier_entries', 'entry_date', false);
export const sheetsApi = tableHooks<ReqSheet>('req_sheets', 'event_date', false);
export const linesApi = tableHooks<ReqLine>('req_lines', 'item_id');
export const workersApi = tableHooks<Worker>('workers', 'name');
export const shiftsApi = tableHooks<WorkerShift>('worker_shifts', 'work_date', false);
export const equipmentApi = tableHooks<Equipment>('equipment', 'name');
export const movesApi = tableHooks<EquipmentMove>('equipment_moves', 'equipment_id');

// What we owe each supplier: bills minus payments.
export const duesBySupplier = (entries: SupplierEntry[]) => entries.reduce<Record<string, number>>((m, e) => {
  m[e.supplier_id] = (m[e.supplier_id] ?? 0) + (e.kind === 'bill' ? 1 : -1) * Number(e.amount);
  return m;
}, {});
