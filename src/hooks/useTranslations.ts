import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { fetchAll } from '../lib/fetchAll';
import { applyOverrides } from '../i18n';

export const TRANSLATIONS_MIGRATION_FILE = 'supabase/migrations/20261205_translations.sql';

export interface TranslationRow { en: string; gu: string; auto: boolean; updated_at?: string }

const missing = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|could not find/i.test(e.message ?? ''));

const KEY = ['translations'];

// Every saved Gujarati name; a table not created yet reads as none.
export const useTranslationRows = () => useQuery({
  queryKey: KEY,
  staleTime: 5 * 60_000,
  queryFn: async (): Promise<{ rows: TranslationRow[]; ready: boolean }> => {
    try {
      const rows = await fetchAll<TranslationRow>((from, to) => supabase.from('translations').select('*').order('en').range(from, to));
      return { rows, ready: true };
    } catch (e: any) {
      if (missing(e)) return { rows: [], ready: false };
      throw e;
    }
  },
});

export const useHasTranslations = () => useTranslationRows().data?.ready !== false;

/** Feeds saved names into screens and documents. */
export function useTranslationsSync() {
  const { data } = useTranslationRows();
  useEffect(() => {
    if (data) applyOverrides(Object.fromEntries(data.rows.filter(r => r.gu.trim()).map(r => [r.en.trim(), r.gu.trim()])));
  }, [data]);
}

// An empty Gujarati name removes the row, so the built-in text (or the English) shows again.
export async function saveTranslations(list: { en: string; gu: string; auto?: boolean }[]) {
  const clean = list.map(t => ({ en: t.en.trim(), gu: t.gu.trim(), auto: !!t.auto })).filter(t => t.en);
  const drop = clean.filter(t => !t.gu).map(t => t.en);
  const keep = clean.filter(t => t.gu).map(t => ({ ...t, updated_at: new Date().toISOString() }));
  if (keep.length) { const { error } = await supabase.from('translations').upsert(keep); if (error) throw error; }
  if (drop.length) { const { error } = await supabase.from('translations').delete().in('en', drop); if (error) throw error; }
}

export function useSaveTranslations() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: saveTranslations,
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

/** Gujarati already saved for this English text, and whether it is still an unchecked auto fill. */
export function useSavedGu(en: string): TranslationRow | undefined {
  const { data } = useTranslationRows();
  const key = en.trim();
  return key ? data?.rows.find(r => r.en === key) : undefined;
}
