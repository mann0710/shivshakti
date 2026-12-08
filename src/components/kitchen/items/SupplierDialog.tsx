import React, { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../ui/Modal';
import { Foot, Input } from '../../settings/SettingsDialogs';
import { suppliersApi } from '../../../hooks/useKitchen';
import { cleanPhone, isValidPhone } from '../../../lib/money';
import type { Supplier } from '../../../types/kitchen';

// Add or edit one supplier.
const SupplierDialog: React.FC<{ supplier?: Supplier; onClose: () => void; onSaved?: (id: string) => void }> = ({ supplier, onClose, onSaved }) => {
  const save = suppliersApi.useSave();
  const start = { name: supplier?.name ?? '', phone: supplier?.phone ?? '', sells: supplier?.sells ?? '', notes: supplier?.notes ?? '' };
  const [f, setF] = useState(start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (p: Partial<typeof f>) => setF(x => ({ ...x, ...p }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!f.name.trim()) found.name = 'Type the supplier\'s name';
    if (f.phone.trim() && !isValidPhone(f.phone)) found.phone = 'Type a 10-digit mobile number, or leave it empty';
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const [row] = await save.mutateAsync({ ...supplier, name: f.name.trim(), phone: f.phone.trim() ? cleanPhone(f.phone) : null, sells: f.sells.trim(), notes: f.notes.trim() });
      toast.success(supplier ? 'Supplier saved' : `${f.name.trim()} added`);
      onSaved?.(row.id);
      onClose();
    } catch (err) { toast.error((err as Error).message); }
  };

  return (
    <Modal title={supplier ? 'Edit supplier' : 'Add supplier'} onClose={onClose} width={480} busy={save.isPending} dirty={JSON.stringify(f) !== JSON.stringify(start)}
      footer={<Foot form="kx-supplier" onClose={onClose} primary="Save" busy={save.isPending} />}>
      <form id="kx-supplier" className="st-form" onSubmit={submit} noValidate>
        <Input label="Name" full autoFocus maxLength={120} placeholder="Jalaram Kirana" error={errors.name} value={f.name} onChange={e => set({ name: e.target.value })} />
        <Input label="Mobile" type="tel" inputMode="tel" placeholder="For the purchase list on WhatsApp" error={errors.phone} value={f.phone} onChange={e => set({ phone: e.target.value })} />
        <Input label="What they sell" placeholder="Masala, flour, pulses" value={f.sells} onChange={e => set({ sells: e.target.value })} />
        <Input label="Note" full placeholder="Optional" value={f.notes} onChange={e => set({ notes: e.target.value })} />
      </form>
    </Modal>
  );
};

export default SupplierDialog;
