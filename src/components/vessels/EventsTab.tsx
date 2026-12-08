import React, { useState } from 'react';
import MoveSheet from './MoveSheet';
import { eventFacts, eventTitle, lastDay } from '../labour/events';
import { missing, sheetLines } from './stock';
import type { WorkSettings } from '../../hooks/useCompany';
import type { Booking } from '../../types';
import type { Equipment, EquipmentMove } from '../../types/kitchen';
import '../../styles/vessels.css';

interface Props {
  events: Booking[]; items: Equipment[]; moves: EquipmentMove[]; bookingList: Booking[]; bookings: Map<string, Booking>;
  today: string; mode: WorkSettings['vessels']; showMoney: boolean; canEdit: boolean;
}

// Pick an event (upcoming, or past with pieces still out) and work its sheet.
const EventsTab: React.FC<Props> = ({ events, items, moves, bookingList, bookings, today, mode, showMoney, canEdit }) => {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const byId = new Map(items.map(i => [i.id, i]));
  const picked = events.find(e => e.id === pickedId) ?? events[0];

  if (!events.length) return <div className="ki-card ki-empty"><b>No upcoming events</b>Bookings from today on show here, and past ones until everything is back.</div>;

  const summary = (b: Booking) => {
    const lines = sheetLines(b, moves, bookingList, byId);
    const over = lastDay(b) < today;
    const lost = over ? lines.reduce((t, l) => t + missing(l.move), 0) : 0;
    return [
      lines.length ? `${lines.length} item${lines.length > 1 ? 's' : ''}` : 'No sheet yet',
      lines.some(l => l.clash) && 'Clash',
      lines.some(l => l.shortfall > 0) && `${lines.filter(l => l.shortfall > 0).length} short`,
      lost > 0 && `${lost} missing`,
    ].filter(Boolean).join(' · ');
  };

  return (
    <>
      <div className="ki-card eq-events" role="group" aria-label="Events">
        {events.map(b => (
          <button key={b.id} type="button" className="eq-ev" aria-pressed={b.id === picked.id} onClick={() => setPickedId(b.id)}>
            <b>{eventTitle(b)}</b>
            <span className="ki-muted">{`${eventFacts(b)} · ${summary(b)}`}</span>
          </button>
        ))}
      </div>
      <MoveSheet key={picked.id} booking={picked} lines={sheetLines(picked, moves, bookingList, byId)} items={items} bookings={bookings}
        today={today} mode={mode} showMoney={showMoney} canEdit={canEdit} />
    </>
  );
};

export default EventsTab;
