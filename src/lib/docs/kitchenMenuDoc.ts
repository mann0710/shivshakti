import type { Invoice } from '../../types';
import type { Quotation, QuotationLineItem } from '../../hooks/useQuotations';
import { DocContext, docContext } from './context';
import { page, esc, typed, timeText, NAVY, HEAD_FONT } from './theme';
import { sectionHead, footerText } from './parts';
import { courseGrid, daysOf, mealTitle, dayLabel } from './menu';
import { servedItems } from '../quoteChoices';
import { Doc, docFileName } from './quotationDoc';
import { formatDateIST } from '../ist';

const day = (d?: string) => (d ? formatDateIST(d, 'dd MMM yyyy') : '');

// Dish text size (px) by menu length: short menus print largest, long ones still fit one page.
const TIERS: [max: number, px: number][] = [[8, 26], [16, 21], [26, 19]];
export const kitchenSize = (dishes: number) => TIERS.find(([max]) => dishes <= max)?.[1] ?? 15;
// Up to this many dishes the menu reads down one column, filling the page.
export const ONE_COLUMN = 12;

interface KMeal { title: string; sub: string; guests: number; items: QuotationLineItem[]; hide: string }

// Each meal (or the one menu) becomes its own page.
function mealsOf(b: Invoice['booking'], q: Quotation): KMeal[] {
  if (q.is_multi_day && q.event_days?.length) {
    return daysOf(q.event_days).flatMap(g => g.meals.map(m => ({ title: mealTitle(m), sub: dayLabel(g), guests: m.guest_count || 0, items: m.items ?? [], hide: m.meal_type })));
  }
  return [{ title: ['Menu', timeText(b?.event_time)].filter(Boolean).join(' · '), sub: day(b?.event_date), guests: b?.guest_count || q.guest_count || 0, items: q.items ?? [], hide: '' }];
}

// Kitchen-only look, scoped to .kp so quotations and invoices keep theirs.
const CSS = `
@page { margin: 9mm 0 13mm; }
@page :first { margin-top: 9mm; }
.kp + .kp { break-before: page; }
table.kp { width: 100%; border-collapse: collapse; }
table.kp > * > tr > * { padding: 0; text-align: left; font-weight: inherit; vertical-align: top; }
.ks { display: flex; justify-content: space-between; align-items: center; gap: 18px; padding-bottom: 10px; border-bottom: 3px solid var(--accent); }
.ks img { width: 70px; height: 45px; object-fit: contain; }
.ks .who { display: flex; align-items: center; gap: 12px; }
.ks .ev { font-family: ${HEAD_FONT}; font-size: 20px; font-weight: 700; color: ${NAVY}; line-height: 1.1; }
.ks .meta { text-align: right; font-size: 12.5px; line-height: 1.5; }
.ks .meta b { color: #1C1C24; font-size: 14px; }
.kb { display: flex; justify-content: space-between; align-items: center; gap: 18px; margin: 14px 0 18px; padding: 14px 20px; background: ${NAVY}; color: #fff; border-radius: 10px; }
.kb .t { font-family: ${HEAD_FONT}; font-size: 30px; font-weight: 700; line-height: 1.1; }
.kb .s { font-size: 14px; color: #E6E7F8; margin-top: 3px; }
.kb .g { text-align: right; font-size: 14px; color: #E6E7F8; white-space: nowrap; }
.kb .g b { display: block; font-family: ${HEAD_FONT}; font-size: 34px; color: #fff; line-height: 1; }
.kp .courses { column-gap: 40px; }
.kp.one .courses { columns: 1; }
.kp .course { margin-bottom: calc(var(--fs) * 1.1); }
.kp .dl { font-size: var(--fs); line-height: 1.3; }
.kp .dish { padding: calc(var(--fs) * 0.25) 0 calc(var(--fs) * 0.3); border-bottom-color: #CFCFDA; }
.kp .course-h { font-size: calc(var(--fs) * 0.8); margin-bottom: 4px; }
.kp .course-h span { font-size: calc(var(--fs) * 0.68); }
.kp .sg { grid-template-columns: min(calc(var(--lw) * var(--k)), 36%) minmax(0, 1fr); }
.kp.one .sg { grid-template-columns: min(calc(var(--lw) * var(--k)), 30%) minmax(0, 1fr); }
.kp .sg-l { font-size: calc(var(--fs) * 0.72); padding-top: calc(var(--fs) * 0.4); color: #4A4A58; }
.kp .with, .kp .note, .kp .pick-sub { font-size: calc(var(--fs) * 0.78); }
.kp .tick { width: calc(var(--fs) + 2px); height: calc(var(--fs) + 2px); }
.kn { margin-top: 10px; break-inside: avoid; }
.kn .txt { white-space: pre-line; font-size: 15px; }
`;

// Kitchen / event menu from bookings: no prices, one meal per page, large type.
export function eventMenuDoc(b: Invoice['booking'], q: Quotation | undefined, ctx: DocContext = docContext()): Doc {
  const span = b?.end_date && b.end_date !== b.event_date ? `${day(b.event_date)} – ${day(b.end_date)}` : day(b?.event_date);
  const strip = `<div class="ks"><div class="who"><img src="${esc(ctx.logo)}" alt=""><div><span class="kind">Kitchen menu</span><div class="ev">${esc(b?.event_type || 'Event')}</div></div></div>
  <div class="meta num"><b>${esc(b?.customer?.name || '—')}</b>${b?.customer?.phone ? ` · +91 ${esc(b.customer.phone)}` : ''}<br>${esc([span, b?.venue, q?.food_type, q?.quotation_number].filter(Boolean).join(' · '))}</div></div>`;
  const meals = q ? mealsOf(b, q) : [];
  const notes = q?.notes ? `<section class="kn">${sectionHead('Notes')}<div class="txt">${typed(q.notes)}</div></section>` : '';
  const pages = meals.map((m, i) => {
    const count = servedItems(m.items).length;
    const fs = kitchenSize(count);
    const band = `<div class="kb"><div><div class="t">${esc(m.title)}</div>${m.sub ? `<div class="s num">${esc(m.sub)}</div>` : ''}</div>${m.guests ? `<div class="g num"><b>${m.guests}</b>guests</div>` : ''}</div>`;
    const menu = m.items.length ? courseGrid(m.items, false, 'served', m.hide) : '<span class="muted">Menu to be decided</span>';
    // A table so the strip and band repeat if one meal runs onto a second page.
    // --k widens the side-label column (sized for 11px labels) to the larger label text.
    return `<table class="kp${count <= ONE_COLUMN ? ' one' : ''}" style="--fs:${fs}px;--k:${((fs * 0.72) / 11).toFixed(2)}"><thead><tr><th>${strip}${band}</th></tr></thead><tbody><tr><td>${menu}${i === meals.length - 1 ? notes : ''}</td></tr></tbody></table>`;
  });
  const body = `<div class="wrap">${pages.join('') || `${strip}<p class="muted">No menu linked to this event yet.</p>`}</div>`;
  return {
    html: page(`Kitchen menu ${b?.event_type ?? ''}`, ctx.settings.accent, body, CSS),
    fileName: docFileName(b?.customer?.name, `Menu_${b?.event_date ?? ''}`),
    footer: footerText('Kitchen menu', b?.customer?.name, span),
  };
}
