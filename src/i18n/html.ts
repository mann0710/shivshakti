// Document HTML (PDFs, prints) in the chosen language: text, labels in CSS content, amount in words, Gujarati fonts.
import { translate, Lang } from './engine';
import { walk } from './dom';
import { ensureGu } from './index';
import { amountInWordsGu } from './numberWords';

const GU_FONT = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;500;600;700&display=swap';
// Gujarati has no capitals and suffers from letter-spacing; give tall headings room for vowel signs.
const GU_CSS = `* { letter-spacing: 0 !important; } .docno, .big, h1, h2 { line-height: 1.3 !important; }`;

// Every generic family gets Noto Sans Gujarati in front, so the PDF server (no system fonts) never shows boxes.
const withGuFont = (css: string) => css.replace(/(font(?:-family)?\s*:[^;{}]*?)(,?\s*)\b(sans-serif|serif|monospace)\b/g,
  (all, head, sep, generic) => (head.includes('Noto Sans Gujarati') ? all : `${head}${sep || ', '}'Noto Sans Gujarati', ${generic}`));
const withCssText = (css: string) => css.replace(/content:\s*"([^"]*)"/g, (all, text) => {
  const t = translate(text);
  // CSS escapes, so a translation can never close the string or the <style> element.
  return t === null ? all : `content: "${t.replace(/[\\"<>\n\r]/g, c => `\\${c.charCodeAt(0).toString(16)} `)}"`;
});

export async function localizeHtml(html: string, lang: Lang): Promise<string> {
  if (lang === 'en') return html;
  await ensureGu();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  if (doc.documentElement.lang === 'gu') return html;
  doc.querySelectorAll('[data-words]').forEach(el => { el.textContent = amountInWordsGu(Number(el.getAttribute('data-words'))); });
  walk(doc.body);
  // <title> stays English: Chrome names the saved PDF after it.
  doc.querySelectorAll('style').forEach(s => { s.textContent = withCssText(withGuFont(s.textContent || '')); });
  doc.querySelectorAll<HTMLElement>('[style]').forEach(el => el.setAttribute('style', withGuFont(el.getAttribute('style') || '')));
  doc.head.insertAdjacentHTML('beforeend', `<link href="${GU_FONT}" rel="stylesheet"><style>${GU_CSS}</style>`);
  doc.documentElement.lang = 'gu';
  return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
}
