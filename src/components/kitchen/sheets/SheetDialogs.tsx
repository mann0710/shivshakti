import React, { useState } from 'react';
import Modal from '../../ui/Modal';
import { formatDateIST } from '../../../lib/ist';
import { lineAmount } from '../../../lib/kitchen/sheet';
import type { Suggestion } from '../../../lib/kitchen/suggest';
import type { KitchenItem, ReqLine } from '../../../types/kitchen';

const day = (d: string | null) => (d ? formatDateIST(d, 'd MMM') : '');
const round = (n: number) => Math.round(n * 100) / 100;

// Where a suggested number comes from: the past sheets behind it.
export const WhyDialog: React.FC<{ item: KitchenItem; hint: Suggestion; onUse: () => void; onClose: () => void }> = ({ item, hint, onUse, onClose }) => (
  <Modal title={`Why ${hint.qty} ${item.unit} ${item.name_en}?`} onClose={onClose} width={520}
    footer={<><button type="button" className="ui-btn" onClick={onClose}>Close</button><button type="button" className="ui-btn primary" onClick={() => { onUse(); onClose(); }}>{`Use ${hint.qty} ${item.unit}`}</button></>}>
    <table className="ki-list">
      <thead><tr><th scope="col">Past event</th><th scope="col" className="r">Guests</th><th scope="col" className="r">Used</th><th scope="col" className="r">{hint.unitLabel}</th></tr></thead>
      <tbody>{hint.basis.map((b, i) => (
        <tr key={i}><td>{[b.sheet, day(b.date)].filter(Boolean).join(' · ')}</td><td className="r ki-num">{b.guests}</td>
          <td className="r ki-num">{`${round(b.used)} ${item.unit}`}{b.note && <><br /><small className="ki-muted">{`(${b.note})`}</small></>}</td>
          <td className="r ki-num">{`${round(b.per)} ${item.unit}`}</td></tr>
      ))}</tbody>
    </table>
    <p className="ki-muted" style={{ marginTop: 12 }}>
      {`About ${round(hint.per)} ${item.unit} ${hint.unitLabel} → ${round(hint.raw)} ${item.unit}${hint.qty !== round(hint.raw) && item.pack_label ? `, bought as ${item.pack_label}: ${hint.qty} ${item.unit}` : ''}.`}
    </p>
  </Modal>
);

// Fill every empty item with its suggestion; typed numbers stay.
export const FillAllDialog: React.FC<{ rows: { item: KitchenItem; qty: number; section: string }[]; busy: boolean; onFill: () => void; onClose: () => void }> = ({ rows, busy, onFill, onClose }) => {
  const bySection = rows.reduce<Record<string, number>>((m, r) => ({ ...m, [r.section]: (m[r.section] ?? 0) + 1 }), {});
  return (
    <Modal title="Fill all suggestions?" onClose={onClose} busy={busy} width={480}
      footer={<><button type="button" className="ui-btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="ui-btn primary" onClick={onFill} disabled={busy || !rows.length}>{`Fill ${rows.length} items`}</button></>}>
      <p>{`${rows.length} empty items get the suggested quantity. Items the chef already typed stay as they are.`}</p>
      <table className="ki-list" style={{ marginTop: 10 }}>
        <thead><tr><th scope="col">Section</th><th scope="col" className="r">Filled</th></tr></thead>
        <tbody>{Object.entries(bySection).map(([s, n]) => <tr key={s}><td>{s}</td><td className="r ki-num">{n}</td></tr>)}</tbody>
      </table>
    </Modal>
  );
};

type Outcome = { outcome: ReqLine['outcome']; outcome_qty: number | null };

// After the event: what was left over or ran short, so the next suggestions learn from it.
export const AfterEventDialog: React.FC<{ title: string; lines: ReqLine[]; items: Map<string, KitchenItem>; busy: boolean; onSave: (o: Record<string, Outcome>) => void; onClose: () => void }> = ({ title, lines, items, busy, onSave, onClose }) => {
  const [o, setO] = useState<Record<string, Outcome>>(() => Object.fromEntries(lines.map(l => [l.id, { outcome: l.outcome ?? 'used', outcome_qty: l.outcome_qty }])));
  const set = (id: string, p: Partial<Outcome>) => setO(x => ({ ...x, [id]: { ...x[id], ...p } }));
  return (
    <Modal title={`After the event · ${title}`} onClose={onClose} busy={busy} width={720}
      footer={<><button type="button" className="ui-btn" onClick={() => onSave(Object.fromEntries(lines.map(l => [l.id, { outcome: 'used', outcome_qty: null }])))} disabled={busy}>Nothing left over</button>
        <button type="button" className="ui-btn primary" onClick={() => onSave(o)} disabled={busy}>Save</button></>}>
      <p className="ki-muted">Only the items that matter most are listed: the biggest by cost first. Everything starts as used up; change only what was different.</p>
      <table className="ki-list" style={{ marginTop: 10 }}>
        <thead><tr><th scope="col">Item</th><th scope="col" className="r">Sheet said</th><th scope="col" className="keep">How it went</th><th scope="col" className="keep">How much</th></tr></thead>
        <tbody>{lines.map(l => {
          const it = items.get(l.item_id);
          const v = o[l.id];
          return (
            <tr key={l.id} title={lineAmount(l) ? undefined : 'No price'}>
              <td>{it?.name_gu && <span className="ks-gu" translate="no">{it.name_gu}</span>}<span className="ks-en" translate="no">{it?.name_en}</span></td>
              <td className="r ki-num">{`${l.qty} ${l.unit}`}</td>
              <td className="keep"><span className="st-picks">{(['used', 'left', 'short'] as const).map(k => (
                <button key={k} type="button" className="st-pick" aria-pressed={v.outcome === k} onClick={() => set(l.id, { outcome: k })}>{k === 'used' ? 'Used up' : k === 'left' ? 'Left over' : 'Ran short'}</button>
              ))}</span></td>
              <td className="keep">{v.outcome !== 'used' && (
                <span className="ks-qty"><input type="number" min={0} step="any" aria-label={`How much ${v.outcome === 'left' ? 'left over' : 'more was needed'} of ${it?.name_en ?? ''}`}
                  value={v.outcome_qty ?? ''} onChange={e => set(l.id, { outcome_qty: e.target.value === '' ? null : Number(e.target.value) })} />
                  <span className="ki-muted">{v.outcome === 'short' ? `${l.unit} more` : l.unit}</span></span>
              )}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </Modal>
  );
};
