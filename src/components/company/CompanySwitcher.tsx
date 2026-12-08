import React, { useEffect, useRef, useState } from 'react';
import { switchCompany } from '../../lib/company';
import { useCompany } from '../../hooks/companyContext';
import { goTo } from '../../hooks/useRoute';
import { CompanyCard, initials } from './CompanyPicker';

// Top of the menu: the company this device works in; opens the others and, for the platform admin, all companies.
const CompanySwitcher: React.FC = () => {
  const { company, companies, isPlatformAdmin } = useCompany();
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
  if (!company || !companies) return null;
  const others = companies.filter(c => c.id !== company.id && c.role !== 'support');
  const canSwitch = others.length > 0 || isPlatformAdmin;

  return (
    <div className="co-switch" ref={box}>
      <button type="button" className="co-switch-btn" aria-haspopup="menu" aria-expanded={open} disabled={!canSwitch} onClick={() => setOpen(o => !o)}>
        <span className="co-ini sm" aria-hidden="true">{initials(company.name)}</span>
        <span className="co-switch-name"><b>{company.name}</b>{canSwitch && <small>Switch company</small>}</span>
        {canSwitch && <span aria-hidden="true">▾</span>}
      </button>
      {open && (
        <div className="co-menu" role="menu" aria-label="Companies">
          <span className="co-menu-head">Your companies</span>
          <CompanyCard c={company} current onPick={() => setOpen(false)} />
          {others.map(c => <CompanyCard key={c.id} c={c} onPick={x => switchCompany(x.id)} />)}
          {isPlatformAdmin && <button type="button" role="menuitem" className="co-menu-link" onClick={() => { setOpen(false); goTo('companies'); }}>Platform admin · all companies</button>}
        </div>
      )}
    </div>
  );
};

// Shown across the top while the platform admin looks at someone else's company.
export const SupportBanner: React.FC = () => {
  const { company, companies } = useCompany();
  if (company?.role !== 'support') return null;
  const own = companies?.find(c => c.role !== 'support');
  return (
    <div className="co-support" role="status">
      <b>Support view · read-only</b><span>{company.name}. Nothing can be changed from here.</span>
      <button type="button" onClick={() => switchCompany(own?.id ?? null)}>Leave support view</button>
    </div>
  );
};

export default CompanySwitcher;
