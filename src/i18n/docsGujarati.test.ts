import { dictionary, tokens } from './gu';
import { loadDictionary, KEEP_LATIN } from './engine';
import { localizeHtml } from './html';
import { quotationDoc } from '../lib/docs/quotationDoc';
import { invoiceDoc } from '../lib/docs/invoiceDoc';
import { eventMenuDoc } from '../lib/docs/kitchenMenuDoc';
import { posBillHtml } from '../lib/thermalSlips';
import { orderReceipt } from '../lib/sessionalReceipts';
import { DEFAULT_DOC_SETTINGS } from '../lib/docs/settings';

// Real documents in Gujarati: every English word left must be data (names, numbers) or a word that stays Latin.
const ctx = { settings: { ...DEFAULT_DOC_SETTINGS, upi_id: 'shop@bank' }, gstNumber: '24ABCDE1234F1Z5', logo: 'data:image/png;base64,AA' };
const dish = (c: string, s: string, n: string, a = 0) => ({ item_id: n, item_name: n, category_name: c, subcategory_name: s, amount: a });
const menu = [dish('Starters', 'Hot', 'Paneer Tikka', 90), dish('Sweets', 'Hot', 'Halwa', 60), dish('Sweets', 'Cold', 'Rasmalai', 50)];
const booking = { event_type: 'Wedding', event_date: '2026-12-20', venue: 'Hall', guest_count: 100, customer: { name: 'Ravi Patel', phone: '9876543210', gstin: '27AAACS1234A1Z5' } };
const quote = (o: object) => ({ id: 'q', customer_id: 'c', customer: booking.customer, booking, quotation_number: 'QTN-0009', status: 'sent', issue_date: '2026-10-31', created_at: '',
  items: menu, per_plate_amount: 180, guest_count: 100, subtotal: 18000, discount_amount: 0, discount_type: 'amount', gst_rate: 5, gst_amount: 900, total_amount: 18900,
  extra_charges: [], transportation_charges: [], additional_discounts: [], ...o }) as any;
const meal = (t: string, g: number) => ({ id: t, meal_type: t, time: '1 PM', guest_count: g, per_plate_amount: 0, discount_amount: 0, items: menu, subtotal: 0 });
const inv = { id: 'i', booking_id: 'b', invoice_number: 'INV-0001', subtotal: 20000, discount_amount: 1000, discount_type: 'amount', gst_rate: 5, gst_amount: 950,
  transportation_charge: 500, total_amount: 20450, advance_paid: 5000, balance_due: 15450, status: 'sent', issue_date: '2026-12-21', created_at: '', booking } as any;
const bill = orderReceipt({ id: 'b', bill_no: 5, customer_name: 'Walk-in', phone: '', items: [], subtotal: 1050, discount_amount: 0, discount_type: 'amount', total_amount: 1050,
  is_paid: true, payment_mode: 'cash', year: 2026, created_at: '2026-10-31T10:00:00Z' } as any, undefined, '24ABCDE1234F1Z5');

const DATA = new Set(['Ravi', 'Patel', 'Paneer', 'Tikka', 'Halwa', 'Rasmalai', 'Hall', 'Shiv', 'Shakti', 'Catering', 'Sweets', 'Service', 'shop', 'bank', 'QTN', 'INV', 'Walk', 'in', 'Starters', 'Hot', 'Cold', 'ABCDE', 'AAACS', 'Maharashtra', 'Wedding', 'Jain', 'table']);

async function leftovers(html: string) {
  const doc = new DOMParser().parseFromString(await localizeHtml(html, 'gu'), 'text/html');
  doc.querySelectorAll('[translate="no"], script, style, title, svg').forEach(e => e.remove());
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const out = new Set<string>();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const words = (n.nodeValue || '').match(/[A-Za-z][A-Za-z]+/g) || [];
    if (words.some(w => !KEEP_LATIN.has(w) && !DATA.has(w) && !/@|\.com/.test(n!.nodeValue || ''))) out.add((n.nodeValue || '').trim());
  }
  return Array.from(out);
}

describe('documents in Gujarati', () => {
  beforeAll(() => loadDictionary(dictionary, tokens));
  const cases: [string, () => string][] = [
    ['quotation', () => quotationDoc(quote({}), {}, ctx).html],
    ['multi-day quotation', () => quotationDoc(quote({ is_multi_day: true, event_days: [{ day_number: 1, date: '2026-12-19', meals: [meal('lunch', 80), meal('dinner', 120)], day_subtotal: 0 }] }), {}, ctx).html],
    ['invoice', () => invoiceDoc(inv, quote({}), [], ctx).html],
    ['kitchen menu', () => eventMenuDoc(booking as any, quote({ notes: 'Jain table' }), ctx).html],
    ['counter bill', () => posBillHtml(bill, ctx)],
  ];
  it.each(cases)('%s has no English left', async (_name, make) => {
    expect(await leftovers(make())).toEqual([]);
  });
});

describe('Gujarati PDF footer', () => {
  beforeAll(() => loadDictionary(dictionary, tokens));
  afterEach(() => localStorage.removeItem('ss-doc-lang'));

  it('translates the label and event, keeps the typed customer name', () => {
    localStorage.setItem('ss-doc-lang', 'gu');
    const footer = invoiceDoc(inv, quote({}), [], ctx).footer;
    expect(footer).toBe(`INV-0001 · Ravi Patel · ${dictionary.Wedding}`);
    expect(eventMenuDoc(booking as any, quote({}), ctx).footer).toContain(dictionary['Kitchen menu']);
  });

  it('stays English when PDFs are in English', () => {
    expect(invoiceDoc(inv, quote({}), [], ctx).footer).toBe('INV-0001 · Ravi Patel · Wedding');
  });
});
