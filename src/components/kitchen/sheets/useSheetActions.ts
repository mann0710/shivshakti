import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { linesApi, sheetsApi } from '../../../hooks/useKitchen';
import { roundToPack } from '../../../lib/kitchen/suggest';
import { rescaleMeals } from '../../../lib/kitchen/sheet';
import type { Booking } from '../../../types';
import type { ReqLine, ReqSheet } from '../../../types/kitchen';
import { guestsOf } from '../../../types/kitchen';
import { lineFor, useSheet } from './useSheet';

const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : 'Could not save');

// Saving lines and moving the sheet through draft → final → done.
export function useSheetActions(data: ReturnType<typeof useSheet>, booking?: Booking) {
  const { sheet, items, byItem, lines, suggestions, work } = data;
  const saveLines = linesApi.useSave();
  const patchSheet = sheetsApi.usePatch();
  const busy = saveLines.isPending || patchSheet.isPending;

  const save = (rows: Partial<ReqLine>[], done?: string) => saveLines.mutateAsync(rows).then(() => done && toast.success(done), fail);
  const patch = (p: Partial<ReqSheet>, done?: string) => (sheet ? patchSheet.mutateAsync({ id: sheet.id, ...p }).then(() => done && toast.success(done), fail) : Promise.resolve());

  // The last row sent per item, so a second quick edit (unit after quantity) updates it before the list refetches.
  const sent = useRef(new Map<string, Partial<ReqLine>>());
  useEffect(() => sent.current.clear(), [lines]); // fresh rows from the database win
  const saveItem = (itemId: string, p: Partial<ReqLine>) => {
    const item = items.find(i => i.id === itemId);
    if (!sheet || !item) return;
    const usual = work.groceries === 'either' ? item.usually : work.groceries;
    const row = lineFor(sheet, (sent.current.get(itemId) ?? byItem.get(itemId)) as ReqLine | undefined, { ...item, usually: usual }, p);
    sent.current.set(itemId, row);
    return save([row]);
  };

  // Empty items get their suggestion, marked untyped so a guest change can rescale them.
  const fillRows = () => items.filter(i => i.active && suggestions.has(i.id) && !(Number(byItem.get(i.id)?.qty) > 0));
  const fillAll = () => {
    if (!sheet) return Promise.resolve();
    const rows = fillRows().map(i => lineFor(sheet, byItem.get(i.id), { ...i, usually: work.groceries === 'either' ? i.usually : work.groceries }, { qty: suggestions.get(i.id)!.qty, typed: false }));
    return save(rows, `${rows.length} items filled`);
  };

  // Final: prices frozen from today's item prices, guests remembered to spot later changes.
  const markFinal = async () => {
    if (!sheet) return;
    const price = new Map(items.map(i => [i.id, i.price]));
    await save(lines.map(l => ({ ...l, price: price.get(l.item_id) ?? l.price })));
    await patch({ status: 'final', final_at: new Date().toISOString(), guests_at_final: booking ? Number(booking.guest_count) : guestsOf(sheet.meals) }, 'Sheet is final. Prices are frozen.');
  };
  const reopen = () => patch({ status: 'draft' }, 'Sheet reopened');
  const markDone = () => patch({ status: 'done' });
  const keepGuests = () => patch({ guests_at_final: booking ? Number(booking.guest_count) : null });

  // Guests moved: meals follow the booking and untyped quantities scale with them; typed ones never change.
  const rescale = async () => {
    if (!sheet || !booking) return;
    const was = sheet.guests_at_final || Number(booking.guest_count);
    const k = Number(booking.guest_count) / was;
    const meals = rescaleMeals(sheet.meals, was, Number(booking.guest_count));
    const pack = new Map(items.map(i => [i.id, i.pack_size]));
    const moved = lines.filter(l => !l.typed && Number(l.qty) > 0).map(l => ({ ...l, qty: work.rounding ? roundToPack(Number(l.qty) * k, pack.get(l.item_id) ?? null) : Math.round(Number(l.qty) * k * 100) / 100 }));
    if (moved.length) await save(moved);
    await patch({ meals, guests_at_final: Number(booking.guest_count) }, `${moved.length} untyped items rescaled`);
  };

  const saveOutcomes = async (o: Record<string, Pick<ReqLine, 'outcome' | 'outcome_qty'>>) => {
    await save(lines.filter(l => o[l.id]).map(l => ({ ...l, ...o[l.id] })));
    await patch({ status: 'done' }, 'Saved. Next suggestions will use this.');
  };

  return { busy, saveItem, fillRows, fillAll, markFinal, reopen, markDone, keepGuests, rescale, saveOutcomes, patch };
}
