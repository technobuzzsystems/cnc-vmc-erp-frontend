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

export const OPERATOR_ROLE_ROUTES: Record<string, { path: string; label: string; stage: string }> = {
  HEAT_TREAT_OPERATOR: { path: '/operator/heat-treatment', label: 'Heat Treatment Workbench', stage: 'HEAT_TREATMENT' },
  RUSTING_OPERATOR: { path: '/operator/rusting', label: 'Rusting Workbench', stage: 'RUSTING' },
  CNC_OPERATOR: { path: '/operator/cnc', label: 'CNC Operator Workbench', stage: 'CNC_QC' },
  VMC_OPERATOR: { path: '/operator/vmc', label: 'VMC Operator Workbench', stage: 'VMC_QC' },
  COATING_OPERATOR: { path: '/operator/coating', label: 'Coating Operator Workbench', stage: 'COATING' },
  DISPATCH_OPERATOR: { path: '/operator/dispatch', label: 'My Dispatch Queue', stage: 'DISPATCH_BILLING' },
};

export function getOperatorRouteConfig(user: RoleIdentity | null | undefined) {
  const code = user?.role_code?.trim().toUpperCase() || '';
  return OPERATOR_ROLE_ROUTES[code] || null;
}

export function getOperatorHomeRoute(user: RoleIdentity | null | undefined): string | null {
  return getOperatorRouteConfig(user)?.path || null;
}

export function isDedicatedOperatorRole(user: RoleIdentity | null | undefined): boolean {
  return !!getOperatorRouteConfig(user);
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

export const PROCESS_STAGE_KEYS = ['HEAT_TREATMENT', 'RUSTING', 'CNC_QC', 'VMC_QC', 'COATING'] as const;

export function stagePlanKeys(processSequence?: string[] | string | null): string[] {
  const start = ['QUOTE_PO', 'RM_QC'];
  const end = ['FINAL_INSPECTION', 'MARKING', 'DISPATCH_BILLING', 'COMPLETED'];
  let raw: unknown = processSequence;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = null;
    }
  }
  const seen = new Set<string>();
  const ordered: string[] = [];
  if (Array.isArray(raw)) {
    for (const key of raw) {
      const stageKey = String(key || '').toUpperCase();
      if ((PROCESS_STAGE_KEYS as readonly string[]).includes(stageKey) && !seen.has(stageKey)) {
        seen.add(stageKey);
        ordered.push(stageKey);
      }
    }
  }
  if (!ordered.length) return [...start, ...PROCESS_STAGE_KEYS, ...end];
  for (const stageKey of PROCESS_STAGE_KEYS) {
    if (!seen.has(stageKey)) ordered.push(stageKey);
  }
  return [...start, ...ordered, ...end];
}

export const ROUTE_CARD_STAGES = [
  { key: 'QUOTE_PO', order: 1, label: 'Quote & Customer PO', shortLabel: 'Quote / PO', hasQcGate: false, isOptional: false },
  { key: 'RM_QC', order: 2, label: 'R.M. Issue + QC Gate', shortLabel: 'R.M. + QC', hasQcGate: true, isOptional: false },
  { key: 'HEAT_TREATMENT', order: 3, label: 'Heat Treat (Optional)', shortLabel: 'Heat Treat', hasQcGate: false, isOptional: true },
  { key: 'RUSTING', order: 4, label: 'Rusting (Optional)', shortLabel: 'Rusting', hasQcGate: false, isOptional: true },
  { key: 'CNC_QC', order: 5, label: 'CNC + QC Gate', shortLabel: 'CNC + QC', hasQcGate: true, isOptional: true },
  { key: 'VMC_QC', order: 6, label: 'VMC + QC Gate', shortLabel: 'VMC + QC', hasQcGate: true, isOptional: true },
  { key: 'COATING', order: 7, label: 'Coating (Optional)', shortLabel: 'Coating', hasQcGate: false, isOptional: true },
  { key: 'FINAL_INSPECTION', order: 8, label: 'Final Inspection', shortLabel: 'Final QC', hasQcGate: true, isOptional: false },
  { key: 'MARKING', order: 9, label: 'Marking', shortLabel: 'Marking', hasQcGate: false, isOptional: false },
  { key: 'DISPATCH_BILLING', order: 10, label: 'Dispatch & Billing', shortLabel: 'Dispatch', hasQcGate: false, isOptional: false },
  { key: 'COMPLETED', order: 11, label: 'Completed', shortLabel: 'Completed', hasQcGate: false, isOptional: false },
] as const;
