import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-scrap-logs',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-5">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Scrap &amp; Rejection Register</h1>
        <p class="text-sm text-slate-500 mt-1">All parts rejected across CNC QC, VMC QC, and Final Inspection gates</p>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3">Date</th>
                <th class="px-4 py-3">Route Card</th>
                <th class="px-4 py-3">Part / Material</th>
                <th class="px-4 py-3">QC Gate</th>
                <th class="px-4 py-3">Rejected Qty</th>
                <th class="px-4 py-3">Scrap Cost</th>
                <th class="px-4 py-3">Reason</th>
                <th class="px-4 py-3">Logged By</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (log of logs(); track log.id) {
                <tr class="hover:bg-slate-50/70">
                  <td class="px-4 py-3 text-xs text-slate-500">{{ log.logged_at | date: 'short' }}</td>
                  <td class="px-4 py-3 font-bold">
                    <a [routerLink]="['/route-cards', log.route_card_id]" class="text-indigo-700 hover:underline">
                      {{ log.routeCard?.route_card_no || ('#' + log.route_card_id) }}
                    </a>
                  </td>
                  <td class="px-4 py-3">{{ log.routeCard?.part_name || '—' }}</td>
                  <td class="px-4 py-3"><span class="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-xs font-bold">{{ log.stage }}</span></td>
                  <td class="px-4 py-3 font-bold text-rose-700">{{ log.rejected_qty }}</td>
                  <td class="px-4 py-3 font-semibold">₹{{ log.scrap_cost | number: '1.0-2' }}</td>
                  <td class="px-4 py-3 text-slate-600">{{ log.defect_reason || '—' }}</td>
                  <td class="px-4 py-3 text-xs text-slate-500">{{ log.logged_by_name || '—' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="8" class="px-4 py-10 text-center text-slate-400">No scrap or rejections logged.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class ScrapLogsComponent implements OnInit {
  private readonly api = inject(ApiService);
  logs = signal<any[]>([]);

  ngOnInit(): void {
    this.api.get<any>('route-cards/scrap-logs').subscribe({
      next: (res) => this.logs.set(res.data || []),
    });
  }
}
