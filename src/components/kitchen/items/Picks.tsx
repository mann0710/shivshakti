import type { GrowsWith, Who } from '../../../types/kitchen';
import type { Role } from '../../navItems';
import { inr } from '../../../lib/money';
import type { Opt } from '../../ui/Picks';

export { Picks } from '../../ui/Picks';
export type { Opt } from '../../ui/Picks';

export const GROWS: Opt<GrowsWith>[] = [
  { id: 'guests', label: 'Guests' }, { id: 'dishes', label: 'Dishes on the menu' }, { id: 'meal', label: 'Per meal' },
  { id: 'event', label: 'Per event' }, { id: 'fixed', label: 'Fixed' },
];
export const WHO: Opt<Who>[] = [{ id: 'we', label: 'We buy' }, { id: 'customer', label: 'Customer buys' }];
export const UNITS = ['kg', 'g', 'L', 'ml', 'pcs', 'packet', 'box', 'tin', 'bunch', 'plate'];

export const labelOf = <T extends string>(opts: Opt<T>[], id: T) => opts.find(o => o.id === id)?.label ?? id;

// Support reads everything but the DB refuses its writes; bills and payments are owner/manager only.
export const access = (role: Role) => ({
  edit: role !== 'support',
  seeMoney: role === 'owner' || role === 'manager' || role === 'support',
  writeMoney: role === 'owner' || role === 'manager',
});

// What we owe a supplier; below zero we paid ahead.
export const owes = (due: number) => (due < 0 ? `${inr(-due)} paid ahead` : inr(due));
export const oweLine = (due: number) => (due < 0 ? `Paid ahead ${inr(-due)}` : `You owe ${inr(due)}`);

// Empty box means "not set" for the nullable number columns.
export const numOrNull = (s: string) => (s.trim() === '' ? null : Number(s));
