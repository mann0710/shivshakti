import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { whatsApp } from '../../catering/InvoiceActions';
import { useCompany } from '../../../hooks/companyContext';
import { formatDateIST } from '../../../lib/ist';
import { inr } from '../../../lib/money';
import type { KitchenItem, Supplier, SupplierEntry } from '../../../types/kitchen';
import EntryDialog, { MODES } from './EntryDialog';
import { access, labelOf, oweLine, owes } from './Picks';
import { purchaseText } from './purchaseText';

interface Props {
  supplier: Supplier;
  entries: SupplierEntry[];
  items: KitchenItem[];
  can: ReturnType<typeof access>;
  onEdit: () => void;
}

// One supplier: purchase list on WhatsApp, and for money roles their bills, payments and running due.
const SupplierLedger: React.FC<Props> = ({ supplier, entries, items, can, onEdit }) => {
  const { company } = useCompany();
  const [adding, setAdding] = useState<SupplierEntry['kind'] | null>(null);
  const selling = items.filter(i => i.active && i.supplier_id === supplier.id).length;

  // Entries arrive newest first; add up oldest to newest, then show newest first again.
  let run = 0;
  const rows = [...entries].reverse().map(e => ({ e, due: (run += (e.kind === 'bill' ? 1 : -1) * Number(e.amount)) })).reverse();
  const bills = entries.filter(e => e.kind === 'bill').length;

  const send = () => {
    if (!selling) { toast.error(`No item in use has ${supplier.name} as its supplier`); return; }
    whatsApp(supplier.phone ?? undefined, purchaseText(supplier, items, company?.name ?? ''));
  };

  return (
    <section className="ki-card kx-ledger" aria-label={supplier.name}>
      <div className="kx-ledger-head">
        <div>
          <h2>{supplier.name}</h2>
          <span className="ki-muted">{[can.seeMoney && `${oweLine(run)} · ${bills} bill${bills === 1 ? '' : 's'}`, `${selling} item${selling === 1 ? '' : 's'} in use`].filter(Boolean).join(' · ')}</span>
        </div>
        <div className="page-head-r">
          <button type="button" className="ui-btn" onClick={send}>Purchase list on WhatsApp</button>
          {can.edit && <button type="button" className="ui-btn" onClick={onEdit}>Edit</button>}
          {can.writeMoney && <button type="button" className="ui-btn" onClick={() => setAdding('bill')}>Add bill</button>}
          {can.writeMoney && <button type="button" className="ui-btn primary" onClick={() => setAdding('payment')}>Record payment</button>}
        </div>
      </div>
      {can.seeMoney && (rows.length ? (
        <table className="ki-list">
          <thead><tr><th scope="col">Date</th><th scope="col">What</th><th scope="col" className="r">Amount</th><th scope="col" className="r keep">Due</th></tr></thead>
          <tbody>
            {rows.map(({ e, due }) => (
              <tr key={e.id}>
                <td>{formatDateIST(e.entry_date, 'd MMM yyyy')}</td>
                <td>{[e.kind === 'bill' ? (e.bill_no ? `Bill #${e.bill_no}` : 'Bill') : `Paid · ${labelOf<string>(MODES, e.mode)}`, e.notes].filter(Boolean).join(' · ')}</td>
                <td className="r num">{e.kind === 'bill' ? inr(e.amount) : `−${inr(e.amount)}`}</td>
                <td className="r num keep">{owes(due)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="ki-muted kx-pad">No bills or payments yet.</p>)}
      {adding && <EntryDialog kind={adding} supplier={supplier} due={run} onClose={() => setAdding(null)} />}
    </section>
  );
};

export default SupplierLedger;
