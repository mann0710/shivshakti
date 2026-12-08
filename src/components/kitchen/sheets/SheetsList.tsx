import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useBookings } from '../../../hooks/useBookings';
import { itemsApi, sectionsApi, sheetsApi } from '../../../hooks/useKitchen';
import { useRole } from '../../../hooks/useRole';
import { printDoc } from '../../../lib/docs/output';
import { reqSheetDoc } from '../../../lib/docs/reqSheetDoc';
import { formatDateIST, todayIST } from '../../../lib/ist';
import { mealsFor } from '../../../lib/kitchen/sheet';
import type { Booking } from '../../../types';
import type { ReqSheet } from '../../../types/kitchen';

type Tab = 'next' | 'draft' | 'final' | 'done' | 'all';
const TABS: [Tab, string][] = [['next', 'Next 30 days'], ['draft', 'Being filled'], ['final', 'Final'], ['done', 'Done'], ['all', 'All']];
const STATUS = { draft: 'Being filled', final: 'Final', done: 'Done' } as const;
const plus = (date: string, days: number) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };

interface Row { date: string; booking?: Booking; sheet?: ReqSheet }

// Every event with its sheet, or a button to start one; same-day events can be bought for together.
const SheetsList: React.FC<{ onOpen: (id: string) => void }> = ({ onOpen }) => {
  const role = useRole();
  const today = todayIST();
  const { data: bookings = [] } = useBookings();
  const { data: sheets = [] } = sheetsApi.useList();
  const { data: sections = [] } = sectionsApi.useList();
  const { data: items = [] } = itemsApi.useList();
  const save = sheetsApi.useSave();
  const [tab, setTab] = useState<Tab>('next');
  const [search, setSearch] = useState('');

  const rows = useMemo(() => {
    const bySheet = new Map(sheets.filter(s => s.booking_id).map(s => [s.booking_id!, s]));
    const live = bookings.filter(b => b.status !== 'cancelled' && b.status !== 'inquiry');
    const fromBookings: Row[] = live.map(b => ({ date: b.event_date, booking: b, sheet: bySheet.get(b.id) }));
    const loose: Row[] = sheets.filter(s => !s.booking_id || !live.some(b => b.id === s.booking_id)).map(s => ({ date: s.event_date ?? '', sheet: s, booking: bookings.find(b => b.id === s.booking_id) }));
    return [...fromBookings, ...loose];
  }, [bookings, sheets]);

  const sameDay = (date: string) => rows.filter(r => r.date === date && r.sheet && !r.sheet.is_history).length;
  const titleOf = (r: Row) => (r.booking ? r.booking.customer?.name ?? 'Customer' : r.sheet?.title || 'Old sheet');
  const q = search.trim().toLowerCase();
  const shown = rows.filter(r => {
    const s = r.sheet?.status;
    const ok = tab === 'all' || (tab === 'next' ? r.date >= today && r.date <= plus(today, 30) : s === tab);
    return ok && (!q || `${titleOf(r)} ${r.booking?.event_type ?? r.sheet?.event_type} ${r.date}`.toLowerCase().includes(q));
  }).sort((a, b) => (tab === 'done' || tab === 'all' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));

  const count = {
    start: rows.filter(r => !r.sheet && r.booking && r.date >= today && r.date <= plus(today, 7)).length,
    draft: sheets.filter(s => s.status === 'draft').length,
    final: sheets.filter(s => s.status === 'final' && (s.event_date ?? '') >= today).length,
    after: sheets.filter(s => s.status === 'final' && !!s.event_date && s.event_date < today).length,
  };

  const start = async (b?: Booking) => {
    const row: Partial<ReqSheet> = b
      ? { booking_id: b.id, title: b.customer?.name ?? '', event_type: b.event_type, event_date: b.event_date, meals: mealsFor(b), goods_at: '', status: 'draft', is_history: false }
      : { booking_id: null, title: 'Old sheet', event_type: '', event_date: null, meals: [{ label: 'Meal', guests: 0 }], goods_at: '', status: 'done', is_history: true };
    try { const [made] = await save.mutateAsync(row); onOpen(made.id); } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not start the sheet'); }
  };
  const blank = () => printDoc(() => reqSheetDoc({ sheet: { meals: [], title: '', event_type: '', event_date: null, goods_at: '' } as unknown as ReqSheet, sections, items, lines: [] }, { prices: false, blank: true }));
  const owner = role === 'owner' || role === 'manager';

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Requirement sheets</h1><div className="sub">One sheet per event: what to buy, bring and book. Filled by the head chef.</div></div>
        <div className="page-head-r">
          <button type="button" className="ui-btn" onClick={blank} disabled={!items.length}>Print blank sheet</button>
          {owner && <button type="button" className="ui-btn" disabled={save.isPending} onClick={() => start()}>Add old sheet</button>}
        </div>
      </div>
      <div className="ki-tiles">
        <div className="ki-tile"><span>To start</span><b>{count.start}</b><span>events in the next 7 days</span></div>
        <div className="ki-tile"><span>Being filled</span><b>{count.draft}</b></div>
        <div className="ki-tile"><span>Final, to buy</span><b>{count.final}</b></div>
        <div className="ki-tile"><span>After the event</span><b>{count.after}</b><span>left over to note</span></div>
      </div>
      <div className="ki-bar">
        <div className="page-tabs" role="tablist">{TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}</div>
        <input type="search" aria-label="Search sheets" placeholder="Customer, event or date" value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      <div className="ki-card">
        {shown.length ? (
          <table className="ki-list">
            <thead><tr><th scope="col">Date</th><th scope="col">Event</th><th scope="col" className="keep">Sheet</th><th scope="col">Guests</th></tr></thead>
            <tbody>{shown.map(r => {
              const s = r.sheet;
              const meals = s?.meals ?? (r.booking ? mealsFor(r.booking) : []);
              const others = r.date ? sameDay(r.date) : 0;
              return (
                <tr key={s?.id ?? r.booking!.id}>
                  <td className="ki-num">{r.date ? formatDateIST(r.date, 'EEE d MMM') : '—'}</td>
                  <td>
                    <b>{titleOf(r)}</b>
                    <div className="ki-muted">{[r.booking?.event_type ?? s?.event_type, r.booking?.venue, s?.is_history && 'Old sheet'].filter(Boolean).join(' · ')}</div>
                    {others > 1 && s && !s.is_history && <button type="button" className="ki-link" onClick={() => onOpen(`day/${r.date}`)}>{`${others} sheets this day · one combined list`}</button>}
                  </td>
                  <td className="keep">
                    {s ? <>
                      <span className={`ki-chip ${s.status === 'final' ? 'blue' : s.status === 'done' ? 'green' : 'amber'}`}>{STATUS[s.status]}</span>{' '}
                      <button type="button" className="ki-link" onClick={() => onOpen(s.id)}>{s.status === 'draft' ? 'Continue' : s.status === 'final' && r.date < today ? 'Note left over' : 'Open'}</button>
                    </> : role !== 'support' && <button type="button" className="ui-btn primary" disabled={save.isPending} onClick={() => start(r.booking)}>Start sheet</button>}
                  </td>
                  <td className="ki-num">{meals.map(m => m.guests).join(' + ') || '—'}</td>
                </tr>
              );
            })}</tbody>
          </table>
        ) : <div className="ki-empty"><b>No sheets here</b>Confirmed bookings show up here with a button to start their sheet.</div>}
      </div>
    </div>
  );
};

export default SheetsList;
