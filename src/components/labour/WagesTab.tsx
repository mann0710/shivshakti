import React, { useState } from 'react';
import PayDialog from './PayDialog';
import { roleLabel, shiftAmount, sumShifts, unpaidByWorker } from './wages';
import { bookingTitle } from './events';
import { formatDateIST } from '../../lib/ist';
import { inr } from '../../lib/money';
import type { Booking } from '../../types';
import type { Worker, WorkerShift } from '../../types/kitchen';
import '../../styles/labour.css';

interface Props { workers: Worker[]; shifts: WorkerShift[]; bookings: Map<string, Booking>; today: string; canPay: boolean }

const MODE: Record<string, string> = { cash: 'Cash', upi: 'UPI', bank: 'Bank' };

// Unpaid shifts per worker with Mark paid, then paid history for one month.
const WagesTab: React.FC<Props> = ({ workers, shifts, bookings, today, canPay }) => {
  const [paying, setPaying] = useState<{ name: string; shifts: WorkerShift[] } | null>(null);
  const [month, setMonth] = useState(today.slice(0, 7));
  const byId = new Map(workers.map(w => [w.id, w]));
  const nameOf = (id: string) => byId.get(id)?.name ?? 'Removed worker';
  const where = (s: WorkerShift) => `${bookingTitle(bookings, s.booking_id)} · ${formatDateIST(s.work_date, 'dd MMM yyyy')}`;
  const unpaid = unpaidByWorker(shifts);
  const paid = shifts.filter(s => s.paid_on?.startsWith(month)).sort((a, b) => (b.paid_on ?? '').localeCompare(a.paid_on ?? ''));

  return (
    <>
      <h2 className="lb-h2">{unpaid.length ? `Wages to pay · ${inr(unpaid.reduce((t, w) => t + w.total, 0))}` : 'Wages to pay'}</h2>
      {!unpaid.length && <div className="ki-card ki-empty">Nothing to pay. Wages show here once workers are assigned to events.</div>}
      {unpaid.map(g => (
        <section key={g.workerId} className="ki-card" aria-label={nameOf(g.workerId)}>
          <div className="lb-event-head lb-pad">
            <div><b>{nameOf(g.workerId)}</b><div className="ki-muted">{`${byId.get(g.workerId) ? roleLabel(byId.get(g.workerId)!.role) : ''} · ${g.shifts.length} unpaid · ${inr(g.total)}`}</div></div>
            {canPay && <button type="button" className="ui-btn primary" onClick={() => setPaying({ name: nameOf(g.workerId), shifts: g.shifts })}>{`Pay all ${inr(g.total)}`}</button>}
          </div>
          <table className="ki-list">
            <thead><tr><th scope="col">Event</th><th scope="col" className="r">Days</th><th scope="col" className="r">Rate</th><th scope="col" className="r keep">Amount</th><th scope="col" className="keep"><span className="st-sr">Actions</span></th></tr></thead>
            <tbody>
              {g.shifts.map(s => (
                <tr key={s.id}>
                  <td>{where(s)}</td>
                  <td className="r num">{s.days}</td>
                  <td className="r num">{inr(s.rate)}</td>
                  <td className="r num keep">{inr(shiftAmount(s))}</td>
                  <td className="r keep">{canPay && g.shifts.length > 1 && <button type="button" className="ki-link" onClick={() => setPaying({ name: nameOf(g.workerId), shifts: [s] })}>Pay</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}

      <div className="lb-event-head">
        <h2 className="lb-h2">{`Paid · ${inr(sumShifts(paid))}`}</h2>
        <label className="ki-muted lb-month">Month<input type="month" value={month} max={today.slice(0, 7)} onChange={e => setMonth(e.target.value || today.slice(0, 7))} /></label>
      </div>
      <div className="ki-card">
        {paid.length ? (
          <table className="ki-list">
            <thead><tr><th scope="col">Worker</th><th scope="col">Event</th><th scope="col">Paid</th><th scope="col" className="r keep">Amount</th></tr></thead>
            <tbody>
              {paid.map(s => (
                <tr key={s.id}>
                  <td>{nameOf(s.worker_id)}</td>
                  <td>{where(s)}</td>
                  <td>{[formatDateIST(s.paid_on ?? '', 'dd MMM yyyy'), MODE[s.paid_mode]].filter(Boolean).join(' · ')}</td>
                  <td className="r num keep">{inr(shiftAmount(s))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="ki-empty">Nothing paid in this month.</div>}
      </div>
      {paying && <PayDialog name={paying.name} shifts={paying.shifts} onClose={() => setPaying(null)} />}
    </>
  );
};

export default WagesTab;
