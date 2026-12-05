// English-keyed dictionary: exact text, "{0} dishes" patterns, " · " parts, then whole-word tokens.
export type Lang = 'en' | 'gu';
export type Dict = Record<string, string>;

interface Pattern { re: RegExp; keys: string[]; out: string; letters: number; size: number; dot: boolean }

const LATIN = /[A-Za-z]/;
// Words that stay in Latin script in Gujarati text too.
export const KEEP_LATIN = new Set(['AM', 'PM', 'GST', 'GSTIN', 'CGST', 'SGST', 'IGST', 'UPI', 'PDF', 'QR', 'POS', 'FSSAI', 'SAC', 'HSN',
  'WhatsApp', 'Excel', 'CSV', 'OK', 'ID', 'URL', 'SQL', 'Supabase', 'Google', 'Rs', 'NEFT', 'IMPS', 'RTGS', 'IFSC', 'PAN', 'A4', 'mm']);
/** True when every Latin word left is one that stays Latin ("7:30 PM", "GST 5%"). */
export const onlyKeptLatin = (s: string) => (s.match(/[A-Za-z][A-Za-z0-9]*/g) || []).every(w => KEEP_LATIN.has(w));
const HOLE = /\{(\w+)\}/g;
// English words a name, dish or amount never has: a hole left holding one swallowed a sentence, so the pattern is wrong.
const SENTENCE = /\b(the|is|are|was|were|will|you|your|on|to|of|because|when|then|has|have|this|that|it|they|their|as|or|one)\b/;
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

let exact = new Map<string, string>();
let lower = new Map<string, string>();
let patterns: Pattern[] = [];
let tokens = new Map<string, string>();
let tokenRe: RegExp | null = null;
let base: Dict = {};
let extra: Dict = {};
const cache = new Map<string, string | null>();

// Literal letters outside the holes: "{0} · {1}" has none and is never a pattern.
const letterCount = (key: string) => (key.replace(HOLE, '').match(/[A-Za-z]/g) || []).length;

function compile(key: string, out: string): Pattern | null {
  const keys: string[] = [];
  const parts = key.split(HOLE);
  let src = '';
  // Holes may be empty: plural endings ("event{1}") are "s" or nothing, and Gujarati drops them.
  parts.forEach((p, i) => { if (i % 2) { keys.push(p); src += '(.*?)'; } else src += escRe(p); });
  const letters = letterCount(key);
  return letters >= 3 ? { re: new RegExp(`^${src}$`, 's'), keys, out, letters, size: key.replace(HOLE, '').length, dot: key.includes('·') } : null;
}

function rebuild() {
  exact = new Map(); lower = new Map(); patterns = []; cache.clear();
  const all = { ...base, ...extra };
  for (const [k0, v] of Object.entries(all)) {
    const k = norm(k0);
    if (!v || !k) continue;
    if (/\{\w+\}/.test(k)) { const p = compile(k, v); if (p) patterns.push(p); continue; }
    exact.set(k, v);
    if (!lower.has(k.toLowerCase())) lower.set(k.toLowerCase(), v);
  }
  patterns.sort((a, b) => b.letters - a.letters || b.size - a.size);
}

/** Static dictionary plus the whole-word token list (months, units…). */
export function loadDictionary(dict: Dict, tokenDict: Dict = {}) {
  base = dict;
  tokens = new Map(Object.entries(tokenDict).map(([k, v]) => [k.toLowerCase(), v]));
  const words = Object.keys(tokenDict).sort((a, b) => b.length - a.length).map(escRe);
  tokenRe = words.length ? new RegExp(`\\b(${words.join('|')})\\b`, 'gi') : null;
  rebuild();
}

/** Owner's own entries (Settings › Translations); they win over the built-in text. */
export function setOverrides(dict: Dict) { extra = dict; rebuild(); }

export const hasDictionary = () => exact.size > 0;
/** The built-in Gujarati (before the owner's own entries). */
export const builtIn = (): Dict => base;

function lookup(text: string, depth: number): string | null {
  const hit = exact.get(text) ?? lower.get(text.toLowerCase());
  if (hit !== undefined) return hit;
  const dots = text.includes('·') ? byDots(text, depth) : null;
  if (dots?.full) return dots.out;
  for (const p of patterns) {
    const m = p.re.exec(text);
    // A pattern without "·" never swallows several "·" parts into one hole.
    if (!m || (!p.dot && m.slice(1).some(v => v.includes('·')))) continue;
    const vals: Record<string, string> = {};
    let swallowed = false;
    p.keys.forEach((k, i) => {
      const v = m[i + 1];
      const t = depth < 3 && v.trim() ? keepSpaces(v, find(v, depth + 1)) : null;
      // Holes the Gujarati drops (plural endings, has/have) may hold such words.
      if (t === null && p.out.includes(`{${k}}`) && SENTENCE.test(v)) swallowed = true;
      vals[k] = t ?? v;
    });
    if (swallowed) continue;
    return p.out.replace(HOLE, (all, k) => vals[k] ?? all);
  }
  if (dots?.changed) return dots.out;
  // Tokens only count when they leave no English word behind ("5 Dec 2026" → "5 ડિસે 2026").
  if (tokenRe) {
    const out = text.replace(tokenRe, w => tokens.get(w.toLowerCase()) ?? w);
    if (out !== text && onlyKeptLatin(out)) return out;
  }
  return null;
}

// "Paid · Diwali only" and notes that start with "· " translate part by part, separators kept;
// full when no English word is left over.
function byDots(text: string, depth: number) {
  const parts = text.split(/(\s*·\s*)/);
  let full = true;
  const out = parts.map((s, i) => {
    if (i % 2 || !s.trim()) return s;
    const t = find(s, depth + 1);
    if (t === null && LATIN.test(s) && !onlyKeptLatin(s)) full = false;
    return t ?? s;
  });
  return { out: out.join(''), changed: out.some((s, i) => s !== parts[i]), full: full && out.some((s, i) => s !== parts[i]) };
}

function find(text: string, depth = 0): string | null {
  if (!text || !LATIN.test(text) || onlyKeptLatin(text)) return null;
  const n = norm(text);
  if (cache.has(n)) return cache.get(n)!;
  const r = lookup(n, depth);
  if (cache.size > 20000) cache.clear();
  cache.set(n, r);
  return r;
}

const keepSpaces = (text: string, r: string | null) => (r === null ? null : /^\s*/.exec(text)![0] + r + /\s*$/.exec(text)![0]);

/** Gujarati for English UI text, keeping its outer spaces; null when there is none. */
export const translate = (text: string): string | null => keepSpaces(text, find(text));

/** Text plus its Gujarati once the dictionary is loaded, so searches match what Gujarati screens show. */
export const withGu = (s: string) => { const g = exact.size ? find(s) : null; return g ? `${s} ${g}` : s; };

/** Text in a language; English, unknown text and user data pass through unchanged. */
export const tr = (lang: Lang, text: string) => (lang === 'en' ? text : translate(text) ?? text);
