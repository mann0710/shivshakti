import React, { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../components/ui/Modal';
import { EMAIL_RE, Foot, Input } from '../components/settings/SettingsDialogs';
import { Company, Modules, switchCompany } from '../lib/company';
import { supabase } from '../lib/supabase';
import { useCompany } from '../hooks/useCompany';
import '../styles/company.css';
import '../styles/settings-data.css';

const RUNS: { id: Modules; label: string }[] = [{ id: 'catering', label: 'Catering' }, { id: 'sweets', label: 'Sweets shop' }, { id: 'both', label: 'Both' }];

// Platform admin: a new company and its first owner, who gets the usual sign-in invite.
const NewCompanyDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [f, setF] = useState({ name: '', place: '', modules: 'both' as Modules, owner: '', ownerName: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => setF(x => ({ ...x, ...p }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!f.name.trim()) found.name = 'Type the company name';
    if (!EMAIL_RE.test(f.owner.trim())) found.owner = 'Type the owner\'s email';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    const { error } = await supabase.rpc('create_company', { p_name: f.name, p_place: f.place, p_modules: f.modules, p_owner_email: f.owner, p_owner_name: f.ownerName || null });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`${f.name.trim()} added. Invite ${f.owner.trim()} from their Team page, or ask them to sign in with "Forgot password?".`);
    window.location.reload();
  };
  return (
    <Modal title="New company" onClose={onClose} busy={busy} dirty={!!f.name} footer={<Foot onClose={onClose} primary="Create company" busy={busy} form="new-co" />}>
      <form id="new-co" className="st-form" onSubmit={save}>
        <Input label="Company name" full autoFocus placeholder="Annapurna Caterers" error={errors.name} value={f.name} onChange={e => set({ name: e.target.value })} />
        <Input label="City" placeholder="Vadodara" value={f.place} onChange={e => set({ place: e.target.value })} />
        <div className="st-field full" role="group" aria-label="What they run">
          <span>What they run</span>
          <span className="st-picks">{RUNS.map(r => <button key={r.id} type="button" className="st-pick" aria-pressed={f.modules === r.id} onClick={() => set({ modules: r.id })}>{r.label}</button>)}</span>
        </div>
        <Input label="Owner's email" type="email" placeholder="To sign in" error={errors.owner} value={f.owner} onChange={e => set({ owner: e.target.value })} />
        <Input label="Owner's name" placeholder="Optional" value={f.ownerName} onChange={e => set({ ownerName: e.target.value })} />
      </form>
    </Modal>
  );
};

// Every company on the platform: open one as support, pause or reopen it, add a new one.
const Companies: React.FC = () => {
  const { companies, company, isPlatformAdmin } = useCompany();
  const [adding, setAdding] = useState(false);
  if (!isPlatformAdmin) return <div className="co-admin"><h1>Companies</h1><p>Only the platform admin sees this page.</p></div>;

  const setStatus = async (c: Company, status: Company['status']) => {
    const { error } = await supabase.rpc('set_company_status', { p_company: c.id, p_status: status });
    if (error) toast.error(error.message); else window.location.reload();
  };

  return (
    <div className="co-admin">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div><h1 style={{ margin: 0 }}>Companies</h1><p style={{ margin: 0, color: '#5F5F5A' }}>{companies?.length ?? 0} on the platform · each sees only its own data</p></div>
        <button type="button" className="ui-btn primary" onClick={() => setAdding(true)}>+ New company</button>
      </div>
      <table>
        <thead><tr><th scope="col">Company</th><th scope="col">Runs</th><th scope="col">You</th><th scope="col">Status</th><th scope="col"><span className="st-sr">Actions</span></th></tr></thead>
        <tbody>
          {(companies ?? []).map(c => (
            <tr key={c.id}>
              <td><b>{c.name}</b><br /><small style={{ color: '#5F5F5A' }}>{c.place}</small></td>
              <td>{RUNS.find(r => r.id === c.modules)?.label}</td>
              <td>{c.role === 'support' ? 'Not a member' : c.role}</td>
              <td>{c.status === 'paused' ? 'Paused' : 'Active'}</td>
              <td className="co-admin-actions">
                {c.id !== company?.id && <button type="button" className="ui-btn" onClick={() => switchCompany(c.id)}>{c.role === 'support' ? 'Open as support' : 'Open'}</button>}
                <button type="button" className="ui-btn" onClick={() => setStatus(c, c.status === 'paused' ? 'active' : 'paused')}>{c.status === 'paused' ? 'Reopen' : 'Pause'}</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {adding && <NewCompanyDialog onClose={() => setAdding(false)} />}
    </div>
  );
};

export default Companies;
