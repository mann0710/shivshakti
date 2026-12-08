import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Picks } from '../ui/Picks';
import { ROLES, rateText, roleLabel, sumShifts } from './wages';
import { eventTitle } from './events';
import { workersApi } from '../../hooks/useKitchen';
import { formatDateIST } from '../../lib/ist';
import { inr } from '../../lib/money';
import type { WorkSettings } from '../../hooks/useCompany';
import type { Booking } from '../../types';
import type { Worker, WorkerRole, WorkerShift } from '../../types/kitchen';

interface Props {
  workers: Worker[]; shifts: WorkerShift[]; bookings: Map<string, Booking>; today: string;
  labour: WorkSettings['labour']; canEdit: boolean; onOpen: (w: Worker) => void;
}

const FILTERS: { id: WorkerRole | 'all'; label: string }[] = [{ id: 'all', label: 'All' }, ...ROLES.map(r => ({ id: r.id, label: r.many }))];

// Everyone who works events or on monthly pay, with their next event.
const WorkersTab: React.FC<Props> = ({ workers, shifts, bookings, today, labour, canEdit, onOpen }) => {
  const patch = workersApi.usePatch();
  const [role, setRole] = useState<WorkerRole | 'all'>('all');
  const [q, setQ] = useState('');

  const next = useMemo(() => {
    const m = new Map<string, WorkerShift>();
    shifts.filter(s => s.work_date >= today).forEach(s => { if (!m.has(s.worker_id) || s.work_date < m.get(s.worker_id)!.work_date) m.set(s.worker_id, s); });
    return m;
  }, [shifts, today]);

  const needle = q.trim().toLowerCase();
  const list = workers.filter(w => (role === 'all' || w.role === role) && (!needle || w.name.toLowerCase().includes(needle) || (w.mobile ?? '').includes(needle)));
  const toggle = (w: Worker) => patch.mutate({ id: w.id, active: !w.active }, { onError: e => toast.error(e.message) });
  const nextText = (w: Worker) => {
    const s = next.get(w.id);
    const b = s?.booking_id ? bookings.get(s.booking_id) : undefined;
    return s ? [formatDateIST(s.work_date, 'dd MMM yyyy'), b && eventTitle(b)].filter(Boolean).join(' · ') : '—';
  };

  if (!workers.length) return <div className="ki-card ki-empty"><b>No workers yet</b>Add your cooks, helpers and waiters to assign them to events and keep their wages.</div>;

  return (
    <>
      <div className="ki-tiles">
        {labour !== 'event' && <div className="ki-tile"><span>Regular</span><b>{workers.filter(w => w.kind === 'regular').length}</b></div>}
        {labour !== 'regular' && <div className="ki-tile"><span>Per event</span><b>{workers.filter(w => w.kind === 'event').length}</b></div>}
        <div className="ki-tile"><span>Wages to pay</span><b>{inr(sumShifts(shifts.filter(s => !s.paid_on)))}</b></div>
      </div>
      <div className="ki-bar">
        <Picks label="Show role" hideLabel full={false} options={FILTERS} value={role} onPick={setRole} />
        <input type="search" aria-label="Search name or mobile" placeholder="Name or mobile" value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <div className="ki-card">
        <table className="ki-list">
          <thead><tr>
            <th scope="col">Name</th><th scope="col">Role</th><th scope="col">Rate</th><th scope="col">Next event</th>
            <th scope="col">Active</th><th scope="col" className="keep"><span className="st-sr">Actions</span></th>
          </tr></thead>
          <tbody>
            {list.map(w => (
              <tr key={w.id}>
                <td><b>{w.name}</b>{w.mobile && <div className="ki-muted">{w.mobile}</div>}</td>
                <td>{labour === 'both' ? `${roleLabel(w.role)} · ${w.kind === 'regular' ? 'Regular' : 'Per event'}` : roleLabel(w.role)}</td>
                <td className="num">{rateText(w)}</td>
                <td>{nextText(w)}</td>
                <td><input type="checkbox" aria-label={`${w.name} active`} checked={w.active} disabled={!canEdit} onChange={() => toggle(w)} /></td>
                <td className="keep r">{canEdit && <button type="button" className="ki-link" onClick={() => onOpen(w)}>Edit</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <div className="ki-empty">No one matches.</div>}
      </div>
    </>
  );
};

export default WorkersTab;
