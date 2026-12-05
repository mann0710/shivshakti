import React, { useEffect, useRef, useState } from 'react';
import { LANGS, UI_LANG, getDocLang, setDocLang, setUiLang, onDocLang } from '../../i18n/lang';
import type { Lang } from '../../i18n/engine';
import { ensureGu } from '../../i18n';
import '../../styles/lang.css';

// English / ગુજરાતી buttons; the names stay as written in any language, so anyone can switch back.
export const LangToggle: React.FC<{ value: Lang; onChange: (l: Lang) => void; label: string; small?: boolean; short?: boolean }> = ({ value, onChange, label, small, short }) => (
  <div role="radiogroup" aria-label={label} className={`lang-seg${small ? ' sm' : ''}`} translate="no">
    {LANGS.map(l => (
      <button key={l.id} type="button" role="radio" aria-checked={value === l.id} onClick={() => onChange(l.id)}>{short && l.id === 'en' ? l.short : l.label}</button>
    ))}
  </div>
);

export function useDocLang(): [Lang, (l: Lang) => void] {
  const [lang, setLang] = useState(getDocLang);
  useEffect(() => onDocLang(() => setLang(getDocLang())), []);
  return [lang, l => { if (l === 'gu') ensureGu().catch(() => undefined); setDocLang(l); }];
}

/** "PDF in English | ગુજરાતી" beside print, download and share buttons; it is the device default for every document. */
export const DocLangSwitch: React.FC<{ label?: string }> = ({ label = 'PDF in' }) => {
  const [lang, setLang] = useDocLang();
  return <span className="lang-doc"><span>{label}</span><LangToggle value={lang} onChange={setLang} label="PDF language" small /></span>;
};

/** Screens (reloads) and documents, for the sidebar menu and the phone More sheet. */
export const LanguageMenu: React.FC<{ onEditNames?: () => void }> = ({ onEditNames }) => {
  const [doc, setDoc] = useDocLang();
  return (
    <div className="lang-menu">
      <span>Screens on this device</span>
      <LangToggle value={UI_LANG} onChange={setUiLang} label="Screen language" />
      <span>PDFs and prints</span>
      <LangToggle value={doc} onChange={setDoc} label="PDF language" />
      {onEditNames && <button type="button" className="q-link" style={{ alignSelf: 'flex-start', padding: '6px 0' }} onClick={onEditNames}>Edit Gujarati names →</button>}
    </div>
  );
};

/** Sidebar pill that opens the language menu. */
export const LanguagePopover: React.FC<{ onEditNames?: () => void }> = ({ onEditNames }) => {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  return (
    <div className="lang-pop" ref={box}>
      <button type="button" className="lang-pill" aria-expanded={open} aria-label="Language / ભાષા" translate="no" onClick={() => setOpen(!open)}>
        {UI_LANG === 'gu' ? 'ગુજરાતી · EN' : 'EN · ગુજરાતી'}
      </button>
      {open && <div className="lang-pop-card"><LanguageMenu onEditNames={onEditNames && (() => { setOpen(false); onEditNames(); })} /></div>}
    </div>
  );
};
