import { accentText } from './settings';
import { inr } from '../money';

// "Navy & Leaf" document look: one stylesheet for quotations, invoices, slips and reports.
export const NAVY = '#1E1B6E';

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
/** Text people typed (notes, addresses): printed as written, never translated. */
export const typed = (s: unknown) => `<span translate="no">${esc(s)}</span>`;
export const money = (n: number) => inr(Math.round((Number(n) || 0) * 100) / 100);
// "19:30:00" → "7:30 PM"; anything else prints as typed.
export const timeText = (t?: string | null) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || '');
  if (!m) return t || '';
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
};
export const cap = (s?: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

// Outfit has no ₹ sign; Noto Sans (loaded) draws it, as the PDF server has no other fonts.
export const HEAD_FONT = "Outfit, 'Noto Sans', 'Noto Sans Gujarati', sans-serif";
const FONTS = 'https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700&family=Noto+Sans:wght@400;500;600;700&family=Noto+Sans+Gujarati:wght@400;500;600;700&display=swap';

const BASE = `
@page { size: A4; margin: 14mm 0 15mm; }
@page :first { margin-top: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; background: #fff; }
body { font: 13px/1.45 'Noto Sans', 'Noto Sans Gujarati', Arial, sans-serif; color: #1C1C24; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.num, td, .amt { font-variant-numeric: tabular-nums; }
.wrap { padding: 0 13mm; }
.hdr { background: #F7F7F7; padding: 24px 13mm 20px; display: flex; justify-content: space-between; align-items: center; gap: 24px; }
.hdr img { width: 140px; height: 90px; object-fit: contain; mix-blend-mode: darken; }
.brand { display: flex; align-items: center; gap: 16px; }
.shop { display: flex; flex-direction: column; gap: 2px; font-size: 11.5px; color: #4A4A58; line-height: 1.45; }
.shop b { color: #1C1C24; }
.doc { text-align: right; display: flex; flex-direction: column; gap: 4px; }
.kind { font-family: ${HEAD_FONT}; font-size: 12px; font-weight: 600; letter-spacing: 3px; color: var(--accent-text); text-transform: uppercase; }
.docno { font-family: ${HEAD_FONT}; font-size: 30px; font-weight: 700; color: ${NAVY}; line-height: 1; }
.meta { font-size: 11.5px; color: #4A4A58; white-space: pre-line; }
.rule { height: 4px; background: var(--accent); }
.lbl { font-size: 10.5px; font-weight: 600; letter-spacing: 1.5px; color: #5C5C6B; text-transform: uppercase; }
.muted { color: #5C5C6B; }
.big { font-family: ${HEAD_FONT}; font-size: 24px; font-weight: 600; color: ${NAVY}; line-height: 1.15; }
.facts { display: grid; grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr)); gap: 12px 24px; }
.fact { display: flex; flex-direction: column; gap: 2px; }
.fact .v { font-size: 14.5px; font-weight: 600; }
.intro { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 26px; margin-top: 24px; align-items: start; }
.intro .facts { border-left: 1px solid #E3E3EA; padding-left: 26px; }
section { margin-top: 24px; }
h2 { font-family: ${HEAD_FONT}; font-size: 19px; font-weight: 600; color: ${NAVY}; margin: 0; }
.sec-h { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; border-bottom: 1px solid #E3E3EA; padding-bottom: 7px; margin-bottom: 12px; break-after: avoid; }
.sec-h span { font-size: 12px; color: #5C5C6B; }
.courses { columns: 2; column-gap: 36px; }
.course { break-inside: avoid; margin-bottom: 18px; }
.course.long { break-inside: auto; }
table.course { width: 100%; border-collapse: collapse; }
table.course th, table.course td { padding: 0; text-align: left; font-weight: inherit; vertical-align: top; }
table.course tr { break-inside: avoid; }
table.course thead { display: table-row-group; }
.course-h { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-family: ${HEAD_FONT}; font-size: 12.5px; font-weight: 600; letter-spacing: 1.5px; color: var(--accent-text); text-transform: uppercase; margin-bottom: 5px; break-after: avoid; }
.course-h span { font-family: 'Noto Sans', 'Noto Sans Gujarati', sans-serif; font-size: 11px; font-weight: 500; letter-spacing: 0; color: #5C5C6B; text-transform: none; white-space: nowrap; }
.sg { display: grid; grid-template-columns: var(--lw, 84px) minmax(0, 1fr); gap: 10px; break-inside: avoid; }
.sg-l { font-size: 11px; font-weight: 500; line-height: 1.3; color: #5C5C6B; padding-top: 5px; overflow-wrap: anywhere; }
.course.quick { break-inside: avoid; }
.pick-sub { font-size: 11.5px; color: #4A4A58; margin: -2px 0 3px; }
.nw { white-space: nowrap; }
.dish { padding: 3px 0 4px; border-bottom: 1px dotted #E3E3EA; break-inside: avoid; }
.dl { display: flex; align-items: baseline; gap: 10px; font-size: 13.5px; line-height: 1.35; }
.dl .n { flex: 1; }
.dl .p { font-weight: 500; white-space: nowrap; color: #2C2C3A; }
.with { font-size: 11.5px; color: var(--accent-text); margin-top: 1px; }
.note { font-size: 11.5px; font-style: italic; color: #5C5C6B; margin-top: 1px; }
.ticked .with, .ticked .note { padding-left: 25px; }
.course.pick, .pickbox { border: 1.5px solid var(--accent); border-radius: 10px; padding: 10px 14px 6px; background: #F7FBF1; }
.pickbox { margin: 6px 0; padding: 8px 12px 4px; break-inside: avoid; }
.pick .dish, .pickbox .dish { border-bottom-color: #D6E6C4; }
.hint { font-size: 11.5px; color: #4A4A58; margin-bottom: 2px; }
.tick { display: inline-flex; flex-shrink: 0; width: 17px; height: 17px; border: 1.5px solid #1C1C24; border-radius: 3px; align-items: center; justify-content: center; font-size: 10px; margin-right: 0; align-self: center; }
.compare { display: grid; grid-template-columns: repeat(var(--n, 2), minmax(0, 1fr)); gap: 12px; break-inside: avoid; }
.opt { border: 1px solid #E3E3EA; border-radius: 10px; padding: 14px; display: flex; flex-direction: column; gap: 4px; }
.opt b.price { font-family: ${HEAD_FONT}; font-size: 22px; color: #1E1B6E; }
table.meal { width: 100%; border-collapse: separate; border-spacing: 0; border: 1px solid #E3E3EA; border-radius: 10px; margin-top: 12px; overflow: clip; }
table.meal > * > tr > * { padding: 0; text-align: left; font-weight: inherit; }
.meal-h { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 14px; background: #F5F6FB; break-after: avoid; }
.meal-h b { font-size: 14px; color: ${NAVY}; }
.meal-b { padding: 12px 14px; }
.day-h { display: flex; justify-content: space-between; align-items: baseline; margin-top: 20px; font-family: ${HEAD_FONT}; font-size: 16px; font-weight: 600; color: ${NAVY}; break-after: avoid; }
.save { font-size: 12px; color: #3D6B14; margin-top: 8px; }
.box { border: 1px solid #E3E3EA; border-radius: 10px; overflow: hidden; }
table.t { width: 100%; border-collapse: collapse; }
table.t th { background: #F5F6FB; font-size: 10.5px; font-weight: 600; letter-spacing: 1px; color: #5C5C6B; text-align: left; padding: 8px 12px; text-transform: uppercase; }
table.t td { padding: 9px 12px; border-top: 1px solid #E3E3EA; vertical-align: top; font-size: 13px; }
table.t td small { display: block; font-size: 11.5px; color: #5C5C6B; }
table.t tr { break-inside: avoid; }
thead { display: table-header-group; }
.r, table.t .r { text-align: right; white-space: nowrap; }
.keep { break-inside: avoid; }
.split { display: grid; grid-template-columns: minmax(0, 1fr) 290px; gap: 28px; align-items: start; break-inside: avoid; }
.sum { display: flex; flex-direction: column; font-size: 13px; }
.sum div { display: flex; justify-content: space-between; gap: 12px; padding: 4px 0; }
.sum .line { border-top: 1px solid #E3E3EA; }
.sum .tot { border-top: 2px solid ${NAVY}; font-size: 15px; font-weight: 700; padding-top: 8px; margin-top: 2px; }
.good { color: #3D6B14; }
.sum .due { margin-top: 6px; padding: 12px 14px; background: ${NAVY}; color: #fff; border-radius: 8px; align-items: center; }
.due b { font-family: ${HEAD_FONT}; font-size: 22px; }
.banner { margin-top: 14px; background: ${NAVY}; color: #fff; border-radius: 10px; padding: 18px 24px; display: flex; justify-content: space-between; align-items: center; gap: 20px; break-inside: avoid; }
.banner .lbl { color: #C9CCF2; }
.banner .sub2 { font-size: 13.5px; color: #E6E7F8; }
.banner .amt { font-family: ${HEAD_FONT}; font-size: 32px; font-weight: 700; white-space: nowrap; }
.chip { display: inline-block; font-size: 12px; font-weight: 600; padding: 3px 10px; border-radius: 12px; background: var(--accent); color: #13220A; margin-top: 6px; }
.steps { display: grid; grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr)); break-inside: avoid; }
.step { display: flex; flex-direction: column; gap: 5px; padding-right: 16px; }
.step .dot { display: flex; align-items: center; gap: 8px; }
.step .dot i { width: 26px; height: 26px; border-radius: 13px; background: ${NAVY}; color: #fff; font-size: 12px; font-weight: 700; font-style: normal; display: flex; align-items: center; justify-content: center; }
.step .dot em { flex: 1; height: 2px; background: var(--accent); }
.step .a.rng { font-size: 16px; }
.step .a { font-family: ${HEAD_FONT}; font-size: 21px; font-weight: 700; color: ${NAVY}; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chips span { font-size: 12px; padding: 3px 10px; border: 1px solid #D5D6E4; border-radius: 14px; }
ol.terms { margin: 0; padding-left: 20px; font-size: 13px; line-height: 1.55; display: flex; flex-direction: column; gap: 4px; }
.close { display: grid; grid-template-columns: minmax(0, 1fr) 310px; gap: 24px; align-items: end; margin-top: 22px; break-inside: avoid; }
.signs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px; }
.signs div { border-top: 1px solid #1C1C24; padding-top: 6px; font-size: 12px; color: #4A4A58; }
.upi { border: 1px solid #E3E3EA; border-radius: 10px; padding: 12px; display: flex; gap: 12px; align-items: center; font-size: 12px; }
.upi svg { flex-shrink: 0; }
.end { margin: 28px 13mm 0; padding-top: 10px; border-top: 1px solid #E3E3EA; font-size: 11px; color: #5C5C6B; display: flex; justify-content: space-between; gap: 12px; }
.wrap .end { margin-left: 0; margin-right: 0; }
@media screen { body { max-width: 210mm; margin: 0 auto; box-shadow: 0 0 0 1px #E3E3EA; } }
`;

// Full HTML document with the shared look; `css` adds per-document rules.
export function page(title: string, accent: string, body: string, css = ''): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONTS}" rel="stylesheet">
<style>:root{--accent:${esc(accent)};--accent-text:${esc(accentText(accent))}}${BASE}${css}</style></head><body>${body}</body></html>`;
}
