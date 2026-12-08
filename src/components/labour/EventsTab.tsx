import React, { useState } from 'react';
import AssignDialog from './AssignDialog';
import { ROLES, busyElsewhere, eventWageTotal, roleCounts } from './wages';
import { bookingTitle, eventFacts, eventTitle } from './events';
import { inr } from '../../lib/money';
import type { Booking } from '../../types';
import type { Worker, WorkerShift } from '../../types/kitchen';
import '../../styles/labour.css';

interface Props { events: Booking[]; workers: Worker[]; shifts: WorkerShift[]; bookings: Map<string, Booking>; canEdit: boolean }

// Upcoming events with who is on each, role counts, wage total and double bookings.
const EventsTab: React.FC<Props> = ({ events, workers, shifts, bookings, canEdit }) => {
  const [open, setOpen] = useState<Booking | null>(null);
  const byId = new Map(workers.map(w => [w.id, w]));
  const nameOf = (id: string) => byId.get(id)?.name ?? 'Removed worker';

  if (!events.length) return <div className="ki-card ki-empty"><b>No upcoming events</b>Bookings from today on show here.</div>;

  return (
    <>
      {events.map(b => {
        const mine = shifts.filter(s => s.booking_id === b.id);
        const counts = roleCounts(mine, byId);
        const countText = ROLES.filter(r => counts[r.id]).map(r => `${r.many} ${counts[r.id]}`).join(' · ');
        const clashes = mine.flatMap(s => busyElsewhere(shifts, s.worker_id, s.work_date, b.id)
          .map(o => `${nameOf(s.worker_id)} is also on ${bookingTitle(bookings, o.booking_id)} that day.`));
        return (
          <section key={b.id} className="ki-card lb-event" aria-label={eventTitle(b)}>
            <div className="lb-event-head">
              <div><b>{eventTitle(b)}</b><div className="ki-muted">{eventFacts(b)}</div></div>
              {canEdit && <button type="button" className="ui-btn primary" onClick={() => setOpen(b)}>{mine.length ? 'Change workers' : 'Assign workers'}</button>}
            </div>
            <p>{mine.length ? `${mine.length} assigned · ${countText} · wages ${inr(eventWageTotal(shifts, b.id))}` : 'No one assigned yet.'}</p>
            {mine.length > 0 && <p className="ki-muted">{mine.map(s => nameOf(s.worker_id)).join(', ')}</p>}
            {clashes.map(c => <div key={c} className="ki-note">{c}</div>)}
          </section>
        );
      })}
      {open && <AssignDialog booking={open} workers={workers} shifts={shifts} bookings={bookings} onClose={() => setOpen(null)} />}
    </>
  );
};

export default EventsTab;
