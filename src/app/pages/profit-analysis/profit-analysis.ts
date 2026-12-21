import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-profit-analysis',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-6">
      <div>
        <h1 class="text-xl sm:text-2xl font-bold text-slate-900">Actual vs. Estimated Costing &amp; Profitability</h1>
        <p class="text-xs sm:text-sm text-slate-500 mt-1">Compare quoted estimates against actual RM, Heat Treat, machining hours, coating &amp; scrap costs per Route Card</p>
      </div>

      @if (report(); as r) {
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          <div class="bg-white rounded-2xl border border-slate-200 p-4">
            <p class="text-xs font-bold uppercase text-slate-400">Total Revenue</p>
            <p class="text-xl font-black text-slate-900 mt-1">₹{{ r.total_revenue | number: '1.0-2' }}</p>
          </div>
          <div class="bg-white rounded-2xl border border-slate-200 p-4">
            <p class="text-xs font-bold uppercase text-slate-400">Estimated Cost</p>
            <p class="text-xl font-black text-slate-900 mt-1">₹{{ r.total_estimated_cost | number: '1.0-2' }}</p>
          </div>
          <div class="bg-white rounded-2xl border border-slate-200 p-4">
            <p class="text-xs font-bold uppercase text-slate-400">Actual Cost</p>
            <p class="text-xl font-black text-slate-900 mt-1">₹{{ r.total_actual_cost | number: '1.0-2' }}</p>
          </div>
          <div class="bg-white rounded-2xl border border-rose-200 p-4">
            <p class="text-xs font-bold uppercase text-rose-500">Rework &amp; Scrap Cost</p>
            <p class="text-xl font-black text-rose-700 mt-1">₹{{ r.total_rework_scrap_cost | number: '1.0-2' }}</p>
          </div>
          <div class="bg-white rounded-2xl border border-emerald-200 p-4">
            <p class="text-xs font-bold uppercase text-emerald-600">Net Profit ({{ r.profit_margin_pct }}%)</p>
            <p class="text-xl font-black text-emerald-700 mt-1">₹{{ r.total_profit | number: '1.0-2' }}</p>
          </div>
        </div>

        <!-- Mobile Card List (< md) -->
        <div class="md:hidden space-y-3">
          @for (rc of r.route_cards; track rc.route_card_id) {
            <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2 text-xs">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <a [routerLink]="['/route-cards', rc.route_card_id]" class="text-indigo-700 font-extrabold text-sm hover:underline">{{ rc.route_card_no }}</a>
                  <p class="font-semibold text-slate-800 truncate">{{ rc.customer_name || '—' }}</p>
                  <p class="text-slate-500 truncate">{{ rc.part_name }}</p>
                </div>
                <span class="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold shrink-0">{{ rc.current_stage }}</span>
              </div>
              <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                <div><span class="text-slate-400">Revenue:</span> <strong>₹{{ rc.revenue | number: '1.0-2' }}</strong></div>
                <div><span class="text-slate-400">Est:</span> <strong>₹{{ rc.estimated_cost | number: '1.0-2' }}</strong></div>
                <div><span class="text-slate-400">Actual:</span> <strong>₹{{ rc.actual_cost | number: '1.0-2' }}</strong></div>
                <div><span class="text-slate-400">Scrap/RW:</span> <strong class="text-rose-600">₹{{ rc.rework_scrap_cost | number: '1.0-2' }}</strong></div>
              </div>
              <div class="flex justify-between items-center pt-1.5 border-t border-slate-100 font-bold" [class.text-emerald-700]="rc.profit >= 0" [class.text-rose-600]="rc.profit < 0">
                <span>Profit</span>
                <span>₹{{ rc.profit | number: '1.0-2' }} ({{ rc.margin_pct }}%)</span>
              </div>
            </div>
          } @empty {
            <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-400">No route cards to analyze yet.</div>
          }
        </div>

        <!-- Desktop Table (md+) -->
        <div class="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th class="px-4 py-3">Route Card</th>
                  <th class="px-4 py-3">Customer / Part</th>
                  <th class="px-4 py-3">Stage</th>
                  <th class="px-4 py-3 text-right">Revenue</th>
                  <th class="px-4 py-3 text-right">Est. Cost</th>
                  <th class="px-4 py-3 text-right">Actual Cost</th>
                  <th class="px-4 py-3 text-right">Scrap/RW</th>
                  <th class="px-4 py-3 text-right">Profit (Margin)</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (rc of r.route_cards; track rc.route_card_id) {
                  <tr class="hover:bg-slate-50/70">
                    <td class="px-4 py-3 font-bold">
                      <a [routerLink]="['/route-cards', rc.route_card_id]" class="text-indigo-700 hover:underline">{{ rc.route_card_no }}</a>
                    </td>
                    <td class="px-4 py-3">
                      <div class="font-semibold text-slate-800">{{ rc.customer_name || '—' }}</div>
                      <div class="text-xs text-slate-500">{{ rc.part_name }}</div>
                    </td>
                    <td class="px-4 py-3 text-xs font-semibold">{{ rc.current_stage }}</td>
                    <td class="px-4 py-3 text-right font-semibold">₹{{ rc.revenue | number: '1.0-2' }}</td>
                    <td class="px-4 py-3 text-right">₹{{ rc.estimated_cost | number: '1.0-2' }}</td>
                    <td class="px-4 py-3 text-right font-semibold">₹{{ rc.actual_cost | number: '1.0-2' }}</td>
                    <td class="px-4 py-3 text-right text-rose-600">₹{{ rc.rework_scrap_cost | number: '1.0-2' }}</td>
                    <td class="px-4 py-3 text-right font-bold" [class.text-emerald-700]="rc.profit >= 0" [class.text-rose-600]="rc.profit < 0">
                      ₹{{ rc.profit | number: '1.0-2' }} ({{ rc.margin_pct }}%)
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="8" class="px-4 py-10 text-center text-slate-400">No route cards to analyze yet.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>
  `,
})
export class ProfitAnalysisComponent implements OnInit {
  private readonly api = inject(ApiService);
  report = signal<any>(null);
  errorMsg = signal<string | null>(null);

  ngOnInit(): void {
    this.api.get<any>('reports/profit-analysis').subscribe({
      next: (res) => {
        this.errorMsg.set(null);
        this.report.set(res);
      },
      error: (err) => {
        this.errorMsg.set(err?.error?.error || 'Failed to load profitability analysis.');
      },
    });
  }
}
