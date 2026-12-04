import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { homeRedirectGuard, roleGuard } from './core/guards/role.guard';
import { anyPermissionGuard, permissionGuard } from './core/guards/permission.guard';
import { rolePermissionsUnsavedGuard } from './core/guards/unsaved-changes.guard';
import { ROUTE_CARD_VIEW_PERMISSIONS } from './core/constants/role.constants';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login').then((m) => m.LoginComponent),
  },
  {
    path: 'reset-password',
    loadComponent: () =>
      import('./pages/reset-password/reset-password.component').then((m) => m.ResetPasswordComponent),
  },
  {
    path: '',
    pathMatch: 'full',
    canActivate: [homeRedirectGuard],
    children: [],
  },
  {
    path: '',
    loadComponent: () => import('./shared/components/layout/layout').then((m) => m.LayoutComponent),
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        canActivate: [anyPermissionGuard],
        loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.DashboardComponent),
      },
      {
        path: 'profile',
        loadComponent: () => import('./pages/profile/profile').then((m) => m.ProfileComponent),
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import('./pages/notifications/notifications').then((m) => m.NotificationsPageComponent),
      },
      // Admin-Only: Final Inspection (Stage 8), Part Marking (Stage 9) & Dispatch Assignment (Stage 10)
      {
        path: 'final-inspection-marking',
        canActivate: [roleGuard(['ADMIN', 'Admin'])],
        loadComponent: () =>
          import('./pages/final-inspection-marking/final-inspection-marking').then(
            (m) => m.FinalInspectionMarkingComponent
          ),
      },
      // Dedicated Shop-Floor Operator Workbenches (6 Roles)
      {
        path: 'operator/heat-treatment',
        canActivate: [permissionGuard('workflow.heat_treatment.manage')],
        data: { operatorStage: 'HEAT_TREATMENT' },
        loadComponent: () =>
          import('./pages/operator-workbench/operator-workbench').then((m) => m.OperatorWorkbenchComponent),
      },
      {
        path: 'operator/rusting',
        canActivate: [permissionGuard('workflow.roughing.manage')],
        data: { operatorStage: 'RUSTING' },
        loadComponent: () =>
          import('./pages/operator-workbench/operator-workbench').then((m) => m.OperatorWorkbenchComponent),
      },
      {
        path: 'operator/cnc',
        canActivate: [permissionGuard(['workflow.cnc.manage', 'workflow.cnc_qc.manage'])],
        data: { operatorStage: 'CNC_QC' },
        loadComponent: () =>
          import('./pages/operator-workbench/operator-workbench').then((m) => m.OperatorWorkbenchComponent),
      },
      {
        path: 'operator/vmc',
        canActivate: [permissionGuard(['workflow.vmc.manage', 'workflow.vmc_qc.manage'])],
        data: { operatorStage: 'VMC_QC' },
        loadComponent: () =>
          import('./pages/operator-workbench/operator-workbench').then((m) => m.OperatorWorkbenchComponent),
      },
      {
        path: 'operator/coating',
        canActivate: [permissionGuard('workflow.coating.manage')],
        data: { operatorStage: 'COATING' },
        loadComponent: () =>
          import('./pages/operator-workbench/operator-workbench').then((m) => m.OperatorWorkbenchComponent),
      },
      {
        path: 'operator/dispatch',
        canActivate: [permissionGuard('workflow.dispatch.manage')],
        data: { operatorStage: 'DISPATCH_BILLING' },
        loadComponent: () =>
          import('./pages/operator-workbench/operator-workbench').then((m) => m.OperatorWorkbenchComponent),
      },
      // Stage 1: Quotations & Cost Estimator
      {
        path: 'inquiries',
        canActivate: [permissionGuard(['inquiries.view', 'quotation.view'])],
        loadComponent: () => import('./pages/inquiries/inquiries').then((m) => m.InquiriesComponent),
      },
      // Stages 2-11: CNC & VMC Stage-Gate Job Cards
      {
        path: 'route-cards',
        canActivate: [permissionGuard(ROUTE_CARD_VIEW_PERMISSIONS)],
        loadComponent: () => import('./pages/route-cards/route-cards').then((m) => m.RouteCardsComponent),
      },
      {
        path: 'job-cards/:id',
        canActivate: [permissionGuard(ROUTE_CARD_VIEW_PERMISSIONS)],
        loadComponent: () =>
          import('./pages/route-cards/job-card-sheet').then((m) => m.JobCardSheetComponent),
      },
      {
        path: 'route-cards/:id',
        canActivate: [permissionGuard(ROUTE_CARD_VIEW_PERMISSIONS)],
        loadComponent: () =>
          import('./pages/route-cards/route-card-detail').then((m) => m.RouteCardDetailComponent),
      },
      // Central Process IN / OUT Stock Register (Heat Treat, Rusting, Coating)
      {
        path: 'process-inout',
        canActivate: [permissionGuard(ROUTE_CARD_VIEW_PERMISSIONS)],
        loadComponent: () => import('./pages/process-inout/process-inout').then((m) => m.ProcessInOutComponent),
      },
      // Stage 3: Raw Material Inventory & Traceability
      {
        path: 'rm-inventory',
        canActivate: [permissionGuard(['rm_inventory.view', 'route_cards.view'])],
        loadComponent: () => import('./pages/rm-inventory/rm-inventory').then((m) => m.RmInventoryComponent),
      },
      // Scrap & Rejection Register
      {
        path: 'scrap-logs',
        canActivate: [permissionGuard(['scrap_logs.view', 'route_cards.view'])],
        loadComponent: () => import('./pages/scrap-logs/scrap-logs').then((m) => m.ScrapLogsComponent),
      },
      // Stage 11: GST Invoices & Payments
      {
        path: 'invoices',
        canActivate: [permissionGuard(['invoice.view', 'workflow.dispatch.manage'])],
        loadComponent: () => import('./pages/invoices/invoices').then((m) => m.InvoicesComponent),
      },
      // Profitability (Actual vs. Estimated Costing)
      {
        path: 'profit-analysis',
        canActivate: [permissionGuard(['reports.view', 'invoice.view'])],
        loadComponent: () =>
          import('./pages/profit-analysis/profit-analysis').then((m) => m.ProfitAnalysisComponent),
      },
      // Masters & Procurement
      {
        path: 'customers',
        canActivate: [permissionGuard('customers.view')],
        loadComponent: () => import('./pages/customers/customers').then((m) => m.CustomersComponent),
      },
      {
        path: 'customers/:id',
        canActivate: [permissionGuard('customers.view')],
        loadComponent: () =>
          import('./pages/customers/customer-detail').then((m) => m.CustomerDetailComponent),
      },
      {
        path: 'machines',
        canActivate: [permissionGuard('machines.view')],
        loadComponent: () => import('./pages/machines/machines').then((m) => m.MachinesComponent),
      },
      {
        path: 'materials',
        canActivate: [permissionGuard('materials.view')],
        loadComponent: () => import('./pages/materials/materials').then((m) => m.MaterialsComponent),
      },
      {
        path: 'units',
        canActivate: [permissionGuard('units.view')],
        loadComponent: () => import('./pages/units/units').then((m) => m.UnitsComponent),
      },
      {
        path: 'vendors',
        canActivate: [permissionGuard('vendors.view')],
        loadComponent: () => import('./pages/vendors/vendors').then((m) => m.VendorsComponent),
      },
      {
        path: 'items',
        canActivate: [permissionGuard('items.view')],
        loadComponent: () => import('./pages/items/items').then((m) => m.ItemsComponent),
      },
      {
        path: 'vendor-item-prices',
        canActivate: [permissionGuard('vendor_item_prices.view')],
        loadComponent: () =>
          import('./pages/vendor-item-prices/vendor-item-prices').then((m) => m.VendorItemPricesComponent),
      },
      {
        path: 'purchase-orders',
        canActivate: [permissionGuard('purchase_orders.view')],
        loadComponent: () =>
          import('./pages/purchase-orders/purchase-orders').then((m) => m.PurchaseOrdersComponent),
      },
      // RBAC Administration
      {
        path: 'permissions',
        canActivate: [permissionGuard('permissions.view')],
        loadComponent: () =>
          import('./features/permissions/pages/permission-list/permission-list.component').then(
            (m) => m.PermissionListComponent
          ),
      },
      {
        path: 'permissions/add',
        canActivate: [permissionGuard('permissions.create')],
        loadComponent: () =>
          import('./features/permissions/pages/permission-add/permission-add.component').then(
            (m) => m.PermissionAddComponent
          ),
      },
      {
        path: 'permissions/edit/:id',
        canActivate: [permissionGuard('permissions.edit')],
        loadComponent: () =>
          import('./features/permissions/pages/permission-edit/permission-edit.component').then(
            (m) => m.PermissionEditComponent
          ),
      },
      {
        path: 'roles',
        canActivate: [permissionGuard('roles.view')],
        loadComponent: () =>
          import('./features/roles/pages/role-list/role-list.component').then((m) => m.RoleListComponent),
      },
      {
        path: 'roles/add',
        canActivate: [permissionGuard('roles.create')],
        loadComponent: () =>
          import('./features/roles/pages/role-add/role-add.component').then((m) => m.RoleAddComponent),
      },
      {
        path: 'roles/edit/:id',
        canActivate: [permissionGuard('roles.edit')],
        loadComponent: () =>
          import('./features/roles/pages/role-edit/role-edit.component').then((m) => m.RoleEditComponent),
      },
      {
        path: 'roles/view/:id',
        canActivate: [permissionGuard('roles.view')],
        loadComponent: () =>
          import('./features/roles/pages/role-view/role-view.component').then((m) => m.RoleViewComponent),
      },
      {
        path: 'roles/:id/permissions',
        canActivate: [permissionGuard('roles.manage_permissions')],
        canDeactivate: [rolePermissionsUnsavedGuard],
        loadComponent: () =>
          import('./features/roles/pages/role-permissions/role-permissions.component').then(
            (m) => m.RolePermissionsComponent
          ),
      },
      {
        path: 'users',
        canActivate: [permissionGuard('users.view')],
        loadComponent: () =>
          import('./features/users/pages/user-list/user-list.component').then((m) => m.UserListComponent),
      },
      {
        path: 'users/add',
        canActivate: [permissionGuard('users.create')],
        loadComponent: () =>
          import('./features/users/pages/user-add/user-add.component').then((m) => m.UserAddComponent),
      },
      {
        path: 'users/edit/:id',
        canActivate: [permissionGuard('users.edit')],
        loadComponent: () =>
          import('./features/users/pages/user-edit/user-edit.component').then((m) => m.UserEditComponent),
      },
      {
        path: 'users/view/:id',
        canActivate: [permissionGuard('users.view')],
        loadComponent: () =>
          import('./features/users/pages/user-view/user-view.component').then((m) => m.UserViewComponent),
      },
      // Email Settings & History
      {
        path: 'email-settings',
        canActivate: [permissionGuard('email.settings.manage')],
        loadComponent: () =>
          import('./features/email/pages/email-settings/email-settings.component').then(
            (m) => m.EmailSettingsComponent
          ),
      },
      {
        path: 'email-history',
        canActivate: [permissionGuard('email.history.view')],
        loadComponent: () =>
          import('./features/email/pages/email-history/email-history.component').then(
            (m) => m.EmailHistoryComponent
          ),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];
