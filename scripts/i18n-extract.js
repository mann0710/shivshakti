// Lists every English UI string in src/ as dictionary keys ("{0} dishes" for template holes).
// Run: node scripts/i18n-extract.js  → writes src/i18n/strings.en.json (keys → first file seen).
const ts = require('typescript');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'src');
const OUT = path.join(ROOT, 'i18n', 'strings.en.json');
// The dictionary folder only; src/components/i18n holds real screen text.
const SKIP_DIRS = [path.join(ROOT, 'i18n')];
const NON_UI_ATTRS = new Set(['className', 'style', 'key', 'type', 'id', 'name', 'href', 'src', 'role', 'inputMode',
  'autoComplete', 'htmlFor', 'rel', 'target', 'method', 'enterKeyHint', 'pattern', 'accept', 'lang', 'dir', 'form', 'step', 'min', 'max']);
const NON_UI_CALLS = /^(from|select|eq|neq|in|order|is|or|filter|match|rpc|upsert|update|insert|delete|gte|lte|gt|lt|like|ilike|contains|not|range|limit|getItem|setItem|removeItem|querySelector|querySelectorAll|getElementById|createElement|addEventListener|removeEventListener|getAttribute|setAttribute|hasAttribute|closest|startsWith|endsWith|includes|indexOf|split|replace|join|padStart|toLocaleString|toLocaleDateString|toLocaleTimeString|format|formatDateIST|parse|parseISO|RegExp|test|fetch|require|storage|channel|on|invalidateQueries|setQueryData|getQueryData|matchMedia|toBe|toEqual|toContain|getByText|queryByText)$/;

const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) { if (!SKIP_DIRS.includes(p)) walk(p); }
    else if (/\.tsx?$/.test(f) && !/\.(test|d)\.tsx?$/.test(f) && f !== 'setupTests.ts') files.push(p);
  }
})(ROOT);

const keys = new Map();
const add = (k, file) => {
  // Keys are the text as rendered: JSX and HTML entities decoded.
  k = k.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  if (!k || k.length > 400 || !/[A-Za-z]{2,}/.test(k.replace(/\{s?\d*\}/g, ''))) return;
  if (/[ऀ-ॿ]/.test(k)) return; // Hindi customer messages
  if (/^(https?:|mailto:|tel:|data:|#|\.|\/|var\(|rgba?\(|[a-z]+\/[a-z])/.test(k)) return;
  if (/^[\w$.-]+$/.test(k) && !/^[A-Z][a-z]/.test(k) && !/^[A-Z]{2,5}$/.test(k)) return; // identifiers, css words
  if (/\d(px|fr|mm|em|rem|vh|vw)\b|\b(solid|dashed)\b|\b(minmax|repeat|rgba?|translate[XY]?)\(|#[0-9a-fA-F]{3,8}\b|\b[a-z-]+="/.test(k)) return; // css, html attrs
  if (/\{(?!\d+\})|;\s*$|^\s*[@:]|:\s*\d+px|^[a-z-]+:\s/.test(k)) return; // css / object-ish; only {0} holes are text
  if (!keys.has(k)) keys.set(k, path.relative(ROOT, file).replace(/\\/g, '/'));
};
const uiLike = s => /[A-Za-z]/.test(s) && (/\s/.test(s.trim()) || /^[A-Z₹+…(]/.test(s.trim()) || /[…?!]$/.test(s.trim()));

// Template → "Valid till {0}"; HTML templates split into the text runs between tags.
function templateKeys(node, file) {
  let raw = node.head ? node.head.text : node.text;
  if (node.templateSpans) node.templateSpans.forEach((sp, i) => { raw += `\u0001${i}\u0001` + sp.literal.text; });
  const pieces = raw.includes('<') ? raw.replace(/<[^>]*>/g, '\u0002').split('\u0002') : [raw];
  for (const piece of pieces) {
    let n = 0;
    const map = {};
    const k = piece.replace(/\u0001(\d+)\u0001/g, (_, i) => { map[i] ??= n++; return `{${map[i]}}`; });
    if (uiLike(k.replace(/\{\d+\}/g, 'x'))) add(k, file);
    // Literal runs between holes, for when a hole renders its own element.
    if (n) k.split(/\{\d+\}/).forEach(f => { if (/[A-Za-z]{3,}/.test(f) && uiLike(f)) add(f, file); });
  }
}

// `${n > 1 ? 's' : ''}` is a plural ending: a {s} hole that Gujarati may drop.
const isSuffix = e => ts.isConditionalExpression(e) && [e.whenTrue, e.whenFalse].every(b => ts.isStringLiteral(b) && b.text.length <= 3 && /^[a-z]*$/.test(b.text));

const isNonUiPosition = node => {
  const p = node.parent;
  if (!p) return false;
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isExternalModuleReference(p)) return true;
  if ((ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p) || ts.isMethodDeclaration(p)) && p.name === node) return true;
  if (ts.isElementAccessExpression(p) && p.argumentExpression === node) return true;
  if (ts.isCaseClause(p)) return true;
  if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken,
    ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.InKeyword].includes(p.operatorToken.kind)) return true;
  if (ts.isJsxAttribute(p) && NON_UI_ATTRS.has(p.name.getText())) return true;
  if (ts.isJsxExpression(p) && p.parent && ts.isJsxAttribute(p.parent) && NON_UI_ATTRS.has(p.parent.name.getText())) return true;
  if (ts.isCallExpression(p) && p.arguments.includes(node)) {
    const callee = p.expression;
    const name = ts.isPropertyAccessExpression(callee) ? callee.name.text : callee.getText();
    if (NON_UI_CALLS.test(name)) return true;
  }
  if (ts.isNewExpression(p) && /RegExp|Date|URL|Intl/.test(p.expression.getText())) return true;
  return false;
};

function jsxChildrenKey(el, file) {
  const kids = el.children.filter(c => !(ts.isJsxText(c) && !c.text.trim() && c.text.includes('\n')));
  if (kids.length < 2 || !kids.some(ts.isJsxText) || !kids.every(c => ts.isJsxText(c) || ts.isJsxExpression(c))) return;
  let n = 0;
  const k = kids.map(c => {
    if (ts.isJsxText(c)) return c.text;
    const e = c.expression;
    if (e && ts.isStringLiteral(e)) return e.text;
    if (e && isSuffix(e)) return '{s}';
    return e ? `{${n++}}` : '';
  }).join('');
  add(k, file);
}

// Sentences split by an inline element: each text piece → the whole sentence, for translators.
const context = {};
let splitSentences = 0;
const flat = n => (ts.isJsxText(n) ? n.text : ts.isJsxExpression(n) ? (n.expression && ts.isStringLiteral(n.expression) ? n.expression.text : '{x}')
  : ts.isJsxElement(n) ? `[${n.children.map(flat).join('')}]` : ts.isJsxSelfClosingElement(n) ? '[…]' : '');
function sentenceContext(el, file) {
  const texts = el.children.filter(c => ts.isJsxText(c) && /[A-Za-z]{2,}/.test(c.text));
  if (!texts.length || !el.children.some(c => ts.isJsxElement(c) || ts.isJsxSelfClosingElement(c))) return;
  if (!el.children.some(c => ts.isJsxElement(c) && c.children.some(k => !ts.isJsxText(k) || /[A-Za-z0-9]/.test(k.text)))) return;
  const sentence = el.children.map(flat).join('').replace(/\s+/g, ' ').trim();
  if (!/[A-Za-z]{2,}.*\[|\].*[A-Za-z]{2,}/.test(sentence)) return;
  splitSentences++;
  texts.forEach(t => { const k = t.text.replace(/\s+/g, ' ').trim(); (context[k] ??= []).includes(sentence) || context[k].push(sentence); });
}

// "i18n-skip" before a statement (or "i18n-skip-file" at the top) keeps text out: amount-in-words, customer messages.
const skipMarked = (node, text) => (ts.getLeadingCommentRanges(text, node.getFullStart()) || []).some(r => text.slice(r.pos, r.end).includes('i18n-skip'));

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  if (text.slice(0, 400).includes('i18n-skip-file')) continue;
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  (function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node)) return;
    if (ts.isStatement(node) && skipMarked(node, text)) return;
    if (ts.isCallExpression(node) && node.expression.getText() === 'plural' && node.arguments.length >= 2 && ts.isStringLiteral(node.arguments[1])) {
      const one = node.arguments[1].text;
      const many = node.arguments[2] && ts.isStringLiteral(node.arguments[2]) ? node.arguments[2].text : `${one}s`;
      add(`{0} ${one}`, file); add(`{0} ${many}`, file);
    }
    if (ts.isJsxText(node)) { if (/[A-Za-z]/.test(node.text)) add(node.text, file); }
    else if ((ts.isJsxElement(node))) { jsxChildrenKey(node, file); sentenceContext(node, file); }
    else if (ts.isStringLiteral(node) && !isNonUiPosition(node)) {
      if (ts.isJsxAttribute(node.parent) || uiLike(node.text)) add(node.text, file);
    } else if ((ts.isTemplateExpression(node) || ts.isNoSubstitutionTemplateLiteral(node)) && !isNonUiPosition(node)) {
      if (!(node.parent && ts.isTaggedTemplateExpression(node.parent))) templateKeys(node, file);
    }
    ts.forEachChild(node, visit);
  })(sf);
}

const out = Object.fromEntries(Array.from(keys.entries()).sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0])));
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
if (process.argv.includes('--context')) {
  fs.writeFileSync(process.argv[process.argv.indexOf('--context') + 1], JSON.stringify(context, null, 1));
  console.log(`${splitSentences} sentences split by inline elements; ${Object.keys(context).length} pieces`);
}
console.log(`${keys.size} strings from ${files.length} files → ${path.relative(process.cwd(), OUT)}`);
