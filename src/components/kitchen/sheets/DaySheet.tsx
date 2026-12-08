import React, { useMemo } from 'react';
import { useBookings } from '../../../hooks/useBookings';
import { itemsApi, linesApi, sheetsApi, suppliersApi } from '../../../hooks/useKitchen';
import { useRole } from '../../../hooks/useRole';
import { printDoc } from '../../../lib/docs/output';
import { daySheetDoc, purchaseListDoc } from '../../../lib/docs/reqSheetDoc';
import { formatDateIST } from '../../../lib/ist';
import { dayTotals } from '../../../lib/kitchen/sheet';

// One list for a day: what we buy for all that day's events, added up.
const DaySheet: React.FC<{ date: string; onOpen: (id: string) => void; onBack: () => void }> = ({ date, onOpen, onBack }) => {
  const role = useRole();
  const money = role === 'owner' || role === 'manager' || role === 'support';
  const { data: bookings = [] } = useBookings();
  const { data: allSheets = [] } = sheetsApi.useList();
  const { data: items = [] } = itemsApi.useList();
  const { data: suppliers = [] } = suppliersApi.useList(undefined, money);
  const sheets = useMemo(() => allSheets.filter(s => s.event_date === date && !s.is_history), [allSheets, date]);
  const { data: lines = [] } = linesApi.useList({ column: 'sheet_id', value: sheets.map(s => s.id) });
  const named = sheets.map(s => ({ sheet: s, title: bookings.find(b => b.id === s.booking_id)?.customer?.name ?? s.title ?? 'Event' }));
  const rows = dayTotals(sheets, lines, items);
  const label = formatDateIST(date, 'EEE d MMM');

  return (
    <div className="page">
      <button type="button" className="ki-link" onClick={onBack}>‹ Requirement sheets</button>
      <div className="page-head">
        <div><h1>{`${label} · all events`}</h1><div className="sub">{`One list for the day: ${named.map(n => `${n.title} (${n.sheet.meals.map(m => `${m.label} ${m.guests}`).join(', ')})`).join(' + ')}`}</div></div>
        <div className="page-head-r">
          <button type="button" className="ui-btn" onClick={() => printDoc(() => daySheetDoc(date, named, lines, items))}>Print day sheet</button>
          {money && <button type="button" className="ui-btn primary" onClick={() => printDoc(() => purchaseListDoc(sheets, lines, items, suppliers, label))}>Purchase lists</button>}
        </div>
      </div>
      <div className="ki-card">
        {rows.length ? (
          <table className="ki-list">
            <thead><tr><th scope="col">Item</th>{named.map(n => <th key={n.sheet.id} scope="col" className="r"><button type="button" className="ki-link" onClick={() => onOpen(n.sheet.id)}>{n.title}</button></th>)}<th scope="col" className="r keep">Total</th><th scope="col">Pack size</th></tr></thead>
            <tbody>{rows.map(r => (
              <tr key={r.item.id}>
                <td>{r.item.name_gu && <span className="ks-gu" translate="no">{r.item.name_gu}</span>}<span className="ks-en" translate="no">{r.item.name_en}</span></td>
                {named.map(n => <td key={n.sheet.id} className="r ki-num">{r.bySheet[n.sheet.id] ? `${r.bySheet[n.sheet.id]} ${r.item.unit}` : ''}</td>)}
                <td className="r ki-num keep"><b>{`${r.total} ${r.item.unit}`}</b></td>
                <td className="ki-muted">{r.packs}</td>
              </tr>
            ))}</tbody>
          </table>
        ) : <p className="ki-empty">No quantities on this day's sheets yet.</p>}
      </div>
      <p className="ki-muted">Customer-bought items are listed per event, not added up, since each family buys their own.</p>
    </div>
  );
};

export default DaySheet;
