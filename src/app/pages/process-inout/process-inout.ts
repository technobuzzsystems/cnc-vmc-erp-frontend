import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-process-inout',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-6">
      <!-- Page Header -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Process IN / OUT Stock Register</h1>
          <p class="text-sm text-slate-500 mt-1">
            Track every part sent OUT (In-House or Outsourced Vendor) for <strong>Heat Treatment</strong>, <strong>Rusting</strong> &amp; <strong>Coating</strong> — live Pending Return balances &amp; complete IN/OUT ledger.
          </p>
        </div>
        <button (click)="load()" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer">
          Refresh Register
        </button>
      </div>

      <!-- KPI Summary Strip -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-white rounded-2xl border border-amber-200 p-4 shadow-sm">
          <div class="text-xs font-bold uppercase text-amber-700">At Heat Treatment (Outside)</div>
          <div class="mt-1 flex items-baseline justify-between">
            <span class="text-2xl font-black text-slate-900">{{ summary().heat_treatment_outside_pcs }} <span class="text-sm font-semibold text-slate-500">Pcs</span></span>
            <span class="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">{{ summary().heat_treatment_outside_jobs }} Jobs</span>
          </div>
        </div>
        <div class="bg-white rounded-2xl border border-orange-200 p-4 shadow-sm">
          <div class="text-xs font-bold uppercase text-orange-700">At Rusting (Outside)</div>
          <div class="mt-1 flex items-baseline justify-between">
            <span class="text-2xl font-black text-slate-900">{{ summary().rusting_outside_pcs }} <span class="text-sm font-semibold text-slate-500">Pcs</span></span>
            <span class="text-xs font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-full">{{ summary().rusting_outside_jobs }} Jobs</span>
          </div>
        </div>
        <div class="bg-white rounded-2xl border border-teal-200 p-4 shadow-sm">
          <div class="text-xs font-bold uppercase text-teal-700">At Coating (Outside)</div>
          <div class="mt-1 flex items-baseline justify-between">
            <span class="text-2xl font-black text-slate-900">{{ summary().coating_outside_pcs }} <span class="text-sm font-semibold text-slate-500">Pcs</span></span>
            <span class="text-xs font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">{{ summary().coating_outside_jobs }} Jobs</span>
          </div>
        </div>
        <div class="bg-slate-900 rounded-2xl p-4 shadow-sm text-white">
          <div class="text-xs font-bold uppercase text-emerald-300">Total Stock Outside (Pending IN)</div>
          <div class="mt-1 flex items-baseline justify-between">
            <span class="text-2xl font-black">{{ summary().total_outside_pcs }} <span class="text-sm font-semibold text-slate-300">Pcs</span></span>
            <span class="text-xs font-bold bg-white/15 px-2 py-0.5 rounded-full">{{ summary().total_outside_jobs }} Jobs</span>
          </div>
        </div>
      </div>

      <!-- View Switcher + Filters -->
      <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex gap-2">
            <button
              (click)="activeView.set('balances')"
              [ngClass]="activeView() === 'balances' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'"
              class="px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer"
            >
              Stock Currently Outside &amp; Job Balances ({{ balances().length }})
            </button>
            <button
              (click)="activeView.set('ledger')"
              [ngClass]="activeView() === 'ledger' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'"
              class="px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer"
            >
              Complete IN / OUT History Ledger ({{ movements().length }})
            </button>
          </div>

          <label class="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input type="checkbox" [(ngModel)]="onlyPending" (ngModelChange)="load()" />
            Show Only Pending Return (Stock Outside &gt; 0)
          </label>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm">
          <input
            [(ngModel)]="search"
            (ngModelChange)="load()"
            placeholder="Search Route Card, Part, Challan, Vendor..."
            class="sm:col-span-2 px-3.5 py-2 border border-slate-200 rounded-xl"
          />
          <select [(ngModel)]="processFilter" (ngModelChange)="load()" class="px-3.5 py-2 border border-slate-200 rounded-xl">
            <option value="">All Processes (HT / Rusting / Coating)</option>
            <option value="HEAT_TREATMENT">Heat Treatment Only</option>
            <option value="RUSTING">Rusting Only</option>
            <option value="COATING">Coating Only</option>
          </select>
          <select [(ngModel)]="modeFilter" (ngModelChange)="load()" class="px-3.5 py-2 border border-slate-200 rounded-xl">
            <option value="">All Modes (In-House &amp; Outsourced)</option>
            <option value="VENDOR">Outsourced (Vendor) Only</option>
            <option value="IN_HOUSE">In-House Only</option>
          </select>
        </div>
      </div>

      <!-- TAB 1: Stock Balances (Outside / Pending IN) -->
      @if (activeView() === 'balances') {
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th class="px-4 py-3">Route Card &amp; Part</th>
                  <th class="px-4 py-3">Process</th>
                  <th class="px-4 py-3">Mode &amp; Vendor / Dept</th>
                  <th class="px-4 py-3">Latest Challan</th>
                  <th class="px-4 py-3 text-center">Sent OUT</th>
                  <th class="px-4 py-3 text-center">Received IN</th>
                  <th class="px-4 py-3 text-center">Pending Outside</th>
                  <th class="px-4 py-3 text-center">Days Out</th>
                  <th class="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (b of balances(); track b.route_card_id + ':' + b.process_type) {
                  <tr class="hover:bg-slate-50/70">
                    <td class="px-4 py-3">
                      <a [routerLink]="['/route-cards', b.route_card_id]" class="font-bold text-emerald-700 hover:underline">{{ b.route_card_no }}</a>
                      <div class="text-xs font-semibold text-slate-800">{{ b.part_name }}</div>
                      <div class="text-[11px] text-slate-500">{{ b.customer_name }}</div>
                    </td>
                    <td class="px-4 py-3">
                      <span
                        class="px-2.5 py-1 rounded-full text-xs font-bold"
                        [ngClass]="{
                          'bg-amber-100 text-amber-800': b.process_type === 'HEAT_TREATMENT',
                          'bg-orange-100 text-orange-800': b.process_type === 'RUSTING',
                          'bg-teal-100 text-teal-800': b.process_type === 'COATING'
                        }"
                      >{{ b.process_label }}</span>
                      @if (b.sub_type) {
                        <div class="text-[11px] text-slate-500 mt-0.5">{{ b.sub_type }}</div>
                      }
                    </td>
                    <td class="px-4 py-3">
                      <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase" [ngClass]="b.mode === 'VENDOR' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-700'">
                        {{ b.mode === 'VENDOR' ? 'Outsourced Vendor' : 'In-House' }}
                      </span>
                      <div class="text-xs font-semibold text-slate-800 mt-1">{{ b.party_name }}</div>
                    </td>
                    <td class="px-4 py-3 font-mono text-xs font-bold text-slate-700">
                      {{ b.last_challan_no || '—' }}
                      @if (b.last_out_date) {
                        <div class="text-[11px] font-sans font-normal text-slate-400">{{ b.last_out_date | date: 'dd MMM yyyy' }}</div>
                      }
                    </td>
                    <td class="px-4 py-3 text-center font-bold text-slate-800">{{ b.total_out_qty }} Pcs</td>
                    <td class="px-4 py-3 text-center font-bold text-emerald-700">{{ b.total_in_qty }} Pcs</td>
                    <td class="px-4 py-3 text-center">
                      @if (b.pending_outside_qty > 0) {
                        <span class="px-2.5 py-1 rounded-full text-xs font-extrabold bg-rose-100 text-rose-700">
                          {{ b.pending_outside_qty }} Pcs OUT
                        </span>
                      } @else {
                        <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">
                          All Received
                        </span>
                      }
                    </td>
                    <td class="px-4 py-3 text-center text-xs font-bold" [ngClass]="b.days_outside > 5 ? 'text-rose-600' : 'text-slate-600'">
                      {{ b.pending_outside_qty > 0 ? (b.days_outside + ' d') : '—' }}
                    </td>
                    <td class="px-4 py-3 text-right">
                      <div class="flex items-center justify-end gap-1.5 flex-wrap">
                        @if (b.pending_outside_qty > 0) {
                          <button (click)="openInModal(b)" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                            + Record IN ({{ b.pending_outside_qty }})
                          </button>
                        }
                        <button (click)="openChallanPdf(b.route_card_id, b.process_type)" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer">
                          Challan PDF
                        </button>
                      </div>
                      @if (b.pending_outside_qty > 0 && b.current_stage !== b.process_type) {
                        <div class="text-[10px] font-bold text-amber-700 mt-1">Job at {{ b.current_stage }} — Late Return Settlement</div>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="9" class="px-4 py-12 text-center text-slate-400">
                      No process OUT/IN stock records match your current filter.
                      @if (processFilter || modeFilter || search || onlyPending) {
                        <button (click)="resetFilters()" class="ml-2 text-emerald-700 font-bold hover:underline cursor-pointer">Reset Filters</button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- TAB 2: Full Chronological IN / OUT Movement Ledger -->
      @if (activeView() === 'ledger') {
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th class="px-4 py-3">Date &amp; Time</th>
                  <th class="px-4 py-3">Direction</th>
                  <th class="px-4 py-3">Route Card &amp; Part</th>
                  <th class="px-4 py-3">Process</th>
                  <th class="px-4 py-3">Mode / Vendor / Dept</th>
                  <th class="px-4 py-3">Challan / Slip</th>
                  <th class="px-4 py-3 text-center">Qty</th>
                  <th class="px-4 py-3">Cert / Batch / Cost</th>
                  <th class="px-4 py-3">Remarks</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (m of movements(); track m.id) {
                  <tr class="hover:bg-slate-50/70">
                    <td class="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{{ m.movement_date | date: 'dd MMM yyyy, hh:mm a' }}</td>
                    <td class="px-4 py-3">
                      <span
                        class="px-2.5 py-1 rounded-full text-xs font-extrabold"
                        [ngClass]="m.direction === 'OUT' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'"
                      >
                        {{ m.direction === 'OUT' ? 'OUT ↑ Sent' : 'IN ↓ Received' }}
                      </span>
                    </td>
                    <td class="px-4 py-3">
                      <a [routerLink]="['/route-cards', m.route_card_id]" class="font-bold text-emerald-700 hover:underline">{{ m.routeCard?.route_card_no || ('RC #' + m.route_card_id) }}</a>
                      <div class="text-xs text-slate-600">{{ m.routeCard?.part_name }}</div>
                    </td>
                    <td class="px-4 py-3 text-xs font-bold text-slate-800">
                      {{ m.process_type }}
                      @if (m.sub_type) { <div class="font-normal text-slate-500">{{ m.sub_type }}</div> }
                    </td>
                    <td class="px-4 py-3 text-xs">
                      <span class="font-bold text-slate-800">{{ m.vendor?.vendor_name || m.vendor_or_dept_name || '—' }}</span>
                      <div class="text-[11px] text-slate-500">{{ m.mode === 'VENDOR' ? 'Outsourced' : 'In-House' }}</div>
                    </td>
                    <td class="px-4 py-3 font-mono text-xs font-bold text-slate-700">{{ m.challan_no || '—' }}</td>
                    <td class="px-4 py-3 text-center font-bold">
                      {{ m.quantity }} Pcs
                      @if (m.short_or_damaged_qty > 0) {
                        <div class="text-[11px] text-rose-600">Short/Dmg: {{ m.short_or_damaged_qty }}</div>
                      }
                    </td>
                    <td class="px-4 py-3 text-xs">
                      @if (m.test_cert_or_batch_no) { <div class="font-semibold text-slate-800">Cert/Batch: {{ m.test_cert_or_batch_no }}</div> }
                      @if (m.cost > 0) { <div class="text-emerald-700 font-bold">₹{{ m.cost | number: '1.0-2' }}</div> }
                      @if (!m.test_cert_or_batch_no && !(m.cost > 0)) { <span class="text-slate-400">—</span> }
                    </td>
                    <td class="px-4 py-3 text-xs text-slate-600 max-w-[200px] truncate" [title]="m.remarks || ''">{{ m.remarks || '—' }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="9" class="px-4 py-12 text-center text-slate-400">
                      No IN/OUT movement history matches your current filter.
                      @if (processFilter || modeFilter || search || onlyPending) {
                        <button (click)="resetFilters()" class="ml-2 text-emerald-700 font-bold hover:underline cursor-pointer">Reset Filters</button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- Quick Record IN Entry Modal -->
      @if (inTarget(); as t) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div>
              <h2 class="text-lg font-bold text-slate-900">Record IN Entry (Material Received Back)</h2>
              <p class="text-xs text-slate-500 mt-0.5">
                {{ t.route_card_no }} • {{ t.part_name }} • <strong>{{ t.process_label }}</strong> ({{ t.party_name }})
              </p>
              <div class="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
                Sent OUT: {{ t.total_out_qty }} Pcs | Already Received IN: {{ t.total_in_qty }} Pcs | Pending Outside: {{ t.pending_outside_qty }} Pcs
              </div>
              @if (t.current_stage !== t.process_type) {
                <div class="mt-2 p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-800">
                  <strong>Late Return Settlement:</strong> This Route Card is currently at <strong>{{ t.current_stage }}</strong>. Recording this IN entry will settle the remaining {{ t.pending_outside_qty }} pending pcs without altering the Route Card's current stage.
                </div>
              }
            </div>

            <div class="grid grid-cols-2 gap-3 text-sm">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Received OK Qty (Pcs) *</label>
                <input type="number" [(ngModel)]="inForm.quantity" [max]="t.pending_outside_qty" min="0" class="w-full px-3 py-2 border rounded-xl" />
              </div>
              <div>
                <label class="block text-xs font-bold text-rose-700 mb-1">Shortage / Damaged Qty (Pcs)</label>
                <input type="number" [(ngModel)]="inForm.short_or_damaged_qty" min="0" class="w-full px-3 py-2 border rounded-xl" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Test Cert / Batch No.</label>
                <input [(ngModel)]="inForm.test_cert_or_batch_no" placeholder="e.g. HTC-101 / BATCH-04" class="w-full px-3 py-2 border rounded-xl" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Process Cost (₹)</label>
                <input type="number" [(ngModel)]="inForm.cost" min="0" class="w-full px-3 py-2 border rounded-xl" />
              </div>
              <div class="col-span-2">
                <label class="block text-xs font-bold text-slate-700 mb-1">Receipt Remarks (Hardness / Finish / Challan Ref)</label>
                <input [(ngModel)]="inForm.remarks" placeholder="Optional inspection or receipt notes" class="w-full px-3 py-2 border rounded-xl" />
              </div>
              @if (t.current_stage === t.process_type) {
                <label class="col-span-2 flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl cursor-pointer">
                  <input type="checkbox" [(ngModel)]="inForm.complete_stage" />
                  Complete {{ t.process_label }} stage &amp; move Route Card to next stage (uncheck if partial receipt)
                </label>
              }
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button (click)="inTarget.set(null)" class="px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer">Cancel</button>
              <button (click)="submitInEntry()" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer">
                Save IN Entry
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ProcessInOutComponent implements OnInit {
  readonly api = inject(ApiService);
  private readonly notify = inject(NotificationService);

  activeView = signal<'balances' | 'ledger'>('balances');
  summary = signal<any>({
    heat_treatment_outside_pcs: 0,
    heat_treatment_outside_jobs: 0,
    rusting_outside_pcs: 0,
    rusting_outside_jobs: 0,
    coating_outside_pcs: 0,
    coating_outside_jobs: 0,
    total_outside_pcs: 0,
    total_outside_jobs: 0,
  });
  balances = signal<any[]>([]);
  movements = signal<any[]>([]);

  search = '';
  processFilter = '';
  modeFilter = '';
  onlyPending = false;

  inTarget = signal<any>(null);
  inForm: any = {
    quantity: 0,
    short_or_damaged_qty: 0,
    test_cert_or_batch_no: '',
    cost: 0,
    remarks: '',
    complete_stage: true,
  };

  ngOnInit(): void {
    this.load();
  }

  resetFilters(): void {
    this.search = '';
    this.processFilter = '';
    this.modeFilter = '';
    this.onlyPending = false;
    this.load();
  }

  load(): void {
    const params: any = {};
    if (this.search.trim()) params.search = this.search.trim();
    if (this.processFilter) params.process_type = this.processFilter;
    if (this.modeFilter) params.mode = this.modeFilter;
    if (this.onlyPending) params.only_pending = 'true';

    this.api.get<any>('route-cards/process-movements', params).subscribe({
      next: (res) => {
        const d = res.data || {};
        this.summary.set(d.summary || this.summary());
        this.balances.set(d.outside_balances || []);
        this.movements.set(d.movements || []);
      },
      error: () => this.notify.error('Failed to load Process IN/OUT register'),
    });
  }

  openInModal(row: any): void {
    this.inForm = {
      quantity: row.pending_outside_qty,
      short_or_damaged_qty: 0,
      test_cert_or_batch_no: '',
      cost: 0,
      remarks: '',
      complete_stage: true,
    };
    this.inTarget.set(row);
  }

  submitInEntry(): void {
    const t = this.inTarget();
    if (!t) return;
    this.api
      .post<any>(`route-cards/${t.route_card_id}/process-movements`, {
        process_type: t.process_type,
        direction: 'IN',
        mode: t.mode,
        vendor_id: t.vendor_id || undefined,
        vendor_or_dept_name: t.party_name,
        challan_no: t.last_challan_no,
        ...this.inForm,
      })
      .subscribe({
        next: () => {
          this.notify.success(`${t.process_label} IN entry recorded`);
          this.inTarget.set(null);
          this.load();
        },
        error: (err) => this.notify.error(err.error?.error || 'Failed to record IN entry'),
      });
  }

  openChallanPdf(routeCardId: number, processType: string): void {
    const typeMap: Record<string, string> = {
      HEAT_TREATMENT: 'heat_treatment',
      RUSTING: 'rusting',
      COATING: 'coating',
    };
    this.api.openPdf(`pdf/job-work-challan/${routeCardId}?type=${typeMap[processType] || 'heat_treatment'}`);
  }
}
