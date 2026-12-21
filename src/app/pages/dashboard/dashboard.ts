import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-5">
      <!-- Top Analytics Header -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            <span class="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-sm font-black shadow-sm">
              📊
            </span>
            <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">CNC &amp; VMC Production Analytics</h1>
          </div>
          <p class="text-xs sm:text-sm text-slate-500 mt-1">
            Real-time production insights, 11-stage flow, machine utilization &amp; financial overview
          </p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <a
            routerLink="/final-inspection-marking"
            class="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-bold hover:bg-indigo-700 shadow-sm"
          >
            Final QC &amp; Marking
            @if (data(); as d) {
              <span class="ml-1.5 px-1.5 py-0.5 rounded-full bg-white/20 text-[11px] font-black">
                {{ (d.kpis.final_inspection_queue || 0) + (d.kpis.marking_queue || 0) }}
              </span>
            }
          </a>
          <a
            routerLink="/inquiries"
            class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm font-bold hover:bg-slate-50"
          >
            + New Quotation
          </a>
          <a
            routerLink="/route-cards"
            class="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold hover:bg-emerald-700 shadow-sm"
          >
            Open Job Cards
          </a>
        </div>
      </div>

      @if (loading()) {
        <div class="p-12 text-center text-slate-500 bg-white rounded-2xl border border-slate-200">
          Loading production analytics...
        </div>
      } @else if (data(); as d) {
        @let metrics = computeAnalytics(d);

        <!-- 6 Analytics KPI Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div class="bg-blue-50/70 rounded-2xl border border-blue-200/80 p-4 shadow-xs flex items-start gap-3">
            <div class="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center text-lg shrink-0">📋</div>
            <div class="min-w-0">
              <p class="text-[11px] font-bold text-slate-500 truncate">Total Job Cards</p>
              <p class="text-2xl font-black text-slate-900 leading-tight">{{ d.kpis.total_route_cards || 0 }}</p>
              <p class="text-[11px] font-bold text-blue-700 mt-0.5">Active: {{ d.kpis.active_jobs || 0 }}</p>
            </div>
          </div>

          <div class="bg-emerald-50/70 rounded-2xl border border-emerald-200/80 p-4 shadow-xs flex items-start gap-3">
            <div class="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-lg shrink-0">✓</div>
            <div class="min-w-0">
              <p class="text-[11px] font-bold text-slate-500 truncate">Completed</p>
              <p class="text-2xl font-black text-emerald-800 leading-tight">{{ d.kpis.completed_jobs || 0 }}</p>
              <p class="text-[11px] font-bold text-emerald-700 mt-0.5">{{ metrics.completionPct }}% rate</p>
            </div>
          </div>

          <div class="bg-amber-50/70 rounded-2xl border border-amber-200/80 p-4 shadow-xs flex items-start gap-3">
            <div class="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center text-lg shrink-0">⏳</div>
            <div class="min-w-0">
              <p class="text-[11px] font-bold text-slate-500 truncate">In Rework</p>
              <p class="text-2xl font-black text-amber-800 leading-tight">{{ d.kpis.rework_jobs || 0 }}</p>
              <p class="text-[11px] font-bold text-amber-700 mt-0.5">On Hold: {{ d.kpis.hold_jobs || 0 }}</p>
            </div>
          </div>

          <div class="bg-rose-50/70 rounded-2xl border border-rose-200/80 p-4 shadow-xs flex items-start gap-3">
            <div class="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center text-lg shrink-0">✕</div>
            <div class="min-w-0">
              <p class="text-[11px] font-bold text-slate-500 truncate">Scrap / Rejected</p>
              <p class="text-2xl font-black text-rose-800 leading-tight">{{ d.kpis.scrap_events_count || 0 }}</p>
              <p class="text-[11px] font-bold text-rose-700 mt-0.5">Scrapped JCs: {{ d.kpis.scrapped_jobs || 0 }}</p>
            </div>
          </div>

          <div class="bg-violet-50/70 rounded-2xl border border-violet-200/80 p-4 shadow-xs flex items-start gap-3">
            <div class="w-10 h-10 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center text-lg shrink-0">📦</div>
            <div class="min-w-0">
              <p class="text-[11px] font-bold text-slate-500 truncate">Low R.M. Stock</p>
              <p class="text-2xl font-black leading-tight" [class.text-rose-700]="d.kpis.low_rm_stock_count > 0" [class.text-slate-900]="d.kpis.low_rm_stock_count === 0">
                {{ d.kpis.low_rm_stock_count || 0 }}
              </p>
              <p class="text-[11px] font-bold text-violet-700 mt-0.5">Quotes: {{ d.kpis.open_quotations || 0 }}</p>
            </div>
          </div>

          <div class="bg-sky-50/70 rounded-2xl border border-sky-200/80 p-4 shadow-xs flex items-start gap-3">
            <div class="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center text-lg shrink-0">⚙</div>
            <div class="min-w-0">
              <p class="text-[11px] font-bold text-slate-500 truncate">Active Machines</p>
              <p class="text-2xl font-black text-slate-900 leading-tight">{{ d.machines.active }} / {{ d.machines.total }}</p>
              <p class="text-[11px] font-bold text-sky-700 mt-0.5">{{ metrics.machinePct }}% Utilization</p>
            </div>
          </div>
        </div>

        <!-- Middle Analytics Row: Status Donut + Stage-wise Flow Bars + Financial Overview -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <!-- Job Card Status Distribution (Donut) -->
          <div class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
            <div class="flex items-center justify-between mb-3">
              <h2 class="text-sm font-extrabold text-slate-900">Job Card Status Distribution</h2>
              <span class="text-[11px] font-bold text-slate-400">Live</span>
            </div>
            <div class="flex items-center justify-center gap-5 my-2">
              <div class="relative w-36 h-36 shrink-0">
                <svg viewBox="0 0 120 120" class="w-full h-full -rotate-90">
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#e2e8f0" stroke-width="18" />
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#10b981"
                    stroke-width="18"
                    [attr.stroke-dasharray]="metrics.donutCompleted + ' 289'"
                    stroke-dashoffset="0"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#ef4444"
                    stroke-width="18"
                    [attr.stroke-dasharray]="metrics.donutScrap + ' 289'"
                    [attr.stroke-dashoffset]="-metrics.donutCompleted"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#3b82f6"
                    stroke-width="18"
                    [attr.stroke-dasharray]="metrics.donutActive + ' 289'"
                    [attr.stroke-dashoffset]="-(metrics.donutCompleted + metrics.donutScrap)"
                  />
                </svg>
                <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span class="text-2xl font-black text-slate-900 leading-none">{{ d.kpis.total_route_cards || 0 }}</span>
                  <span class="text-[10px] font-bold text-slate-500 mt-0.5">Job Cards</span>
                </div>
              </div>
              <div class="space-y-2 text-xs">
                <div class="flex items-center gap-2">
                  <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
                  <span class="text-slate-700 font-semibold">Completed ({{ d.kpis.completed_jobs || 0 }})</span>
                </div>
                <div class="flex items-center gap-2">
                  <span class="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0"></span>
                  <span class="text-slate-700 font-semibold">Scrap / Rej ({{ d.kpis.scrap_events_count || 0 }})</span>
                </div>
                <div class="flex items-center gap-2">
                  <span class="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0"></span>
                  <span class="text-slate-700 font-semibold">Active / Open ({{ d.kpis.active_jobs || 0 }})</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Stage-wise Job Card Flow (Horizontal Bars) -->
          <div class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div class="flex items-center justify-between mb-3">
              <h2 class="text-sm font-extrabold text-slate-900">Stage-wise Job Card Flow</h2>
              <span class="text-[11px] font-bold text-slate-400">Click to filter</span>
            </div>
            <div class="space-y-1.5">
              @for (stage of d.stage_pipeline; track stage.key) {
                <a
                  [routerLink]="['/route-cards']"
                  [queryParams]="{ stage: stage.key }"
                  class="grid grid-cols-12 items-center gap-2 text-[11px] group hover:bg-slate-50 rounded px-1 py-0.5"
                >
                  <span class="col-span-4 font-semibold text-slate-600 group-hover:text-indigo-700 truncate">
                    {{ stage.shortLabel }}
                  </span>
                  <div class="col-span-7 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      class="h-full rounded-full transition-all"
                      [ngClass]="stage.key === 'COMPLETED' ? 'bg-emerald-500' : 'bg-blue-500'"
                      [style.width.%]="metrics.maxStageCount > 0 ? (stage.count / metrics.maxStageCount) * 100 : 0"
                    ></div>
                  </div>
                  <span class="col-span-1 text-right font-extrabold text-slate-800">{{ stage.count }}</span>
                </a>
              }
            </div>
          </div>

          <!-- Financial & Costing Analytics -->
          <div class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4">
            <div>
              <h2 class="text-sm font-extrabold text-slate-900 mb-2.5">Revenue &amp; Receivables</h2>
              <div class="space-y-1.5 text-xs">
                <div class="flex justify-between">
                  <span class="text-slate-500">Total Invoiced</span>
                  <span class="font-extrabold text-slate-900">₹{{ (d.financials?.total_invoiced || 0) | number: '1.0-2' }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-500">Total Collected</span>
                  <span class="font-extrabold text-emerald-700">₹{{ (d.financials?.total_collected || 0) | number: '1.0-2' }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-500">Pending Receivables</span>
                  <span class="font-extrabold text-amber-700">₹{{ (d.financials?.pending_receivables || 0) | number: '1.0-2' }}</span>
                </div>
              </div>
            </div>
            <div class="pt-3 border-t border-slate-100">
              <h2 class="text-sm font-extrabold text-slate-900 mb-2.5">Actual vs. Estimated Costing</h2>
              <div class="space-y-1.5 text-xs">
                <div class="flex justify-between">
                  <span class="text-slate-500">Estimated Cost</span>
                  <span class="font-extrabold text-slate-900">₹{{ (d.costing?.estimated_cost_total || 0) | number: '1.0-2' }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-500">Actual Cost</span>
                  <span class="font-extrabold text-slate-900">₹{{ (d.costing?.actual_cost_total || 0) | number: '1.0-2' }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-500">Variance</span>
                  <span
                    class="font-extrabold"
                    [class.text-emerald-700]="(d.costing?.variance || 0) <= 0"
                    [class.text-rose-700]="(d.costing?.variance || 0) > 0"
                  >
                    ₹{{ (d.costing?.variance || 0) | number: '1.0-2' }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Lower Analytics Row: Machine Utilization Gauge + Stage-wise Throughput + Key Insights -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <!-- Machine Utilization Gauge -->
          <div class="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col items-center justify-between">
            <h2 class="text-sm font-extrabold text-slate-900 self-start">Machine Utilization</h2>
            <div class="relative w-44 h-24 mt-2">
              <svg viewBox="0 0 180 100" class="w-full h-full">
                <path d="M 20 90 A 70 70 0 0 1 160 90" fill="none" stroke="#e2e8f0" stroke-width="18" stroke-linecap="round" />
                <path
                  d="M 20 90 A 70 70 0 0 1 160 90"
                  fill="none"
                  stroke="#10b981"
                  stroke-width="18"
                  stroke-linecap="round"
                  [attr.stroke-dasharray]="(metrics.machinePct * 2.2) + ' 220'"
                />
              </svg>
              <div class="absolute inset-x-0 bottom-0 text-center">
                <p class="text-2xl font-black text-slate-900 leading-none">{{ metrics.machinePct }}%</p>
                <p class="text-[11px] font-bold text-slate-500 mt-0.5">Utilization</p>
              </div>
            </div>
            <p class="text-xs font-extrabold text-slate-700 mt-2">
              {{ d.machines.active }} / {{ d.machines.total }} Machines Active
            </p>
          </div>

          <!-- Stage-wise Throughput (Vertical Bar Chart) -->
          <div class="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
            <div class="flex items-center justify-between mb-3">
              <h2 class="text-sm font-extrabold text-slate-900">Stage-wise Throughput</h2>
              <span class="text-[11px] font-bold text-slate-400">Job Cards per Stage</span>
            </div>
            <div class="grid grid-cols-11 gap-1.5 items-end h-32 pt-4">
              @for (stage of d.stage_pipeline; track stage.key) {
                <a
                  [routerLink]="['/route-cards']"
                  [queryParams]="{ stage: stage.key }"
                  class="flex flex-col items-center justify-end h-full group"
                  [title]="stage.shortLabel + ': ' + stage.count"
                >
                  <span class="text-[10px] font-extrabold text-slate-700 mb-1">{{ stage.count }}</span>
                  <div
                    class="w-full max-w-[22px] rounded-t-md transition-all group-hover:opacity-80"
                    [ngClass]="stage.key === 'COMPLETED' ? 'bg-emerald-500' : 'bg-indigo-500'"
                    [style.height.%]="metrics.maxStageCount > 0 ? Math.max(8, (stage.count / metrics.maxStageCount) * 100) : 8"
                  ></div>
                  <span class="text-[9px] font-bold text-slate-500 mt-1.5 truncate w-full text-center">
                    {{ stage.shortLabel.split(' ')[0] }}
                  </span>
                </a>
              }
            </div>
          </div>

          <!-- Key Insights -->
          <div class="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2.5">
            <h2 class="text-sm font-extrabold text-slate-900">Key Insights</h2>
            <div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
              ✓ Completion rate: {{ metrics.completionPct }}% ({{ d.kpis.completed_jobs }}/{{ d.kpis.total_route_cards }})
            </div>
            <div class="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-bold text-blue-800">
              ⚙ {{ d.machines.active }}/{{ d.machines.total }} machines active ({{ metrics.machinePct }}%)
            </div>
            @if ((d.kpis.scrap_events_count || 0) > 0) {
              <div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
                ⚠ Scrap events: {{ d.kpis.scrap_events_count }} (needs attention)
              </div>
            } @else {
              <div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                ✓ Zero scrap events recorded
              </div>
            }
            @if ((d.kpis.low_rm_stock_count || 0) > 0) {
              <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
                📦 {{ d.kpis.low_rm_stock_count }} RM lot(s) below min stock
              </div>
            }
          </div>
        </div>

        <!-- Bottom Manufacturing Analytics Flow (11 Stages) -->
        <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div class="flex items-center justify-between mb-3">
            <h2 class="text-sm font-extrabold text-slate-900">Manufacturing Analytics Flow (11-Stage Pipeline)</h2>
            <span class="text-xs font-semibold text-slate-400">Click any stage to filter Job Cards</span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-11 gap-2">
            @for (stage of d.stage_pipeline; track stage.key) {
              <a
                [routerLink]="['/route-cards']"
                [queryParams]="{ stage: stage.key }"
                class="p-2.5 rounded-xl border text-center transition-all hover:shadow-sm"
                [ngClass]="
                  stage.key === 'COMPLETED'
                    ? 'bg-emerald-50 border-emerald-200 hover:border-emerald-400'
                    : stage.count > 0
                      ? 'bg-indigo-50/70 border-indigo-200 hover:border-indigo-400'
                      : 'bg-slate-50/60 border-slate-200 hover:border-slate-300'
                "
              >
                <p class="text-[10px] font-bold text-slate-500">#{{ stage.order }}</p>
                <p class="text-[11px] font-extrabold text-slate-800 truncate mt-0.5">{{ stage.shortLabel }}</p>
                <p class="text-lg font-black text-slate-900 mt-0.5">({{ stage.count }})</p>
              </a>
            }
          </div>
        </div>

        <!-- Recent Job Cards -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 class="text-sm font-extrabold text-slate-900">Recent Job Cards</h2>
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
  protected readonly Math = Math;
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

  computeAnalytics(d: any) {
    const total = Math.max(1, Number(d?.kpis?.total_route_cards || 0));
    const completed = Number(d?.kpis?.completed_jobs || 0);
    const scrap = Number(d?.kpis?.scrap_events_count || 0);
    const active = Number(d?.kpis?.active_jobs || 0);
    const sum = Math.max(1, completed + scrap + active);
    const circ = 289; // 2 * PI * 46

    const completionPct = Math.round((completed / total) * 100);
    const mTotal = Math.max(1, Number(d?.machines?.total || 0));
    const mActive = Number(d?.machines?.active || 0);
    const machinePct = Math.round((mActive / mTotal) * 100);

    const stages: any[] = Array.isArray(d?.stage_pipeline) ? d.stage_pipeline : [];
    const maxStageCount = stages.reduce((m, s) => Math.max(m, Number(s.count || 0)), 0);

    return {
      completionPct,
      machinePct,
      maxStageCount,
      donutCompleted: Math.round((completed / sum) * circ),
      donutScrap: Math.round((scrap / sum) * circ),
      donutActive: Math.round((active / sum) * circ),
    };
  }
}
