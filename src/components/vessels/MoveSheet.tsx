import React from 'react';
import toast from 'react-hot-toast';
import { bookingTitle, eventDays, eventFacts, eventTitle, lastDay } from '../labour/events';
import { CATEGORIES, SheetLine, missing, rentCost } from './stock';
import { movesApi } from '../../hooks/useKitchen';
import { formatDateIST } from '../../lib/ist';
import { inr } from '../../lib/money';
import type { WorkSettings } from '../../hooks/useCompany';
import type { Booking } from '../../types';
import type { Equipment, EquipmentMove } from '../../types/kitchen';

interface Props {
  booking: Booking; lines: SheetLine[]; items: Equipment[]; bookings: Map<string, Booking>; today: string;
  mode: WorkSettings['vessels']; showMoney: boolean; canEdit: boolean;
}
type Field = 'needed' | 'sent' | 'returned' | 'rented';

// Saves on leaving the box; the key resets it when the saved value changes.
const NumCell: React.FC<{ label: string; value: number; disabled: boolean; onSave: (v: number) => void }> = ({ label, value, disabled, onSave }) => (
  <input key={value} type="number" min={0} className="eq-num" aria-label={label} defaultValue={value} disabled={disabled}
    onBlur={e => { const v = Math.max(0, Math.floor(Number(e.target.value) || 0)); if (v !== value) onSave(v); }} />
);

// One event's sheet: needed, sent, came back and rented per item, with shortfall, clash and missing.
const MoveSheet: React.FC<Props> = ({ booking, lines, items, bookings, today, mode, showMoney, canEdit }) => {
  const save = movesApi.useSave();
  const patch = movesApi.usePatch();
  const remove = movesApi.useRemove();
  const over = lastDay(booking) < today;
  const fail = (e: Error) => toast.error(e.message);
  const set = (m: EquipmentMove, field: Field, v: number) => patch.mutate({ id: m.id, [field]: v }, { onError: fail });
  const onSheet = new Set(lines.map(l => l.item.id));
  const addable = items.filter(i => !onSheet.has(i.id));
  const add = (id: string) => id && save.mutate({ equipment_id: id, booking_id: booking.id, needed: 0, sent: 0, returned: 0, rented: 0, notes: '' }, { onError: fail });
  const toSend = lines.filter(l => l.move.sent < l.move.needed).map(l => ({ ...l.move, sent: l.move.needed }));
  const day = formatDateIST(booking.event_date, 'dd MMM yyyy');
  const cols: [Field, string][] = [['needed', 'Needed'], ['sent', 'Sent'], ['returned', 'Came back'], ...(mode !== 'own' ? [['rented', 'Rented'] as [Field, string]] : [])];

  const note = (l: SheetLine) => {
    const facts = [`need ${l.move.needed}`, mode !== 'rent' && `own ${l.item.owned}`, l.move.rented > 0 && `rented ${l.move.rented}`].filter(Boolean).join(' · ');
    const others = l.theirs.map(o => bookingTitle(bookings, o.booking_id)).join(', ');
    const from = l.item.rent_from ? ` from ${l.item.rent_from}` : '';
    return l.clash
      ? `Clash · ${l.item.name} on ${day}: ${facts} · ${others} need ${l.othersDraw} the same day. Rent ${l.shortfall}${from}?`
      : `${l.item.name}: ${facts}. Rent ${l.shortfall}${from}?`;
  };

  const status = (l: SheetLine) => {
    const lost = missing(l.move);
    return <>
      {l.clash && <span className="ki-chip red">Clash</span>}
      {l.shortfall > 0 && <span className="ki-chip amber">{`Short ${l.shortfall}`}</span>}
      {l.move.rented > 0 && <span className="ki-chip blue">{`Rented ${l.move.rented}`}</span>}
      {lost > 0 && (over || l.move.returned > 0) && <span className="ki-chip red">{`${lost} missing`}</span>}
      {l.move.sent > 0 && !lost && <span className="ki-chip green">All back</span>}
    </>;
  };

  return (
    <section className="ki-card eq-sheet" aria-label={`Sheet · ${eventTitle(booking)}`}>
      <div className="eq-head">
        <div><b>{eventTitle(booking)}</b><div className="ki-muted">{eventFacts(booking)}</div></div>
        {canEdit && toSend.length > 0 && <button type="button" className="ui-btn" onClick={() => save.mutate(toSend, { onError: fail })}>Mark all sent</button>}
      </div>
      {lines.filter(l => l.shortfall > 0).map(l => (
        <div key={l.move.id} className={`ki-note${l.clash ? ' bad' : ''}`}>
          <span>{note(l)}</span>
          {canEdit && mode !== 'own' && <button type="button" className="ki-link" onClick={() => set(l.move, 'rented', l.move.rented + l.shortfall)}>{`Mark ${l.shortfall} rented`}</button>}
        </div>
      ))}
      {lines.length ? (
        <div className="eq-scroll"><table className="ki-list">
          <thead><tr>
            <th scope="col">Item</th>
            {cols.map(([f, label]) => <th key={f} scope="col" className="r keep">{label}</th>)}
            <th scope="col" className="keep">Status</th>
            {canEdit && <th scope="col" className="keep"><span className="st-sr">Actions</span></th>}
          </tr></thead>
          <tbody>
            {lines.map(l => (
              <tr key={l.move.id}>
                <td><b>{l.item.name}</b><div className="ki-muted">{CATEGORIES.find(c => c.id === l.item.category)?.label}</div></td>
                {cols.map(([f, label]) => <td key={f} className="r keep"><NumCell label={`${label} · ${l.item.name}`} value={l.move[f]} disabled={!canEdit} onSave={v => set(l.move, f, v)} /></td>)}
                <td className="keep"><span className="eq-status">{status(l)}</span></td>
                {canEdit && <td className="keep r">{!l.move.sent && !l.move.returned && (
                  <button type="button" className="ki-link" aria-label={`Remove ${l.item.name} from this event`} onClick={() => remove.mutate(l.move.id, { onError: fail })}>×</button>
                )}</td>}
              </tr>
            ))}
          </tbody>
        </table></div>
      ) : <div className="ki-empty">Nothing on this event yet. Add the vessels and tent pieces it needs.</div>}
      <div className="eq-foot">
        {canEdit && addable.length > 0 && (
          <select className="st-select" aria-label="Add an item to this event" value="" onChange={e => add(e.target.value)}>
            <option value="">+ Add item</option>
            {CATEGORIES.map(c => {
              const group = addable.filter(i => i.category === c.id);
              return group.length ? <optgroup key={c.id} label={c.label}>{group.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup> : null;
            })}
          </select>
        )}
        {showMoney && mode !== 'own' && lines.some(l => l.move.rented > 0) && (
          <span className="ki-muted">{`Rent ${inr(rentCost(lines.map(l => l.move), new Map(items.map(i => [i.id, i])), eventDays(booking)))} · ${eventDays(booking)} day${eventDays(booking) > 1 ? 's' : ''}`}</span>
        )}
      </div>
    </section>
  );
};

export default MoveSheet;
