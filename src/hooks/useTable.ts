import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { fetchAll } from '../lib/fetchAll';

// Deleting a row that past sheets, wages or events point to is refused by the database, so history stays whole.
export const IN_USE = 'It is used on past sheets or events, so it stays.';

// Read, save and remove for one company table; the database fills company_id and keeps companies apart.
export function tableHooks<T extends { id: string }>(table: string, order: string, ascending = true) {
  const key = [table];
  const friendly = (e: { message?: string }) =>
    new Error(/row-level|permission/i.test(e.message ?? '') ? 'You can\'t change this with your role.' : e.message || 'Could not save');

  // One column equal to a value, or in a list of values (sheet lines of several sheets).
  const useList = (filter?: { column: string; value: string | string[] | null }, enabled = true) => useQuery({
    queryKey: filter ? [...key, filter.column, filter.value] : key,
    enabled: enabled && (!filter || (Array.isArray(filter.value) ? filter.value.length > 0 : !!filter.value)),
    queryFn: async () => {
      if (filter) {
        const q = supabase.from(table).select('*');
        const { data, error } = await (Array.isArray(filter.value) ? q.in(filter.column, filter.value) : q.eq(filter.column, filter.value))
          .order(order, { ascending });
        if (error) throw error;
        return data as T[];
      }
      return fetchAll<T>((from, to) => supabase.from(table).select('*').order(order, { ascending }).range(from, to) as any);
    },
  });

  // Upsert whole rows by id; a row without id gets one here, and columns a row leaves out keep their database default.
  const useSave = () => {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: async (rows: Partial<T> | Partial<T>[]) => {
        const list = (Array.isArray(rows) ? rows : [rows]).map(r => (r.id ? r : { ...r, id: crypto.randomUUID() }));
        const { data, error } = await supabase.from(table).upsert(list as object[], { defaultToNull: false }).select();
        if (error) throw friendly(error);
        return data as T[];
      },
      onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    });
  };

  // Change some fields of one row (an upsert would need every required column).
  const usePatch = () => {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: async ({ id, ...patch }: Partial<T> & { id: string }) => {
        const { error } = await supabase.from(table).update(patch as object).eq('id', id);
        if (error) throw friendly(error);
      },
      onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    });
  };

  const useRemove = () => {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: async (ids: string | string[]) => {
        const { error } = await supabase.from(table).delete().in('id', Array.isArray(ids) ? ids : [ids]);
        if (error) throw friendly(error);
      },
      onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    });
  };

  return { key, useList, useSave, usePatch, useRemove };
}
