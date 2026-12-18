import type { Role } from './api/types';

export const MANAGER_ROLES: readonly Role[] = ['org_admin', 'property_manager'];

export const isManager = (role: Role | null | undefined): boolean =>
  role === 'org_admin' || role === 'property_manager';

/** Where each role lands after signing in. */
export function homeFor(role: Role): string {
  switch (role) {
    case 'super_admin':
      return '/admin';
    case 'org_admin':
    case 'property_manager':
      return '/manage';
    case 'technician':
      return '/tech';
    case 'security_guard':
      return '/gate';
    case 'resident':
      return '/home';
  }
}

/** First path segment each role may open (ticket details are shared). */
export const AREA_ROLES: Record<string, readonly Role[]> = {
  admin: ['super_admin'],
  manage: ['org_admin', 'property_manager'],
  tech: ['technician'],
  gate: ['security_guard', 'org_admin', 'property_manager'],
  home: ['resident'],
  tickets: ['org_admin', 'property_manager', 'technician', 'resident'],
};
