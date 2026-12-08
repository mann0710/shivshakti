import React, { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../ui/Modal';
import { Foot, Input } from '../../settings/SettingsDialogs';
import { sectionsApi } from '../../../hooks/useKitchen';
import type { KitchenSection } from '../../../types/kitchen';
import { Picks } from './Picks';

// Add or rename one section of the printed sheet.
const SectionDialog: React.FC<{ section?: KitchenSection; nextSort: number; onClose: () => void; onSaved?: (id: string) => void }> = ({ section, nextSort, onClose, onSaved }) => {
  const save = sectionsApi.useSave();
  const [f, setF] = useState({ name_en: section?.name_en ?? '', name_gu: section?.name_gu ?? '', page: section?.page ?? 1 });
  const [error, setError] = useState('');
  const dirty = f.name_en !== (section?.name_en ?? '') || f.name_gu !== (section?.name_gu ?? '') || f.page !== (section?.page ?? 1);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name_en.trim() && !f.name_gu.trim()) { setError('Type a name'); return; }
    try {
      const [row] = await save.mutateAsync({ ...(section ?? { sort: nextSort }), name_en: f.name_en.trim(), name_gu: f.name_gu.trim(), page: f.page });
      toast.success(section ? 'Section saved' : 'Section added');
      onSaved?.(row.id);
      onClose();
    } catch (err) { toast.error((err as Error).message); }
  };

  return (
    <Modal title={section ? 'Rename section' : 'New section'} onClose={onClose} width={440} busy={save.isPending} dirty={dirty}
      footer={<Foot form="kx-section" onClose={onClose} primary={section ? 'Save' : 'Add section'} busy={save.isPending} />}>
      <form id="kx-section" className="st-form" onSubmit={submit} noValidate>
        <Input label="Name in English" full autoFocus maxLength={120} error={error} value={f.name_en} onChange={e => { setF({ ...f, name_en: e.target.value }); setError(''); }} />
        <Input label="Name in Gujarati" full maxLength={120} lang="gu" value={f.name_gu} onChange={e => setF({ ...f, name_gu: e.target.value })} />
        <Picks label="Where on the printed sheet" value={String(f.page) as '1' | '2'} onPick={v => setF({ ...f, page: Number(v) as 1 | 2 })}
          options={[{ id: '1', label: 'Page 1' }, { id: '2', label: 'Page 2' }]} />
      </form>
    </Modal>
  );
};

export default SectionDialog;
