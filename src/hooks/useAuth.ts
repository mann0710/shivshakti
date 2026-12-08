import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { emailLinkType, supabase } from '../lib/supabase';
import { Company, forgetCompany, rememberCompany, storedCompanyId } from '../lib/company';
import type { Role } from '../components/navItems';

export type Access = 'checking' | 'signed_out' | 'not_staff' | 'pick_company' | 'staff';

const ROLES: Role[] = ['owner', 'manager', 'counter', 'kitchen', 'support'];

interface Who { role: Role | null; companies: Company[] | null; admin: boolean }

// The companies this login can open; null before the companies migration (one business, no switcher).
async function loadCompanies(): Promise<{ companies: Company[] | null; admin: boolean }> {
  const [list, admin] = await Promise.all([supabase.rpc('my_companies'), supabase.rpc('is_platform_admin')]);
  return { companies: list.error ? null : (list.data as Company[]), admin: admin.data === true };
}

// Session, the company this device works in, and the person's role there.
export function useAuth() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [who, setWho] = useState<Who | undefined>(undefined);
  // Invite, magic-link and reset links sign the person in; they then set a password.
  const [needsPassword, setNeedsPassword] = useState(['magiclink', 'recovery', 'invite', 'signup'].includes(emailLinkType ?? ''));

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setNeedsPassword(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setWho(undefined); return; }
    let live = true;
    (async () => {
      const { companies, admin } = await loadCompanies();
      const stored = storedCompanyId();
      // A remembered company the person lost access to is forgotten; the page then asks again.
      if (companies && stored && !companies.some(c => c.id === stored)) { forgetCompany(); window.location.reload(); return; }
      if (companies && !stored) {
        const own = companies.filter(c => c.role !== 'support');
        if (own.length === 1) rememberCompany(own[0].id);
        else if (companies.length) { if (live) setWho({ role: null, companies, admin }); return; }
      }
      const { data, error } = await supabase.rpc('my_role');
      let role: Role | null = !error && ROLES.includes(data) ? data : null;
      // Before the team migration there are no roles: staff are owners; before the security migration everyone is.
      if (error) { const staff = await supabase.rpc('is_staff'); role = staff.error || staff.data === true ? 'owner' : null; }
      if (live) setWho({ role, companies, admin });
    })();
    return () => { live = false; };
  }, [session]);

  const picking = !!who && !who.role && !!who.companies?.length && !storedCompanyId();
  const access: Access = session === undefined || (session && who === undefined)
    ? 'checking'
    : !session ? 'signed_out' : who?.role ? 'staff' : picking ? 'pick_company' : 'not_staff';
  const current = who?.companies?.find(c => c.id === storedCompanyId()) ?? null;

  return {
    access, role: who?.role ?? 'owner', email: session?.user.email ?? '',
    companies: who?.companies ?? null, company: current, isPlatformAdmin: !!who?.admin,
    needsPassword, passwordSet: () => setNeedsPassword(false),
    signOut: () => { forgetCompany(); return supabase.auth.signOut(); },
  };
}
