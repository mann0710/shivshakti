import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { Modules } from '../lib/company';
import { useCompany } from './companyContext';

export { CompanyContext, useCompany } from './companyContext';

// "How you work": each answer shows or hides screens for this company. Missing keys use the first option.
export interface WorkSettings {
  groceries: 'we' | 'customer' | 'either';
  labour: 'event' | 'regular' | 'both';
  vessels: 'own' | 'rent' | 'both';
  sheetColumns: 'qty' | 'qty_unit' | 'qty_unit_price';
  suggestions: 'off' | 'past' | 'past_dishes';
  leftovers: boolean;
  rounding: boolean;
  oldSheets: 'none' | 'excel' | 'type';
}

export const WORK_DEFAULTS: WorkSettings = {
  groceries: 'either', labour: 'both', vessels: 'both', sheetColumns: 'qty_unit',
  suggestions: 'past', leftovers: true, rounding: true, oldSheets: 'none',
};

const KEY = ['company_row'];

// The company's own row: name, place, what it runs and how it works. Null before the companies migration.
export function useCompanyRow() {
  const { company } = useCompany();
  return useQuery({
    queryKey: KEY,
    enabled: !!company,
    queryFn: async () => {
      const { data, error } = await supabase.from('companies').select('id, name, place, modules, settings').maybeSingle();
      if (error) throw error;
      return data as { id: string; name: string; place: string; modules: Modules; settings: Partial<WorkSettings> } | null;
    },
  });
}

export const useWorkSettings = (): WorkSettings => ({ ...WORK_DEFAULTS, ...(useCompanyRow().data?.settings ?? {}) });

// Owners change the company's name, what it runs and how it works; a change of modules reloads the menus.
export function useSaveCompany() {
  const qc = useQueryClient();
  const { company } = useCompany();
  return useMutation({
    mutationFn: async (patch: { name?: string; place?: string; modules?: Modules; settings?: WorkSettings }) => {
      if (!company) throw new Error('No company open');
      const { error } = await supabase.from('companies').update(patch).eq('id', company.id);
      if (error) throw new Error(/row-level|permission/i.test(error.message) ? 'Only an owner can change company settings.' : error.message);
    },
    onSuccess: (_d, patch) => {
      qc.invalidateQueries({ queryKey: KEY });
      if (patch.modules && patch.modules !== company?.modules) window.location.reload();
    },
  });
}
