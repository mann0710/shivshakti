// The company this device works in. Kept per device, sent with every request as x-company-id.
const KEY = 'companyId';

export const storedCompanyId = (): string | null => {
  try { return localStorage.getItem(KEY); } catch { return null; }
};

const store = (id: string | null) => {
  try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch { /* storage blocked */ }
};

// The database client reads the header once, so a switch reloads the app with clean caches.
export function switchCompany(id: string | null) {
  store(id);
  window.location.reload();
}

// Remembers a company without reloading (the only one a person has needs no header).
export const rememberCompany = (id: string) => store(id);

export const forgetCompany = () => store(null);

// Header for our own /api calls, so the server checks the same company.
export const companyHeader = (): Record<string, string> => {
  const id = storedCompanyId();
  return id ? { 'x-company-id': id } : {};
};

export type Modules = 'catering' | 'sweets' | 'both';

export interface Company {
  id: string;
  name: string;
  place: string;
  modules: Modules;
  status: 'active' | 'paused';
  role: string;
}
