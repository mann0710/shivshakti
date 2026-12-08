import React, { useMemo, useState } from 'react';
import { Navigate } from '../hooks/useNavIntent';
import { useBookings } from '../hooks/useBookings';
import { useWorkSettings } from '../hooks/useCompany';
import { shiftsApi, workersApi } from '../hooks/useKitchen';
import { useRole } from '../hooks/useRole';
import { todayIST } from '../lib/ist';
import { upcoming } from '../components/labour/events';
import WorkersTab from '../components/labour/WorkersTab';
import EventsTab from '../components/labour/EventsTab';
import WagesTab from '../components/labour/WagesTab';
import WorkerDialog from '../components/labour/WorkerDialog';
import type { Worker } from '../types/kitchen';
import '../styles/kitchen.css';
import '../styles/labour.css';

type Tab = 'workers' | 'events' | 'wages';
const TABS: [Tab, string][] = [['workers', 'Workers'], ['events', 'Events'], ['wages', 'Wages']];

// Cooks, helpers and waiters: who they are, which events they work, and what they are owed.
const Workers: React.FC<{ onNavigate?: Navigate }> = () => {
  const role = useRole();
  const { labour } = useWorkSettings();
  const { data: workers = [], isLoading } = workersApi.useList();
  const { data: shifts = [] } = shiftsApi.useList();
  const { data: bookingList = [] } = useBookings();
  const [tab, setTab] = useState<Tab>('workers');
  const [open, setOpen] = useState<Worker | 'new' | null>(null);
  const today = todayIST();
  const bookings = useMemo(() => new Map(bookingList.map(b => [b.id, b])), [bookingList]);
  const canEdit = role === 'owner' || role === 'manager';

  if (role !== 'owner' && role !== 'manager' && role !== 'support') {
    return <div className="page"><div className="ki-card ki-empty"><b>Workers</b>Only the owner and managers see workers and wages.</div></div>;
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Workers</h1>
          <div className="sub">Cooks, helpers and waiters · not app logins, just who works and what they are paid</div>
        </div>
        {canEdit && tab === 'workers' && <div className="page-head-r"><button type="button" className="ui-btn primary" onClick={() => setOpen('new')}>+ Worker</button></div>}
      </div>
      <nav aria-label="Workers views" className="page-tabs">
        {TABS.map(([t, label]) => <button key={t} type="button" className={tab === t ? 'on' : ''} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>{label}</button>)}
      </nav>
      <div className="lb-tab">
        {isLoading ? <div className="ki-empty">Loading…</div> : <>
          {tab === 'workers' && <WorkersTab workers={workers} shifts={shifts} bookings={bookings} today={today} labour={labour} canEdit={canEdit} onOpen={setOpen} />}
          {tab === 'events' && <EventsTab events={upcoming(bookingList, today)} workers={workers} shifts={shifts} bookings={bookings} canEdit={canEdit} />}
          {tab === 'wages' && <WagesTab workers={workers} shifts={shifts} bookings={bookings} today={today} canPay={canEdit} />}
        </>}
      </div>
      {open && <WorkerDialog worker={open === 'new' ? undefined : open} labour={labour} onClose={() => setOpen(null)}
        shiftCount={open === 'new' ? 0 : shifts.filter(s => s.worker_id === open.id).length} />}
    </div>
  );
};

export default Workers;
