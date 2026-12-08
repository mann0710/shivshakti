import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Bookings from './pages/Bookings';
import Customers from './pages/Customers';
import Menus from './pages/Menus';
import Billing from './pages/Billing';
import Finance from './pages/Finance';
import DataCenter from './pages/DataCenter';
import MenuBuilder from './pages/MenuBuilder';
import Quotations from './pages/Quotations';
import SeasonalItems from './pages/SeasonalItems';
import SeasonalBilling from './pages/SeasonalBilling';
import SeasonalOccasions from './pages/SeasonalOccasions';
import SeasonalDashboard from './pages/SeasonalDashboard';
import SeasonalCustomers from './pages/SeasonalCustomers';
import Companies from './pages/Companies';
import KitchenSheets from './pages/KitchenSheets';
import KitchenItems from './pages/KitchenItems';
import Workers from './pages/Workers';
import Vessels from './pages/Vessels';
import CompanyPicker from './components/company/CompanyPicker';
import { SupportBanner } from './components/company/CompanySwitcher';
import { CompanyContext } from './hooks/companyContext';
import { Page, Role, canOpen, homeFor, isPage, navPage } from './components/navItems';
import { RoleContext } from './hooks/useRole';
import MobileNav from './components/MobileNav';
import { setNavIntent, NavIntent } from './hooks/useNavIntent';
import { leaveThen } from './hooks/useLeaveGuard';
import { useAuth } from './hooks/useAuth';
import { usePosFull } from './hooks/usePosFull';
import { useDocContextSync } from './hooks/useDocSettings';
import { useTranslationsSync } from './hooks/useTranslations';
import LoginScreen from './components/LoginScreen';
import SetPasswordDialog from './components/settings/SetPasswordDialog';
import { goTo, useRoute } from './hooks/useRoute';

const queryClient = new QueryClient();

export type { Page };

// Keeps printed documents in step with Data Center settings.
const DocContextSync: React.FC = () => { useDocContextSync(); useTranslationsSync(); return null; };

function App() {
  const route = useRoute();
  // A bare "/" opens the last-viewed page, else the dashboard.
  const [lastPage] = useState<Page>(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('currentPage'); } catch { /* storage blocked */ }
    return isPage(saved) ? saved : 'dashboard';
  });
  const currentPage = route.page ?? lastPage;
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [posFull] = usePosFull();
  const auth = useAuth();
  const signOut = async () => { await auth.signOut(); queryClient.clear(); };

  // Each page and opened record is its own address and history entry; App only pushes, pages read their record.
  const navigate = (page: Page, intent?: NavIntent) => leaveThen(() => {
    setNavIntent(page, intent);
    goTo(page, intent?.action === 'open' ? intent.id : undefined);
    setShowMobileMenu(false);
  });

  // Counter and kitchen logins only reach their own screens.
  const role: Role = auth.role;
  const runs = auth.company?.modules ?? 'both';
  const page: Page = canOpen(role, currentPage, runs) ? currentPage : homeFor(role, runs);

  // The address names the page shown; it waits for sign-in so a shared link survives the login screen.
  useEffect(() => {
    if (auth.access !== 'staff' || window.location.hash.includes('=')) return;
    try { localStorage.setItem('currentPage', page); } catch { /* storage blocked */ }
    if (route.page !== page || window.location.hash) goTo(page, route.page === page ? route.id : undefined, true);
  }, [auth.access, page, route.page, route.id]);
  useEffect(() => setShowMobileMenu(false), [route.page, route.id]);

  const renderPage = () => {
    switch (page) {
      case 'companies':   return <Companies />;
      case 'dashboard':   return <Dashboard onNavigate={navigate} />;
      case 'bookings':    return <Bookings key="bookings" onNavigate={navigate} />;
      case 'customers':   return <Customers onNavigate={navigate} />;
      case 'menus':       return <Menus />;
      case 'billing':     return <Billing onNavigate={navigate} />;
      case 'finance':     return <Finance onNavigate={navigate} />;
      case 'calendar':    return <Bookings key="calendar" onNavigate={navigate} startView="calendar" />;
      case 'datacenter':  return <DataCenter />;
      case 'menubuilder': return <MenuBuilder />;
      case 'quotations':        return <Quotations onNavigate={navigate} />;
      case 'seasonal_dashboard':  return <SeasonalDashboard onNavigate={navigate} />;
      case 'seasonal_occasions':  return <SeasonalOccasions onNavigate={navigate} />;
      case 'seasonal_items':      return <SeasonalItems onNavigate={navigate} />;
      case 'seasonal_billing':    return <SeasonalBilling onNavigate={navigate} />;
      case 'seasonal_customers':  return <SeasonalCustomers onNavigate={navigate} />;
      case 'kitchen_sheets':      return <KitchenSheets onNavigate={navigate} />;
      case 'kitchen_items':       return <KitchenItems />;
      case 'kitchen_workers':     return <Workers onNavigate={navigate} />;
      case 'kitchen_vessels':     return <Vessels onNavigate={navigate} />;
      default:                     return <Dashboard onNavigate={navigate} />;
    }
  };

  const toaster = <Toaster position="bottom-center" containerClassName="app-toasts" toastOptions={{ duration: 6000 }} />;

  // Only signed-in staff get past this point.
  if (auth.access === 'checking') return <div style={{ padding: 40, textAlign: 'center', color: '#888880' }}>Loading…</div>;
  if (auth.access === 'pick_company' && auth.companies) return <CompanyPicker companies={auth.companies} email={auth.email} onSignOut={signOut} />;
  if (auth.access !== 'staff') {
    return (
      <>
        <LoginScreen notStaffEmail={auth.access === 'not_staff' ? auth.email : undefined} onSignOut={signOut} />
        {toaster}
      </>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <RoleContext.Provider value={role}>
      <CompanyContext.Provider value={{ company: auth.company, companies: auth.companies, isPlatformAdmin: auth.isPlatformAdmin }}>
        <DocContextSync />
        <SupportBanner />
        <div className={`app-layout${page === 'seasonal_billing' && posFull ? ' pos-full' : ''}`}>
          <Sidebar currentPage={navPage(page)} role={role} onNavigate={navigate} email={auth.email} onSignOut={signOut} />
          <main className="app-main">
            {renderPage()}
          </main>
        </div>

        <MobileNav current={navPage(page)} role={role} open={showMobileMenu} email={auth.email}
          onToggle={setShowMobileMenu} onNavigate={navigate} onSignOut={signOut} />
        {auth.needsPassword && <SetPasswordDialog email={auth.email} onClose={auth.passwordSet} />}
        {toaster}
      </CompanyContext.Provider>
      </RoleContext.Provider>
    </QueryClientProvider>
  );
}

export default App;
