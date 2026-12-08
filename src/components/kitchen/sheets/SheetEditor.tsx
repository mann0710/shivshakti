import React, { useMemo, useState } from 'react';
import { useBookings } from '../../../hooks/useBookings';
import { suppliersApi } from '../../../hooks/useKitchen';
import { printDoc } from '../../../lib/docs/output';
import { purchaseListDoc, reqSheetDoc } from '../../../lib/docs/reqSheetDoc';
import { inr } from '../../../lib/money';
import { afterEventPicks, filled, guestsMoved, perPlate, sheetCost } from '../../../lib/kitchen/sheet';
import { MIN_SHEETS } from '../../../lib/kitchen/suggest';
import { guestsOf } from '../../../types/kitchen';
import EventCard from './EventCard';
import SheetRow from './SheetRow';
import { AfterEventDialog, FillAllDialog, WhyDialog } from './SheetDialogs';
import { useSheet } from './useSheet';
import { useSheetActions } from './useSheetActions';

const STATUS = { draft: 'Being filled', final: 'Final, to buy', done: 'Done' } as const;

// One event's requirement sheet: the head chef's quantities, suggestions, and for owners the prices and cost.
const SheetEditor: React.FC<{ id: string; onBack: () => void }> = ({ id, onBack }) => {
  const data = useSheet(id);
  const { sheet, items, sections, lines, byItem, suggestions, money, work, role } = data;
  const { data: bookings = [] } = useBookings();
  const { data: suppliers = [] } = suppliersApi.useList(undefined, money);
  const booking = bookings.find(b => b.id === sheet?.booking_id);
  const act = useSheetActions(data, booking);
  const [section, setSection] = useState<string>('');
  const [search, setSearch] = useState('');
  const [onlyFilled, setOnlyFilled] = useState(false);
  const [why, setWhy] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'fill' | 'after' | null>(null);

  const active = useMemo(() => items.filter(i => i.active), [items]);
  const itemMap = useMemo(() => new Map(items.map(i => [i.id, i])), [items]);
  const q = search.trim().toLowerCase();
  const shown = active.filter(i => (q ? `${i.name_en} ${i.name_gu}`.toLowerCase().includes(q) : !section || i.section_id === section)
    && (!onlyFilled || Number(byItem.get(i.id)?.qty) > 0));
  const filledIn = (secId: string) => active.some(i => i.section_id === secId && Number(byItem.get(i.id)?.qty) > 0);

  if (!sheet) return <div className="page"><button type="button" className="ki-link" onClick={onBack}>‹ Requirement sheets</button><p className="ki-empty">{data.isLoading ? 'Loading…' : 'This sheet is not here any more.'}</p></div>;

  // Old sheets stay editable: they only feed suggestions.
  const locked = (sheet.status !== 'draft' && !sheet.is_history) || role === 'support';
  const cost = sheetCost(lines);
  const title = booking ? `${booking.customer?.name ?? 'Customer'} · ${booking.event_type}` : sheet.title || sheet.event_type;
  const doc = { sheet, booking, sections, items, lines };
  const fillRows = act.fillRows().map(i => ({ item: i, qty: suggestions.get(i.id)!.qty, section: sections.find(s => s.id === i.section_id)?.name_en ?? 'Other' }));
  const whyItem = why ? itemMap.get(why) : undefined;

  return (
    <div className="page ks-page">
      <button type="button" className="ki-link" onClick={onBack}>‹ Requirement sheets</button>
      <div className="page-head">
        <div><h1>Requirement sheet</h1><div className="sub">{money ? 'Owner view · saved as you type' : 'Kitchen view: quantities only, no prices or money'}</div></div>
        <div className="page-head-r">
          <span className={`ki-chip ${sheet.status === 'final' ? 'blue' : sheet.status === 'done' ? 'green' : 'amber'}`}>{STATUS[sheet.status]}</span>
          <button type="button" className="ui-btn" onClick={() => printDoc(() => reqSheetDoc(doc, { prices: money, units: work.sheetColumns !== 'qty' }))}>Print</button>
          {money && <button type="button" className="ui-btn" onClick={() => printDoc(() => reqSheetDoc(doc, { prices: false, units: work.sheetColumns !== 'qty' }))}>Kitchen copy</button>}
          {money && sheet.status !== 'draft' && <button type="button" className="ui-btn" onClick={() => printDoc(() => purchaseListDoc([sheet], lines, items, suppliers, title))}>Purchase lists</button>}
          {!locked && !sheet.is_history && <button type="button" className="ui-btn primary" disabled={act.busy} onClick={act.markFinal}>Mark final</button>}
          {sheet.status !== 'draft' && !sheet.is_history && money && role !== 'support' && <>
            <button type="button" className="ui-btn" disabled={act.busy} onClick={act.reopen}>Reopen</button>
            {(sheet.status === 'final' || work.leftovers) && <button type="button" className="ui-btn primary" disabled={act.busy} onClick={() => (work.leftovers ? setDialog('after') : act.markDone())}>
              {sheet.status === 'done' ? 'Note left over' : 'After the event'}</button>}
          </>}
        </div>
      </div>

      {guestsMoved(sheet, booking) && booking && (
        <div className="ki-note bad" role="status">
          <span style={{ flex: 1 }}>{`Guests changed after this sheet was final: ${sheet.guests_at_final} → ${booking.guest_count}. Typed numbers never change by themselves.`}</span>
          <button type="button" className="ui-btn primary" disabled={act.busy} onClick={act.rescale}>Rescale untyped items</button>
          <button type="button" className="ui-btn" disabled={act.busy} onClick={act.reopen}>Reopen sheet</button>
          <button type="button" className="ui-btn" disabled={act.busy} onClick={act.keepGuests}>Keep as is</button>
        </div>
      )}
      {work.suggestions !== 'off' && data.pastCount < MIN_SHEETS && !locked && (
        <div className="ki-note"><span>{`No suggestions yet. Suggestions start after ${MIN_SHEETS} finished sheets for this company. Until then the chef types everything, like on paper.`}</span></div>
      )}

      <EventCard sheet={sheet} booking={booking} locked={locked} onSave={p => act.patch(p)} />

      <div className="ks-body">
        <nav className="ks-sections" aria-label="Sections">
          <button type="button" aria-pressed={!section} onClick={() => setSection('')}>All items</button>
          {sections.map(s => (
            <button key={s.id} type="button" aria-pressed={section === s.id} onClick={() => { setSection(s.id); setSearch(''); }}>
              {s.name_gu && <span className="ks-gu" translate="no">{s.name_gu}</span>}<span>{s.name_en}</span>{filledIn(s.id) && <span aria-label="has quantities"> ✓</span>}
            </button>
          ))}
        </nav>
        <div className="ki-card ks-items">
          <div className="ki-bar ks-tools">
            <input type="search" aria-label="Find item" placeholder="Find item: kaju, કાજુ" value={search} onChange={e => setSearch(e.target.value)} />
            <label className="ks-check"><input type="checkbox" checked={onlyFilled} onChange={e => setOnlyFilled(e.target.checked)} /> Show only filled</label>
            {!locked && suggestions.size > 0 && <button type="button" className="ui-btn" onClick={() => setDialog('fill')}>Fill all suggestions</button>}
            <span className="ki-muted">{`${filled(lines)} of ${active.length} filled`}</span>
          </div>
          {shown.length ? (
            <table className="ki-list ks-table">
              <thead><tr><th scope="col">Item</th><th scope="col" className="keep">Quantity</th>{money && <th scope="col" className="r">Price</th>}{money && <th scope="col" className="r">Amount</th>}{work.groceries === 'either' && <th scope="col">Who buys</th>}</tr></thead>
              <tbody>
                {shown.map(i => (
                  <SheetRow key={i.id} item={i} line={byItem.get(i.id)} hint={suggestions.get(i.id)} money={money} units={work.sheetColumns !== 'qty'}
                    who={work.groceries === 'either'} locked={locked} onSave={p => act.saveItem(i.id, p)} onWhy={() => setWhy(i.id)} />
                ))}
              </tbody>
            </table>
          ) : <p className="ki-empty">{active.length ? 'No items match.' : 'No items yet. Add them in Kitchen › Items & suppliers.'}</p>}
        </div>
      </div>

      <div className="ki-tiles">
        <div className="ki-tile"><span>Items filled</span><b>{`${filled(lines)} of ${active.length}`}</b></div>
        <div className="ki-tile"><span>Sections done</span><b>{`${sections.filter(s => filledIn(s.id)).length} of ${sections.length}`}</b></div>
        {money && <div className="ki-tile"><span>We buy</span><b>{inr(cost.total)}</b>{cost.noPrice > 0 && <span>{`${cost.noPrice} items have no price`}</span>}</div>}
        {money && <div className="ki-tile"><span>Cost per plate</span><b>{guestsOf(sheet.meals) ? inr(perPlate(cost.total, sheet.meals)) : '—'}</b></div>}
      </div>

      {whyItem && suggestions.get(whyItem.id) && <WhyDialog item={whyItem} hint={suggestions.get(whyItem.id)!} onUse={() => act.saveItem(whyItem.id, { qty: suggestions.get(whyItem.id)!.qty, typed: false })} onClose={() => setWhy(null)} />}
      {dialog === 'fill' && <FillAllDialog rows={fillRows} busy={act.busy} onFill={() => act.fillAll().then(() => setDialog(null))} onClose={() => setDialog(null)} />}
      {dialog === 'after' && <AfterEventDialog title={title} lines={afterEventPicks(lines)} items={itemMap} busy={act.busy} onSave={o => act.saveOutcomes(o).then(() => setDialog(null))} onClose={() => setDialog(null)} />}
    </div>
  );
};

export default SheetEditor;
