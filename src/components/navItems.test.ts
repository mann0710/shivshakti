import { canOpen, homeFor, navFor, pinnedFor } from './navItems';

describe('roles', () => {
  it('lets owners open everything', () => {
    expect(navFor('owner').map(i => i.page)).toContain('datacenter');
    expect(homeFor('owner')).toBe('dashboard');
  });

  it('keeps counter staff on the sweets screens', () => {
    expect(navFor('counter').map(i => i.label)).toEqual(['Sweets today', 'Sweets POS', 'Sweet items']);
    expect(canOpen('counter', 'finance')).toBe(false);
    expect(canOpen('counter', 'datacenter')).toBe(false);
    expect(canOpen('counter', 'seasonal_occasions')).toBe(true);
    expect(homeFor('counter')).toBe('seasonal_billing');
    expect(pinnedFor('counter').map(i => i.page)).toEqual(['seasonal_billing']);
  });

  it('shows the kitchen events and the make list only', () => {
    expect(navFor('kitchen').map(i => i.label)).toEqual(['Bookings', 'Requirement sheets', 'Vessels & tent', 'Sweets today']);
    expect(canOpen('kitchen', 'kitchen_items')).toBe(false);
    expect(canOpen('kitchen', 'calendar')).toBe(true);
    expect(canOpen('kitchen', 'quotations')).toBe(false);
    expect(homeFor('kitchen')).toBe('bookings');
  });

  it('lets managers and platform support open every page', () => {
    expect(canOpen('manager', 'datacenter')).toBe(true);
    expect(homeFor('support')).toBe('dashboard');
  });
});

describe('what the company runs', () => {
  it('hides sweets screens from a catering-only company', () => {
    expect(navFor('owner', 'catering').map(i => i.label)).not.toContain('Sweets POS');
    expect(canOpen('owner', 'seasonal_billing', 'catering')).toBe(false);
  });

  it('hides events and quotes from a sweets shop', () => {
    expect(navFor('owner', 'sweets').map(i => i.label)).toEqual(['Home', 'Customers', 'Money', 'Sweets today', 'Sweets POS', 'Sweet items', 'Settings']);
    expect(homeFor('kitchen', 'sweets')).toBe('seasonal_dashboard');
  });
});
