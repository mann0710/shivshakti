import React, { useEffect, useState } from 'react';
import { inr } from '../../../lib/money';
import { lineAmount, looksWrong } from '../../../lib/kitchen/sheet';
import type { Suggestion } from '../../../lib/kitchen/suggest';
import type { KitchenItem, ReqLine } from '../../../types/kitchen';

export const UNITS = ['kg', 'g', 'L', 'ml', 'pcs', 'packet', 'box', 'tin', 'bunch', 'plate', 'dozen'];

interface Props {
  item: KitchenItem;
  line?: ReqLine;
  hint?: Suggestion;
  money: boolean;
  units: boolean;
  who: boolean;
  locked: boolean;
  onSave: (patch: Partial<ReqLine>) => void;
  onWhy: () => void;
}

// One item: quantity typed by the chef (or the suggestion), unit, price and who buys it.
const SheetRow: React.FC<Props> = ({ item, line, hint, money, units, who, locked, onSave, onWhy }) => {
  const saved = line?.qty == null ? '' : String(line.qty);
  const [qty, setQty] = useState(saved);
  useEffect(() => setQty(saved), [saved]);
  const unit = line?.unit || item.unit;
  const n = Number(qty);
  // The suggestion is in the item's unit; a line in another unit is not compared.
  const wrong = qty !== saved && unit === item.unit && looksWrong(n, hint?.qty);
  const commit = (v = qty) => {
    if (v === saved) return;
    onSave({ qty: v.trim() === '' ? null : Math.max(0, Number(v) || 0), typed: true });
  };
  const amount = line ? lineAmount(line) : 0;
  const label = item.name_en || item.name_gu;

  return (
    <tr className={line?.qty ? 'on' : undefined}>
      <td>
        {item.name_gu && <span className="ks-gu" translate="no">{item.name_gu}</span>}
        <span className="ks-en" translate="no">{item.name_en}</span>
      </td>
      <td>
        <div className="ks-qty">
          <input type="number" inputMode="decimal" min={0} step="any" aria-label={`Quantity of ${label}`} value={qty} disabled={locked}
            placeholder={hint ? String(hint.qty) : ''} className={wrong ? 'bad' : undefined}
            onChange={e => setQty(e.target.value)} onBlur={() => !wrong && commit()} onKeyDown={e => { if (e.key === 'Enter' && !wrong) commit(); }} />
          {units ? (
            <select aria-label={`Unit of ${label}`} value={unit} disabled={locked} onChange={e => onSave({ unit: e.target.value })}>
              {Array.from(new Set([item.unit, unit, ...UNITS])).map(u => <option key={u} value={u}>{u}</option>)}
            </select>
          ) : <span className="ki-muted">{unit}</span>}
        </div>
        {wrong && hint && (
          <div className="ks-warn" role="alert">
            {`${qty} ${unit} is far from the suggestion (${hint.qty} ${unit}). Did you mean ${hint.qty}?`}
            <button type="button" className="ki-link" onClick={() => { setQty(String(hint.qty)); commit(String(hint.qty)); }}>{`Use ${hint.qty} ${unit}`}</button>
            <button type="button" className="ki-link" onClick={() => commit()}>{`Keep ${qty} ${unit}`}</button>
          </div>
        )}
        {!wrong && hint && !locked && String(hint.qty) !== saved && (
          <div className="ks-hint">
            <button type="button" className="ki-link" onClick={() => onSave({ qty: hint.qty, typed: false })}>{`Suggested ${hint.qty} ${item.unit}`}</button>
            <button type="button" className="ks-why" aria-label={`Why ${hint.qty} ${item.unit} ${label}?`} onClick={onWhy}>?</button>
          </div>
        )}
      </td>
      {money && <td className="r ki-num">{line?.price ?? item.price ? `${inr(Number(line?.price ?? item.price))}/${unit}` : <span className="ki-muted">no price</span>}</td>}
      {money && <td className="r ki-num">{amount ? inr(amount) : '—'}</td>}
      {who && (
        <td>
          <span className="st-picks ks-who">
            {(['we', 'customer'] as const).map(w => (
              <button key={w} type="button" className="st-pick" disabled={locked} aria-pressed={(line?.who ?? item.usually) === w} onClick={() => onSave({ who: w })}>
                {w === 'we' ? 'We buy' : 'Customer'}
              </button>
            ))}
          </span>
        </td>
      )}
    </tr>
  );
};

export default SheetRow;
