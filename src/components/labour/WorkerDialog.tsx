import React, { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import { useConfirm } from '../ui/ConfirmDialog';
import { Foot, Input } from '../settings/SettingsDialogs';
import { Picks } from '../ui/Picks';
import { ROLES } from './wages';
import { workersApi } from '../../hooks/useKitchen';
import { cleanPhone, isValidPhone } from '../../lib/money';
import type { WorkSettings } from '../../hooks/useCompany';
import type { Worker } from '../../types/kitchen';

const KINDS: { id: Worker['kind']; label: string }[] = [{ id: 'event', label: 'Per event' }, { id: 'regular', label: 'Regular (monthly)' }];

// Add or change one worker; removing sends them to the recycle bin.
const WorkerDialog: React.FC<{ worker?: Worker; labour: WorkSettings['labour']; shiftCount: number; onClose: () => void }> = ({ worker, labour, shiftCount, onClose }) => {
  const save = workersApi.useSave();
  const remove = workersApi.useRemove();
  const patch = workersApi.usePatch();
  const { confirm, dialog } = useConfirm();
  const [f, setF] = useState({
    name: worker?.name ?? '', mobile: worker?.mobile ?? '', role: worker?.role ?? 'helper',
    kind: worker?.kind ?? (labour === 'regular' ? 'regular' : 'event'), rate: worker ? String(worker.rate) : '', active: worker?.active ?? true,
  } as { name: string; mobile: string; role: Worker['role']; kind: Worker['kind']; rate: string; active: boolean });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (p: Partial<typeof f>) => setF(x => ({ ...x, ...p }));
  const busy = save.isPending || remove.isPending;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!f.name.trim()) found.name = 'Type the name';
    if (f.mobile.trim() && !isValidPhone(f.mobile)) found.mobile = 'Type a 10-digit mobile number';
    if (!(Number(f.rate) >= 0)) found.rate = 'Type the pay as a number';
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      await save.mutateAsync({ id: worker?.id, name: f.name.trim(), mobile: f.mobile.trim() ? cleanPhone(f.mobile) : null, role: f.role, kind: f.kind, rate: Number(f.rate) || 0, active: f.active });
      toast.success(worker ? 'Saved' : `${f.name.trim()} added`);
      onClose();
    } catch (err) { toast.error((err as Error).message); }
  };

  const del = async () => {
    if (!worker) return;
    // Wage history must stay, so someone with shifts is set inactive instead (the database refuses the delete).
    if (shiftCount) {
      if (!(await confirm({ title: `Set ${worker.name} inactive?`, message: `${worker.name} has ${shiftCount} shift${shiftCount > 1 ? 's' : ''} in the wage history, so they stay on the list as inactive and are not offered for new events.`, confirmLabel: 'Set inactive' }))) return;
      try { await patch.mutateAsync({ id: worker.id, active: false }); toast.success(`${worker.name} is inactive`); onClose(); } catch (err) { toast.error((err as Error).message); }
      return;
    }
    if (!(await confirm({ title: `Remove ${worker.name}?`, message: 'You can bring it back from Settings › Data › Recycle bin.', confirmLabel: 'Remove', danger: true }))) return;
    try { await remove.mutateAsync(worker.id); toast.success(`${worker.name} removed`); onClose(); } catch (err) { toast.error((err as Error).message); }
  };

  return (
    <Modal title={worker ? worker.name : 'New worker'} onClose={onClose} busy={busy} dirty={!worker && !!f.name}
      footer={<Foot onClose={onClose} primary={worker ? 'Save' : 'Add worker'} busy={busy} form="worker-form" onRemove={worker ? del : undefined} />}>
      <form id="worker-form" className="st-form" onSubmit={submit}>
        <Input label="Name" full autoFocus error={errors.name} value={f.name} onChange={e => set({ name: e.target.value })} />
        <Input label="Mobile" type="tel" inputMode="numeric" placeholder="Optional" error={errors.mobile} value={f.mobile} onChange={e => set({ mobile: e.target.value })} />
        <Input label={f.kind === 'regular' ? 'Pay per month (₹)' : 'Pay per day (₹)'} type="number" min={0} inputMode="numeric" error={errors.rate} value={f.rate} onChange={e => set({ rate: e.target.value })} />
        <Picks label="Role" options={ROLES} value={f.role} onPick={role => set({ role })} />
        {labour === 'both' && <Picks label="Paid" options={KINDS} value={f.kind} onPick={kind => set({ kind })} />}
        {worker && <label className="st-check full"><input type="checkbox" checked={f.active} onChange={e => set({ active: e.target.checked })} />Active (shows when assigning events)</label>}
      </form>
      {dialog}
    </Modal>
  );
};

export default WorkerDialog;
