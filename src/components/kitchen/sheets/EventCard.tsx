import React, { useEffect, useState } from 'react';
import { formatDateIST } from '../../../lib/ist';
import type { Booking } from '../../../types';
import type { Meal, ReqSheet } from '../../../types/kitchen';

interface Props { sheet: ReqSheet; booking?: Booking; locked: boolean; onSave: (p: Partial<ReqSheet>) => void }

// The event a sheet is for: meals with their guests (the numbers everything scales by) and when goods must arrive.
const EventCard: React.FC<Props> = ({ sheet, booking, locked, onSave }) => {
  const [meals, setMeals] = useState<Meal[]>(sheet.meals);
  const [head, setHead] = useState({ title: sheet.title, event_type: sheet.event_type, event_date: sheet.event_date ?? '', goods_at: sheet.goods_at });
  useEffect(() => setMeals(sheet.meals), [sheet.meals]);
  const setMeal = (i: number, p: Partial<Meal>) => setMeals(m => m.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const saveMeals = (next = meals) => { if (JSON.stringify(next) !== JSON.stringify(sheet.meals)) onSave({ meals: next }); };
  const saveHead = (k: keyof typeof head) => { if ((sheet[k] ?? '') !== head[k]) onSave({ [k]: head[k] || (k === 'event_date' ? null : '') }); };
  const when = booking ? [formatDateIST(booking.event_date, 'EEE d MMM'), booking.venue].filter(Boolean).join(' · ') : '';

  return (
    <section className="ki-card ks-event" aria-label="Event">
      {booking ? (
        <div><span className="ki-muted">Event</span><b>{`${booking.customer?.name ?? 'Customer'} · ${booking.event_type}`}</b><span className="ki-muted">{when}</span></div>
      ) : (
        <div className="ks-old">
          <label className="st-field"><span>Name</span><input value={head.title} disabled={locked} onChange={e => setHead({ ...head, title: e.target.value })} onBlur={() => saveHead('title')} /></label>
          <label className="st-field"><span>Event type</span><input value={head.event_type} disabled={locked} placeholder="Wedding" onChange={e => setHead({ ...head, event_type: e.target.value })} onBlur={() => saveHead('event_type')} /></label>
          <label className="st-field"><span>Date</span><input type="date" value={head.event_date} disabled={locked} onChange={e => setHead({ ...head, event_date: e.target.value })} onBlur={() => saveHead('event_date')} /></label>
        </div>
      )}
      <div className="ks-meals" role="group" aria-label="Meals and guests">
        {meals.map((m, i) => (
          <div key={i} className="ks-meal">
            <input aria-label="Meal" value={m.label} disabled={locked} onChange={e => setMeal(i, { label: e.target.value })} onBlur={() => saveMeals()} />
            <input aria-label={`Guests at ${m.label}`} type="number" min={0} value={m.guests || ''} disabled={locked} onChange={e => setMeal(i, { guests: Number(e.target.value) || 0 })} onBlur={() => saveMeals()} />
            <span className="ki-muted">guests</span>
            {meals.length > 1 && !locked && <button type="button" className="ks-why" aria-label={`Remove ${m.label}`} onClick={() => { const next = meals.filter((_, j) => j !== i); setMeals(next); saveMeals(next); }}>×</button>}
          </div>
        ))}
        {!locked && <button type="button" className="ui-btn" onClick={() => { const next = [...meals, { label: 'Dinner', guests: meals[0]?.guests ?? 0, date: meals[meals.length - 1]?.date }]; setMeals(next); saveMeals(next); }}>+ Meal</button>}
      </div>
      <label className="st-field ks-goods"><span>Goods to reach the venue</span>
        <input value={head.goods_at} disabled={locked} placeholder="Thu 11 Dec, 6 pm" onChange={e => setHead({ ...head, goods_at: e.target.value })} onBlur={() => saveHead('goods_at')} />
      </label>
    </section>
  );
};

export default EventCard;
