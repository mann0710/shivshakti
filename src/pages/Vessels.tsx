import React, { useMemo, useState } from 'react';
import { Navigate } from '../hooks/useNavIntent';
import { useBookings } from '../hooks/useBookings';
import { useWorkSettings } from '../hooks/useCompany';
import { equipmentApi, movesApi } from '../hooks/useKitchen';
import { useRole } from '../hooks/useRole';
import { todayIST } from '../lib/ist';
import { upcoming } from '../components/labour/events';
import { awaitingReturn } from '../components/vessels/stock';
import ItemsTab from '../components/vessels/ItemsTab';
import EventsTab from '../components/vessels/EventsTab';
import ItemDialog from '../components/vessels/ItemDialog';
import type { Equipment } from '../types/kitchen';
import '../styles/kitchen.css';
import '../styles/vessels.css';

type Tab = 'items' | 'events';
const TABS: [Tab, string][] = [['items', 'Items'], ['events', 'Events']];

// Vessels, dinner sets, crockery and tent: what we own or rent, and what goes out and comes back per event.
const Vessels: React.FC<{ onNavigate?: Navigate }> = () => {
  const role = useRole();
  const { vessels: mode } = useWorkSettings();
  const { data: items = [], isLoading } = equipmentApi.useList();
  const { data: moves = [] } = movesApi.useList();
  const { data: bookingList = [] } = useBookings();
  const [tab, setTab] = useState<Tab>('items');
  const [open, setOpen] = useState<Equipment | 'new' | null>(null);
  const today = todayIST();
  const bookings = useMemo(() => new Map(bookingList.map(b => [b.id, b])), [bookingList]);
  // Upcoming events, plus past ones still waiting for pieces to come back.
  const events = useMemo(() => {
    const away = new Set(moves.filter(awaitingReturn).map(m => m.booking_id));
    const soon = new Set(upcoming(bookingList, today).map(b => b.id));
    return bookingList.filter(b => soon.has(b.id) || (away.has(b.id) && b.status !== 'cancelled'));
  }, [bookingList, moves, today]);
  const canEdit = role === 'owner' || role === 'manager' || role === 'kitchen';
  const showMoney = role !== 'kitchen';

  if (!canEdit && role !== 'support') {
    return <div className="page"><div className="ki-card ki-empty"><b>Vessels & tent</b>This page is for the owner, managers and the kitchen.</div></div>;
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Vessels & tent</h1>
          <div className="sub">Kitchen vessels, dinner sets, crockery and tent · what you own and what you rent</div>
        </div>
        {canEdit && tab === 'items' && <div className="page-head-r"><button type="button" className="ui-btn primary" onClick={() => setOpen('new')}>+ Item</button></div>}
      </div>
      <nav aria-label="Vessels views" className="page-tabs">
        {TABS.map(([t, label]) => <button key={t} type="button" className={tab === t ? 'on' : ''} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>{label}</button>)}
      </nav>
      <div className="eq-tab">
        {isLoading ? <div className="ki-empty">Loading…</div> : <>
          {tab === 'items' && <ItemsTab items={items} moves={moves} bookings={bookings} mode={mode} showMoney={showMoney} canEdit={canEdit} onOpen={setOpen} />}
          {tab === 'events' && <EventsTab events={events} items={items} moves={moves} bookingList={bookingList} bookings={bookings}
            today={today} mode={mode} showMoney={showMoney} canEdit={canEdit} />}
        </>}
      </div>
      {open && <ItemDialog item={open === 'new' ? undefined : open} mode={mode} showMoney={showMoney} onClose={() => setOpen(null)}
        sheetCount={open === 'new' ? 0 : moves.filter(m => m.equipment_id === open.id).length} />}
    </div>
  );
};

export default Vessels;
