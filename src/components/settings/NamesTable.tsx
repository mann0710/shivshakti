import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useMenuItemsFull, useMenuCategories, useMenuSubcategories } from '../../hooks/useMenuBuilder';
import { useSeasonalItems } from '../../hooks/useSeasonalItems';
import { useSeasonalOccasions } from '../../hooks/useSeasonalOccasions';
import { useMenus } from '../../hooks/useMenus';
import { useEventTypes } from '../../hooks/useDataCenter';
import { useDocSettings } from '../../hooks/useDocSettings';
import { useTranslationRows, useSaveTranslations } from '../../hooks/useTranslations';
import { ensureGu } from '../../i18n';
import { builtIn } from '../../i18n/engine';
import { autoTranslate } from '../../lib/autoTranslate';
import { TABS, SourceTab, Filter, Entry, sourcesFor, entriesFor, filterEntries, counts } from '../../lib/translationSources';
import '../../styles/lang.css';

const PAGE = 100;
const n = (v: number) => v.toLocaleString('en-IN');

// Settings › Language: every name that can have Gujarati, missing ones first to fill, auto ones to check.
const NamesTable: React.FC = () => {
  const [tab, setTab] = useState<SourceTab>('dishes');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [base, setBase] = useState<Record<string, string>>({});
  const [filling, setFilling] = useState('');
  const save = useSaveTranslations();
  const { data: tr } = useTranslationRows();

  const { data: dishes = [] } = useMenuItemsFull();
  const { data: categories = [] } = useMenuCategories();
  const { data: subcategories = [] } = useMenuSubcategories();
  const { data: sweets = [] } = useSeasonalItems();
  const { data: packages = [] } = useMenus(true);
  const { data: eventTypes = [] } = useEventTypes();
  const { data: occasions = [] } = useSeasonalOccasions();
  const docs = useDocSettings();

  useEffect(() => { ensureGu().then(() => setBase(builtIn())); }, []);
  useEffect(() => setLimit(PAGE), [tab, filter, query]);

  const saved = useMemo(() => new Map((tr?.rows ?? []).map(r => [r.en, r])), [tr]);
  const data = { dishes, categories, subcategories, sweets, packages, eventTypes, occasions, docs };
  const all = useMemo(() => entriesFor(sourcesFor(tab, data, base), saved, base),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tab, dishes, categories, subcategories, sweets, packages, eventTypes, occasions, docs, base, saved]);
  const c = counts(all);
  const shown = filterEntries(all, filter, query);
  const app = tab === 'app';

  const write = (list: { en: string; gu: string; auto?: boolean }[]) => save.mutateAsync(list);

  const fillMissing = async (list: Entry[]) => {
    const todo = list.filter(e => !e.gu).map(e => e.en);
    if (!todo.length) return;
    try {
      for (let i = 0; i < todo.length; i += 50) {
        setFilling(`Filling ${n(Math.min(i + 50, todo.length))} of ${n(todo.length)}…`);
        const part = todo.slice(i, i + 50);
        const gu = await autoTranslate(part);
        await write(part.map((en, j) => ({ en, gu: gu[j] ?? '', auto: true })).filter(t => t.gu));
      }
      toast.success(`${n(todo.length)} filled · check the ones marked orange`);
      setFilter('check');
    } catch (e: any) { toast.error(e?.message || 'Could not fill them'); } finally { setFilling(''); }
  };

  if (tr && !tr.ready) return <p className="st-sub">Gujarati names need a database update: run <code>supabase/migrations/20261205_translations.sql</code> in Supabase → SQL Editor. Built-in Gujarati for the app already works.</p>;

  const filters: [Filter, string, number][] = app
    ? [['all', 'All', c.all], ['changed', 'Changed by you', c.changed]]
    : [['all', 'All', c.all], ['missing', 'Missing', c.missing], ['check', 'To check', c.check]];

  return (
    <div className="nm">
      <div className="nm-tabs" role="tablist" aria-label="What to name">
        {TABS.map(t => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => { setTab(t.id); setFilter('all'); }}>{t.label}</button>)}
      </div>
      <div className="nm-bar">
        <input type="search" aria-label="Search names" placeholder="Search English or ગુજરાતી" value={query} onChange={e => setQuery(e.target.value)} />
        <div role="radiogroup" aria-label="Show" className="lang-seg">
          {filters.map(([id, label, count]) => <button key={id} type="button" role="radio" aria-checked={filter === id} onClick={() => setFilter(id)}>{label} {n(count)}</button>)}
        </div>
        {!app && c.missing > 0 && (
          <button type="button" className="ui-btn primary" disabled={!!filling} onClick={() => fillMissing(all)}>{filling || `Fill ${n(c.missing)} missing automatically`}</button>
        )}
      </div>
      <p className="st-sub" style={{ margin: 0 }}>
        {app ? 'Your change replaces the built-in Gujarati everywhere; clear the box to go back to it.' : 'Saves when you leave a box. Empty shows the English name. Orange = filled automatically, not checked yet.'}
      </p>
      <div className="nm-list">
        {shown.slice(0, limit).map(e => <NameRow key={e.en} e={e} app={app} onSave={write} />)}
        {!shown.length && <p className="st-empty">{query ? `Nothing matches "${query}".` : 'Nothing here.'}</p>}
      </div>
      {shown.length > limit && <button type="button" className="ui-btn" onClick={() => setLimit(limit + PAGE)}>Show {n(Math.min(PAGE, shown.length - limit))} more of {n(shown.length - limit)}</button>}
    </div>
  );
};

type Write = (list: { en: string; gu: string; auto?: boolean }[]) => Promise<unknown>;

const NameRow: React.FC<{ e: Entry; app: boolean; onSave: Write }> = ({ e, app, onSave }) => {
  const [text, setText] = useState(e.gu);
  const [state, setState] = useState<'' | 'saving' | 'saved' | 'error'>('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setText(e.gu), [e.gu]);

  const commit = async (gu: string, auto = false) => {
    // An app word set back to its built-in text needs no row of its own.
    const value = app && gu.trim() === e.builtIn ? '' : gu;
    setState('saving');
    try { await onSave([{ en: e.en, gu: value, auto }]); setState('saved'); } catch { setState('error'); }
  };
  const blur = () => { if (text.trim() !== e.gu.trim()) commit(text); };
  const auto = async () => {
    setBusy(true);
    try { const [gu] = await autoTranslate([e.en]); if (gu) { setText(gu); await commit(gu, true); } }
    catch (err: any) { toast.error(err?.message || 'Auto-translate is not available'); } finally { setBusy(false); }
  };

  return (
    <div className="nm-row">
      <div className="nm-en"><b>{e.en}</b>{e.where && <small>{e.where}</small>}</div>
      <input lang="gu" translate="no" aria-label={`Gujarati for ${e.en}`} value={text} className={e.auto ? 'auto' : !text ? 'empty' : ''}
        placeholder={app ? '' : 'Missing · English shows instead'} onChange={ev => { setText(ev.target.value); setState(''); }} onBlur={blur}
        onKeyDown={ev => { if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur(); }} />
      <div className="nm-end">
        {state === 'saving' && <small>Saving…</small>}
        {state === 'saved' && <small className="ok">✓ Saved</small>}
        {state === 'error' && <small className="bad">Not saved</small>}
        {!state && e.auto && <button type="button" className="ui-btn" onClick={() => commit(text, false)}>Looks right</button>}
        {!state && !e.auto && !app && <button type="button" className="ui-btn" disabled={busy} onClick={auto}>{busy ? '…' : 'Auto'}</button>}
        {!state && app && e.saved && <button type="button" className="ui-btn" onClick={() => { setText(e.builtIn); commit(''); }}>Use built-in</button>}
      </div>
    </div>
  );
};

export default NamesTable;
