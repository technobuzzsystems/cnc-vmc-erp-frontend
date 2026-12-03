export const PROCUREMENT_ROLE_CODES = ['STORE_OFFICER', 'PO_MANAGER', 'PURCHASE_MANAGER'];

const PROCUREMENT_ROLE_NAMES = new Set(['store & purchase officer', 'po manager', 'purchase manager']);

export function normalizeRoleKey(value?: string | null): string {
  return (value ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ');
}

export interface RoleIdentity {
  role?: string | null;
  role_code?: string | null;
}

export function isProcurementRole(user: RoleIdentity | null | undefined): boolean {
  if (!user) return false;
  const roleCode = user.role_code?.trim().toUpperCase();
  if (roleCode && PROCUREMENT_ROLE_CODES.includes(roleCode)) return true;
  return PROCUREMENT_ROLE_NAMES.has(normalizeRoleKey(user.role));
}

export const PROCUREMENT_PERMISSIONS = [
  'units.view',
  'vendors.view',
  'items.view',
  'vendor_item_prices.view',
  'purchase_orders.view',
  'purchase_orders.create',
  'purchase_orders.edit',
] as const;

export function isAdminRole(user: RoleIdentity | null | undefined): boolean {
  if (!user) return false;
  if (user.role_code?.trim().toUpperCase() === 'ADMIN') return true;
  return normalizeRoleKey(user.role) === 'admin';
}

export const ROUTE_CARD_VIEW_PERMISSIONS = [
  'route_cards.view',
  'route_cards.create',
  'route_cards.edit',
  'workflow.rm.manage',
  'workflow.rm_qc.manage',
  'workflow.heat_treatment.manage',
  'workflow.roughing.manage',
  'workflow.cnc.manage',
  'workflow.cnc_qc.manage',
  'workflow.vmc.manage',
  'workflow.vmc_qc.manage',
  'workflow.coating.manage',
  'workflow.final_inspection.manage',
  'workflow.marking.manage',
  'workflow.dispatch.manage',
];

export const ROUTE_CARD_STAGES = [
  { key: 'QUOTE_PO', order: 1, label: 'Quote & Customer PO', shortLabel: 'Quote / PO', hasQcGate: false },
  { key: 'RM_QC', order: 2, label: 'R.M. Issue + QC Gate', shortLabel: 'R.M. + QC', hasQcGate: true },
  { key: 'HEAT_TREATMENT', order: 3, label: 'Heat Treat (5 Steps)', shortLabel: 'Heat Treat', hasQcGate: false },
  { key: 'ROUGHING', order: 4, label: 'Roughing', shortLabel: 'Roughing', hasQcGate: false },
  { key: 'CNC_QC', order: 5, label: 'CNC + QC Gate', shortLabel: 'CNC + QC', hasQcGate: true },
  { key: 'VMC_QC', order: 6, label: 'VMC + QC Gate', shortLabel: 'VMC + QC', hasQcGate: true },
  { key: 'COATING', order: 7, label: 'Coating', shortLabel: 'Coating', hasQcGate: false },
  { key: 'FINAL_INSPECTION', order: 8, label: 'Final Inspection', shortLabel: 'Final QC', hasQcGate: true },
  { key: 'MARKING', order: 9, label: 'Marking', shortLabel: 'Marking', hasQcGate: false },
  { key: 'DISPATCH_BILLING', order: 10, label: 'Dispatch & Billing', shortLabel: 'Dispatch', hasQcGate: false },
  { key: 'COMPLETED', order: 11, label: 'Completed', shortLabel: 'Completed', hasQcGate: false },
] as const;
