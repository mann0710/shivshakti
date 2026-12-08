import React from 'react';
import '../../styles/settings.css';
import '../../styles/settings-data.css';

export type Opt<T> = { id: T; label: string };
export const optsOf = <T extends string>(list: T[]): Opt<T>[] => list.map(id => ({ id, label: id }));

// One question with its answers as buttons (st-picks); the picked one is pressed. Kitchen, labour, vessels and event dialogs.
export function Picks<T extends string>({ label, note, value, options, onPick, full = true, hideLabel, disabled }: {
  label: string; note?: string; value: T; options: Opt<T>[]; onPick: (v: T) => void; full?: boolean; hideLabel?: boolean; disabled?: boolean;
}) {
  return (
    <div className={`st-field${full ? ' full' : ''}`} role="group" aria-label={label}>
      {!hideLabel && <span>{label}</span>}
      <span className="st-picks">
        {options.map(o => <button key={o.id} type="button" className="st-pick" aria-pressed={value === o.id} disabled={disabled} onClick={() => onPick(o.id)}>{o.label}</button>)}
      </span>
      {note && <small>{note}</small>}
    </div>
  );
}
