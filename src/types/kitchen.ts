// Kitchen side: requirement sheets, items, suppliers, workers and vessels (20261210_kitchen.sql).

export type GrowsWith = 'guests' | 'dishes' | 'meal' | 'event' | 'fixed';
export type Who = 'we' | 'customer';

export interface KitchenSection { id: string; name_gu: string; name_en: string; page: 1 | 2; sort: number }

export interface KitchenItem {
  id: string;
  section_id: string;
  name_gu: string;
  name_en: string;
  unit: string;
  pack_size: number | null;
  pack_label: string;
  price: number | null;
  supplier_id: string | null;
  grows_with: GrowsWith;
  usually: Who;
  sort: number;
  active: boolean;
}

export interface Supplier { id: string; name: string; phone: string | null; sells: string; notes: string }

export interface SupplierEntry {
  id: string;
  supplier_id: string;
  kind: 'bill' | 'payment';
  amount: number;
  entry_date: string;
  bill_no: string;
  booking_id: string | null;
  mode: '' | 'cash' | 'upi' | 'bank';
  notes: string;
}

export interface Meal { label: string; guests: number; date?: string }

export interface ReqSheet {
  id: string;
  booking_id: string | null;
  title: string;
  event_type: string;
  event_date: string | null;
  meals: Meal[];
  goods_at: string;
  status: 'draft' | 'final' | 'done';
  is_history: boolean;
  guests_at_final: number | null;
  final_at: string | null;
  updated_at: string;
}

export interface ReqLine {
  id: string;
  sheet_id: string;
  item_id: string;
  qty: number | null;
  unit: string;
  price: number | null;
  who: Who;
  typed: boolean;
  outcome: 'used' | 'left' | 'short' | null;
  outcome_qty: number | null;
}

export type WorkerRole = 'head_cook' | 'cook' | 'helper' | 'waiter' | 'other';

export interface Worker { id: string; name: string; mobile: string | null; role: WorkerRole; kind: 'event' | 'regular'; rate: number; active: boolean }

export interface WorkerShift {
  id: string;
  worker_id: string;
  booking_id: string | null;
  work_date: string;
  days: number;
  rate: number;
  paid_on: string | null;
  paid_mode: '' | 'cash' | 'upi' | 'bank';
}

export type EquipmentCategory = 'vessels' | 'dinner' | 'crockery' | 'tent';

export interface Equipment { id: string; name: string; category: EquipmentCategory; owned: number; rent_from: string; rent_rate: number | null }

export interface EquipmentMove { id: string; equipment_id: string; booking_id: string; needed: number; sent: number; returned: number; rented: number; notes: string }

export const guestsOf = (meals: Meal[]) => meals.reduce((s, m) => s + (Number(m.guests) || 0), 0);
