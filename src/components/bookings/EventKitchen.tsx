import React from 'react';
import toast from 'react-hot-toast';
import { equipmentApi, itemsApi, linesApi, movesApi, sheetsApi, shiftsApi, workersApi } from '../../hooks/useKitchen';
import { Navigate } from '../../hooks/useNavIntent';
import { useRole } from '../../hooks/useRole';
import { printDoc } from '../../lib/docs/output';
import { workSheetDoc } from '../../lib/docs/workSheetDoc';
import { inr } from '../../lib/money';
import { mealsFor, sheetCost } from '../../lib/kitchen/sheet';
import { Section } from './EventSections';
import type { Booking } from '../../types';

const STATUS = { draft: 'Being filled', final: 'Final', done: 'Done' } as const;

// Event page: its requirement sheet, the day's work sheet, and for owners what the event earns (GST is not income).
const EventKitchen: React.FC<{ booking: Booking; value: number; onNavigate: Navigate }> = ({ booking: b, value, onNavigate }) => {
  const role = useRole();
  const money = role === 'owner' || role === 'manager' || role === 'support';
  const byBooking = { column: 'booking_id', value: b.id };
  const { data: sheets = [], isError } = sheetsApi.useList(byBooking);
  const sheet = sheets[0];
  const { data: lines = [] } = linesApi.useList({ column: 'sheet_id', value: sheet?.id ?? null });
  const { data: items = [] } = itemsApi.useList(undefined, !!sheet);
  const { data: shifts = [] } = shiftsApi.useList(byBooking);
  const { data: workers = [] } = workersApi.useList(undefined, shifts.length > 0);
  const { data: moves = [] } = movesApi.useList(byBooking);
  const { data: equipment = [] } = equipmentApi.useList(undefined, moves.length > 0);
  const save = sheetsApi.useSave();
  // Before the kitchen migration these tables are missing: the block stays out of the way.
  if (isError) return null;

  const open = (id: string) => onNavigate('kitchen_sheets', { action: 'open', id });
  const start = async () => {
    try {
      const [made] = await save.mutateAsync({ booking_id: b.id, title: b.customer?.name ?? '', event_type: b.event_type, event_date: b.event_date, meals: mealsFor(b), goods_at: '', status: 'draft', is_history: false });
      open(made.id);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not start the sheet'); }
  };

  const groceries = sheetCost(lines).total;
  const wages = shifts.reduce((s, x) => s + Number(x.rate) * Number(x.days || 1), 0);
  const rent = moves.reduce((s, m) => s + m.rented * Number(equipment.find(e => e.id === m.equipment_id)?.rent_rate ?? 0), 0);
  const profit = value - groceries - wages - rent;
  const rows: [string, number][] = [['Groceries and items (sheet)', groceries], ['Workers', wages], ['Vessel rent', rent]];

  return (
    <Section title="Kitchen" action={<button type="button" className="ev-add" onClick={() => printDoc(() => workSheetDoc({ booking: b, sheet, lines, items, shifts, workers, moves, equipment }))}>Work sheet</button>}>
      <div className="ev-list">
        <div className="ev-row">
          <span><b>Requirement sheet</b><small>{sheet ? STATUS[sheet.status] : 'Not started'}</small></span>
          {sheet ? <button type="button" className="ev-add" onClick={() => open(sheet.id)}>Open</button>
            : role !== 'support' && <button type="button" className="ev-add" disabled={save.isPending} onClick={start}>Start</button>}
        </div>
        {money && value > 0 && (sheet || shifts.length > 0) && <>
          {rows.filter(([, n]) => n > 0).map(([label, n]) => <div key={label} className="ev-row"><span>{label}</span><span className="num">{`− ${inr(n)}`}</span></div>)}
          <div className="ev-row"><span><b>Profit</b><small>{`From ${inr(value)} before GST`}</small></span><b className="num">{`${inr(profit)} · ${Math.round((profit / value) * 100)}%`}</b></div>
        </>}
      </div>
    </Section>
  );
};

export default EventKitchen;
