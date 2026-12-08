import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useConfirm } from '../../ui/ConfirmDialog';
import { itemsApi, sectionsApi, suppliersApi } from '../../../hooks/useKitchen';
import { IN_USE } from '../../../hooks/useTable';
import { useRole } from '../../../hooks/useRole';
import { inr } from '../../../lib/money';
import type { KitchenItem, KitchenSection } from '../../../types/kitchen';
import ItemDialog from './ItemDialog';
import { access, GROWS, labelOf, WHO } from './Picks';
import SectionDialog from './SectionDialog';
import SectionNav from './SectionNav';
import { STARTER_COUNT, starterRows } from './starterList';

const nameOf = (i: { name_en: string; name_gu: string }) => i.name_en || i.name_gu;

// Items tab: sections on the left, the picked section's items (or search matches in every section) on the right.
const ItemsTab: React.FC = () => {
  const can = access(useRole());
  const { data: sections = [], isLoading: l1, isError: e1 } = sectionsApi.useList();
  const { data: items = [], isLoading: l2, isError: e2 } = itemsApi.useList();
  const { data: suppliers = [] } = suppliersApi.useList();
  const saveSections = sectionsApi.useSave();
  const saveItems = itemsApi.useSave();
  const remove = itemsApi.useRemove();
  const patch = itemsApi.usePatch();
  const { confirm, dialog } = useConfirm();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string>();
  const [editItem, setEditItem] = useState<Partial<KitchenItem> | null>(null);
  const [editSection, setEditSection] = useState<KitchenSection | 'new' | null>(null);

  const counts = useMemo(() => items.reduce<Record<string, number>>((m, i) => ({ ...m, [i.section_id]: (m[i.section_id] ?? 0) + 1 }), {}), [items]);
  const supplierName = useMemo(() => Object.fromEntries(suppliers.map(s => [s.id, s.name])), [suppliers]);
  const current = sections.find(s => s.id === picked) ?? sections[0];
  const needle = q.trim().toLowerCase();
  const groups: [KitchenSection, KitchenItem[]][] = needle
    ? sections.map(s => [s, items.filter(i => i.section_id === s.id && `${i.name_en} ${i.name_gu}`.toLowerCase().includes(needle))] as [KitchenSection, KitchenItem[]]).filter(([, l]) => l.length)
    : current ? [[current, items.filter(i => i.section_id === current.id)]] : [];
  const starting = saveSections.isPending || saveItems.isPending;

  if (l1 || l2) return <p className="ki-muted">Loading…</p>;
  // A failed load must not look like an empty list, or the starter list would be added twice.
  if (e1 || e2) return <p className="ki-note bad">Could not load the items · Check the internet and open this page again.</p>;

  const addStarter = async () => {
    const { sections: fresh, items: rows } = starterRows(sections);
    try {
      if (fresh.length) await saveSections.mutateAsync(fresh);
      await saveItems.mutateAsync(rows);
      toast.success(`${rows.length} items added · rename, remove or add your own any time`);
    } catch (e) { toast.error((e as Error).message); }
  };

  const removeItem = async (i: KitchenItem) => {
    const ok = await confirm({ title: 'Remove item?', danger: true, confirmLabel: 'Remove',
      message: `${nameOf(i)} goes to the recycle bin · You can bring it back from Settings › Data › Recycle bin` });
    if (!ok) return;
    remove.mutate(i.id, {
      onSuccess: () => toast.success(`${nameOf(i)} removed`),
      // On past sheets it can't go; turning it off keeps it out of new sheets and keeps the history.
      onError: e => ((e as Error).message === IN_USE
        ? patch.mutate({ id: i.id, active: false }, { onSuccess: () => toast.success(`${nameOf(i)} is on past sheets, so it was turned off instead`) })
        : toast.error((e as Error).message)),
    });
  };

  const newItem = () => {
    const sec = current?.id ?? '';
    setEditItem({ section_id: sec, sort: counts[sec] ?? 0 });
  };

  return (
    <>
      {!items.length && (
        <div className="ki-card ki-empty">
          <b>No items yet</b>
          <p>{`Items are what the head chef writes on the requirement sheet · Start from a list of ${STARTER_COUNT} common groceries and change it to match your printed sheet, or add your own.`}</p>
          {can.edit && (
            <div className="kx-empty-actions">
              <button type="button" className="ui-btn primary" disabled={starting} onClick={addStarter}>{starting ? 'Adding…' : 'Add the starter list'}</button>
              {!sections.length && <button type="button" className="ui-btn" onClick={() => setEditSection('new')}>+ Section</button>}
            </div>
          )}
        </div>
      )}
      {!!sections.length && (
        <div className="kx-split">
          <SectionNav sections={sections} counts={counts} current={needle ? undefined : current?.id} canEdit={can.edit} onPick={id => { setPicked(id); setQ(''); }} onEdit={setEditSection} />
          <div className="kx-main">
            <div className="ki-bar">
              <input type="search" aria-label="Search items" placeholder="Search items, Gujarati or English" value={q} onChange={e => setQ(e.target.value)} />
              {can.edit && <button type="button" className="ui-btn primary" onClick={newItem}>+ Item</button>}
            </div>
            {needle && !groups.length && <p className="ki-empty">{`No item matches "${q.trim()}".`}</p>}
            {groups.map(([s, list]) => (
              <div key={s.id} className="ki-card kx-group">
                <h2>{`${nameOf(s)} · ${list.length} item${list.length === 1 ? '' : 's'}`}</h2>
                {list.length ? (
                  <table className="ki-list">
                    <thead><tr>
                      <th scope="col">Item</th><th scope="col">Unit</th><th scope="col">Pack</th>
                      {can.seeMoney && <th scope="col" className="r">Price</th>}
                      <th scope="col">Supplier</th><th scope="col">Depends on</th><th scope="col">Usually</th>
                      {can.edit && <th scope="col" className="keep"><span className="st-sr">Actions</span></th>}
                    </tr></thead>
                    <tbody>
                      {list.map(i => (
                        <tr key={i.id} className={i.active ? '' : 'kx-off'}>
                          <td>
                            {can.edit ? <button type="button" className="ki-link" onClick={() => setEditItem(i)}>{nameOf(i)}</button> : <b>{nameOf(i)}</b>}
                            {i.name_en && i.name_gu && <span className="ki-muted" lang="gu"> {i.name_gu}</span>}
                            {!i.active && <>{' '}<span className="ki-chip">Not in use</span></>}
                          </td>
                          <td>{i.unit}</td>
                          <td>{i.pack_label || (i.pack_size ? `${i.pack_size} ${i.unit}` : '—')}</td>
                          {can.seeMoney && <td className="r num">{i.price == null ? '—' : `${inr(i.price)}/${i.unit}`}</td>}
                          <td>{(i.supplier_id && supplierName[i.supplier_id]) || '—'}</td>
                          <td>{labelOf(GROWS, i.grows_with)}</td>
                          <td>{labelOf(WHO, i.usually)}</td>
                          {can.edit && <td className="keep r"><button type="button" className="st-link" aria-label={`Remove ${nameOf(i)}`} onClick={() => removeItem(i)}>Remove</button></td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : <p className="ki-muted kx-pad">Nothing in this section yet.</p>}
              </div>
            ))}
            <p className="ki-muted">Quantity depends on decides how suggestions scale: Guests (napkins, salt), Dishes on the menu (masala for Punjabi sabji), Per meal (gas, hing), or Per event (tent, mandap).</p>
          </div>
        </div>
      )}
      {editItem && <ItemDialog item={editItem} sections={sections} suppliers={suppliers} showPrice={can.seeMoney} onClose={() => setEditItem(null)} />}
      {editSection && <SectionDialog section={editSection === 'new' ? undefined : editSection} nextSort={sections.length ? Math.max(...sections.map(s => s.sort)) + 1 : 0}
        onSaved={id => editSection === 'new' && setPicked(id)} onClose={() => setEditSection(null)} />}
      {dialog}
    </>
  );
};

export default ItemsTab;
