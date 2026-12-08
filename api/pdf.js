// PDF service: renders the app's document HTML in headless Chrome. Staff only.

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.REACT_APP_SUPABASE_URL;
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.REACT_APP_SUPABASE_ANON_KEY;
const MAX_HTML = 3.5 * 1024 * 1024;
// Documents embed their images; only Google Fonts may load from the network.
const ALLOWED = [/^data:/, /^about:blank/, /^https:\/\/fonts\.googleapis\.com\//, /^https:\/\/fonts\.gstatic\.com\//];

const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Checks the person is staff of the company the app sent (x-company-id), or of their only company.
async function isStaff(token, company) {
  if (!token || !SUPABASE_URL || !ANON_KEY) return false;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_staff`, {
    method: 'POST',
    headers: { apikey: ANON_KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(company ? { 'x-company-id': String(company).slice(0, 36) } : {}) },
    body: '{}',
  });
  return r.ok && (await r.json()) === true;
}

// Both packages are ES modules; import() loads them on any Node version.
const loadLibs = async () => {
  const [chromium, puppeteer] = await Promise.all([import('@sparticuz/chromium'), import('puppeteer-core')]);
  return { chromium: chromium.default ?? chromium, puppeteer: puppeteer.default ?? puppeteer };
};

const GU_FONT = 'https://cdn.jsdelivr.net/gh/notofonts/notofonts.github.io/fonts/NotoSansGujarati/hinted/ttf/NotoSansGujarati-Regular.ttf';
// Chrome's footer only sees installed fonts: put Noto Sans Gujarati in the bundled fonts folder (/tmp/fonts).
async function installGujarati() {
  const { join } = require('path');
  const fs = require('fs');
  const file = join(require('os').tmpdir(), 'fonts', 'NotoSansGujarati-Regular.ttf');
  if (fs.existsSync(file)) return;
  try {
    const r = await fetch(GU_FONT, { signal: AbortSignal.timeout(4000) });
    if (r.ok) fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    console.error('Gujarati font not installed', e);
  }
}

let launching = null;
// One browser per warm instance; CHROME_PATH runs a local Chrome for testing.
function browser() {
  launching ??= (async () => {
    const { chromium, puppeteer } = await loadLibs();
    const local = process.env.CHROME_PATH;
    if (local) return puppeteer.launch({ executablePath: local, headless: true });
    const executablePath = await chromium.executablePath();
    await installGujarati();
    return puppeteer.launch({ args: chromium.args, executablePath, headless: true });
  })().catch(e => { launching = null; throw e; });
  return launching;
}

// A Gujarati footer says "પાનું 1 / 2".
const footerTemplate = text => {
  const gu = /[઀-૿]/.test(text);
  return `<div style="font-family:Arial,'Noto Sans Gujarati',sans-serif;font-size:8px;color:#5C5C6B;width:100%;padding:0 13mm;display:flex;justify-content:space-between">
<span>${esc(text)}</span><span>${gu ? 'પાનું' : 'Page'} <span class="pageNumber"></span> ${gu ? '/' : 'of'} <span class="totalPages"></span></span></div>`;
};

// Slips (data-pdf-width="80mm") get one page as wide as the paper roll and as tall as the slip.
async function fitSlip(page) {
  const width = await page.evaluate(() => document.querySelector('[data-pdf-width]')?.getAttribute('data-pdf-width'));
  if (!/^\d{2,3}mm$/.test(width || '')) return;
  await page.emulateMediaType('print');
  const height = await page.evaluate(() => Math.ceil(document.querySelector('[data-pdf-width]').getBoundingClientRect().bottom));
  await page.addStyleTag({ content: `@page { size: ${width} ${height + 48}px; }` });
}

async function render(html, footer) {
  const page = await (await browser()).newPage();
  try {
    await page.setRequestInterception(true);
    page.on('request', r => (ALLOWED.some(rx => rx.test(r.url())) ? r.continue() : r.abort()));
    await page.setContent(html, { waitUntil: 'networkidle0', timeout: 20000 });
    await page.evaluate(() => document.fonts.ready);
    await fitSlip(page);
    return await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: Boolean(footer),
      headerTemplate: '<span></span>',
      footerTemplate: footerTemplate(footer),
    });
  } finally {
    await page.close().catch(() => undefined);
  }
}

module.exports = async (req, res) => {
  // GET is a health check: runtime and whether the PDF libraries load (no browser started).
  if (req.method === 'GET') {
    const libs = await loadLibs().then(() => 'ok', e => `failed: ${e.code || e.name}`);
    return res.status(200).json({ node: process.version, libs });
  }
  if (req.method !== 'POST') { res.setHeader('allow', 'GET, POST'); return res.status(405).json({ error: 'POST only' }); }
  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!(await isStaff(token, req.headers['x-company-id']))) return res.status(401).json({ error: 'Sign in as staff' });
    const { html, footer } = req.body || {};
    if (typeof html !== 'string' || !/^<!doctype html>/i.test(html) || html.length > MAX_HTML) return res.status(400).json({ error: 'Bad document' });
    const pdf = await render(html, typeof footer === 'string' ? footer.slice(0, 200) : '');
    res.setHeader('content-type', 'application/pdf');
    res.setHeader('cache-control', 'no-store');
    return res.status(200).send(Buffer.from(pdf));
  } catch (e) {
    console.error('pdf failed', e);
    return res.status(500).json({ error: 'Could not make the PDF' });
  }
};

module.exports.render = render;
