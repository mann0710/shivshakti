// Loads the Gujarati dictionary on demand (screens in Gujarati, or a Gujarati PDF) plus the owner's own entries.
import { loadDictionary, setOverrides, hasDictionary, Dict } from './engine';
import { refreshDomTranslation } from './dom';

export { tr } from './engine';
export type { Lang } from './engine';

const CACHE = 'ss-tr-cache';
let loading: Promise<void> | null = null;

const cached = (): Dict => { try { return JSON.parse(localStorage.getItem(CACHE) || '{}'); } catch { return {}; } };
let overrides: Dict = cached();

export function ensureGu(): Promise<void> {
  loading ??= import('./gu').then(m => {
    loadDictionary(m.dictionary, m.tokens);
    if (Object.keys(overrides).length) setOverrides(overrides);
  });
  return loading;
}

/** Owner's translations (dish names, edited text) from the database; kept on the device for the next start. */
export function applyOverrides(dict: Dict) {
  overrides = dict;
  try { localStorage.setItem(CACHE, JSON.stringify(dict)); } catch { /* storage full or blocked */ }
  if (hasDictionary()) { setOverrides(dict); refreshDomTranslation(); }
}
