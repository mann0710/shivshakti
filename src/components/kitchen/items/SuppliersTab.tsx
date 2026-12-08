import React, { useState } from 'react';
import { duesBySupplier, itemsApi, supplierEntriesApi, suppliersApi } from '../../../hooks/useKitchen';
import { useRole } from '../../../hooks/useRole';
import type { Supplier } from '../../../types/kitchen';
import { access, owes } from './Picks';
import SupplierDialog from './SupplierDialog';
import SupplierLedger from './SupplierLedger';

// Suppliers tab: who sells what, what we owe each, and one supplier's bills and payments below.
const SuppliersTab: React.FC = () => {
  const can = access(useRole());
  const { data: suppliers = [], isLoading, isError } = suppliersApi.useList();
  const { data: items = [] } = itemsApi.useList();
  const { data: entries = [] } = supplierEntriesApi.useList(undefined, can.seeMoney);
  const [openId, setOpenId] = useState<string>();
  const [editing, setEditing] = useState<Supplier | 'new' | null>(null);

  if (isLoading) return <p className="ki-muted">Loading…</p>;
  if (isError) return <p className="ki-note bad">Could not load the suppliers · Check the internet and open this page again.</p>;
  const dues = duesBySupplier(entries);
  const open = suppliers.find(s => s.id === openId);
  const loose = items.filter(i => i.active && !i.supplier_id).length;

  return (
    <>
      <div className="ki-bar kx-end">
        {can.edit && <button type="button" className="ui-btn primary" onClick={() => setEditing('new')}>+ Supplier</button>}
      </div>
      {suppliers.length ? (
        <div className="ki-card">
          <table className="ki-list">
            <thead><tr>
              <th scope="col">Supplier</th><th scope="col">Sells</th>
              {can.seeMoney && <th scope="col" className="r">You owe</th>}
              <th scope="col" className="keep"><span className="st-sr">Open</span></th>
            </tr></thead>
            <tbody>
              {suppliers.map(s => (
                <tr key={s.id} className={s.id === openId ? 'kx-on' : ''}>
                  <td><b>{s.name}</b>{s.phone && <><br /><span className="ki-muted ki-num">{s.phone}</span></>}</td>
                  <td>{s.sells || '—'}</td>
                  {can.seeMoney && <td className="r num">{owes(dues[s.id] ?? 0)}</td>}
                  <td className="keep r"><button type="button" className="st-link" aria-label={`Open ${s.name}`} aria-expanded={s.id === openId} onClick={() => setOpenId(s.id === openId ? undefined : s.id)}>Open</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="ki-card ki-empty">
          <b>No suppliers yet</b>
          <p>Add the shops you buy from · Then pick a supplier on each item to send them a purchase list on WhatsApp.</p>
        </div>
      )}
      {!!loose && !!suppliers.length && <p className="ki-note">{`${loose} item${loose === 1 ? ' has' : 's have'} no supplier and ${loose === 1 ? 'is' : 'are'} on no purchase list · Pick one in the Items tab.`}</p>}
      {open && <SupplierLedger supplier={open} entries={entries.filter(e => e.supplier_id === open.id)} items={items} can={can} onEdit={() => setEditing(open)} />}
      {editing && <SupplierDialog supplier={editing === 'new' ? undefined : editing} onSaved={id => editing === 'new' && setOpenId(id)} onClose={() => setEditing(null)} />}
    </>
  );
};

export default SuppliersTab;
