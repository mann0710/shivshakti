// Free English → Gujarati suggestions for names: Google Translate, then Google transliteration for words it leaves in English
// ("Ringan Bataka Nu Shaak"). Staff only; the owner checks and edits every result in the app.

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.REACT_APP_SUPABASE_URL;
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.REACT_APP_SUPABASE_ANON_KEY;
const MAX_TEXTS = 50;
const MAX_LEN = 300;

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

const getJson = async url => {
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
};

const translate = async text => {
  const j = await getJson(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=gu&dt=t&q=${encodeURIComponent(text)}`);
  return (j[0] || []).map(x => x[0]).join('');
};

const transliterate = async text => {
  const j = await getJson(`https://inputtools.google.com/request?itc=gu-t-i0-und&num=1&text=${encodeURIComponent(text)}`);
  return j[0] === 'SUCCESS' ? j[1].map(x => x[1][0]).join(' ') : '';
};

// Words still in Latin letters after translating get transliterated one by one.
async function suggest(text) {
  let out = await translate(text).catch(() => '');
  if (!out || /[A-Za-z]{2,}/.test(out)) {
    const words = (out || text).split(/(\s+)/);
    const done = await Promise.all(words.map(w => (/[A-Za-z]{2,}/.test(w) ? transliterate(w).catch(() => w) : w)));
    out = done.join('');
  }
  return out.trim();
}

async function inBatches(texts, size, fn) {
  const out = [];
  for (let i = 0; i < texts.length; i += size) out.push(...(await Promise.all(texts.slice(i, i + size).map(fn))));
  return out;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('allow', 'POST'); return res.status(405).json({ error: 'POST only' }); }
  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!(await isStaff(token, req.headers['x-company-id']))) return res.status(401).json({ error: 'Sign in as staff' });
    const texts = (req.body || {}).texts;
    if (!Array.isArray(texts) || !texts.length || texts.length > MAX_TEXTS || texts.some(t => typeof t !== 'string' || t.length > MAX_LEN)) {
      return res.status(400).json({ error: `Send 1 to ${MAX_TEXTS} texts of up to ${MAX_LEN} letters` });
    }
    const gu = await inBatches(texts, 5, t => (t.trim() ? suggest(t.trim()) : ''));
    res.setHeader('cache-control', 'no-store');
    return res.status(200).json({ gu });
  } catch (e) {
    console.error('translate failed', e);
    return res.status(502).json({ error: 'Translation service did not answer' });
  }
};

module.exports.suggest = suggest;
