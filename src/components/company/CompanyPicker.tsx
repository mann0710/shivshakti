import React from 'react';
import { Company, switchCompany } from '../../lib/company';
import '../../styles/company.css';

const RUNS: Record<Company['modules'], string> = { catering: 'Catering', sweets: 'Sweets', both: 'Catering + Sweets' };
const ROLE: Record<string, string> = { owner: 'Owner', manager: 'Manager', counter: 'Counter', kitchen: 'Kitchen', support: 'Support view' };
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

// One company as a tappable card: name, place, what it runs and the person's role there.
export const CompanyCard: React.FC<{ c: Company; current?: boolean; onPick: (c: Company) => void }> = ({ c, current, onPick }) => (
  <button type="button" className="co-card" aria-current={current ? 'true' : undefined} disabled={c.status === 'paused' && c.role !== 'support'} onClick={() => onPick(c)}>
    <span className="co-ini" aria-hidden="true">{initials(c.name)}</span>
    <span className="co-card-main"><b>{c.name}</b><small>{[c.place, RUNS[c.modules]].filter(Boolean).join(' · ')}</small></span>
    <span className="co-role">{c.status === 'paused' ? 'Paused' : ROLE[c.role] ?? c.role}</span>
  </button>
);

// After sign-in, when the login works for more than one company: pick one for this device.
const CompanyPicker: React.FC<{ companies: Company[]; email: string; onSignOut: () => void }> = ({ companies, email, onSignOut }) => {
  const own = companies.filter(c => c.role !== 'support');
  const support = companies.filter(c => c.role === 'support');
  return (
    <main className="co-pick">
      <section className="co-pick-card" aria-labelledby="co-pick-h">
        <h1 id="co-pick-h">Which company?</h1>
        <p>{email} works for {companies.length} companies. You can switch any time from the top of the menu.</p>
        <div className="co-list">{own.map(c => <CompanyCard key={c.id} c={c} onPick={x => switchCompany(x.id)} />)}</div>
        {support.length > 0 && <>
          <h2>Platform admin · open as support (read-only)</h2>
          <div className="co-list">{support.map(c => <CompanyCard key={c.id} c={c} onPick={x => switchCompany(x.id)} />)}</div>
        </>}
        <button type="button" className="ui-btn" onClick={onSignOut}>Sign out</button>
      </section>
    </main>
  );
};

export default CompanyPicker;
