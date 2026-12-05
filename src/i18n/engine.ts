// English-keyed dictionary: exact text, "{0} dishes" patterns, " · " parts, then whole-word tokens.
export type Lang = 'en' | 'gu';
export type Dict = Record<string, string>;

interface Pattern { re: RegExp; keys: string[]; out: string; letters: number; size: number; dot: boolean; last: string; lead: boolean; afterDot: boolean[] }

const LATIN = /[A-Za-z]/;
// Words that stay in Latin script in Gujarati text too.
export const KEEP_LATIN = new Set(['AM', 'PM', 'GST', 'GSTIN', 'CGST', 'SGST', 'IGST', 'UPI', 'PDF', 'QR', 'POS', 'FSSAI', 'SAC', 'HSN',
  'WhatsApp', 'Excel', 'CSV', 'OK', 'ID', 'URL', 'SQL', 'Supabase', 'Google', 'Rs', 'NEFT', 'IMPS', 'RTGS', 'IFSC', 'PAN', 'A4', 'mm', 'am', 'pm']);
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
// Answer and the depth it was worked out at; a deeper one may have left holes untranslated.
const cache = new Map<string, { r: string | null; depth: number }>();

// Literal letters outside the holes: "{0} · {1}" has none and is never a pattern.
const letterCount = (key: string) => (key.replace(HOLE, '').match(/[A-Za-z]/g) || []).length;

function compile(key: string, out: string): Pattern | null {
  const keys: string[] = [];
  const afterDot: boolean[] = [];
  const parts = key.split(HOLE);
  let src = '';
  // Holes may be empty: plural endings ("event{1}") are "s" or nothing, and Gujarati drops them.
  // A hole between two spaces may be empty with one space left ("{0}-dish {1} menu" with no food type).
  const between = (h: number) => parts[h - 1].endsWith(' ') && (parts[h + 1] ?? '').startsWith(' ');
  parts.forEach((p, i) => {
    if (!(i % 2)) { src += escRe(i < parts.length - 1 && between(i + 1) ? p.slice(0, -1) : p); return; }
    keys.push(p);
    afterDot.push(/·\s*$/.test(parts[i - 1]));
    src += between(i) ? '(?: (.*?))?' : '(.*?)';
  });
  const letters = letterCount(key);
  return letters >= 3 ? { re: new RegExp(`^${src}$`, 's'), keys, out, letters, size: key.replace(HOLE, '').length, dot: key.includes('·'), last: parts[parts.length - 1] === '' ? keys[keys.length - 1] : '', lead: parts[0] === '', afterDot } : null;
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
  if (!text.includes('·')) return byPatterns(text, depth, 'all') ?? rest(text, null, depth);
  // Long keys written with "·" that leave no English win; then part by part when that leaves none,
  // then long "·" keys holding typed names; short "·" keys never override parts that already translated.
  const keyed = byPatterns(text, depth, 'dot');
  if (keyed !== null) return keyed;
  const dots = byDots(text, depth);
  return (dots.full ? dots.out : null) ?? byPatterns(text, depth, 'dotLoose') ?? byPatterns(text, depth, 'all', dots.changed) ?? rest(text, dots, depth);
}

function byPatterns(text: string, depth: number, mode: 'all' | 'dot' | 'dotLoose', noDot = false): string | null {
  const dotOnly = mode !== 'all';
  let weak: string | null = null;
  for (const p of patterns) {
    if ((dotOnly && (!p.dot || p.letters < 6)) || (noDot && p.dot) || (weak !== null && p.lead)) continue;
    const m = p.re.exec(text);
    // A pattern without "·" never swallows "·" parts into one hole, unless it is long and text follows the hole.
    if (!m || (!p.dot && p.keys.some((k, i) => m[i + 1]?.includes('·') && (p.letters < 12 || k === p.last)))) continue;
    const vals: Record<string, string> = {};
    let swallowed = false, loose = false;
    p.keys.forEach((k, i) => {
      const v = m[i + 1] ?? '';
      const t = depth < 3 && v.trim() ? keepSpaces(v, joined(v.trim(), depth + 1) ?? find(v, depth + 1) ?? names(v.trim(), depth + 1) ?? (p.afterDot[i] ? dotPart(v.trim(), depth + 1) : null)) : null;
      // Holes the Gujarati drops (plural endings, has/have) may hold such words.
      if (t === null && p.out.includes(`{${k}}`) && SENTENCE.test(v)) swallowed = true;
      if (p.out.includes(`{${k}}`) && !keep(t ?? v)) loose = true;
      // A hole the Gujarati drops holds an ending and at most one grammar word ("s are"), never ", Collect" or a number.
      const words = v.trim().split(/\s+/);
      if (!p.out.includes(`{${k}}`) && (/[\d₹,·]/.test(v) || words.length > 2 || (words.length === 2 && !/^(s|es|ies|y)$/.test(words[0])))) swallowed = true;
      vals[k] = t ?? v;
    });
    if (swallowed || (mode === 'dot' && loose)) continue;
    // An empty hole ("Day {0} {1}" with no meal) must not leave a double or edge space.
    const filled = p.out.replace(HOLE, (all, k) => vals[k] ?? all);
    const out = p.keys.some(k => !vals[k]) ? filled.replace(/ {2,}/g, ' ').trim() : filled;
    // "{0} sweet" catching "Pick" is a count pattern holding a word of its own: a later "Pick {0}" fits better.
    const first = m[1] ?? '';
    if (p.lead && p.letters <= 8 && /^[A-Za-z]+$/.test(first) && exact.has(first)) { weak ??= out; continue; }
    return out;
  }
  return weak;
}

function rest(text: string, dots: { out: string; changed: boolean } | null, depth: number): string | null {
  if (dots?.changed) return dots.out;
  // "Short ₹50", "Lunch ₹200": a known label, then an amount.
  const lab = /^(.*[A-Za-z])(\s+[^A-Za-z]*\d[^A-Za-z]*)$/.exec(text);
  const head = lab && (exact.get(lab[1]) ?? lower.get(lab[1].toLowerCase()));
  if (head) return head + lab![2];
  // "Invoice or settle: Ramesh": a known label, then a value translated or kept as typed.
  const colon = /^([^:]+):(\s+)(.+)$/.exec(text);
  const label = colon && (exact.get(colon[1]) ?? lower.get(colon[1].toLowerCase()));
  if (label) return `${label}:${colon![2]}${find(colon![3]) ?? colon![3]}`;
  // "Main Course › Punjabi Sabji": each name in a menu path on its own.
  if (text.includes(' › ') && depth < 3) {
    const path = text.split(' › ');
    const out = path.map(p => find(p, depth + 1) ?? p);
    if (out.some((p, i) => p !== path[i])) return out.join(' › ');
  }
  // Tokens only count when they leave no English word behind ("5 Dec 2026" → "5 ડિસે 2026").
  if (tokenRe) {
    const out = text.replace(tokenRe, w => tokens.get(w.toLowerCase()) ?? w);
    if (out !== text && onlyKeptLatin(out)) return out;
  }
  return null;
}

const keep = (s: string) => !LATIN.test(s) || onlyKeptLatin(s);

// A hole holding joined fragments (" and records ₹500, then shows the receipt"), piece by piece.
function joined(v: string, depth: number): string | null {
  // ", then …" splits twice; glue the lone comma back on (no lookbehind: older iPhones).
  const lead: string[] = [];
  v.split(/(?=,\s|\s(?:and|then)\s)/).forEach(s => (lead[lead.length - 1] === ',' ? (lead[lead.length - 1] += s) : lead.push(s)));
  if (lead.length < 2) return null;
  const out = lead.map(s => (keep(s) ? s : keepSpaces(s, find(s, depth + 1))));
  return out.every(x => x !== null) ? out.join('') : null;
}

// A list of names ("lunch and dinner"): the joining words translate, names stay as typed.
function names(v: string, depth: number): string | null {
  const list = v.split(/(\s(?:and|or)\s|,\s)/);
  if (list.length < 2) return null;
  const items = list.map((s, i) => (i % 2 ? s : keep(s) ? s : find(s, depth + 1)));
  if (items.some((t, i) => t === null && SENTENCE.test(list[i]))) return null;
  // A joining word translates only between two known items, so "Shah and Sons" stays as typed.
  const known = (i: number) => items[i] !== null && (items[i] !== list[i] || !LATIN.test(list[i]));
  const out = list.map((s, i) => (i % 2 ? (known(i - 1) && known(i + 1) ? keepSpaces(s, find(s, depth + 1)) ?? s : s) : items[i] ?? s));
  return out.some((s, i) => s !== list[i]) ? out.join('') : null;
}

// "Paid · Diwali only" and notes that start with "· " translate part by part, separators kept;
// full when no English word is left over, so a whole-sentence pattern still gets its turn otherwise.
function byDots(text: string, depth: number) {
  const parts = mergeKnown(text.split(/(\s*·\s*)/));
  // "· Diwali only" itself must not look itself up again.
  const lone = parts.length === 3 && !parts[0].trim();
  let full = true;
  const out = parts.map((s, i) => {
    if (i % 2 || !s.trim()) return s;
    const t = find(s, depth + 1) ?? (i && !lone && depth < 3 ? dotPart(s.trim(), depth + 1) : null);
    const left = t ?? s;
    if (LATIN.test(left) && !onlyKeptLatin(left)) full = false;
    return t ?? s;
  });
  return { out: out.join(''), changed: out.some((s, i) => s !== parts[i]), full: full && out.some((s, i) => s !== parts[i]) };
}

// A part after "·" may only have a "· pick any {0}" key.
const dotPart = (s: string, depth: number) => find(`· ${s}`, depth)?.replace(/^\s*·\s*/, '') ?? null;

// Glue the longest run of parts that is itself a key ("Drafts to send · soonest event first" · 3).
function mergeKnown(parts: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    let j = parts.length - 1;
    while (j > i && !exact.has(norm(parts.slice(i, j + 1).join('')))) j -= 2;
    out.push(parts.slice(i, j + 1).join(''));
    if (j + 1 < parts.length) out.push(parts[j + 1]);
    i = j;
  }
  return out;
}

function find(text: string, depth = 0): string | null {
  if (!text || !LATIN.test(text) || onlyKeptLatin(text)) return null;
  const n = norm(text);
  const hit = cache.get(n);
  if (hit && hit.depth <= depth) return hit.r;
  const r = lookup(n, depth);
  if (cache.size > 20000) cache.clear();
  cache.set(n, { r, depth });
  return r;
}

const keepSpaces = (text: string, r: string | null) => (r === null ? null : /^\s*/.exec(text)![0] + r + /\s*$/.exec(text)![0]);

/** Gujarati for English UI text, keeping its outer spaces; null when there is none. */
export const translate = (text: string): string | null => keepSpaces(text, find(text));

/** Text plus its Gujarati once the dictionary is loaded, so searches match what Gujarati screens show. */
export const withGu = (s: string) => { const g = exact.size ? find(s) : null; return g ? `${s} ${g}` : s; };

/** Text in a language; English, unknown text and user data pass through unchanged. */
export const tr = (lang: Lang, text: string) => (lang === 'en' ? text : translate(text) ?? text);
