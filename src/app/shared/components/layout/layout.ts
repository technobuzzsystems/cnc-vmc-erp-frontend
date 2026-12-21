import { Component, inject, signal, computed, OnInit, OnDestroy, Input, HostListener } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { filter, Subscription, Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { PageTitleService } from '../../../core/services/page-title.service';
import { GlobalSearchService, GlobalSearchResult } from '../../../core/services/global-search.service';
import {
  getOperatorRouteConfig,
  isAdminRole,
  isDedicatedOperatorRole,
  ROUTE_CARD_VIEW_PERMISSIONS,
} from '../../../core/constants/role.constants';
import { AdminNotificationService, AdminNotification } from '../../../core/services/admin-notification.service';
import { presentAlertNotification, relativeTimeLabel } from '../../../core/utils/alert-notification';
import { PdfViewerModalComponent } from '../pdf-viewer-modal/pdf-viewer-modal';

import {
  LucideLayoutDashboard,
  LucideInbox,
  LucideUsers,
  LucideClipboardList,
  LucideSettings,
  LucideTrendingUp,
  LucideUserCog,
  LucideShield,
  LucideLock,
  LucideShoppingCart,
  LucideFileText,
  LucideRuler,
  LucideFactory,
  LucidePackage,
  LucideFolder,
  LucideWrench,
  LucideTruck,
  LucideReceipt,
  LucideLogOut,
  LucideChevronRight,
  LucideChevronLeft,
  LucideMenu,
  LucideBell,
  LucideCircle,
  LucidePanelLeftClose,
  LucidePanelLeftOpen,
} from '@lucide/angular';

interface MenuItem {
  label: string;
  path?: string;
  icon: string;
  iconClass: string;
  exact?: boolean;
  permission?: string | string[];
  children?: MenuItem[];
}

interface MenuSection {
  title: string;
  items: MenuItem[];
}

@Component({
  selector: 'app-sidebar-icon',
  standalone: true,
  imports: [
    CommonModule,
    LucideLayoutDashboard,
    LucideInbox,
    LucideUsers,
    LucideClipboardList,
    LucideSettings,
    LucideTrendingUp,
    LucideUserCog,
    LucideShield,
    LucideLock,
    LucideShoppingCart,
    LucideFileText,
    LucideRuler,
    LucideFactory,
    LucidePackage,
    LucideFolder,
    LucideWrench,
    LucideTruck,
    LucideReceipt,
    LucideLogOut,
    LucideChevronRight,
    LucideChevronLeft,
    LucideMenu,
    LucideBell,
    LucideCircle,
    LucidePanelLeftClose,
    LucidePanelLeftOpen,
  ],
  template: `
    <ng-container [ngSwitch]="getMapped(icon)">
      <svg *ngSwitchCase="'LayoutDashboard'" lucideLayoutDashboard [class]="customClass"></svg>
      <svg *ngSwitchCase="'Inbox'" lucideInbox [class]="customClass"></svg>
      <svg *ngSwitchCase="'Users'" lucideUsers [class]="customClass"></svg>
      <svg *ngSwitchCase="'ClipboardList'" lucideClipboardList [class]="customClass"></svg>
      <svg *ngSwitchCase="'Settings'" lucideSettings [class]="customClass"></svg>
      <svg *ngSwitchCase="'TrendingUp'" lucideTrendingUp [class]="customClass"></svg>
      <svg *ngSwitchCase="'UserCog'" lucideUserCog [class]="customClass"></svg>
      <svg *ngSwitchCase="'Shield'" lucideShield [class]="customClass"></svg>
      <svg *ngSwitchCase="'Lock'" lucideLock [class]="customClass"></svg>
      <svg *ngSwitchCase="'ShoppingCart'" lucideShoppingCart [class]="customClass"></svg>
      <svg *ngSwitchCase="'FileText'" lucideFileText [class]="customClass"></svg>
      <svg *ngSwitchCase="'Ruler'" lucideRuler [class]="customClass"></svg>
      <svg *ngSwitchCase="'Factory'" lucideFactory [class]="customClass"></svg>
      <svg *ngSwitchCase="'Package'" lucidePackage [class]="customClass"></svg>
      <svg *ngSwitchCase="'Folder'" lucideFolder [class]="customClass"></svg>
      <svg *ngSwitchCase="'Wrench'" lucideWrench [class]="customClass"></svg>
      <svg *ngSwitchCase="'Truck'" lucideTruck [class]="customClass"></svg>
      <svg *ngSwitchCase="'Receipt'" lucideReceipt [class]="customClass"></svg>
      <svg *ngSwitchCase="'LogOut'" lucideLogOut [class]="customClass"></svg>
      <svg *ngSwitchCase="'ChevronRight'" lucideChevronRight [class]="customClass"></svg>
      <svg *ngSwitchCase="'ChevronLeft'" lucideChevronLeft [class]="customClass"></svg>
      <svg *ngSwitchCase="'Menu'" lucideMenu [class]="customClass"></svg>
      <svg *ngSwitchCase="'PanelLeftClose'" lucidePanelLeftClose [class]="customClass"></svg>
      <svg *ngSwitchCase="'PanelLeftOpen'" lucidePanelLeftOpen [class]="customClass"></svg>
      <svg *ngSwitchCase="'Bell'" lucideBell [class]="customClass"></svg>
      <svg *ngSwitchDefault lucideCircle [class]="customClass"></svg>
    </ng-container>
  `,
})
export class SidebarIconComponent {
  @Input() icon = '';
  @Input() customClass = '';

  getMapped(iconOrEmoji: string): string {
    const map: Record<string, string> = {
      dashboard: 'LayoutDashboard',
      quote: 'Inbox',
      customers: 'Users',
      routecard: 'ClipboardList',
      machines: 'Settings',
      profit: 'TrendingUp',
      users: 'UserCog',
      roles: 'Shield',
      permissions: 'Lock',
      po: 'ShoppingCart',
      doc: 'FileText',
      unit: 'Ruler',
      vendor: 'Factory',
      package: 'Package',
      folder: 'Folder',
      wrench: 'Wrench',
      truck: 'Truck',
      dispatch: 'Truck',
      invoice: 'Receipt',
      'log-out': 'LogOut',
      'chevron-right': 'ChevronRight',
      'chevron-left': 'ChevronLeft',
      menu: 'Menu',
      'panel-left-close': 'PanelLeftClose',
      'panel-left-open': 'PanelLeftOpen',
      bell: 'Bell',
    };
    return map[iconOrEmoji] || 'Circle';
  }
}

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive, SidebarIconComponent, PdfViewerModalComponent],
  template: `
    <div class="h-screen overflow-hidden flex bg-[#F8FAFC] text-gray-900 font-sans font-[Inter]">
      <!-- Sidebar -->
      <aside
        [class.translate-x-0]="sidebarOpen()"
        [class.-translate-x-[110%]]="!sidebarOpen()"
        [class.sidebar-collapsed]="sidebarCollapsed()"
        [class.md:!w-20]="sidebarCollapsed()"
        class="no-print fixed inset-y-0 left-0 z-50 w-[280px] max-w-[85vw] bg-sidebar border-r border-sidebar-hover transition-all duration-300 ease-in-out md:translate-x-0 flex flex-col overflow-visible shadow-xl"
      >
        <button
          type="button"
          (click)="toggleDesktopSidebar(); $event.stopPropagation()"
          class="sidebar-edge-toggle hidden md:flex absolute top-[84px] -right-3 z-[90] w-6 h-6 items-center justify-center rounded-full bg-white border border-gray-200 text-gray-600 shadow-md hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 transition-all"
          [attr.title]="sidebarCollapsed() ? 'Expand menu' : 'Collapse menu'"
        >
          <span class="inline-flex transition-transform duration-300" [class.rotate-180]="sidebarCollapsed()">
            <app-sidebar-icon icon="chevron-left" customClass="w-3.5 h-3.5"></app-sidebar-icon>
          </span>
        </button>

        <div class="flex flex-col h-full overflow-hidden">
          <!-- Brand Logo -->
          <div class="sidebar-logo h-[76px] px-4 flex items-center gap-3 border-b border-sidebar-hover shrink-0">
            <img
              src="/ultramode-mark.png"
              alt="ULTRAMODE ENGINEERING"
              class="w-10 h-10 object-contain shrink-0"
            />
            <div class="sidebar-brand-text min-w-0 flex flex-col">
              <span class="text-[15px] font-extrabold tracking-wider text-white leading-tight uppercase truncate">
                ULTRAMODE
              </span>
              <span class="text-[10px] font-semibold tracking-[0.22em] text-amber-400/90 leading-tight uppercase mt-0.5 truncate">
                ENGINEERING
              </span>
            </div>
          </div>

          <!-- Navigation -->
          <nav class="flex-1 min-h-0 px-3 py-6 overflow-y-auto overscroll-contain custom-scrollbar relative space-y-6">
            <ng-container *ngFor="let section of menuSections()">
              <div>
                <h3 class="sidebar-section-title px-3 text-[11px] font-bold text-sidebar-text uppercase tracking-wider mb-2.5">
                  {{ section.title }}
                </h3>
                <div class="space-y-1">
                  <ng-container *ngFor="let item of section.items">
                    <div *ngIf="item.children; else flatLink">
                      <button
                        type="button"
                        (click)="toggleGroup(item.label)"
                        [attr.title]="item.label"
                        [class.bg-sidebar-hover]="isGroupActive(item)"
                        [class.text-sidebar-text-active]="isGroupActive(item)"
                        class="sidebar-nav-item relative w-full flex items-center justify-between gap-3 px-3 h-10 rounded-lg text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-text-active transition-all duration-200 font-medium text-[14px] group"
                      >
                        <span class="flex items-center gap-3 min-w-0 flex-1">
                          <app-sidebar-icon
                            [icon]="item.icon"
                            [customClass]="isGroupActive(item) ? 'w-5 h-5 text-primary-400 shrink-0' : 'w-5 h-5 text-sidebar-text group-hover:text-sidebar-text-active shrink-0'"
                          ></app-sidebar-icon>
                          <span class="sidebar-label truncate whitespace-nowrap">{{ item.label }}</span>
                        </span>
                        <app-sidebar-icon
                          icon="chevron-right"
                          customClass="sidebar-group-chevron w-4 h-4 shrink-0 transition-transform duration-200 text-sidebar-text"
                          [class.rotate-90]="isGroupExpanded(item.label)"
                        ></app-sidebar-icon>
                      </button>

                      <div *ngIf="isGroupExpanded(item.label)" class="sidebar-children ml-9 mt-1 space-y-1 py-1">
                        <a
                          *ngFor="let child of item.children"
                          [routerLink]="child.path"
                          (click)="closeMobileSidebar()"
                          routerLinkActive="text-sidebar-text-active font-semibold bg-sidebar-hover"
                          [routerLinkActiveOptions]="{ exact: child.exact ?? false }"
                          class="flex items-center gap-3 px-3 py-2 rounded-lg text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-text-active transition-all duration-200 font-medium text-[13px]"
                        >
                          <span class="truncate">{{ child.label }}</span>
                        </a>
                      </div>
                    </div>

                    <ng-template #flatLink>
                      <a
                        [routerLink]="item.path"
                        (click)="closeMobileSidebar()"
                        routerLinkActive="active-menu-item"
                        #rla="routerLinkActive"
                        [attr.title]="item.label"
                        [class.bg-sidebar-hover]="rla.isActive"
                        [class.text-sidebar-text-active]="rla.isActive"
                        [class.font-semibold]="rla.isActive"
                        [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
                        class="sidebar-nav-item relative flex items-center gap-3 px-3 h-10 rounded-lg text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-text-active transition-all duration-200 font-medium text-[14px] group"
                      >
                        <div *ngIf="rla.isActive" class="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-primary-500 rounded-r-md"></div>
                        <app-sidebar-icon
                          [icon]="item.icon"
                          [customClass]="rla.isActive ? 'w-5 h-5 text-primary-400 shrink-0' : 'w-5 h-5 text-sidebar-text group-hover:text-sidebar-text-active shrink-0'"
                        ></app-sidebar-icon>
                        <span class="sidebar-label truncate whitespace-nowrap">{{ item.label }}</span>
                      </a>
                    </ng-template>
                  </ng-container>
                </div>
              </div>
            </ng-container>
          </nav>

          <!-- Footer Profile & Logout -->
          <div class="p-4 border-t border-sidebar-hover space-y-3 shrink-0">
            <div
              class="sidebar-profile flex items-center gap-3 p-3 rounded-xl hover:bg-sidebar-hover transition-colors cursor-pointer"
              [attr.title]="auth.currentUser()?.username || 'Profile'"
              (click)="goToProfile()"
            >
              <div class="w-10 h-10 rounded-full bg-primary-900 text-primary-300 flex items-center justify-center font-bold shrink-0">
                {{ auth.currentUser()?.username?.[0]?.toUpperCase() }}
              </div>
              <div class="sidebar-user-meta flex-1 min-w-0">
                <h4 class="font-bold text-sm text-white truncate">{{ auth.currentUser()?.username }}</h4>
                <p class="text-[11px] text-sidebar-text font-medium uppercase tracking-wider truncate mt-0.5">
                  {{ auth.currentUser()?.role }}
                </p>
              </div>
            </div>

            <button
              (click)="logout()"
              title="Sign Out"
              class="sidebar-signout w-full h-10 rounded-lg bg-transparent hover:bg-sidebar-hover text-sidebar-text hover:text-white transition-all duration-200 text-[13px] font-semibold flex items-center justify-center gap-2"
            >
              <app-sidebar-icon icon="log-out" customClass="w-[18px] h-[18px] shrink-0"></app-sidebar-icon>
              <span class="sidebar-signout-label">Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      <!-- Main Workspace -->
      <div
        class="flex-1 flex flex-col min-w-0 h-screen transition-[padding] duration-300 ease-in-out"
        [class.md:pl-[280px]]="!sidebarCollapsed()"
        [class.md:pl-20]="sidebarCollapsed()"
      >
        <div class="app-header no-print shrink-0 relative z-[80] bg-white border-b border-gray-200 shadow-sm h-[64px] md:h-[72px] overflow-visible">
          <header class="w-full h-full flex items-center justify-between px-3 sm:px-6 gap-2">
            <button
              type="button"
              (click)="toggleSidebar()"
              class="p-2 rounded-lg bg-gray-50 text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors shrink-0"
              [attr.title]="sidebarToggleTitle()"
            >
              <app-sidebar-icon [icon]="sidebarToggleIcon()" customClass="w-5 h-5"></app-sidebar-icon>
            </button>

            <!-- Mobile Page Title -->
            <div class="flex md:hidden flex-col min-w-0 flex-1 px-1">
              <span class="text-sm font-bold text-gray-900 truncate">{{ isDashboardView() ? 'Dashboard' : getPageTitle() }}</span>
              <span class="text-[10px] font-bold text-gray-500 uppercase tracking-wider truncate">ULTRAMODE ENGINEERING</span>
            </div>

            <div class="hidden md:flex items-center gap-6 flex-1">
              <div class="flex flex-col border-r border-gray-200 pr-6 shrink-0">
                @if (isDashboardView()) {
                  <h1 class="text-base font-bold text-gray-900 capitalize">{{ getGreeting() }}, {{ auth.currentUser()?.username }}</h1>
                  <p class="text-[11px] text-gray-500 mt-0.5 uppercase tracking-wider font-bold">
                    {{ (auth.currentUser()?.role || '').replace('_', ' ') }} • CNC &amp; VMC Floor
                  </p>
                } @else {
                  <span class="text-gray-900 text-base font-bold">{{ getPageTitle() }}</span>
                  <p class="text-[11px] text-gray-500 mt-0.5 uppercase tracking-wider font-bold">ULTRAMODE ENGINEERING</p>
                }
              </div>

              <!-- Global Search -->
              <div class="relative w-full max-w-sm">
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 material-symbols-outlined text-[18px]">search</span>
                <input
                  type="text"
                  [(ngModel)]="globalSearchQuery"
                  (ngModelChange)="onGlobalSearchChange($event)"
                  (focus)="onSearchFocus()"
                  placeholder="Search Job Cards, Heat No., Customers, Quotes..."
                  class="w-full bg-gray-50 border border-gray-200 text-sm rounded-lg pl-9 pr-4 py-2 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all placeholder:text-gray-400"
                />

                <div
                  *ngIf="isSearchDropdownOpen"
                  class="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden z-50 max-h-[400px] overflow-y-auto"
                >
                  <div *ngIf="isSearchLoading" class="p-4 text-center text-sm text-gray-500">Searching...</div>
                  <div *ngIf="!isSearchLoading && globalSearchResults.length === 0 && globalSearchQuery.length >= 2" class="p-4 text-center text-sm text-gray-500">
                    No results found for "{{ globalSearchQuery }}"
                  </div>
                  <div
                    *ngFor="let result of globalSearchResults"
                    (click)="onSearchResultClick(result)"
                    class="p-3 border-b border-gray-50 hover:bg-gray-50 cursor-pointer transition-colors last:border-b-0 flex items-start gap-3"
                  >
                    <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase mt-0.5">{{ result.type }}</span>
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center justify-between gap-2">
                        <h4 class="text-sm font-semibold text-gray-900 truncate">{{ result.title }}</h4>
                        <span *ngIf="result.status" class="text-[10px] uppercase font-bold text-gray-500 shrink-0">{{ result.status }}</span>
                      </div>
                      <p class="text-xs text-gray-500 truncate mt-0.5">{{ result.subtitle }}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2 sm:gap-4 md:gap-6 shrink-0">
              <div class="hidden lg:flex items-center gap-4 text-xs font-semibold text-gray-500 border-r border-gray-200 pr-6">
                <div class="flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-[16px]">calendar_today</span>
                  {{ currentDate | date: 'MMM dd, yyyy' }}
                </div>
              </div>

              <div *ngIf="isAdminUser()">
                <button
                  type="button"
                  (click)="toggleNotifications()"
                  class="relative overflow-visible p-2 rounded-full hover:bg-gray-100 text-gray-500 hover:text-gray-900 transition-colors"
                  title="Notifications"
                >
                  <app-sidebar-icon icon="bell" customClass="w-5 h-5"></app-sidebar-icon>
                  @if (notificationCount() > 0) {
                    <span class="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white z-10">
                      {{ notificationCount() > 9 ? '9+' : notificationCount() }}
                    </span>
                  }
                </button>
              </div>

              <div class="flex items-center gap-3 cursor-pointer" (click)="goToProfile()">
                <div class="w-9 h-9 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-sm border border-primary-200">
                  {{ auth.currentUser()?.username?.[0]?.toUpperCase() }}
                </div>
              </div>
            </div>
          </header>
        </div>

        <main class="flex-1 w-full p-3 sm:p-5 md:p-8 overflow-y-auto overflow-x-hidden relative">
          <router-outlet></router-outlet>
        </main>
      </div>

      <!-- Notification Drawer -->
      @if (notificationsOpen()) {
        <div class="fixed inset-0 z-[60] flex justify-end" (click)="notificationsOpen.set(false)">
          <div class="absolute inset-0 bg-gray-900/40 backdrop-blur-sm"></div>
          <div class="relative w-full sm:w-[420px] max-w-xl h-full bg-white shadow-2xl flex flex-col" (click)="$event.stopPropagation()">
            <div class="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <span class="text-sm font-bold text-gray-900 uppercase tracking-wider">Notifications</span>
              <button type="button" (click)="notificationsOpen.set(false)" class="p-2 text-gray-500 hover:text-gray-900 rounded-full hover:bg-gray-100">
                <span class="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div class="flex-1 overflow-y-auto bg-gray-50/60">
              @if (!notifications().length) {
                <div class="flex flex-col items-center justify-center h-full text-gray-400 px-6">
                  <p class="text-sm font-medium text-gray-500">No notifications</p>
                </div>
              } @else {
                @for (n of notifications(); track n.id) {
                  <button
                    type="button"
                    (click)="openNotification(n)"
                    class="w-full text-left px-5 py-3.5 border-b border-gray-100 hover:bg-white transition-colors flex gap-3"
                    [class.bg-emerald-50/70]="!n.is_read"
                    [class.bg-white]="n.is_read"
                  >
                    <span class="text-lg leading-none mt-0.5 shrink-0">{{ presentNotification(n).icon }}</span>
                    <div class="min-w-0 flex-1">
                      <p class="text-sm font-bold text-gray-900">{{ presentNotification(n).title }}</p>
                      <p class="text-[13px] text-gray-600 leading-snug mt-0.5">{{ presentNotification(n).message }}</p>
                      <p class="text-[11px] text-gray-400 mt-1.5">{{ relativeTime(n.created_at) }}</p>
                    </div>
                  </button>
                }
              }
            </div>
            <a routerLink="/notifications" (click)="notificationsOpen.set(false)" class="block px-5 py-3.5 text-center text-sm font-bold text-emerald-700 bg-white hover:bg-emerald-50 border-t border-gray-100">
              View All Notifications
            </a>
          </div>
        </div>
      }

      <div *ngIf="sidebarOpen()" (click)="sidebarOpen.set(false)" class="sidebar-backdrop no-print fixed inset-0 z-40 bg-gray-900/40 md:hidden backdrop-blur-sm"></div>

      <style>
        .custom-scrollbar::-webkit-scrollbar { display: none; }
        .custom-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        @media (min-width: 768px) {
          aside.sidebar-collapsed .sidebar-label,
          aside.sidebar-collapsed .sidebar-section-title,
          aside.sidebar-collapsed .sidebar-brand-text,
          aside.sidebar-collapsed .sidebar-user-meta,
          aside.sidebar-collapsed .sidebar-signout-label,
          aside.sidebar-collapsed .sidebar-group-chevron,
          aside.sidebar-collapsed .sidebar-children { display: none; }
          aside.sidebar-collapsed .sidebar-logo,
          aside.sidebar-collapsed .sidebar-nav-item,
          aside.sidebar-collapsed .sidebar-signout { justify-content: center; padding-left: 0.5rem; padding-right: 0.5rem; gap: 0; }
          aside.sidebar-collapsed .sidebar-profile { justify-content: center; padding: 0.5rem; }
          aside.sidebar-collapsed nav { padding-left: 0.5rem; padding-right: 0.5rem; }
        }
      </style>
      <app-pdf-viewer-modal></app-pdf-viewer-modal>
    </div>
  `,
})
export class LayoutComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  private readonly pageTitleService = inject(PageTitleService);
  private readonly router = inject(Router);
  readonly adminNotificationService = inject(AdminNotificationService);
  private routerSub?: Subscription;

  currentDate = new Date();
  notificationsOpen = signal(false);

  adminNotificationCount = this.adminNotificationService.unreadCount;
  adminNotifications = this.adminNotificationService.notifications;

  notificationCount = computed(() => {
    if (!this.isAdminUser()) return 0;
    const unreadFromList = this.adminNotifications().filter((n) => !n.is_read).length;
    return Math.max(this.adminNotificationCount(), unreadFromList);
  });
  notifications = computed(() => (this.isAdminUser() ? this.adminNotifications() : []));

  sidebarOpen = signal<boolean>(false);
  sidebarCollapsed = signal<boolean>(false);
  expandedGroups = signal<Set<string>>(new Set());
  private readonly sidebarCollapsedKey = 'cncvmc.sidebarCollapsed';

  globalSearchQuery = '';
  isSearchDropdownOpen = false;
  isSearchLoading = false;
  globalSearchResults: GlobalSearchResult[] = [];
  private searchSubject = new Subject<string>();
  private globalSearchService = inject(GlobalSearchService);

  menuSections = computed(() => {
    this.auth.permissions();
    return this.buildMenuSections();
  });

  isDashboardView(): boolean {
    return this.router.url === '/' || this.router.url === '/dashboard';
  }

  isAdminUser(): boolean {
    return isAdminRole(this.auth.currentUser());
  }

  getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.relative.w-full.max-w-sm')) {
      this.isSearchDropdownOpen = false;
    }
  }

  ngOnInit() {
    this.restoreSidebarCollapsed();
    this.autoExpandActiveGroup(this.router.url);
    this.routerSub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.autoExpandActiveGroup(event.urlAfterRedirects);
        this.closeMobileSidebar();
        this.notificationsOpen.set(false);
        this.isSearchDropdownOpen = false;
      });

    this.searchSubject.pipe(debounceTime(300), distinctUntilChanged()).subscribe((query) => {
      if (query.trim().length < 2) {
        this.globalSearchResults = [];
        this.isSearchLoading = false;
        return;
      }
      this.isSearchLoading = true;
      this.globalSearchService.search(query).subscribe({
        next: (res) => {
          this.globalSearchResults = res.results || [];
          this.isSearchLoading = false;
        },
        error: () => {
          this.globalSearchResults = [];
          this.isSearchLoading = false;
        },
      });
    });

    if (this.isAdminUser()) {
      this.adminNotificationService.startPolling();
    }
  }

  onGlobalSearchChange(query: string) {
    this.searchSubject.next(query);
    this.isSearchDropdownOpen = query.trim().length >= 2;
  }

  onSearchFocus() {
    if (this.globalSearchQuery.trim().length >= 2) this.isSearchDropdownOpen = true;
  }

  onSearchResultClick(result: GlobalSearchResult) {
    this.router.navigateByUrl(result.route);
    this.isSearchDropdownOpen = false;
  }

  toggleNotifications(): void {
    const opening = !this.notificationsOpen();
    this.notificationsOpen.set(opening);
    if (opening && this.isAdminUser()) this.adminNotificationService.markAllAsRead();
  }

  presentNotification(notification: AdminNotification) {
    return presentAlertNotification(notification);
  }

  relativeTime(value?: string | null): string {
    return relativeTimeLabel(value);
  }

  openNotification(notification: AdminNotification): void {
    this.notificationsOpen.set(false);
    if (!notification.is_read) this.adminNotificationService.markAsRead(notification.id);
    if ((notification.link_type === 'route_card' || notification.link_type === 'job_card') && notification.link_id) {
      this.router.navigate(['/route-cards', notification.link_id]);
      return;
    }
    if (notification.link_type === 'customer' && notification.link_id) {
      this.router.navigate(['/customers', notification.link_id]);
      return;
    }
    if (notification.link_type === 'rm_stock') {
      this.router.navigate(['/rm-inventory']);
    }
  }

  getPageTitle(): string {
    const customTitle = this.pageTitleService.title();
    if (customTitle) return customTitle;
    const url = this.router.url;
    if (url.startsWith('/profile')) return 'My Profile';
    if (url.startsWith('/notifications')) return 'Notifications';
    if (url.startsWith('/job-cards')) return 'Job Cards';
    for (const section of this.menuSections()) {
      for (const item of section.items) {
        if (item.path && url.startsWith(item.path)) return item.label;
        if (item.children) {
          for (const child of item.children) {
            if (child.path && url.startsWith(child.path)) return child.label;
          }
        }
      }
    }
    return 'CNC & VMC ERP';
  }

  ngOnDestroy() {
    this.routerSub?.unsubscribe();
    this.adminNotificationService.stopPolling();
  }

  private procurementGroup(): MenuItem | null {
    const children: MenuItem[] = [
      { label: 'Vendor POs', path: '/purchase-orders', icon: 'doc', iconClass: '', permission: 'purchase_orders.view' },
      { label: 'Vendors', path: '/vendors', icon: 'vendor', iconClass: '', permission: 'vendors.view' },
      { label: 'Items', path: '/items', icon: 'package', iconClass: '', permission: 'items.view' },
      { label: 'Vendor Prices', path: '/vendor-item-prices', icon: 'profit', iconClass: '', permission: 'vendor_item_prices.view' },
      { label: 'Units', path: '/units', icon: 'unit', iconClass: '', permission: 'units.view' },
    ].filter((item) => this.canShowMenuItem(item));

    if (!children.length) return null;
    return { label: 'Procurement & Masters', icon: 'po', iconClass: '', children };
  }

  private buildMenuSections(): MenuSection[] {
    const user = this.auth.currentUser();
    const opConfig = getOperatorRouteConfig(user);

    // Dedicated Shop-Floor Operators get a focused, zero-clutter workbench sidebar
    if (isDedicatedOperatorRole(user) && opConfig) {
      const opItems: MenuItem[] = [
        { label: opConfig.label, path: opConfig.path, icon: 'wrench', iconClass: '', exact: true },
        { label: 'Job Cards', path: '/route-cards', icon: 'routecard', iconClass: '', permission: ROUTE_CARD_VIEW_PERMISSIONS },
      ];
      if (['HEAT_TREATMENT', 'RUSTING', 'COATING'].includes(opConfig.stage)) {
        opItems.push({ label: 'Process IN / OUT Stock', path: '/process-inout', icon: 'dispatch', iconClass: '' });
      }
      if (['RUSTING', 'CNC_QC', 'VMC_QC', 'COATING'].includes(opConfig.stage)) {
        opItems.push({ label: 'Scrap & Rejections', path: '/scrap-logs', icon: 'wrench', iconClass: '', permission: 'scrap_logs.view' });
      }
      if (opConfig.stage === 'DISPATCH_BILLING') {
        opItems.push({ label: 'GST Invoices', path: '/invoices', icon: 'invoice', iconClass: '', permission: 'invoice.view' });
      }
      return [{ title: 'Shop-Floor Workbench', items: opItems.filter((i) => this.canShowMenuItem(i)) }];
    }

    const mainItems: MenuItem[] = [
      { label: 'Dashboard', path: '/dashboard', icon: 'dashboard', iconClass: '', exact: true },
      { label: 'Quotations', path: '/inquiries', icon: 'quote', iconClass: '', permission: ['inquiries.view', 'quotation.view'] },
      { label: 'Customers', path: '/customers', icon: 'customers', iconClass: '', permission: 'customers.view' },
    ].filter((i) => this.canShowMenuItem(i));

    const prodItems: MenuItem[] = [
      { label: 'Job Cards (11-Stage)', path: '/route-cards', icon: 'routecard', iconClass: '', permission: ROUTE_CARD_VIEW_PERMISSIONS },
      ...(this.isAdminUser()
        ? [{ label: 'Final QC & Marking', path: '/final-inspection-marking', icon: 'roles', iconClass: '' }]
        : []),
      { label: 'Process IN / OUT Stock', path: '/process-inout', icon: 'dispatch', iconClass: '', permission: ROUTE_CARD_VIEW_PERMISSIONS },
      { label: 'Raw Material Stock', path: '/rm-inventory', icon: 'package', iconClass: '', permission: ['rm_inventory.view', 'route_cards.view'] },
      { label: 'Scrap & Rejections', path: '/scrap-logs', icon: 'wrench', iconClass: '', permission: ['scrap_logs.view', 'route_cards.view'] },
      { label: 'Machines (CNC / VMC)', path: '/machines', icon: 'machines', iconClass: '', permission: 'machines.view' },
      { label: 'Material Grades', path: '/materials', icon: 'folder', iconClass: '', permission: 'materials.view' },
    ].filter((i) => this.canShowMenuItem(i));

    if (this.isAdminUser()) {
      prodItems.push({
        label: 'Operator Workbenches',
        icon: 'wrench',
        iconClass: '',
        children: [
          { label: 'Heat Treatment (5-Proc)', path: '/operator/heat-treatment', icon: 'wrench', iconClass: '' },
          { label: 'Rusting + QC', path: '/operator/rusting', icon: 'wrench', iconClass: '' },
          { label: 'CNC + QC Gate', path: '/operator/cnc', icon: 'wrench', iconClass: '' },
          { label: 'VMC + QC Gate', path: '/operator/vmc', icon: 'wrench', iconClass: '' },
          { label: 'Coating + QC', path: '/operator/coating', icon: 'wrench', iconClass: '' },
          { label: 'Dispatch Queue', path: '/operator/dispatch', icon: 'dispatch', iconClass: '' },
        ],
      });
    }

    const procurementGroup = this.procurementGroup();
    if (procurementGroup) prodItems.push(procurementGroup);

    const billingItems: MenuItem[] = [
      { label: 'GST Invoices', path: '/invoices', icon: 'invoice', iconClass: '', permission: ['invoice.view', 'workflow.dispatch.manage'] },
      { label: 'Costing & Profit', path: '/profit-analysis', icon: 'profit', iconClass: '', permission: ['reports.view', 'invoice.view'] },
    ].filter((i) => this.canShowMenuItem(i));

    const adminItems: MenuItem[] = [
      { label: 'Users', path: '/users', icon: 'users', iconClass: '', permission: 'users.view' },
      { label: 'Roles', path: '/roles', icon: 'roles', iconClass: '', permission: 'roles.view' },
      { label: 'Permissions', path: '/permissions', icon: 'permissions', iconClass: '', permission: 'permissions.view' },
      { label: 'Email Settings', path: '/email-settings', icon: 'quote', iconClass: '', permission: 'email.settings.manage' },
      { label: 'Email History', path: '/email-history', icon: 'doc', iconClass: '', permission: 'email.history.view' },
    ].filter((i) => this.canShowMenuItem(i));

    const sections: MenuSection[] = [];
    if (mainItems.length) sections.push({ title: 'Sales & Intake', items: mainItems });
    if (prodItems.length) sections.push({ title: 'Manufacturing Floor', items: prodItems });
    if (billingItems.length) sections.push({ title: 'Billing & Finance', items: billingItems });
    if (adminItems.length) sections.push({ title: 'Administration', items: adminItems });
    return sections;
  }

  private canShowMenuItem(item: MenuItem): boolean {
    if (!item.permission) return this.auth.permissions().length > 0;
    const codes = Array.isArray(item.permission) ? item.permission : [item.permission];
    return codes.some((code) => this.auth.hasPermission(code));
  }

  toggleGroup(label: string) {
    if (this.sidebarCollapsed() && this.isDesktop()) {
      this.setSidebarCollapsed(false);
      const opened = new Set(this.expandedGroups());
      opened.add(label);
      this.expandedGroups.set(opened);
      return;
    }
    const next = new Set(this.expandedGroups());
    if (next.has(label)) next.delete(label);
    else next.add(label);
    this.expandedGroups.set(next);
  }

  isGroupExpanded(label: string): boolean {
    return this.expandedGroups().has(label);
  }

  isGroupActive(item: MenuItem): boolean {
    return item.children?.some((child) => child.path && this.router.url.startsWith(child.path)) ?? false;
  }

  private autoExpandActiveGroup(url: string) {
    for (const section of this.menuSections()) {
      for (const item of section.items) {
        if (item.children?.some((child) => child.path && url.startsWith(child.path))) {
          const next = new Set(this.expandedGroups());
          next.add(item.label);
          this.expandedGroups.set(next);
          return;
        }
      }
    }
  }

  closeMobileSidebar() {
    this.sidebarOpen.set(false);
  }

  readonly isDesktop = signal<boolean>(typeof window !== 'undefined' ? window.innerWidth >= 768 : true);

  @HostListener('window:resize')
  onWindowResize(): void {
    const desktop = typeof window !== 'undefined' ? window.innerWidth >= 768 : true;
    if (this.isDesktop() !== desktop) {
      this.isDesktop.set(desktop);
    }
  }

  readonly sidebarToggleIcon = computed<string>(() => {
    if (!this.isDesktop()) return 'menu';
    return this.sidebarCollapsed() ? 'panel-left-open' : 'panel-left-close';
  });

  readonly sidebarToggleTitle = computed<string>(() => {
    if (!this.isDesktop()) return this.sidebarOpen() ? 'Close menu' : 'Open menu';
    return this.sidebarCollapsed() ? 'Expand menu' : 'Collapse menu';
  });

  toggleSidebar() {
    if (this.isDesktop()) this.toggleDesktopSidebar();
    else this.sidebarOpen.update((open) => !open);
  }

  toggleDesktopSidebar() {
    this.setSidebarCollapsed(!this.sidebarCollapsed());
  }

  private restoreSidebarCollapsed() {
    try {
      this.sidebarCollapsed.set(localStorage.getItem(this.sidebarCollapsedKey) === '1');
    } catch {
      this.sidebarCollapsed.set(false);
    }
  }

  private setSidebarCollapsed(collapsed: boolean) {
    this.sidebarCollapsed.set(collapsed);
    try {
      localStorage.setItem(this.sidebarCollapsedKey, collapsed ? '1' : '0');
    } catch {
      // ignore
    }
  }

  logout() {
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: () => this.router.navigate(['/login']),
    });
  }

  goToProfile(): void {
    this.router.navigate(['/profile']);
    this.closeMobileSidebar();
  }
}
