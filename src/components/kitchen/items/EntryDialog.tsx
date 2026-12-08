import React, { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../ui/Modal';
import { Foot, Input } from '../../settings/SettingsDialogs';
import { supplierEntriesApi } from '../../../hooks/useKitchen';
import { todayIST } from '../../../lib/ist';
import { inr } from '../../../lib/money';
import type { Supplier, SupplierEntry } from '../../../types/kitchen';
import { oweLine, Opt, Picks } from './Picks';

type Mode = 'cash' | 'upi' | 'bank';
export const MODES: Opt<Mode>[] = [{ id: 'cash', label: 'Cash' }, { id: 'upi', label: 'UPI' }, { id: 'bank', label: 'Bank' }];

// A bill from a supplier, or a payment to them.
const EntryDialog: React.FC<{ kind: SupplierEntry['kind']; supplier: Supplier; due: number; onClose: () => void }> = ({ kind, supplier, due, onClose }) => {
  const save = supplierEntriesApi.useSave();
  const bill = kind === 'bill';
  const [f, setF] = useState({ amount: '', entry_date: todayIST(), bill_no: '', mode: 'cash' as Mode, notes: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (p: Partial<typeof f>) => setF(x => ({ ...x, ...p }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(f.amount);
    const found: Record<string, string> = {};
    if (!(amount > 0)) found.amount = 'Type an amount more than 0';
    if (!f.entry_date) found.date = 'Pick a date';
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      await save.mutateAsync({ supplier_id: supplier.id, kind, amount, entry_date: f.entry_date, bill_no: bill ? f.bill_no.trim() : '', mode: bill ? '' : f.mode, notes: f.notes.trim(), booking_id: null });
      toast.success(bill ? `Bill of ${inr(amount)} saved` : `Payment of ${inr(amount)} saved`);
      onClose();
    } catch (err) { toast.error((err as Error).message); }
  };

  return (
    <Modal title={`${bill ? 'Add bill' : 'Record payment'} · ${supplier.name}`} onClose={onClose} width={440} busy={save.isPending} dirty={!!f.amount || !!f.bill_no || !!f.notes}
      footer={<Foot form="kx-entry" onClose={onClose} primary={bill ? 'Save bill' : 'Save payment'} busy={save.isPending} />}>
      {!bill && <p className="st-sub">{oweLine(due)}</p>}
      <form id="kx-entry" className="st-form" onSubmit={submit} noValidate>
        <Input label="Amount" type="number" inputMode="decimal" min={0} step="any" autoFocus error={errors.amount} value={f.amount} onChange={e => set({ amount: e.target.value })} />
        <Input label="Date" type="date" error={errors.date} value={f.entry_date} onChange={e => set({ entry_date: e.target.value })} />
        {bill
          ? <Input label="Bill number" full placeholder="Optional" value={f.bill_no} onChange={e => set({ bill_no: e.target.value })} />
          : <Picks label="How" value={f.mode} options={MODES} onPick={v => set({ mode: v })} />}
        <Input label="Note" full placeholder="Optional" value={f.notes} onChange={e => set({ notes: e.target.value })} />
      </form>
    </Modal>
  );
};

export default EntryDialog;
