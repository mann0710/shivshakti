import React, { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../ui/Modal';
import { Foot, Input } from '../../settings/SettingsDialogs';
import { itemsApi } from '../../../hooks/useKitchen';
import type { KitchenItem, KitchenSection, Supplier } from '../../../types/kitchen';
import { GROWS, numOrNull, Picks, UNITS, WHO } from './Picks';

interface Props {
  item: Partial<KitchenItem>;
  sections: KitchenSection[];
  suppliers: Supplier[];
  showPrice: boolean;
  onClose: () => void;
}

const UNIT_OPTS = UNITS.map(u => ({ id: u, label: u }));
const str = (n: number | null | undefined) => (n == null ? '' : String(n));

// Add or edit one item; fields the person can't see (price) keep their saved value.
const ItemDialog: React.FC<Props> = ({ item, sections, suppliers, showPrice, onClose }) => {
  const save = itemsApi.useSave();
  const start = {
    name_en: item.name_en ?? '', name_gu: item.name_gu ?? '', section_id: item.section_id ?? sections[0]?.id ?? '', unit: item.unit ?? 'kg',
    pack_size: str(item.pack_size), pack_label: item.pack_label ?? '', price: str(item.price), supplier_id: item.supplier_id ?? '',
    grows_with: item.grows_with ?? 'guests', usually: item.usually ?? 'we', active: item.active ?? true,
  };
  const [f, setF] = useState(start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (p: Partial<typeof f>) => setF(x => ({ ...x, ...p }));
  const dirty = JSON.stringify(f) !== JSON.stringify(start);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pack = numOrNull(f.pack_size), price = numOrNull(f.price);
    const found: Record<string, string> = {};
    if (!f.name_en.trim() && !f.name_gu.trim()) found.name = 'Type a name';
    if (!f.unit.trim()) found.unit = 'Type a unit';
    if (pack != null && !(pack > 0)) found.pack = 'Pack size must be more than 0';
    if (price != null && !(price >= 0)) found.price = 'Type a price, or leave it empty';
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      await save.mutateAsync({
        ...item, name_en: f.name_en.trim(), name_gu: f.name_gu.trim(), section_id: f.section_id, unit: f.unit.trim(),
        pack_size: pack, pack_label: f.pack_label.trim(), supplier_id: f.supplier_id || null,
        grows_with: f.grows_with, usually: f.usually, active: f.active, ...(showPrice ? { price } : {}),
      });
      toast.success(item.id ? 'Item saved' : `${f.name_en.trim() || f.name_gu.trim()} added`);
      onClose();
    } catch (err) { toast.error((err as Error).message); }
  };

  return (
    <Modal title={item.id ? 'Edit item' : 'Add item'} onClose={onClose} width={560} busy={save.isPending} dirty={dirty}
      footer={<Foot form="kx-item" onClose={onClose} primary="Save" busy={save.isPending} />}>
      <form id="kx-item" className="st-form" onSubmit={submit} noValidate>
        <Input label="Name in English" autoFocus maxLength={120} error={errors.name} value={f.name_en} onChange={e => set({ name_en: e.target.value })} />
        <Input label="Name in Gujarati" maxLength={120} lang="gu" value={f.name_gu} onChange={e => set({ name_gu: e.target.value })} />
        <label className="st-field">
          <span>Section</span>
          <select value={f.section_id} onChange={e => set({ section_id: e.target.value })}>
            {sections.map(s => <option key={s.id} value={s.id}>{s.name_en || s.name_gu}</option>)}
          </select>
        </label>
        <Input label="Unit the chef writes" full maxLength={20} placeholder="Pick one below or type your own" error={errors.unit} value={f.unit} onChange={e => set({ unit: e.target.value })} />
        <Picks label="Common units" value={f.unit} options={UNIT_OPTS} onPick={v => set({ unit: v })} />
        <Input label="Pack size" type="number" inputMode="decimal" min={0} step="any" placeholder="In the unit above" error={errors.pack} value={f.pack_size} onChange={e => set({ pack_size: e.target.value })} />
        <Input label="Pack label" maxLength={40} placeholder="1 kg packet" value={f.pack_label} onChange={e => set({ pack_label: e.target.value })} />
        {showPrice && <Input label="Price per unit" type="number" inputMode="decimal" min={0} step="any" placeholder="Optional" error={errors.price} value={f.price} onChange={e => set({ price: e.target.value })} />}
        <label className="st-field">
          <span>Supplier</span>
          <select value={f.supplier_id} onChange={e => set({ supplier_id: e.target.value })}>
            <option value="">No supplier</option>
            {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <Picks label="Quantity depends on" value={f.grows_with} options={GROWS} onPick={v => set({ grows_with: v })} />
        <Picks label="Usually" value={f.usually} options={WHO} note={'Only asked when Settings › How you work says "Either".'} onPick={v => set({ usually: v })} />
        <label className="st-check full">
          <input type="checkbox" checked={f.active} onChange={e => set({ active: e.target.checked })} />
          In use (shows on the sheet and purchase lists)
        </label>
      </form>
    </Modal>
  );
};

export default ItemDialog;
