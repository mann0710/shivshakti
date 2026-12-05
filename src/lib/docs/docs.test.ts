import { quotationDoc, dueText } from './quotationDoc';
import { priceLines } from '../quoteSummary';
import { invoiceDoc } from './invoiceDoc';
import { eventMenuDoc, kitchenSize, ONE_COLUMN } from './kitchenMenuDoc';
import { posBillHtml } from '../thermalSlips';
import { coursesOf, daysOf, courseGrid } from './menu';
import { mergeDocSettings, scheduleAmounts, DEFAULT_DOC_SETTINGS } from './settings';
import { qrSvg, upiLink } from './qr';
import { orderReceipt } from '../sessionalReceipts';

const ctx = { settings: { ...DEFAULT_DOC_SETTINGS, upi_id: 'shop@bank' }, gstNumber: '24ABCDE1234F1Z5', logo: 'data:image/png;base64,AA' };
const dish = (c: string, s: string, n: string, a = 0) => ({ item_id: n, item_name: n, category_name: c, subcategory_name: s, amount: a });
const menu = [dish('Starters', 'Hot', 'Paneer Tikka', 90), dish('Sweets', 'Hot', 'Halwa', 60), dish('Sweets', 'Cold', 'Rasmalai', 50)];
const booking = { event_type: 'Wedding', event_date: '2026-12-20', venue: 'Hall', guest_count: 100, customer: { name: 'Ravi <b>', phone: '9876543210', gstin: '27AAACS1234A1Z5' } };
const quote = (o: object) => ({ id: 'q', customer_id: 'c', customer: booking.customer, booking, quotation_number: 'QTN-0009', status: 'sent', issue_date: '2026-10-31', created_at: '',
  items: menu, per_plate_amount: 200, guest_count: 100, subtotal: 20000, discount_amount: 0, discount_type: 'amount', gst_rate: 0, gst_amount: 0, total_amount: 20000,
  extra_charges: [], transportation_charges: [], additional_discounts: [], ...o }) as any;
const meal = (t: string, g: number, pp: number, offer: number) => ({ id: t, meal_type: t, time: '1 PM', guest_count: g, per_plate_amount: pp, discount_amount: offer, items: menu, subtotal: pp * g });

describe('document settings', () => {
  it('merges saved values over defaults and ignores junk', () => {
    const s = mergeDocSettings({ upi_id: 'x@y', quote_valid_days: 'ten' as any, terms: [' a ', ''] });
    expect(s.upi_id).toBe('x@y');
    expect(s.quote_valid_days).toBe(15);
    expect(s.terms).toEqual(['a']);
  });
  it('splits a total by the schedule without losing rupees', () => {
    expect(scheduleAmounts(166001, DEFAULT_DOC_SETTINGS.schedule)).toEqual([16600, 116201, 33200]);
  });
  it('makes a UPI QR', () => {
    expect(upiLink('shop@bank', 100, 'QTN')).toBe('upi://pay?pa=shop@bank&pn=Shiv%20Shakti&am=100.00&cu=INR&tn=QTN');
    expect(upiLink(' shop@bank ', 0, 'Pre-booking #D52374')).toBe('upi://pay?pa=shop@bank&pn=Shiv%20Shakti&cu=INR&tn=Pre-booking%20D52374');
    expect(qrSvg('hello')).toContain('<svg');
  });
});

describe('menu blocks', () => {
  it('groups dishes by course with a flat list and per-course price', () => {
    expect(coursesOf(menu).map(c => [c.name, c.entries.map(e => e.item?.item_name), c.sum])).toEqual([['Starters', ['Paneer Tikka'], 90], ['Sweets', ['Halwa', 'Rasmalai'], 110]]);
  });
  it('treats entries on the same date as one day', () => {
    const g = daysOf([{ day_number: 1, date: '2026-12-19', meals: [meal('lunch', 1, 1, 0)], day_subtotal: 0 }, { day_number: 1, date: '2026-12-19', meals: [meal('dinner', 1, 1, 0)], day_subtotal: 0 }]);
    expect(g).toHaveLength(1);
    expect(g[0].meals).toHaveLength(2);
  });
});

describe('quotation', () => {
  it('per plate: no dish prices, escaped names, banner total', () => {
    const d = quotationDoc(quote({ items: menu.map(m => ({ ...m, amount: 0 })) }), {}, ctx);
    expect(d.html).toContain('Ravi &lt;b&gt;');
    expect(d.html).toContain('₹200 per plate × 100 guests');
    expect(d.html).not.toContain('/ plate</span>');
    expect(d.fileName).toBe('Ravi_b_QTN-0009.pdf');
  });
  it('per item: menu value, special price and saving', () => {
    const html = quotationDoc(quote({ per_plate_amount: 180, subtotal: 18000, total_amount: 18000 }), {}, ctx).html;
    expect(html).toContain('Menu value');
    expect(html).toContain('Plate discount · ₹20 off per plate');
    expect(html).toContain('You save ₹2,000');
    expect(html).toContain('₹90</span>');
  });
  it('multi-day: one line per meal and offers as savings', () => {
    const days = [{ day_number: 1, date: '2026-12-19', meals: [meal('lunch', 100, 300, 250), meal('dinner', 200, 400, 0)], day_subtotal: 0 }];
    const html = quotationDoc(quote({ is_multi_day: true, event_days: days, subtotal: 110000, total_amount: 105000 }), {}, ctx).html;
    expect(html).toContain('Lunch offer · Day 1');
    expect(html).toContain('− ₹5,000');
    expect(html).toContain('2 meals over 1 day');
    expect(html).toContain('UPI QR code');
  });
  it('one meal: a plate discount gives one catering line with the full price struck, or stays off the PDF', () => {
    const html = quotationDoc(quote({ full_price: 220 }), {}, ctx).html;
    expect(html).toContain('<s>₹220</s> ₹200');
    expect(html).toContain('You save ₹2,000');
    expect(html).not.toContain('Menu value');
    expect(priceLines(quote({ full_price: 220 }))[0].k).toContain('(₹20 off)');
    const off = quotationDoc(quote({ full_price: 220, hide_discount: true }), {}, ctx).html;
    expect(off).not.toContain('₹220');
    expect(off).not.toContain('You save');
  });
  it('multi-day: a plate discount strikes the full price and adds to the saving, or stays off the PDF', () => {
    const din = { ...meal('dinner', 400, 690, 0), full_price: 710 };
    const q = (m: object) => quote({ is_multi_day: true, event_days: [{ day_number: 1, date: '2026-11-27', meals: [m], day_subtotal: 276000 }], subtotal: 276000, total_amount: 276000 });
    const html = quotationDoc(q(din), {}, ctx).html;
    expect(html).toContain('<s>₹710</s> ₹690');
    expect(html).toContain('You save ₹8,000');
    expect(html).toContain('₹2,76,000');
    const off = quotationDoc(q({ ...din, hide_discount: true }), {}, ctx).html;
    expect(off).not.toContain('₹710');
    expect(off).not.toContain('You save');
  });
});

describe('choose-any groups in documents', () => {
  const g = { id: 'g', label: 'Sweets', pick: 1 };
  const items = [dish('Main', '', 'Dal', 30), { ...dish('Sweets', '', 'Jamun', 40), choice: g }, { ...dish('Sweets', '', 'Halwa', 60), choice: g }];
  it('quote shows tick boxes and the price effect', () => {
    const html = courseGrid(items, true);
    expect(html).toContain('<div class="course-h">Sweets</div><div class="pick-sub">Choose 1 of 2');
    expect(html).toContain('Choose 1 of 2 · <span class="num">up to +₹20 / plate</span>');
    expect(html).not.toContain('+₹40');
  });
  it('served copies keep only the picked dish', () => {
    const html = courseGrid(items.map(i => (i.item_name === 'Halwa' ? { ...i, chosen: true } : i)), false, 'served');
    expect(html).toContain('Halwa');
    expect(html).not.toContain('Jamun');
  });
});

describe('invoice and event menu', () => {
  const inv = { id: 'i', booking_id: 'b', invoice_number: 'INV-0001', subtotal: 20000, discount_amount: 1000, discount_type: 'amount', gst_rate: 5, gst_amount: 950,
    transportation_charge: 500, total_amount: 20450, advance_paid: 5000, balance_due: 15450, status: 'sent', issue_date: '2026-12-21', created_at: '', booking } as any;
  it('splits IGST for an out-of-state buyer and shows place of supply', () => {
    const html = invoiceDoc(inv, quote({}), [], ctx).html;
    expect(html).toContain('Tax invoice');
    expect(html).toContain('IGST @5%');
    expect(html).toContain('Maharashtra (27)');
    expect(html).toContain('Rupees Twenty Thousand Four Hundred Fifty Only');
    expect(html).toContain('Pay the balance ₹15,450');
  });
  it('event menu has no prices', () => {
    expect(eventMenuDoc(booking as any, quote({}), ctx).html).not.toContain('₹90');
  });
  it('kitchen menu prints each meal on its own page, sized by dish count', () => {
    const days = [{ day_number: 1, date: '2026-12-19', meals: [meal('lunch', 80, 0, 0), meal('dinner', 120, 0, 0)], day_subtotal: 0 }];
    const html = eventMenuDoc(booking as any, quote({ is_multi_day: true, event_days: days, notes: 'Jain table' }), ctx).html;
    expect(html.match(/<table class="kp/g)).toHaveLength(2);
    expect(html.match(/Jain table/g)).toHaveLength(1);
    expect(html).toContain('class="kp one"');
    expect(ONE_COLUMN).toBe(12);
    expect([8, 9, 16, 17, 26, 27].map(kitchenSize)).toEqual([26, 21, 21, 19, 19, 15]);
  });
  it('80 mm bill shows the footer line', () => {
    const r = orderReceipt({ id: 'b', bill_no: 5, customer_name: 'Walk-in', phone: '', items: [], subtotal: 0, discount_amount: 0, discount_type: 'amount', total_amount: 0, is_paid: true, payment_mode: 'cash', year: 2026, created_at: '2026-10-31T10:00:00Z' } as any);
    expect(posBillHtml(r, ctx)).toContain('Thank you! Visit again.');
  });
  it('prints the saved names, FSSAI number and sweets GST', () => {
    const own = { ...ctx, settings: { ...ctx.settings, catering_name: 'Shiv Shakti Caterers', sweets_name: 'Shiv Shakti Mithai', fssai_number: '10712345678901', sweets_gst_rate: 5 } };
    const q = quotationDoc(quote({}), {}, own).html;
    expect(q).toContain('Shiv Shakti Caterers');
    expect(q).toContain('<b>FSSAI</b> 10712345678901');
    expect(q).not.toContain('Shiv Shakti Catering Service');
    const r = orderReceipt({ id: 'b', bill_no: 5, customer_name: 'Walk-in', phone: '', items: [], subtotal: 1050, discount_amount: 0, discount_type: 'amount', total_amount: 1050, is_paid: true, payment_mode: 'cash', year: 2026, created_at: '2026-10-31T10:00:00Z' } as any, undefined, '24ABCDE1234F1Z5');
    const bill = posBillHtml(r, own);
    expect(bill).toContain('SHIV SHAKTI MITHAI');
    expect(bill).toContain('FSSAI 10712345678901');
    expect(bill).toContain('Incl. GST 5%');
    expect(bill).toContain('₹50');
    expect(posBillHtml({ ...r, gst_number: undefined }, own)).not.toContain('Incl. GST');
  });
  it('keeps a saved reminder and falls back on bad values', () => {
    const s2 = mergeDocSettings({ reminders: { pay_due: { on: false, days: 5 }, pickup: { on: true, days: -3 } } } as any);
    expect(s2.reminders.pay_due).toEqual({ on: false, days: 5 });
    expect(s2.reminders.pickup).toEqual({ on: true, days: 1 });
    expect(mergeDocSettings({ catering_name: '  ' } as any).catering_name).toBe('Shiv Shakti Catering Service');
  });
});

describe('quotation dates', () => {
  it('dates a step before the event, or says before the event once that date has passed', () => {
    expect(dueText('One month before the event', '2026-12-20', '2026-10-31')).toBe('One month before the event · pay by 20 Nov 2026');
    expect(dueText('One month before the event', '2026-11-27', '2026-11-26')).toBe('Before the event');
    expect(dueText('On booking', '2026-11-27', '2026-11-26')).toBe('On booking');
    expect(dueText('One month before the event', '2027-05-31', '2027-01-01')).toContain('by 30 Apr 2027');
  });
  it('is never valid past the event and drops an empty food label', () => {
    const html = quotationDoc(quote({ issue_date: '2026-12-15' }), {}, ctx).html;
    expect(html).toContain('Valid till 20 Dec 2026');
    expect(html).toContain('>Guests<');
  });
});
