// Swaps rendered English text for Gujarati in place; React keeps owning the nodes, only their values change.
import { translate, onlyKeptLatin } from './engine';

const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
const SKIP = 'script,style,textarea,input,[contenteditable=""],[contenteditable="true"],[translate="no"]';

const source = new WeakMap<Node, string>();
const written = new WeakMap<Node, string>();
const attrSource = new WeakMap<Element, Record<string, string>>();
const attrWritten = new WeakMap<Element, Record<string, string>>();

const missing = new Set<string>();
const collect = (() => { try { return localStorage.getItem('ss-i18n-debug') === '1'; } catch { return false; } })();
// Debug list: text left English, untranslated or only half translated.
const note = (s: string) => { if (collect && /[A-Za-z]{2,}/.test(s) && !onlyKeptLatin(s)) missing.add(s.trim()); };
(window as any).__i18nMissing = () => Array.from(missing).sort();

// English the node holds now: its value, unless that value is our own translation.
function src(n: Node): string {
  const v = n.nodeValue ?? '';
  if (written.get(n) === v && source.has(n)) return source.get(n)!;
  source.set(n, v);
  written.delete(n);
  return v;
}

function put(n: Node, v: string) {
  written.set(n, v);
  if (n.nodeValue !== v) n.nodeValue = v;
}

const skipped = (el: Element | null) => !el || !!el.closest(SKIP);

// "{n} dishes" renders as sibling text nodes; when a parent holds only text, translate the joined sentence.
function doText(n: Text) {
  const parent = n.parentElement;
  if (skipped(parent)) return;
  const kids = Array.from(parent!.childNodes);
  if (kids.length > 1 && kids.every(k => k.nodeType === 3)) {
    const parts = kids.map(src);
    const joined = parts.join('');
    const t = translate(joined);
    if (t !== null) { note(t); kids.forEach((k, i) => put(k, i ? '' : t)); return; }
    kids.forEach((k, i) => one(k, parts[i]));
    return;
  }
  one(n, src(n));
}

function one(n: Node, english: string) {
  const t = translate(english);
  note(t ?? english);
  put(n, t ?? english);
}

function doAttrs(el: Element) {
  if (skipped(el) && !(el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
  if (el.closest('[translate="no"]')) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v === null) continue;
    const srcs = attrSource.get(el) ?? {};
    const mine = attrWritten.get(el) ?? {};
    const english = mine[a] === v && a in srcs ? srcs[a] : v;
    srcs[a] = english;
    const t = translate(english);
    note(t ?? english);
    mine[a] = t ?? english;
    attrSource.set(el, srcs); attrWritten.set(el, mine);
    if (v !== mine[a]) el.setAttribute(a, mine[a]);
  }
}

/** Translates a tree once (document HTML for PDFs). */
export function walk(root: Node) {
  if (root.nodeType === 3) { doText(root as Text); return; }
  if (root.nodeType !== 1) return;
  doAttrs(root as Element);
  const w = (root.ownerDocument ?? document).createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 3) doText(n as Text); else doAttrs(n as Element);
  }
}

let observer: MutationObserver | null = null;

/** Starts translating the page; only called in Gujarati mode, so English stays untouched. */
export function startDomTranslation(root: HTMLElement = document.body) {
  observer?.disconnect();
  observer = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') doText(m.target as Text);
      else if (m.type === 'attributes') doAttrs(m.target as Element);
      else m.addedNodes.forEach(walk);
    }
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  walk(root);
  const title = document.title;
  document.title = translate(title) ?? title;
}

/** Re-applies every node after the dictionary changed (owner edits load). */
export const refreshDomTranslation = (root: HTMLElement = document.body) => { if (observer) walk(root); };

export const stopDomTranslation = () => { observer?.disconnect(); observer = null; };
