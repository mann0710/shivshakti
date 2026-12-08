import React, { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import { Foot } from '../settings/SettingsDialogs';
import { ROLES, busyElsewhere, shiftAmount, shiftRate } from './wages';
import { bookingTitle, eventFacts, eventTitle } from './events';
import { shiftsApi } from '../../hooks/useKitchen';
import { inr } from '../../lib/money';
import type { Booking } from '../../types';
import type { Worker, WorkerShift } from '../../types/kitchen';
import '../../styles/labour.css';

interface Props { booking: Booking; workers: Worker[]; shifts: WorkerShift[]; bookings: Map<string, Booking>; onClose: () => void }
interface Pick { on: boolean; days: string; rate: string }

// Tick who works this event; each tick is one worker_shifts row on the event date.
const AssignDialog: React.FC<Props> = ({ booking, workers, shifts, bookings, onClose }) => {
  const save = shiftsApi.useSave();
  const remove = shiftsApi.useRemove();
  const mine = new Map(shifts.filter(s => s.booking_id === booking.id).map(s => [s.worker_id, s]));
  const [picks, setPicks] = useState<Record<string, Pick>>(() => Object.fromEntries(workers.map(w => {
    const s = mine.get(w.id);
    return [w.id, { on: !!s, days: String(s?.days ?? 1), rate: String(s?.rate ?? shiftRate(w)) }];
  })));
  const [dirty, setDirty] = useState(false);
  const busy = save.isPending || remove.isPending;
  const set = (id: string, p: Partial<Pick>) => { setDirty(true); setPicks(x => ({ ...x, [id]: { ...x[id], ...p } })); };

  // Inactive workers stay listed only while they are already on this event.
  const shown = workers.filter(w => picks[w.id] && (w.active || mine.has(w.id)));
  const chosen = shown.filter(w => picks[w.id].on);
  const total = chosen.reduce((t, w) => t + shiftAmount({ days: Number(picks[w.id].days), rate: Number(picks[w.id].rate) }), 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Paid shifts are locked; existing rows keep their id so the upsert updates instead of hitting the unique key.
    const rows = chosen.filter(w => !mine.get(w.id)?.paid_on).map(w => {
      const s = mine.get(w.id);
      return {
        id: s?.id, worker_id: w.id, booking_id: booking.id, work_date: s?.work_date ?? booking.event_date,
        days: Math.max(0.5, Number(picks[w.id].days) || 1), rate: Math.max(0, Number(picks[w.id].rate) || 0), paid_on: null, paid_mode: '' as const,
      };
    });
    const gone = shown.filter(w => !picks[w.id].on && mine.has(w.id) && !mine.get(w.id)!.paid_on).map(w => mine.get(w.id)!.id);
    try {
      if (rows.length) await save.mutateAsync(rows);
      if (gone.length) await remove.mutateAsync(gone);
      toast.success(`${chosen.length} on ${eventTitle(booking)}`);
      onClose();
    } catch (err) { toast.error((err as Error).message); }
  };

  return (
    <Modal title={`Workers · ${eventTitle(booking)}`} width={620} onClose={onClose} busy={busy} dirty={dirty}
      footer={<Foot onClose={onClose} primary="Save" busy={busy} form="assign-form" />}>
      <form id="assign-form" className="lb-assign" onSubmit={submit}>
        <p className="ki-muted">{`${eventFacts(booking)} · ${chosen.length} picked · ${inr(total)}`}</p>
        {!shown.length && <div className="ki-empty">Add workers on the Workers tab first.</div>}
        {ROLES.map(r => {
          const group = shown.filter(w => w.role === r.id);
          if (!group.length) return null;
          return (
            <fieldset key={r.id}>
              <legend>{`${r.many} · ${group.filter(w => picks[w.id].on).length} of ${group.length}`}</legend>
              {group.map(w => {
                const p = picks[w.id];
                const paid = !!mine.get(w.id)?.paid_on;
                const elsewhere = busyElsewhere(shifts, w.id, booking.event_date, booking.id).map(s => bookingTitle(bookings, s.booking_id));
                return (
                  <div key={w.id} className="lb-row">
                    <label className="st-check"><input type="checkbox" checked={p.on} disabled={paid} onChange={e => set(w.id, { on: e.target.checked })} />{w.name}</label>
                    {paid && <span className="ki-chip green">Paid</span>}
                    {elsewhere.length > 0 && <span className="ki-chip amber">{`Also on ${elsewhere.join(', ')}`}</span>}
                    {p.on && !paid && (
                      <span className="lb-nums">
                        <label>Days<input type="number" min={0.5} step={0.5} aria-label={`Days for ${w.name}`} value={p.days} onChange={e => set(w.id, { days: e.target.value })} /></label>
                        <label>₹ / day<input type="number" min={0} aria-label={`Rate for ${w.name}, ₹ per day`} value={p.rate} onChange={e => set(w.id, { rate: e.target.value })} /></label>
                      </span>
                    )}
                  </div>
                );
              })}
            </fieldset>
          );
        })}
      </form>
    </Modal>
  );
};

export default AssignDialog;
