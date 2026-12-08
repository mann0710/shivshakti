import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useUpdateBooking } from '../../hooks/useBookings';
import { useRole } from '../../hooks/useRole';
import { docContext } from '../../lib/docs/context';
import { formatDateIST, todayIST } from '../../lib/ist';
import { inr } from '../../lib/money';
import { whatsApp } from '../catering/InvoiceActions';
import { Section } from './EventSections';
import { Picks, optsOf } from '../ui/Picks';
import type { Booking } from '../../types';

export const LEAD_SOURCES = ['Repeat', 'Referral', 'Instagram', 'Walk-in / call', 'JustDial', 'Other'];
export const LOST_REASONS = ['Price too high', 'Chose another caterer', 'Date not free', 'Event cancelled', 'No reply', 'Other'];
const daysTo = (date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${todayIST()}T00:00:00Z`)) / 864e5);

interface LogRow { id: string; action: 'insert' | 'update' | 'delete'; before: { amount: number; payment_mode: string } | null; after: { amount: number; payment_mode: string } | null; changed_by: string | null; changed_at: string }

// Every change to this booking's payments, newest first (20261210_kitchen.sql payment_log).
function usePaymentLog(bookingId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['payment_log', bookingId],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from('payment_log').select('id, action, before, after, changed_by, changed_at')
        .or(`after->>booking_id.eq.${bookingId},before->>booking_id.eq.${bookingId}`).order('changed_at', { ascending: false });
      if (error) return [] as LogRow[];
      return data as LogRow[];
    },
  });
}

const pay = (p: LogRow['after']) => (p ? `${inr(Number(p.amount))} ${p.payment_mode ?? ''}`.trim() : '');
const logText = (r: LogRow) => (r.action === 'insert' ? `Added payment ${pay(r.after)}` : r.action === 'delete' ? `Deleted payment ${pay(r.before)}` : `Payment ${pay(r.before)} → ${pay(r.after)}`);

// Event page follow-ups: final guest count, where the enquiry came from, why it was lost, feedback and payment history.
const EventFollowUp: React.FC<{ booking: Booking }> = ({ booking: b }) => {
  const role = useRole();
  const owner = role === 'owner' || role === 'manager';
  const money = owner || role === 'support';
  const update = useUpdateBooking();
  const shop = docContext().settings.catering_name;
  const { data: log = [] } = usePaymentLog(b.id, money);
  const [guests, setGuests] = useState(String(b.guest_count || ''));
  const [note, setNote] = useState(b.feedback_note ?? '');
  const save = (p: Partial<Booking>, done?: string) => update.mutateAsync({ id: b.id, ...p }).then(() => done && toast.success(done), e => toast.error(e?.message || 'Could not save'));
  const left = daysTo(b.event_date);
  const after = left < 0 && b.status !== 'cancelled';
  const askGuests = owner && b.status === 'confirmed' && left >= 0 && left <= 10;
  const ask = `Thank you for choosing ${shop} for the ${b.event_type.toLowerCase()}! How was the food? Reply 1 to 5.`; // i18n-skip

  return (
    <Section title="Follow-up">
      <div className="ev-list">
        {askGuests && (
          <div className="ev-row">
            <span><b>{b.guests_confirmed_at ? `Final guests confirmed on ${formatDateIST(b.guests_confirmed_at, 'd MMM')}` : `Confirm final guests · ${left} days to go`}</b>
              <small>Saved on the booking. A final requirement sheet then offers to rescale; make or change the invoice yourself.</small></span>
            <span style={{ display: 'flex', gap: 6 }}>
              <input type="number" min={0} aria-label="Final guest count" value={guests} onChange={e => setGuests(e.target.value)} style={{ width: 90, minHeight: 40 }} />
              <button type="button" className="ui-btn" disabled={update.isPending} onClick={() => save({ guest_count: Number(guests) || 0, guests_confirmed_at: new Date().toISOString() }, 'Guest count saved')}>Save count</button>
            </span>
          </div>
        )}
        <div className="ev-row"><span><b>Came from</b>
          <Picks hideLabel full={false} label="Came from" options={optsOf(LEAD_SOURCES)} value={b.lead_source ?? ''} disabled={!owner} onPick={v => save({ lead_source: v })} /></span></div>
        {b.status === 'cancelled' && (
          <div className="ev-row"><span><b>Why it was lost</b>
            <Picks hideLabel full={false} label="Why it was lost" options={optsOf(LOST_REASONS)} value={b.lost_reason ?? ''} disabled={!owner} onPick={v => save({ lost_reason: v })} /></span></div>
        )}
        {after && (
          <div className="ev-row">
            <span><b>Feedback</b>
              <Picks hideLabel full={false} label="Feedback score" options={optsOf(['1', '2', '3', '4', '5'])} value={b.feedback_score ? String(b.feedback_score) : ''} disabled={!owner} onPick={v => save({ feedback_score: Number(v) })} />
              <input aria-label="Feedback note" placeholder="What they said" value={note} disabled={!owner} onChange={e => setNote(e.target.value)} onBlur={() => note !== (b.feedback_note ?? '') && save({ feedback_note: note })} style={{ marginTop: 6, width: '100%', minHeight: 40 }} />
            </span>
            {b.customer?.phone && owner && <button type="button" className="ev-add" onClick={() => whatsApp(b.customer?.phone, ask)}>Ask on WhatsApp</button>}
          </div>
        )}
        {money && log.length > 0 && log.map(r => (
          <div key={r.id} className="ev-row"><span>{logText(r)}<small>{`${formatDateIST(r.changed_at, 'd MMM, h:mm a')} · ${r.changed_by ?? 'Platform admin'}`}</small></span></div>
        ))}
      </div>
    </Section>
  );
};

export default EventFollowUp;
