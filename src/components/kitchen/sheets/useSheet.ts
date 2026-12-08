import { useMemo } from 'react';
import { itemsApi, linesApi, sectionsApi, sheetsApi } from '../../../hooks/useKitchen';
import { useWorkSettings } from '../../../hooks/useCompany';
import { useRole } from '../../../hooks/useRole';
import { History, MIN_SHEETS, Suggestion, pickHistory, suggest } from '../../../lib/kitchen/suggest';
import type { ReqLine, ReqSheet } from '../../../types/kitchen';

// Everything the sheet editor reads: the sheet, its lines, the item list and suggestions from past sheets.
export function useSheet(id: string) {
  const work = useWorkSettings();
  const role = useRole();
  const { data: sheets = [], isLoading } = sheetsApi.useList();
  const { data: items = [] } = itemsApi.useList();
  const { data: sections = [] } = sectionsApi.useList();
  const { data: lines = [] } = linesApi.useList({ column: 'sheet_id', value: id });
  const sheet = sheets.find(s => s.id === id);

  // The newest finished sheets, never this one; their lines come in one request.
  const past = useMemo(() => (sheet ? pickHistory(sheets.filter(s => s.id !== id).map(s => ({ sheet: s, lines: new Map() })), sheet.event_type) : []), [sheets, sheet, id]);
  const pastIds = useMemo(() => past.map(h => h.sheet.id), [past]);
  const off = work.suggestions === 'off';
  const { data: pastLines = [] } = linesApi.useList({ column: 'sheet_id', value: pastIds }, !off);

  const suggestions = useMemo(() => {
    const map = new Map<string, Suggestion>();
    if (!sheet || off || past.length < MIN_SHEETS) return map;
    const history: History[] = past.map(h => ({ sheet: h.sheet, lines: new Map(pastLines.filter(l => l.sheet_id === h.sheet.id).map(l => [l.item_id, l])) }));
    items.filter(i => i.active).forEach(i => { const s = suggest(i, sheet.meals, history, work.rounding); if (s) map.set(i.id, s); });
    return map;
  }, [sheet, off, past, pastLines, items, work.rounding]);

  const byItem = useMemo(() => new Map(lines.map(l => [l.item_id, l])), [lines]);
  const money = role === 'owner' || role === 'manager' || role === 'support';
  return { sheet, sheets, items, sections, lines, byItem, suggestions, pastCount: past.length, work, role, money, isLoading };
}

// A full line row for saving: the existing one changed, or a new one for this item.
export const lineFor = (sheet: ReqSheet, existing: ReqLine | undefined, item: { id: string; unit: string; price: number | null; usually: ReqLine['who'] }, patch: Partial<ReqLine>): Partial<ReqLine> => ({
  ...(existing ?? { id: crypto.randomUUID(), sheet_id: sheet.id, item_id: item.id, unit: item.unit, price: item.price, who: item.usually, typed: true, outcome: null, outcome_qty: null, qty: null }),
  ...patch,
});
