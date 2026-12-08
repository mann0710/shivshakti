import React from 'react';
import toast from 'react-hot-toast';
import { useCompany, useCompanyRow, useSaveCompany, useWorkSettings, WorkSettings } from '../../hooks/useCompany';
import { useRole } from '../../hooks/useRole';
import type { Modules } from '../../lib/company';
import { Field, Notice, Panel, ToggleRow } from './SettingsUi';
import '../../styles/settings-data.css';

type Opt<T> = { id: T; label: string };

// One question with its answers as buttons; the picked one is pressed.
function Choice<T extends string>({ label, note, value, options, disabled, onPick }: { label: string; note?: string; value: T; options: Opt<T>[]; disabled?: boolean; onPick: (v: T) => void }) {
  return (
    <div className="st-row" role="group" aria-label={label}>
      <span className="st-row-main"><span>{label}</span>{note && <small>{note}</small>}</span>
      <span className="st-picks">
        {options.map(o => <button key={o.id} type="button" className="st-pick" aria-pressed={value === o.id} disabled={disabled} onClick={() => onPick(o.id)}>{o.label}</button>)}
      </span>
    </div>
  );
}

const RUNS: Opt<Modules>[] = [{ id: 'catering', label: 'Catering' }, { id: 'sweets', label: 'Sweets shop' }, { id: 'both', label: 'Both' }];

// Settings › How you work: the company's name and the answers that show or hide screens. Owners change them.
const CompanyGroup: React.FC = () => {
  const { company } = useCompany();
  const { data: row } = useCompanyRow();
  const work = useWorkSettings();
  const save = useSaveCompany();
  const owner = useRole() === 'owner';
  if (!company) return <Panel id="company" title="How you work" sub="Each company answers for itself."><Notice>Run the companies database update to use this.</Notice></Panel>;

  const put = (patch: Partial<WorkSettings>) => save.mutate({ settings: { ...work, ...patch } }, { onError: e => toast.error((e as Error).message) });
  const off = !owner || save.isPending;

  return (
    <Panel id="company" title="How you work" sub="Each answer shows or hides screens. Change them any time; nothing is deleted.">
      {!owner && <Notice>Only an owner can change these.</Notice>}
      <div className="st-grid">
        <Field label="Company name" value={row?.name ?? company.name} disabled={off} onSave={v => v.trim() && save.mutate({ name: v.trim() })} />
        <Field label="City" value={row?.place ?? company.place} disabled={off} onSave={v => save.mutate({ place: v.trim() })} />
      </div>
      <div className="st-rows">
        <Choice label="What you run" note="Hides the screens of the part you don't run" value={row?.modules ?? company.modules} options={RUNS} disabled={off}
          onPick={v => save.mutate({ modules: v }, { onError: e => toast.error((e as Error).message) })} />
        <Choice label="Who buys the groceries" note="Either: each sheet item is marked We buy or Customer buys" value={work.groceries} disabled={off} onPick={v => put({ groceries: v })}
          options={[{ id: 'we', label: 'We buy' }, { id: 'customer', label: 'Customer buys' }, { id: 'either', label: 'Either, per event' }]} />
        <Choice label="Cooks, helpers and waiters" value={work.labour} disabled={off} onPick={v => put({ labour: v })}
          options={[{ id: 'event', label: 'Hired per event' }, { id: 'regular', label: 'Regular staff' }, { id: 'both', label: 'Both' }]} />
        <Choice label="Vessels, tent and crockery" value={work.vessels} disabled={off} onPick={v => put({ vessels: v })}
          options={[{ id: 'own', label: 'We own them' }, { id: 'rent', label: 'We rent them' }, { id: 'both', label: 'Both' }]} />
      </div>
      <div className="st-block">
        <span className="st-block-label">Requirement sheet</span>
        <small className="st-block-note">The head chef's list for each event.</small>
        <div className="st-rows">
          <Choice label="What the chef fills in" note="Price can also be filled later by the owner" value={work.sheetColumns} disabled={off} onPick={v => put({ sheetColumns: v })}
            options={[{ id: 'qty', label: 'Quantity only' }, { id: 'qty_unit', label: 'Quantity and unit' }, { id: 'qty_unit_price', label: 'Quantity, unit and price' }]} />
          <Choice label="Suggested quantities" note="Needs a few finished sheets first. The chef's number always wins." value={work.suggestions} disabled={off} onPick={v => put({ suggestions: v })}
            options={[{ id: 'off', label: 'Off' }, { id: 'past', label: 'From past sheets' }, { id: 'past_dishes', label: 'Past sheets and dishes' }]} />
          <ToggleRow label="Ask about left over and ran short" note="One quick screen the day after the event" on={work.leftovers} disabled={off} onChange={v => put({ leftovers: v })} />
          <ToggleRow label="Round to pack sizes" note="13.4 L oil becomes one 15 L tin" on={work.rounding} disabled={off} onChange={v => put({ rounding: v })} />
          <Choice label="Old sheets to learn from" value={work.oldSheets} disabled={off} onPick={v => put({ oldSheets: v })}
            options={[{ id: 'none', label: 'None' }, { id: 'excel', label: 'Import from Excel' }, { id: 'type', label: 'Type them in' }]} />
        </div>
      </div>
    </Panel>
  );
};

export default CompanyGroup;
