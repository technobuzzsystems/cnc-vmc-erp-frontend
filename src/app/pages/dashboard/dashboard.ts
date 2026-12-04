import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-6">
      <!-- Top Header -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">CNC &amp; VMC Live Production Dashboard</h1>
          <p class="text-sm text-slate-500 mt-1">Real-time 11-stage route card tracking, quality gates, RM stock &amp; profitability</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <a routerLink="/final-inspection-marking" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-sm">
            Final QC &amp; Marking
            @if (data(); as d) {
              <span class="ml-1.5 px-1.5 py-0.5 rounded-full bg-white/20 text-[11px] font-black">
                {{ (d.kpis.final_inspection_queue || 0) + (d.kpis.marking_queue || 0) }}
              </span>
            }
          </a>
          <a routerLink="/inquiries" class="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50">
            + New Quotation
          </a>
          <a routerLink="/route-cards" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-sm">
            Open Job Cards
          </a>
        </div>
      </div>

      @if (loading()) {
        <div class="p-12 text-center text-slate-500 bg-white rounded-2xl border border-slate-200">Loading live metrics...</div>
      } @else if (data(); as d) {
        <!-- Primary KPIs -->
        <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <p class="text-xs font-bold uppercase text-slate-400">Active Job Cards</p>
            <p class="text-2xl font-black text-slate-900 mt-1">{{ d.kpis.active_jobs }}</p>
            <p class="text-xs text-slate-500 mt-0.5">Total: {{ d.kpis.total_route_cards }}</p>
          </div>
          <div class="bg-white rounded-2xl border border-amber-200 p-4 shadow-sm">
            <p class="text-xs font-bold uppercase text-amber-600">In Rework</p>
            <p class="text-2xl font-black text-amber-700 mt-1">{{ d.kpis.rework_jobs }}</p>
            <p class="text-xs text-slate-500 mt-0.5">On Hold: {{ d.kpis.hold_jobs }}</p>
          </div>
          <div class="bg-white rounded-2xl border border-rose-200 p-4 shadow-sm">
            <p class="text-xs font-bold uppercase text-rose-600">Scrap / Rejected</p>
            <p class="text-2xl font-black text-rose-700 mt-1">{{ d.kpis.scrap_events_count }}</p>
            <p class="text-xs text-slate-500 mt-0.5">Scrapped JCs: {{ d.kpis.scrapped_jobs }}</p>
          </div>
          <div class="bg-white rounded-2xl border border-emerald-200 p-4 shadow-sm">
            <p class="text-xs font-bold uppercase text-emerald-600">Completed</p>
            <p class="text-2xl font-black text-emerald-700 mt-1">{{ d.kpis.completed_jobs }}</p>
            <p class="text-xs text-slate-500 mt-0.5">Overdue: {{ d.kpis.overdue_jobs }}</p>
          </div>
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <p class="text-xs font-bold uppercase text-slate-400">Open Quotes</p>
            <p class="text-2xl font-black text-indigo-700 mt-1">{{ d.kpis.open_quotations }}</p>
            <p class="text-xs text-slate-500 mt-0.5">Customers: {{ d.kpis.total_customers }}</p>
          </div>
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <p class="text-xs font-bold uppercase text-slate-400">Low R.M. Stock</p>
            <p class="text-2xl font-black" [class.text-rose-600]="d.kpis.low_rm_stock_count > 0" [class.text-slate-900]="d.kpis.low_rm_stock_count === 0">
              {{ d.kpis.low_rm_stock_count }}
            </p>
            <p class="text-xs text-slate-500 mt-0.5">Active Machines: {{ d.machines.active }}/{{ d.machines.total }}</p>
          </div>
        </div>

        <!-- Live 11-Stage Pipeline -->
        <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-bold text-slate-900">Live 11-Stage Manufacturing Pipeline</h2>
            <span class="text-xs font-semibold text-slate-400">Click any stage to filter Job Cards</span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            @for (stage of d.stage_pipeline; track stage.key) {
              <a
                [routerLink]="['/route-cards']"
                [queryParams]="{ stage: stage.key }"
                class="group p-3.5 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition-all flex flex-col justify-between"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[11px] font-bold text-slate-400">#{{ stage.order }}</span>
                  @if (stage.hasQcGate) {
                    <span class="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[9px] font-bold uppercase">QC Gate</span>
                  }
                </div>
                <p class="text-xs font-bold text-slate-700 group-hover:text-emerald-800 mt-1.5">{{ stage.shortLabel }}</p>
                <p class="text-2xl font-black text-slate-900 mt-1">{{ stage.count }}</p>
              </a>
            }
          </div>
        </div>

        <!-- LIVE HEAT TREATMENT 5-PROCESS TRACKER (Admin Visibility of Process + Qty) -->
        <div class="bg-white rounded-2xl border-2 border-amber-200 p-5 shadow-sm space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-base font-extrabold text-slate-900">Live Heat Treatment — 5-Process Status &amp; Qty Tracker</h2>
              <p class="text-xs text-slate-500">Live updates from Heat Treatment Operator showing exactly which of the 5 processes each product is currently in &amp; Qty</p>
            </div>
            <a routerLink="/operator/heat-treatment" class="text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-xl">
              Open HT Workbench →
            </a>
          </div>

          @if (!d.heat_treatment_live?.length) {
            <p class="text-xs text-slate-500 bg-slate-50 rounded-xl p-4 text-center">
              No active products are currently inside Heat Treatment.
            </p>
          } @else {
            <div class="space-y-3">
              @for (ht of d.heat_treatment_live; track ht.route_card_id) {
                <div class="p-4 rounded-xl border border-amber-200 bg-amber-50/30 space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <a [routerLink]="['/route-cards', ht.route_card_id]" class="font-mono text-sm font-black text-amber-900 hover:underline">
                        {{ ht.route_card_no }}
                      </a>
                      <span class="mx-1.5 text-slate-300">|</span>
                      <span class="text-sm font-bold text-slate-900">{{ ht.part_name }}</span>
                      <span class="ml-2 text-xs text-slate-500">({{ ht.customer_name }})</span>
                    </div>
                    <div class="flex items-center gap-2 text-xs">
                      <span class="px-2.5 py-1 rounded-full bg-white border border-amber-300 text-amber-900 font-bold">
                        {{ ht.party_name }} ({{ ht.mode }})
                      </span>
                      @if (ht.active_step) {
                        <span
                          class="px-2.5 py-1 rounded-full font-extrabold text-white"
                          [ngClass]="ht.active_step.status === 'IN_PROGRESS' ? 'bg-amber-600' : 'bg-slate-700'"
                        >
                          {{ ht.active_step.status === 'IN_PROGRESS' ? '● IN PROCESS:' : 'Next:' }}
                          #{{ ht.active_step.step_order }} {{ ht.active_step.process_name }} — {{ ht.active_step.qty }} Pcs
                        </span>
                      }
                    </div>
                  </div>

                  <!-- 5 Sub-Processes Visual Strip -->
                  <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    @for (st of ht.steps; track st.step_order) {
                      <div
                        class="p-2.5 rounded-xl border text-xs"
                        [ngClass]="
                          st.status === 'IN_PROGRESS'
                            ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                            : st.status === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                            : st.status === 'SKIPPED'
                            ? 'bg-slate-100 text-slate-400 border-slate-200'
                            : 'bg-white text-slate-700 border-slate-200'
                        "
                      >
                        <div class="flex items-center justify-between gap-1">
                          <span class="font-extrabold">#{{ st.step_order }} {{ st.process_name }}</span>
                        </div>
                        <div class="mt-1 flex items-center justify-between text-[11px]">
                          <span class="font-bold">{{ st.qty }} Pcs</span>
                          <span class="uppercase font-extrabold text-[10px]">
                            {{ st.status === 'IN_PROGRESS' ? 'IN PROCESS' : st.status }}
                          </span>
                        </div>
                        @if (st.temperature_c || st.actual_hardness) {
                          <div class="mt-0.5 text-[10px] opacity-90 truncate">
                            {{ st.temperature_c ? (st.temperature_c + '°C') : '' }} {{ st.actual_hardness || '' }}
                          </div>
                        }
                      </div>
                    }
                  </div>
                </div>
              }
            </div>
          }
        </div>

        <!-- Financials & Costing Row -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 class="text-sm font-bold text-slate-700 mb-3">Revenue &amp; Receivables</h3>
            <div class="space-y-2.5 text-sm">
              <div class="flex justify-between"><span class="text-slate-500">Total Invoiced</span><span class="font-bold text-slate-900">₹{{ d.financials.total_invoiced | number: '1.0-2' }}</span></div>
              <div class="flex justify-between"><span class="text-slate-500">Total Collected</span><span class="font-bold text-emerald-700">₹{{ d.financials.total_collected | number: '1.0-2' }}</span></div>
              <div class="flex justify-between border-t border-slate-100 pt-2"><span class="text-slate-500">Pending Receivables</span><span class="font-bold text-amber-700">₹{{ d.financials.pending_receivables | number: '1.0-2' }}</span></div>
            </div>
          </div>

          <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 class="text-sm font-bold text-slate-700 mb-3">Actual vs. Estimated Costing</h3>
            <div class="space-y-2.5 text-sm">
              <div class="flex justify-between"><span class="text-slate-500">Estimated Cost</span><span class="font-bold text-slate-900">₹{{ d.financials.total_estimated_cost | number: '1.0-2' }}</span></div>
              <div class="flex justify-between"><span class="text-slate-500">Actual Cost</span><span class="font-bold text-slate-900">₹{{ d.financials.total_actual_cost | number: '1.0-2' }}</span></div>
              <div class="flex justify-between border-t border-slate-100 pt-2">
                <span class="text-slate-500">Variance</span>
                <span class="font-bold" [class.text-rose-600]="d.financials.cost_variance > 0" [class.text-emerald-700]="d.financials.cost_variance <= 0">
                  {{ d.financials.cost_variance > 0 ? '+' : '' }}₹{{ d.financials.cost_variance | number: '1.0-2' }}
                </span>
              </div>
            </div>
          </div>

          <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div class="flex items-center justify-between mb-3">
              <h3 class="text-sm font-bold text-slate-700">Low R.M. Stock Alerts</h3>
              <a routerLink="/rm-inventory" class="text-xs font-semibold text-emerald-700 hover:underline">Manage RM</a>
            </div>
            @if (!d.low_stock_alerts?.length) {
              <p class="text-xs text-emerald-700 bg-emerald-50 rounded-lg p-3 font-medium">All raw material heat lots are above minimum stock levels.</p>
            } @else {
              <div class="space-y-2 max-h-36 overflow-y-auto">
                @for (item of d.low_stock_alerts; track item.id) {
                  <div class="flex items-center justify-between text-xs bg-rose-50/70 rounded-lg px-3 py-2">
                    <span class="font-semibold text-slate-800 truncate">{{ item.grade }} ({{ item.heat_number }})</span>
                    <span class="font-bold text-rose-700 shrink-0">{{ item.quantity_available }} {{ item.unit }}</span>
                  </div>
                }
              </div>
            }
          </div>
        </div>

        <!-- Recent Job Cards -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 class="text-base font-bold text-slate-900">Recent Job Cards</h2>
            <a routerLink="/route-cards" class="text-xs font-bold text-emerald-700 hover:underline">View All →</a>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th class="px-5 py-3">Job Card No</th>
                  <th class="px-5 py-3">Customer</th>
                  <th class="px-5 py-3">Part</th>
                  <th class="px-5 py-3">Stage</th>
                  <th class="px-5 py-3">Status</th>
                  <th class="px-5 py-3">Qty (Good/Ord)</th>
                  <th class="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (rc of d.recent_route_cards; track rc.id) {
                  <tr class="hover:bg-slate-50/70">
                    <td class="px-5 py-3 font-bold text-slate-900">
                      <a [routerLink]="['/job-cards', rc.id]" class="text-emerald-700 hover:underline">{{ rc.route_card_no }}</a>
                    </td>
                    <td class="px-5 py-3 text-slate-700">{{ rc.customer_name || '—' }}</td>
                    <td class="px-5 py-3 text-slate-700">
                      {{ rc.part_name }}
                      @if (rc.dispatch_operator_name) {
                        <span class="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">Dispatch: {{ rc.dispatch_operator_name }}</span>
                      }
                    </td>
                    <td class="px-5 py-3"><span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700">{{ rc.current_stage }}</span></td>
                    <td class="px-5 py-3"><span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">{{ rc.status }}</span></td>
                    <td class="px-5 py-3 font-semibold text-slate-700">{{ rc.good_qty }} / {{ rc.quantity }}</td>
                    <td class="px-5 py-3 text-right">
                      <a [routerLink]="['/route-cards', rc.id]" class="text-xs font-bold text-emerald-700 hover:underline">Open →</a>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="px-5 py-8 text-center text-slate-400">No route cards yet. Convert a quote or create a new route card to begin.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  loading = signal(true);
  data = signal<any>(null);

  ngOnInit(): void {
    this.api.get<any>('dashboard/admin', { all: '1' }).subscribe({
      next: (res) => {
        this.data.set(res);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
