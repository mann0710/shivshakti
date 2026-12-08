// Single source for the sidebar, the phone bottom bar and the "More" sheet.
export type Page = 'companies' | 'dashboard' | 'bookings' | 'customers' | 'menus' | 'billing' | 'finance' | 'calendar' | 'datacenter' | 'menubuilder' | 'quotations' | 'seasonal_items' | 'seasonal_billing' | 'seasonal_dashboard' | 'seasonal_occasions' | 'seasonal_customers'
  | 'kitchen_sheets' | 'kitchen_items' | 'kitchen_workers' | 'kitchen_vessels';

export type Section = 'Main' | 'Catering' | 'Kitchen' | 'Sweets' | 'Settings';

export interface NavItem { page: Page; label: string; section: Section }

export const NAV_ITEMS: NavItem[] = [
  { page: 'dashboard',          label: 'Home',         section: 'Main' },
  { page: 'customers',          label: 'Customers',    section: 'Main' },
  { page: 'bookings',           label: 'Bookings',     section: 'Main' },
  { page: 'quotations',         label: 'Quotations',   section: 'Main' },
  { page: 'billing',            label: 'Invoices',     section: 'Main' },
  { page: 'finance',            label: 'Money',        section: 'Main' },
  { page: 'menubuilder',        label: 'Menu Builder', section: 'Catering' },
  { page: 'menus',              label: 'Packages',     section: 'Catering' },
  { page: 'kitchen_sheets',     label: 'Requirement sheets', section: 'Kitchen' },
  { page: 'kitchen_items',      label: 'Items & suppliers',  section: 'Kitchen' },
  { page: 'kitchen_workers',    label: 'Workers',            section: 'Kitchen' },
  { page: 'kitchen_vessels',    label: 'Vessels & tent',     section: 'Kitchen' },
  { page: 'seasonal_dashboard', label: 'Sweets today', section: 'Sweets' },
  { page: 'seasonal_billing',   label: 'Sweets POS',   section: 'Sweets' },
  { page: 'seasonal_items',     label: 'Sweet items',  section: 'Sweets' },
  { page: 'datacenter',         label: 'Settings',     section: 'Settings' },
];

export const SECTIONS: Section[] = ['Main', 'Catering', 'Kitchen', 'Sweets', 'Settings'];

// Pages opened from tabs, not the sidebar: they light up their parent.
const PARENT: Partial<Record<Page, Page>> = { companies: 'dashboard', calendar: 'bookings', seasonal_occasions: 'seasonal_items', seasonal_customers: 'seasonal_items' };

// Pinned in the phone bottom bar (plus "More").
export const PINNED: { page: Page; label: string }[] = [
  { page: 'dashboard',        label: 'Home' },
  { page: 'seasonal_billing', label: 'POS' },
  { page: 'bookings',         label: 'Bookings' },
  { page: 'quotations',       label: 'Quotes' },
];

export const isPage = (p: string | null): p is Page => !!p && (p in PARENT || NAV_ITEMS.some(i => i.page === p));
export const navPage = (p: Page): Page => PARENT[p] ?? p;

// Who sees what: owners and managers everything; counter staff the sweets screens (never Money or Settings);
// kitchen the events and the make list; platform support reads everything (the database refuses its writes).
export type Role = 'owner' | 'manager' | 'counter' | 'kitchen' | 'support';
const ROLE_PAGES: Record<'counter' | 'kitchen', Page[]> = {
  counter: ['seasonal_billing', 'seasonal_dashboard', 'seasonal_items', 'seasonal_occasions', 'seasonal_customers'],
  kitchen: ['bookings', 'calendar', 'kitchen_sheets', 'kitchen_vessels', 'seasonal_dashboard'],
};

export const ROLES: { id: Role; label: string; note: string }[] = [
  { id: 'owner', label: 'Owner', note: 'Everything' },
  { id: 'manager', label: 'Manager', note: 'Everything except the team, company settings and changing payments' },
  { id: 'counter', label: 'Counter', note: 'POS, pre-bookings, sweet items — not Money' },
  { id: 'kitchen', label: 'Kitchen only', note: 'Bookings, requirement sheets (no prices), vessels and the sweets make list' },
];

const seesAll = (role: Role): role is 'owner' | 'manager' | 'support' => role === 'owner' || role === 'manager' || role === 'support';

// Pages of the parts a company runs: catering-only companies have no sweets screens, and the other way round.
const SWEETS_PAGES: Page[] = ['seasonal_dashboard', 'seasonal_billing', 'seasonal_items', 'seasonal_occasions', 'seasonal_customers'];
const CATERING_PAGES: Page[] = ['bookings', 'calendar', 'quotations', 'billing', 'menubuilder', 'menus', 'kitchen_sheets', 'kitchen_items', 'kitchen_workers', 'kitchen_vessels'];
export type Runs = 'catering' | 'sweets' | 'both';
const runsPage = (runs: Runs, page: Page) =>
  runs === 'both' || !(runs === 'catering' ? SWEETS_PAGES : CATERING_PAGES).includes(page);

export const canOpen = (role: Role, page: Page, runs: Runs = 'both') =>
  runsPage(runs, page) && (seesAll(role) || ROLE_PAGES[role as 'counter' | 'kitchen'].includes(page));
// Where each role lands after signing in.
export const homeFor = (role: Role, runs: Runs = 'both'): Page =>
  seesAll(role) ? 'dashboard' : ROLE_PAGES[role as 'counter' | 'kitchen'].find(p => runsPage(runs, p)) ?? 'dashboard';
export const navFor = (role: Role, runs: Runs = 'both') => NAV_ITEMS.filter(i => canOpen(role, i.page, runs));
export const pinnedFor = (role: Role, runs: Runs = 'both') => PINNED.filter(i => canOpen(role, i.page, runs));
