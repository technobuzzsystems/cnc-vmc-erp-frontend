import { AuthService } from '../services/auth.service';
import { getOperatorHomeRoute, ROUTE_CARD_VIEW_PERMISSIONS } from '../constants/role.constants';

export interface LandingRouteOption {
  path: string;
  canAccess: (auth: AuthService) => boolean;
}

export const LANDING_ROUTE_OPTIONS: LandingRouteOption[] = [
  { path: '/dashboard', canAccess: (auth) => auth.permissions().length > 0 },
  { path: '/route-cards', canAccess: (auth) => ROUTE_CARD_VIEW_PERMISSIONS.some((p) => auth.hasPermission(p)) },
  { path: '/inquiries', canAccess: (auth) => auth.hasPermission('inquiries.view') || auth.hasPermission('quotation.view') },
  { path: '/rm-inventory', canAccess: (auth) => auth.hasPermission('rm_inventory.view') },
  { path: '/invoices', canAccess: (auth) => auth.hasPermission('invoice.view') },
  { path: '/purchase-orders', canAccess: (auth) => auth.hasPermission('purchase_orders.view') },
  { path: '/customers', canAccess: (auth) => auth.hasPermission('customers.view') },
  { path: '/users', canAccess: (auth) => auth.hasPermission('users.view') },
  { path: '/roles', canAccess: (auth) => auth.hasPermission('roles.view') },
  { path: '/permissions', canAccess: (auth) => auth.hasPermission('permissions.view') },
];

export function resolveLandingRoute(auth: AuthService): string | null {
  const operatorHome = getOperatorHomeRoute(auth.currentUser());
  if (operatorHome) {
    return operatorHome;
  }
  for (const option of LANDING_ROUTE_OPTIONS) {
    if (option.canAccess(auth)) {
      return option.path;
    }
  }
  return null;
}

export function resolveUnauthorizedRedirect(auth: AuthService): string {
  return resolveLandingRoute(auth) ?? '/login';
}
