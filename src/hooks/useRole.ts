import { createContext, useContext } from 'react';
import type { Role } from '../components/navItems';

// The signed-in person's role, set once in App.
export const RoleContext = createContext<Role>('owner');
export const useRole = () => useContext(RoleContext);
// Kitchen logins never change money; 20261211_kitchen_prices.sql enforces it in the database too.
export const useChangesMoney = () => useRole() !== 'kitchen';
