import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-final-inspection-marking',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-5">
      <!-- Header -->
      <div class="bg-slate-900 text-white rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 uppercase tracking-wider">
            Admin-Only Quality &amp; Release Control
          </span>
          <h1 class="text-2xl font-extrabold mt-1.5">Final Inspection, Part Marking &amp; Dispatch Assignment</h1>
          <p class="text-xs text-slate-300 mt-0.5">
            Sign off Stage 8 Final QC, complete Stage 9 Part Marking / Serial QR, and assign Stage 10 Dispatch Operators.
          </p>
        </div>
        <button
          (click)="loadAll()"
          class="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
        >
          ↻ Refresh Queues
        </button>
      </div>

      <!-- KPI Cards -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          (click)="activeTab.set('final_qc')"
          class="text-left p-4 rounded-2xl border-2 transition-all cursor-pointer"
          [ngClass]="activeTab() === 'final_qc' ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-white text-slate-900 border-indigo-200 hover:border-indigo-400'"
        >
          <p class="text-[11px] font-bold uppercase" [ngClass]="activeTab() === 'final_qc' ? 'text-indigo-100' : 'text-indigo-600'">
            Stage 8 • Final Inspection Queue
          </p>
          <p class="text-3xl font-black mt-1">{{ finalQcCards().length }}</p>
          <p class="text-xs mt-0.5" [ngClass]="activeTab() === 'final_qc' ? 'text-indigo-100' : 'text-slate-500'">
            Ready for Admin Final QC Sign-Off
          </p>
        </button>

        <button
          type="button"
          (click)="activeTab.set('marking')"
          class="text-left p-4 rounded-2xl border-2 transition-all cursor-pointer"
          [ngClass]="activeTab() === 'marking' ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' : 'bg-white text-slate-900 border-emerald-200 hover:border-emerald-400'"
        >
          <p class="text-[11px] font-bold uppercase" [ngClass]="activeTab() === 'marking' ? 'text-emerald-100' : 'text-emerald-600'">
            Stage 9 • Part Marking Queue
          </p>
          <p class="text-3xl font-black mt-1">{{ markingCards().length }}</p>
          <p class="text-xs mt-0.5" [ngClass]="activeTab() === 'marking' ? 'text-emerald-100' : 'text-slate-500'">
            Passed Final QC — Awaiting Serial &amp; QR Marking
          </p>
        </button>

        <button
          type="button"
          (click)="activeTab.set('dispatch_assign')"
          class="text-left p-4 rounded-2xl border-2 transition-all cursor-pointer"
          [ngClass]="activeTab() === 'dispatch_assign' ? 'bg-slate-900 text-white border-slate-900 shadow-md' : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'"
        >
          <p class="text-[11px] font-bold uppercase" [ngClass]="activeTab() === 'dispatch_assign' ? 'text-slate-300' : 'text-slate-500'">
            Stage 10 • Dispatch Operator Assignment
          </p>
          <p class="text-3xl font-black mt-1">{{ dispatchCards().length }}</p>
          <p class="text-xs mt-0.5" [ngClass]="activeTab() === 'dispatch_assign' ? 'text-slate-300' : 'text-slate-500'">
            Unassigned: <strong>{{ unassignedDispatchCount() }}</strong> • Operators Available: {{ dispatchOperators().length }}
          </p>
        </button>
      </div>

      @if (loading()) {
        <div class="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 text-sm">
          Loading Admin Final Inspection &amp; Marking queues...
        </div>
      } @else {
        <!-- ================================================================ -->
        <!-- TAB 1: FINAL INSPECTION QUEUE (STAGE 8)                          -->
        <!-- ================================================================ -->
        @if (activeTab() === 'final_qc') {
          <div class="space-y-4">
            @for (c of finalQcCards(); track c.id) {
              <div class="bg-white rounded-2xl border-2 border-indigo-200 p-5 shadow-sm space-y-4">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div class="flex items-center gap-2">
                      <span class="font-mono text-sm font-black text-indigo-700">{{ c.route_card_no }}</span>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">{{ c.priority }}</span>
                      <span class="text-xs font-bold text-emerald-700">Available Good Qty: {{ c.good_qty }} / {{ c.quantity }} Pcs</span>
                    </div>
                    <h3 class="text-lg font-extrabold text-slate-900 mt-0.5">{{ c.part_name }}</h3>
                    <p class="text-xs text-slate-500">
                      Customer: <strong>{{ c.customer?.company_name || c.customer_name || '—' }}</strong> •
                      Heat No: <strong class="font-mono">{{ c.rm_heat_number || '—' }}</strong> •
                      Coating: <strong>{{ c.coating_required ? c.coating_type : 'Not Required' }}</strong>
                    </p>
                  </div>
                  <a [routerLink]="['/route-cards', c.id]" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700">
                    Inspect Full Job Card →
                  </a>
                </div>

                <!-- Checklist -->
                <div class="flex flex-wrap gap-4 p-3 rounded-xl bg-indigo-50/50 border border-indigo-100 text-xs font-bold text-slate-800">
                  <label class="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" [(ngModel)]="finalQcDraft[c.id].dim_ok" />
                    Dimensional Tolerance Verified
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" [(ngModel)]="finalQcDraft[c.id].visual_ok" />
                    Visual &amp; Surface Finish OK
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" [(ngModel)]="finalQcDraft[c.id].coating_ok" />
                    Coating / Hardness Test Verified
                  </label>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label class="block font-bold text-emerald-700 mb-1">Final Accepted OK Qty (Pcs)</label>
                    <input type="number" [(ngModel)]="finalQcDraft[c.id].passed_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border-2 border-emerald-300 rounded-xl font-bold" />
                  </div>
                  <div>
                    <label class="block font-bold text-amber-700 mb-1">Rework Qty (Pcs)</label>
                    <input type="number" [(ngModel)]="finalQcDraft[c.id].rework_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                  </div>
                  <div>
                    <label class="block font-bold text-rose-700 mb-1">Rejected / Scrap Qty (Pcs)</label>
                    <input type="number" [(ngModel)]="finalQcDraft[c.id].rejected_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                  </div>
                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Rework Target (if Rework)</label>
                    <select [(ngModel)]="finalQcDraft[c.id].rework_target_stage" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                      @if (c.cnc_required !== false) {
                        <option value="CNC_QC">CNC Machining</option>
                      }
                      @if (c.vmc_required !== false) {
                        <option value="VMC_QC">VMC Machining</option>
                      }
                      <option value="COATING">Coating</option>
                      <option value="RUSTING">Rusting</option>
                    </select>
                  </div>
                  <div class="sm:col-span-4">
                    <label class="block font-bold text-slate-700 mb-1">Admin Final Inspection Sign-Off Notes</label>
                    <input [(ngModel)]="finalQcDraft[c.id].dimension_notes" placeholder="e.g. 100% dimensions, hardness & visual finish approved" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                  </div>
                </div>

                <label class="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="finalQcDraft[c.id].send_customer_email" class="rounded border-slate-300" />
                  <span>Send Final QC Passed email to customer</span>
                </label>

                <div class="flex flex-wrap items-center gap-2">
                  <label class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer shadow-sm">
                    📄 Upload CMM Report PDF (Auto-QC)
                    <input type="file" accept="application/pdf" class="hidden" (change)="onCmmReportSelected($event, c.id)" />
                  </label>
                  <button
                    (click)="submitFinalQc(c.id, 'PASS')"
                    class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                  >
                    ✓ PASS &amp; Issue Final QC Certificate → Stage 9 (Marking)
                  </button>
                  <button
                    (click)="submitFinalQc(c.id, 'REWORK')"
                    class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                  >
                    ↺ Send Back for REWORK
                  </button>
                  <button
                    (click)="submitFinalQc(c.id, 'HOLD')"
                    class="px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
                    ⏸ Put on HOLD
                  </button>
                </div>
              </div>
            } @empty {
              <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-400">
                <p class="font-bold text-slate-600">No Job Cards waiting for Final Inspection</p>
                <p class="text-xs mt-1">Once operators complete Coating (or VMC when Coating is skipped), jobs arrive here for Admin Final QC.</p>
              </div>
            }
          </div>
        }

        <!-- ================================================================ -->
        <!-- TAB 2: PART MARKING QUEUE (STAGE 9)                              -->
        <!-- ================================================================ -->
        @if (activeTab() === 'marking') {
          <div class="space-y-4">
            @for (c of markingCards(); track c.id) {
              <div class="bg-white rounded-2xl border-2 border-emerald-200 p-5 shadow-sm space-y-4">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div class="flex items-center gap-2">
                      <span class="font-mono text-sm font-black text-emerald-700">{{ c.route_card_no }}</span>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                        Final QC Cert: {{ c.final_inspection_cert_no || 'PASSED' }}
                      </span>
                      <span class="text-xs font-bold text-slate-700">Qty to Mark: {{ c.good_qty }} Pcs</span>
                    </div>
                    <h3 class="text-lg font-extrabold text-slate-900 mt-0.5">{{ c.part_name }}</h3>
                    <p class="text-xs text-slate-500">
                      Customer: <strong>{{ c.customer?.company_name || c.customer_name || '—' }}</strong> • PO: <strong>{{ c.customer_po_no || '—' }}</strong>
                    </p>
                  </div>
                  <label class="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="finalQcDraft[c.id].send_customer_email" class="rounded border-slate-300" />
                  <span>Send Final QC Passed email to customer</span>
                </label>

                <div class="flex flex-wrap items-center gap-2">
                    <button
                      (click)="api.openPdf('pdf/pdir/' + c.id)"
                      class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-sm"
                    >
                      Pre-Despatch Report (PDF)
                    </button>
                    <button
                      (click)="api.openPdf('pdf/qc-certificate/' + c.id)"
                      class="px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold cursor-pointer"
                    >
                      Print Final QC Cert PDF
                    </button>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Marking Method</label>
                    <select [(ngModel)]="markingDraft[c.id].marking_type" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                      <option value="Laser Marking">Laser Marking</option>
                      <option value="Dot-Peen Marking">Dot-Peen Marking</option>
                      <option value="Electro-Chemical Etching">Electro-Chemical Etching</option>
                      <option value="Punch / Stamp Marking">Punch / Stamp Marking</option>
                      <option value="QR / Barcode Tag">QR / Barcode Tag</option>
                    </select>
                  </div>
                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Serial Number From</label>
                    <input [(ngModel)]="markingDraft[c.id].marking_serial_from" class="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono" />
                  </div>
                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Serial Number To</label>
                    <input [(ngModel)]="markingDraft[c.id].marking_serial_to" class="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono" />
                  </div>
                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Marking Cost (₹)</label>
                    <input type="number" [(ngModel)]="markingDraft[c.id].marking_cost" min="0" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                  </div>
                  <div>
                    <label class="block font-bold text-indigo-800 mb-1">Assign Dispatch Operator</label>
                    <select [(ngModel)]="markingDraft[c.id].dispatch_operator_id" class="w-full px-3 py-2 border-2 border-indigo-200 rounded-xl bg-white font-semibold">
                      <option value="">— Assign Later —</option>
                      @for (op of dispatchOperators(); track op.id) {
                        <option [value]="op.id">{{ op.full_name }} ({{ '@' + op.username }})</option>
                      }
                    </select>
                  </div>
                  <div class="sm:col-span-3 lg:col-span-5">
                    <label class="block font-bold text-slate-700 mb-1">Marking Text / Engraved Content</label>
                    <input [(ngModel)]="markingDraft[c.id].marking_text" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                  </div>
                </div>

                <button
                  (click)="completeMarking(c.id)"
                  class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                >
                  ✓ Complete Part Marking &amp; Send → Stage 10 (Dispatch &amp; Billing)
                </button>
              </div>
            } @empty {
              <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-400">
                <p class="font-bold text-slate-600">No Job Cards waiting for Part Marking</p>
                <p class="text-xs mt-1">Pass a job in Tab 1 (Final Inspection) and it will appear here immediately.</p>
              </div>
            }
          </div>
        }

        <!-- ================================================================ -->
        <!-- TAB 3: DISPATCH OPERATOR ASSIGNMENT (STAGE 10)                   -->
        <!-- ================================================================ -->
        @if (activeTab() === 'dispatch_assign') {
          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div class="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-base font-extrabold text-slate-900">Ready for Dispatch — Assign Dispatch Operator</h2>
                <p class="text-xs text-slate-500">Assigned Dispatch Operators see only their assigned Job Cards when they log in.</p>
              </div>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="bg-slate-50 text-slate-500 uppercase font-bold">
                  <tr>
                    <th class="px-4 py-3">Job Card / Part</th>
                    <th class="px-4 py-3">Customer / Qty</th>
                    <th class="px-4 py-3">Invoice</th>
                    <th class="px-4 py-3">Assigned Dispatch Operator</th>
                    <th class="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  @for (c of dispatchCards(); track c.id) {
                    <tr class="hover:bg-slate-50/60">
                      <td class="px-4 py-3">
                        <a [routerLink]="['/route-cards', c.id]" class="font-mono font-extrabold text-emerald-700 hover:underline">{{ c.route_card_no }}</a>
                        <div class="font-bold text-slate-900 mt-0.5">{{ c.part_name }}</div>
                        <div class="text-[10px] text-slate-400 font-mono">{{ c.marking_serial_from }} → {{ c.marking_serial_to }}</div>
                      </td>
                      <td class="px-4 py-3">
                        <div class="font-semibold text-slate-800">{{ c.customer?.company_name || c.customer_name || '—' }}</div>
                        <div class="text-emerald-700 font-bold mt-0.5">{{ c.good_qty }} Pcs Ready</div>
                      </td>
                      <td class="px-4 py-3">
                        @if (c.invoice_id) {
                          <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-mono font-bold">{{ c.invoice_no }}</span>
                        } @else {
                          <button
                            (click)="generateInvoice(c.id)"
                            class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] cursor-pointer"
                          >
                            + Generate GST Invoice
                          </button>
                        }
                      </td>
                      <td class="px-4 py-3">
                        <div class="flex items-center gap-2">
                          <select
                            [(ngModel)]="dispatchAssignDraft[c.id]"
                            class="px-2.5 py-1.5 border border-slate-300 rounded-xl bg-white text-xs font-semibold min-w-[180px]"
                          >
                            <option value="">— Unassigned —</option>
                            @for (op of dispatchOperators(); track op.id) {
                              <option [value]="op.id">{{ op.full_name }} ({{ '@' + op.username }})</option>
                            }
                          </select>
                          <button
                            (click)="assignDispatchOperator(c.id)"
                            class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] cursor-pointer"
                          >
                            Assign
                          </button>
                        </div>
                        @if (c.dispatchOperator) {
                          <p class="text-[10px] text-emerald-700 font-bold mt-1">
                            ✓ Currently Assigned: {{ c.dispatchOperator.full_name }}
                          </p>
                        }
                      </td>
                      <td class="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          (click)="api.openPdf('pdf/dispatch-pack/' + c.id)"
                          class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] cursor-pointer"
                        >
                          Dispatch PDF
                        </button>
                        <a
                          [routerLink]="['/route-cards', c.id]"
                          class="inline-block px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-[11px]"
                        >
                          Open →
                        </a>
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="5" class="px-4 py-10 text-center text-slate-400">
                        No Route Cards are currently at Stage 10 (Dispatch &amp; Billing).
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class FinalInspectionMarkingComponent implements OnInit {
  readonly api = inject(ApiService);
  private readonly notify = inject(NotificationService);

  activeTab = signal<'final_qc' | 'marking' | 'dispatch_assign'>('final_qc');
  loading = signal(true);

  finalQcCards = signal<any[]>([]);
  markingCards = signal<any[]>([]);
  dispatchCards = signal<any[]>([]);
  dispatchOperators = signal<any[]>([]);

  unassignedDispatchCount = computed(() => this.dispatchCards().filter((c) => !c.dispatch_operator_id).length);

  finalQcDraft: Record<number, any> = {};
  markingDraft: Record<number, any> = {};
  dispatchAssignDraft: Record<number, any> = {};

  ngOnInit(): void {
    this.api.get<any>('route-cards/dispatch-operators').subscribe({
      next: (res) => this.dispatchOperators.set(res.data || []),
    });
    this.loadAll();
  }

  loadAll(): void {
    this.loading.set(true);
    let pending = 3;
    const done = () => {
      pending -= 1;
      if (pending <= 0) this.loading.set(false);
    };

    this.api.get<any>('route-cards', { stage: 'FINAL_INSPECTION' }).subscribe({
      next: (res) => {
        const list = (res.data || []).filter((c: any) => !['COMPLETED', 'SCRAPPED'].includes(c.status));
        this.finalQcCards.set(list);
        for (const c of list) {
          this.finalQcDraft[c.id] = {
            passed_qty: Number(c.good_qty || c.quantity || 1),
            rework_qty: 0,
            rejected_qty: 0,
            rework_target_stage: c.cnc_required === false ? 'VMC_QC' : 'CNC_QC',
            dim_ok: true,
            visual_ok: true,
            coating_ok: true,
            dimension_notes: '',
            send_customer_email: true,
          };
        }
        done();
      },
      error: () => done(),
    });

    this.api.get<any>('route-cards', { stage: 'MARKING' }).subscribe({
      next: (res) => {
        const list = (res.data || []).filter((c: any) => !['COMPLETED', 'SCRAPPED'].includes(c.status));
        this.markingCards.set(list);
        for (const c of list) {
          const qty = Number(c.good_qty || c.quantity || 1);
          this.markingDraft[c.id] = {
            marking_type: c.marking_type || 'Laser Marking',
            marking_text: c.marking_text || `${c.part_number || c.part_name} / ${c.route_card_no}`,
            marking_serial_from: c.marking_serial_from || `${c.route_card_no}-001`,
            marking_serial_to: c.marking_serial_to || `${c.route_card_no}-${String(qty).padStart(3, '0')}`,
            marking_cost: Number(c.marking_cost || 0),
            dispatch_operator_id: c.dispatch_operator_id || '',
          };
        }
        done();
      },
      error: () => done(),
    });

    this.api.get<any>('route-cards', { stage: 'DISPATCH_BILLING' }).subscribe({
      next: (res) => {
        const list = (res.data || []).filter((c: any) => !['COMPLETED', 'SCRAPPED'].includes(c.status));
        this.dispatchCards.set(list);
        for (const c of list) {
          this.dispatchAssignDraft[c.id] = c.dispatch_operator_id || '';
        }
        done();
      },
      error: () => done(),
    });
  }

  submitFinalQc(cardId: number, decision: 'PASS' | 'REWORK' | 'HOLD'): void {
    const f = this.finalQcDraft[cardId];
    this.api
      .post<any>(`route-cards/${cardId}/qc-gate`, {
        qc_gate: 'FINAL_INSPECTION',
        decision,
        passed_qty: Number(f.passed_qty || 0),
        rework_qty: Number(f.rework_qty || 0),
        rejected_qty: Number(f.rejected_qty || 0),
        rework_target_stage: decision === 'REWORK' ? f.rework_target_stage : undefined,
        visual_check_passed: !!f.visual_ok,
        coating_check_passed: !!f.coating_ok,
        dimension_notes: f.dimension_notes || 'Admin Final Inspection verified',
        defect_reason: decision !== 'PASS' ? f.dimension_notes || `Final QC ${decision}` : undefined,
        send_customer_email: !!f.send_customer_email,
      })
      .subscribe({
        next: (res) => {
          this.notify.success(
            decision === 'PASS'
              ? `Final QC PASSED! Cert ${res.data?.final_inspection_cert_no || ''} issued → Moved to Part Marking.`
              : `Final QC marked ${decision}.`
          );
          this.loadAll();
          if (decision === 'PASS') this.activeTab.set('marking');
        },
        error: (err) => this.notify.error(err?.error?.error || 'Final Inspection action failed'),
      });
  }

  completeMarking(cardId: number): void {
    const f = this.markingDraft[cardId];
    this.api
      .post<any>(`route-cards/${cardId}/stage-action`, {
        action: 'COMPLETE_MARKING',
        marking_type: f.marking_type,
        marking_text: f.marking_text,
        marking_serial_from: f.marking_serial_from,
        marking_serial_to: f.marking_serial_to,
        marking_cost: Number(f.marking_cost || 0),
        dispatch_operator_id: f.dispatch_operator_id ? Number(f.dispatch_operator_id) : undefined,
      })
      .subscribe({
        next: () => {
          this.notify.success('Part Marking completed! Moved to Stage 10 (Dispatch & Billing).');
          this.loadAll();
          this.activeTab.set('dispatch_assign');
        },
        error: (err) => this.notify.error(err?.error?.error || 'Failed to complete Part Marking'),
      });
  }

  assignDispatchOperator(cardId: number): void {
    const opId = this.dispatchAssignDraft[cardId];
    this.api
      .post<any>(`route-cards/${cardId}/stage-action`, {
        action: 'ASSIGN_DISPATCH_OPERATOR',
        dispatch_operator_id: opId ? Number(opId) : null,
      })
      .subscribe({
        next: () => {
          this.notify.success(opId ? 'Dispatch Operator assigned!' : 'Dispatch Operator cleared.');
          this.loadAll();
        },
        error: (err) => this.notify.error(err?.error?.error || 'Failed to assign Dispatch Operator'),
      });
  }

  generateInvoice(cardId: number): void {
    const c = this.dispatchCards().find((x) => x.id === cardId);
    if (!c) return;
    this.api
      .post<any>('invoices', {
        route_card_id: c.id,
        customer_id: c.customer_id,
        invoice_type: 'Tax Invoice',
        tax_rate_pct: 18,
      })
      .subscribe({
        next: (inv) => {
          this.notify.success(`GST Tax Invoice ${inv.invoice_number || ''} generated!`);
          this.loadAll();
        },
        error: (err) => this.notify.error(err?.error?.error || 'Failed to generate invoice'),
      });
  }

  onCmmReportSelected(event: Event, cardId: number): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    this.api.post<any>(`route-cards/${cardId}/parse-cmm-report`, formData).subscribe({
      next: (res) => {
        if (this.finalQcDraft[cardId]) {
          this.finalQcDraft[cardId].dimension_notes = res.summary || 'CMM Report checked';
        }
        if (res.passed) {
          this.notify.success(`${res.summary} — Auto-passing Final QC!`);
          this.submitFinalQc(cardId, 'PASS');
        } else {
          this.notify.error(`${res.summary} — Out of tolerance detected!`);
        }
      },
      error: (err) => this.notify.error(err?.error?.error || 'Failed to parse CMM report PDF'),
    });
    input.value = '';
  }
}
