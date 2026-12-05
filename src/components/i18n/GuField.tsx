import React, { useEffect, useId, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useHasTranslations, useSavedGu, saveTranslations } from '../../hooks/useTranslations';
import { useQueryClient } from '@tanstack/react-query';
import { autoTranslate } from '../../lib/autoTranslate';
import '../../styles/lang.css';

/**
 * Gujarati name for something being added or edited. Fills itself from the English name (free machine
 * translation, marked until someone edits it); call save(name) after the record itself is saved.
 */
export function useGuName(en: string) {
  const ready = useHasTranslations();
  const saved = useSavedGu(en);
  const qc = useQueryClient();
  const [typed, setTyped] = useState<string | null>(null);
  const [auto, setAuto] = useState(false);
  const [busy, setBusy] = useState(false);
  const asked = useRef('');
  const value = typed ?? saved?.gu ?? '';
  const isAuto = typed === null ? !!saved?.auto : auto;

  const fill = async (quiet = false) => {
    const text = en.trim();
    if (!text) return;
    asked.current = text;
    setBusy(true);
    try {
      const [gu] = await autoTranslate([text]);
      if (asked.current === text && gu) { setTyped(gu); setAuto(true); }
    } catch (e: any) {
      if (!quiet) toast.error(e?.message || 'Auto-translate is not available');
    } finally { setBusy(false); }
  };

  // A new English name gets a suggestion, unless someone typed the Gujarati themselves.
  useEffect(() => {
    if (!ready || !en.trim() || (typed !== null && !auto) || (typed === null && saved?.gu)) return;
    const t = setTimeout(() => fill(true), 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [en, ready, saved?.gu]);

  const save = async (name: string) => {
    const key = name.trim();
    if (!ready || !key || (value === (saved?.gu ?? '') && isAuto === !!saved?.auto && key === en.trim())) return;
    if (!value.trim() && !saved) return;
    try { await saveTranslations([{ en: key, gu: value, auto: isAuto }]); qc.invalidateQueries({ queryKey: ['translations'] }); }
    catch { toast.error('Saved, but the Gujarati name was not saved. Try again in Settings › Language.'); }
  };

  const field = ready ? (
    <GuInput value={value} auto={isAuto && !!value} busy={busy} canFill={!!en.trim()}
      onChange={v => { setTyped(v); setAuto(false); }} onFill={() => fill()} />
  ) : null;
  return { field, save, value, dirty: typed !== null };
}

interface InputProps { value: string; auto: boolean; busy: boolean; canFill: boolean; label?: string; onChange: (v: string) => void; onFill: () => void }

export const GuInput: React.FC<InputProps> = ({ value, auto, busy, canFill, label = 'Gujarati name', onChange, onFill }) => {
  const id = useId();
  return (
    <div className="gu-field st-field full">
      <label htmlFor={id}>{label} <small>· on Gujarati screens and PDFs</small></label>
      <div className="gu-row">
        <input id={id} lang="gu" translate="no" value={value} placeholder="ગુજરાતી નામ" className={auto ? 'auto' : ''} onChange={e => onChange(e.target.value)} />
        <button type="button" className="ui-btn" disabled={!canFill || busy} onClick={onFill}>{busy ? 'Translating…' : value ? 'Auto again' : 'Auto'}</button>
      </div>
      {auto && <span className="gu-note auto">Filled in automatically · check it and change any word</span>}
      {!value && <span className="gu-note">Leave empty to show the English name</span>}
    </div>
  );
};
