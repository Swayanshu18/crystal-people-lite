import data from '../data/users.json';

export type Role = 'manager' | 'employee';
export interface User {
  id: string;
  name: string;
  role: string;
  kind: Role;
}

// Hardcoded users, as the brief allows. One manager, twenty employees.
export const MANAGER: User = { ...data.manager, kind: 'manager' };
export const EMPLOYEES: User[] = data.employees.map((e) => ({ ...e, kind: 'employee' as const }));
export const ALL_USERS: User[] = [MANAGER, ...EMPLOYEES];
export const DEMO_PASSWORD = data.password;

export const findUser = (id: string) => ALL_USERS.find((u) => u.id === id);
export const initials = (name: string) => name.split(' ').map((p) => p[0]).slice(0, 2).join('');
