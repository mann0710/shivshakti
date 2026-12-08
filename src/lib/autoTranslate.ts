import { supabase } from './supabase';
import { companyHeader } from './company';

// Free machine suggestions from /api/translate (Google translate, transliteration for Gujarati names in English letters).
export async function autoTranslate(texts: string[]): Promise<string[]> {
  if (!texts.length) return [];
  const { data } = await supabase.auth.getSession();
  const out: string[] = [];
  for (let i = 0; i < texts.length; i += 50) {
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token ?? ''}`, ...companyHeader() },
      body: JSON.stringify({ texts: texts.slice(i, i + 50).map(t => t.slice(0, 300)) }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !Array.isArray(body?.gu)) throw new Error(body?.error || 'Auto-translate is not available here');
    out.push(...body.gu);
  }
  return out;
}
