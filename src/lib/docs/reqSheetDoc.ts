// Requirement sheet prints: the blank form, the filled sheet (with or without prices), purchase lists and the day sheet.
import type { Booking } from '../../types';
import type { KitchenItem, KitchenSection, ReqLine, ReqSheet, Supplier } from '../../types/kitchen';
import { DocContext, docContext } from './context';
import { esc, money, page, typed } from './theme';
import { docTable, footerText, sectionHead, slimHeader } from './parts';
import { Doc, docFileName } from './quotationDoc';
import { dayTotals, lineAmount, sheetCost } from '../kitchen/sheet';
import { formatDateIST } from '../ist';

const CSS = `.sec { break-inside: auto; margin-top: 14px; } .t td { padding: 5px 8px; } .gu { font-weight: 600; margin-right: 6px; }
.blank td.q { width: 90px; border-bottom: 1px solid #9A9AA8; } .new-sec { break-before: page; }`;

const day = (d?: string | null) => (d ? formatDateIST(d, 'EEE dd MMM yyyy') : '');
const name = (i: KitchenItem) => `${i.name_gu ? `<span class="gu">${typed(i.name_gu)}</span>` : ''}${esc(i.name_en)}`;
const mealText = (s: ReqSheet) => s.meals.map(m => `${m.label} ${m.guests}`).join(' · ');

export interface SheetDocInput { sheet: ReqSheet; booking?: Booking; sections: KitchenSection[]; items: KitchenItem[]; lines: ReqLine[] }

const titleOf = ({ sheet, booking }: Pick<SheetDocInput, 'sheet' | 'booking'>) =>
  booking ? `${booking.customer?.name ?? 'Customer'} · ${booking.event_type}` : sheet.title || sheet.event_type || 'Requirement sheet';

function head(ctx: DocContext, kind: string, input: SheetDocInput) {
  const { sheet, booking } = input;
  const right = [day(sheet.event_date), booking?.venue, mealText(sheet), sheet.goods_at && `Goods by ${sheet.goods_at}`].filter(Boolean).map(x => esc(x)).join('<br>');
  return slimHeader(ctx, kind, titleOf(input), right);
}

// The sheet itself: blank shows every item with an empty box to fill by hand; filled shows only what has a number.
export function reqSheetDoc(input: SheetDocInput, opts: { prices: boolean; blank?: boolean; units?: boolean }, ctx: DocContext = docContext()): Doc {
  const { sections, items, lines } = input;
  const byItem = new Map(lines.map(l => [l.item_id, l]));
  const cols = ['Item', 'Quantity', ...(opts.units !== false ? ['Unit'] : []), ...(opts.prices ? ['Price', 'Amount'] : []), 'Who buys'];
  const blocks = sections.map(sec => {
    const rows = items.filter(i => i.section_id === sec.id && i.active).flatMap(i => {
      const l = byItem.get(i.id);
      if (!opts.blank && !(Number(l?.qty) > 0)) return [];
      const qty = opts.blank ? '' : String(l!.qty);
      return [[name(i), qty, ...(opts.units !== false ? [esc(l?.unit || i.unit)] : []),
        ...(opts.prices ? [l?.price ? money(Number(l.price)) : '', l ? (lineAmount(l) ? money(lineAmount(l)) : '') : ''] : []),
        opts.blank ? '' : (l?.who === 'customer' ? 'Customer' : 'We')]];
    });
    if (!rows.length) return '';
    return `<section class="sec${sec.page === 2 ? ' new-sec' : ''}">${sectionHead(`${sec.name_gu ? `${sec.name_gu} · ` : ''}${sec.name_en}`)}${docTable(cols, rows, undefined, opts.prices ? 2 + (opts.units !== false ? 1 : 0) : 99)}</section>`;
  }).join('');
  const cost = opts.prices && !opts.blank ? sheetCost(lines) : null;
  const total = cost ? `<p style="margin-top:14px;font-weight:700">${esc(`We buy: ${money(cost.total)}${cost.noPrice ? ` · ${cost.noPrice} items have no price` : ''}`)}</p>` : '';
  const kind = opts.blank ? 'Requirement sheet (blank)' : opts.prices ? 'Requirement sheet' : 'Requirement sheet · kitchen copy';
  const body = `${head(ctx, kind, input)}<div class="wrap ${opts.blank ? 'blank' : ''}">${blocks || '<p class="muted">Nothing filled yet.</p>'}${total}</div>`;
  return { html: page(kind, ctx.settings.accent, body, CSS), fileName: docFileName(titleOf(input), `Sheet_${input.sheet.event_date ?? ''}`), footer: footerText(kind, titleOf(input), day(input.sheet.event_date)) };
}

// One page per supplier: what we buy from them across the given sheets, in packs.
export function purchaseListDoc(sheets: ReqSheet[], lines: ReqLine[], items: KitchenItem[], suppliers: Supplier[], label: string, ctx: DocContext = docContext()): Doc {
  const rows = dayTotals(sheets, lines, items);
  const groups = [...suppliers.map(s => ({ id: s.id, name: s.name, phone: s.phone })), { id: '', name: 'No supplier set', phone: null }]
    .map(s => ({ s, rows: rows.filter(r => (r.item.supplier_id ?? '') === s.id) })).filter(g => g.rows.length);
  const body = groups.map((g, i) => `<div style="${i ? 'break-before:page' : ''}">${slimHeader(ctx, 'Purchase list', g.s.name, esc([label, g.s.phone && `+91 ${g.s.phone}`].filter(Boolean).join(' · ')))}
  <div class="wrap">${docTable(['Item', 'Quantity', 'Packs'], g.rows.map(r => [name(r.item), esc(`${r.total} ${r.item.unit}`), esc(r.packs)]))}</div></div>`).join('');
  return { html: page('Purchase lists', ctx.settings.accent, body || '<p>Nothing to buy yet.</p>', CSS), fileName: docFileName(label, 'Purchase_lists'), footer: footerText('Purchase list', label) };
}

// The day's combined list: a column per event and the total to buy.
export function daySheetDoc(date: string, sheets: { sheet: ReqSheet; title: string }[], lines: ReqLine[], items: KitchenItem[], ctx: DocContext = docContext()): Doc {
  const rows = dayTotals(sheets.map(s => s.sheet), lines, items);
  const table = docTable(['Item', ...sheets.map(s => s.title), 'Total', 'Packs'],
    rows.map(r => [name(r.item), ...sheets.map(s => esc(r.bySheet[s.sheet.id] ? `${r.bySheet[s.sheet.id]} ${r.item.unit}` : '')), esc(`${r.total} ${r.item.unit}`), esc(r.packs)]));
  const body = `${slimHeader(ctx, 'Day sheet', day(date), esc(sheets.map(s => `${s.title} (${mealText(s.sheet)})`).join(' + ')))}<div class="wrap">${table}
  <p class="muted" style="margin-top:10px">Customer-bought items are listed on each event's own sheet, not added up here.</p></div>`;
  return { html: page('Day sheet', ctx.settings.accent, body, CSS), fileName: docFileName('Day', `Sheet_${date}`), footer: footerText('Day sheet', day(date)) };
}
