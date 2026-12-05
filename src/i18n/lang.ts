// Screen language is fixed per page load (switching reloads); document language is chosen per device and per print.
import type { Lang } from './engine';

const UI_KEY = 'ss-lang';
const DOC_KEY = 'ss-doc-lang';
export const LANGS: { id: Lang; label: string; short: string }[] = [
  { id: 'en', label: 'English', short: 'EN' },
  { id: 'gu', label: 'ગુજરાતી', short: 'ગુ' },
];

const read = (key: string): Lang => { try { return localStorage.getItem(key) === 'gu' ? 'gu' : 'en'; } catch { return 'en'; } };
const write = (key: string, l: Lang) => { try { localStorage.setItem(key, l); } catch { /* storage blocked */ } };

export const UI_LANG: Lang = read(UI_KEY);

export function setUiLang(l: Lang) {
  if (l === UI_LANG) return;
  write(UI_KEY, l);
  window.location.reload();
}

const listeners = new Set<() => void>();
export const getDocLang = (): Lang => read(DOC_KEY);
export function setDocLang(l: Lang) { write(DOC_KEY, l); listeners.forEach(f => f()); }
export const onDocLang = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
