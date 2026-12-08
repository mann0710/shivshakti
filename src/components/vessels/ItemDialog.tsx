import React, { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import { useConfirm } from '../ui/ConfirmDialog';
import { Foot, Input } from '../settings/SettingsDialogs';
import { Picks } from '../ui/Picks';
import { CATEGORIES } from './stock';
import { equipmentApi } from '../../hooks/useKitchen';
import type { WorkSettings } from '../../hooks/useCompany';
import type { Equipment } from '../../types/kitchen';

interface Props { item?: Equipment; mode: WorkSettings['vessels']; showMoney: boolean; sheetCount: number; onClose: () => void }

// Add or change one vessel, dinner set, crockery or tent item; removing sends it to the recycle bin.
const ItemDialog: React.FC<Props> = ({ item, mode, showMoney, sheetCount, onClose }) => {
  const save = equipmentApi.useSave();
  const remove = equipmentApi.useRemove();
  const { confirm, dialog } = useConfirm();
  const [f, setF] = useState({
    name: item?.name ?? '', category: item?.category ?? 'vessels', owned: String(item?.owned ?? ''),
    rent_from: item?.rent_from ?? '', rent_rate: item?.rent_rate == null ? '' : String(item.rent_rate),
  } as { name: string; category: Equipment['category']; owned: string; rent_from: string; rent_rate: string });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (p: Partial<typeof f>) => setF(x => ({ ...x, ...p }));
  const busy = save.isPending || remove.isPending;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!f.name.trim()) found.name = 'Type the item name';
    if (f.owned && !(Number.isInteger(Number(f.owned)) && Number(f.owned) >= 0)) found.owned = 'Type a whole number';
    if (f.rent_rate && !(Number(f.rent_rate) >= 0)) found.rent_rate = 'Type the rate as a number';
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      // Hidden fields keep their saved value, so a kitchen login never wipes the rate.
      await save.mutateAsync({
        id: item?.id, name: f.name.trim(), category: f.category, owned: Number(f.owned) || 0, rent_from: f.rent_from.trim(),
        rent_rate: showMoney ? (f.rent_rate === '' ? null : Number(f.rent_rate)) : item?.rent_rate ?? null,
      });
      toast.success(item ? 'Saved' : `${f.name.trim()} added`);
      onClose();
    } catch (err) { toast.error((err as Error).message); }
  };

  const del = async () => {
    if (!item) return;
    // Event history keeps it: the database refuses deleting an item that is on event sheets.
    if (sheetCount) { toast.error(`${item.name} is on ${sheetCount} event sheet${sheetCount > 1 ? 's' : ''}, so it stays. Set what you own to 0 instead.`); return; }
    if (!(await confirm({ title: `Remove ${item.name}?`, message: 'You can bring it back from Settings › Data › Recycle bin.', confirmLabel: 'Remove', danger: true }))) return;
    try { await remove.mutateAsync(item.id); toast.success(`${item.name} removed`); onClose(); } catch (err) { toast.error((err as Error).message); }
  };

  return (
    <Modal title={item ? item.name : 'New item'} onClose={onClose} busy={busy} dirty={!item && !!f.name}
      footer={<Foot onClose={onClose} primary={item ? 'Save' : 'Add item'} busy={busy} form="item-form" onRemove={item ? del : undefined} />}>
      <form id="item-form" className="st-form" onSubmit={submit}>
        <Input label="Item" full autoFocus placeholder="Big vessel" error={errors.name} value={f.name} onChange={e => set({ name: e.target.value })} />
        <Picks label="Kind" options={CATEGORIES} value={f.category} onPick={category => set({ category })} />
        {mode !== 'rent' && <Input label="How many we own" type="number" min={0} inputMode="numeric" error={errors.owned} value={f.owned} onChange={e => set({ owned: e.target.value })} />}
        {mode !== 'own' && <Input label="Rent from" placeholder="Tent house" value={f.rent_from} onChange={e => set({ rent_from: e.target.value })} />}
        {mode !== 'own' && showMoney && <Input label="Rent per piece per day (₹)" type="number" min={0} inputMode="numeric" error={errors.rent_rate} value={f.rent_rate} onChange={e => set({ rent_rate: e.target.value })} />}
      </form>
      {dialog}
    </Modal>
  );
};

export default ItemDialog;
