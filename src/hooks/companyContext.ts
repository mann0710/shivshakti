import { createContext, useContext } from 'react';
import type { Company } from '../lib/company';

export interface CompanyState { company: Company | null; companies: Company[] | null; isPlatformAdmin: boolean }

// The company this device works in and the others this login can open; set once in App.
export const CompanyContext = createContext<CompanyState>({ company: null, companies: null, isPlatformAdmin: false });
export const useCompany = () => useContext(CompanyContext);
