// Event-day work sheet: who works, what to load and the biggest quantities, on one page for the team.
import type { Booking } from '../../types';
import type { Equipment, EquipmentMove, KitchenItem, ReqLine, ReqSheet, Worker, WorkerShift } from '../../types/kitchen';
import { DocContext, docContext } from './context';
import { esc, page, typed } from './theme';
import { footerText, sectionHead, slimHeader } from './parts';
import { Doc, docFileName } from './quotationDoc';
import { formatDateIST } from '../ist';

export interface WorkSheetInput {
  booking: Booking;
  sheet?: ReqSheet;
  lines: ReqLine[];
  items: KitchenItem[];
  shifts: WorkerShift[];
  workers: Worker[];
  moves: EquipmentMove[];
  equipment: Equipment[];
}

const ROLE: Record<Worker['role'], string> = { head_cook: 'Head cook', cook: 'Cooks', helper: 'Helpers', waiter: 'Waiters', other: 'Others' };
const CSS = `.ws { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-top: 12px; } .ws section { break-inside: avoid; } .ws p { font-size: 14px; line-height: 1.6; }`;

// Facts joined with " · " so each part reads on its own.
const list = (xs: string[]) => (xs.length ? `<p>${xs.map(x => esc(x)).join(' · ')}</p>` : '<p class="muted">—</p>');

export function workSheetDoc(w: WorkSheetInput, ctx: DocContext = docContext()): Doc {
  const b = w.booking;
  const name = `${b.customer?.name ?? 'Event'} · ${b.event_type}`;
  const meals = w.sheet?.meals.map(m => `${m.label} ${m.guests}`).join(' · ') || `${b.guest_count} guests`;
  const right = esc([formatDateIST(b.event_date, 'EEE dd MMM yyyy'), b.venue, meals].filter(Boolean).join(' · '));

  const crew = w.shifts.map(s => w.workers.find(x => x.id === s.worker_id)).filter((x): x is Worker => !!x);
  const head = crew.find(x => x.role === 'head_cook');
  const counts = (Object.keys(ROLE) as Worker['role'][]).map(r => [r, crew.filter(x => x.role === r).length] as const).filter(([, n]) => n);
  const people = counts.map(([r, n]) => `${ROLE[r]} ${n}`);
  const names = crew.map(x => `${x.name} (${ROLE[x.role]})`);

  const load = w.moves.filter(m => m.needed > 0).map(m => {
    const e = w.equipment.find(x => x.id === m.equipment_id);
    return e ? `${e.name} ${m.needed}${m.rented ? ` (${m.rented} rented)` : ''}` : '';
  }).filter(Boolean);

  const itemOf = new Map(w.items.map(i => [i.id, i]));
  const big = [...w.lines].filter(l => Number(l.qty) > 0).sort((a, b2) => Number(b2.qty) * Number(b2.price || 1) - Number(a.qty) * Number(a.price || 1)).slice(0, 10)
    .map(l => `${itemOf.get(l.item_id)?.name_en ?? ''} ${l.qty} ${l.unit}${l.who === 'customer' ? ' (customer)' : ''}`);

  const body = `${slimHeader(ctx, 'Work sheet', name, right)}<div class="wrap">
  ${head ? `<p><b>${esc(`Head cook: ${head.name}`)}</b>${head.mobile ? ` · <span class="num">${esc(head.mobile)}</span>` : ''}</p>` : ''}
  ${w.sheet?.goods_at ? `<p>${esc(`Goods to reach the venue: ${w.sheet.goods_at}`)}</p>` : ''}
  <div class="ws">
    <section>${sectionHead(`People · ${crew.length}`)}${list(people)}${list(names)}</section>
    <section>${sectionHead('To load')}${list(load)}</section>
    <section>${sectionHead('Biggest quantities')}${list(big)}</section>
    <section>${sectionHead('Notes')}${b.special_instructions ? `<p>${typed(b.special_instructions)}</p>` : '<p class="muted">—</p>'}</section>
  </div></div>`;
  return { html: page(`Work sheet ${name}`, ctx.settings.accent, body, CSS), fileName: docFileName(b.customer?.name, `Work_sheet_${b.event_date}`), footer: footerText('Work sheet', b.customer?.name, formatDateIST(b.event_date, 'dd MMM yyyy')) };
}
