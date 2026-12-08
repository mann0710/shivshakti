import React, { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import { Foot } from '../settings/SettingsDialogs';
import { Picks } from '../ui/Picks';
import { sumShifts } from './wages';
import { shiftsApi } from '../../hooks/useKitchen';
import { todayIST } from '../../lib/ist';
import { inr } from '../../lib/money';
import type { WorkerShift } from '../../types/kitchen';

type Mode = WorkerShift['paid_mode'];
const MODES: { id: Exclude<Mode, ''>; label: string }[] = [{ id: 'cash', label: 'Cash' }, { id: 'upi', label: 'UPI' }, { id: 'bank', label: 'Bank' }];

// Mark one shift or all of a worker's unpaid shifts as paid today.
const PayDialog: React.FC<{ name: string; shifts: WorkerShift[]; onClose: () => void }> = ({ name, shifts, onClose }) => {
  const save = shiftsApi.useSave();
  const [mode, setMode] = useState<Exclude<Mode, ''>>('cash');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await save.mutateAsync(shifts.map(s => ({ ...s, paid_on: todayIST(), paid_mode: mode })));
      toast.success(`${name} paid ${inr(sumShifts(shifts))}`);
      onClose();
    } catch (err) { toast.error((err as Error).message); }
  };
  return (
    <Modal title={`Pay ${name}`} width={400} onClose={onClose} busy={save.isPending}
      footer={<Foot onClose={onClose} primary={`Mark ${inr(sumShifts(shifts))} paid`} busy={save.isPending} form="pay-form" />}>
      <form id="pay-form" className="st-form" onSubmit={submit}>
        <p className="ki-muted st-field full">{`${shifts.length} shift${shifts.length > 1 ? 's' : ''} · ${inr(sumShifts(shifts))} · paid today`}</p>
        <Picks label="Paid by" options={MODES} value={mode} onPick={setMode} />
      </form>
    </Modal>
  );
};

export default PayDialog;
