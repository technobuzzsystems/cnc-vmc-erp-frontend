import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { ROUTE_CARD_STAGES } from '../../core/constants/role.constants';

@Component({
  selector: 'app-route-card-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <a routerLink="/route-cards" class="text-xs font-bold text-slate-500 hover:text-emerald-700">← Back to Route Cards</a>
          @if (card(); as c) {
            <h1 class="text-2xl font-bold text-slate-900 mt-1">
              {{ c.route_card_no }} — {{ c.part_name }}
            </h1>
            <p class="text-sm text-slate-500">
              Customer: <strong>{{ c.customer?.company_name || c.customer_name || '—' }}</strong> • PO: <strong>{{ c.customer_po_no || '—' }}</strong> • Grade: <strong>{{ c.material_grade || '—' }}</strong> • Qty: <strong>{{ c.good_qty }}/{{ c.quantity }}</strong>
            </p>
          }
        </div>
        @if (card(); as c) {
          <div class="flex flex-wrap gap-2">
            <button (click)="api.openPdf('pdf/route-card/' + c.id)" class="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800">Route Card PDF</button>
            <button (click)="api.openPdf('pdf/job-work-challan/' + c.id + '?type=heat_treatment')" class="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700">HT Challan PDF</button>
            <button (click)="api.openPdf('pdf/qc-certificate/' + c.id)" class="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700">QC Cert PDF</button>
            <button (click)="api.openPdf('pdf/dispatch/' + c.id)" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700">Dispatch Pack PDF</button>
            @if (c.invoice_id) {
              <button (click)="api.openPdf('pdf/invoice/' + c.invoice_id)" class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700">GST Invoice PDF</button>
            }
          </div>
        }
      </div>

      @if (card(); as c) {
        <!-- 11-Stage Visual Progress Bar -->
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm overflow-x-auto">
          <div class="flex items-center gap-2 min-w-[900px]">
            @for (st of stages; track st.key) {
              <div
                class="flex-1 p-2.5 rounded-xl border text-center transition-all"
                [class.bg-emerald-600]="isStagePast(c.current_stage, st.order)"
                [class.text-white]="isStagePast(c.current_stage, st.order)"
                [class.border-emerald-600]="isStagePast(c.current_stage, st.order)"
                [class.bg-indigo-600]="c.current_stage === st.key"
                [class.text-white]="c.current_stage === st.key"
                [class.ring-2]="c.current_stage === st.key"
                [class.ring-indigo-200]="c.current_stage === st.key"
                [class.bg-slate-50]="!isStagePast(c.current_stage, st.order) && c.current_stage !== st.key"
                [class.text-slate-400]="!isStagePast(c.current_stage, st.order) && c.current_stage !== st.key"
              >
                <div class="text-[10px] font-bold opacity-80">Stage {{ st.order }}</div>
                <div class="text-xs font-bold truncate mt-0.5">{{ st.shortLabel }}</div>
              </div>
            }
          </div>
        </div>

        <!-- Tabs -->
        <div class="flex gap-2 border-b border-slate-200 pb-2">
          <button (click)="activeTab.set('workflow')" [class.bg-slate-900]="activeTab() === 'workflow'" [class.text-white]="activeTab() === 'workflow'" class="px-4 py-2 rounded-xl text-xs font-bold bg-white border border-slate-200">Stage Execution</button>
          <button (click)="loadTraceability()" [class.bg-slate-900]="activeTab() === 'traceability'" [class.text-white]="activeTab() === 'traceability'" class="px-4 py-2 rounded-xl text-xs font-bold bg-white border border-slate-200">Batch Traceability</button>
          <button (click)="loadCosting()" [class.bg-slate-900]="activeTab() === 'costing'" [class.text-white]="activeTab() === 'costing'" class="px-4 py-2 rounded-xl text-xs font-bold bg-white border border-slate-200">Actual vs. Estimated Costing</button>
        </div>

        @if (activeTab() === 'workflow') {
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <!-- Left 2 Cols: Active Stage Action Panel -->
            <div class="lg:col-span-2 space-y-5">
              <!-- Stage 1/2: Release PO -->
              @if (c.current_stage === 'QUOTE_PO') {
                <div class="bg-white rounded-2xl border border-indigo-200 p-5 space-y-3">
                  <h3 class="font-bold text-slate-900">Stage 2: Release Customer PO to Store / RM QC</h3>
                  <div class="grid grid-cols-2 gap-3 text-sm">
                    <input [(ngModel)]="poForm.customer_po_no" placeholder="Customer PO No." class="px-3 py-2 border rounded-xl" />
                    <input type="date" [(ngModel)]="poForm.customer_po_date" class="px-3 py-2 border rounded-xl" />
                  </div>
                  <button (click)="stageAction('RELEASE_PO', poForm)" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold">Release PO → RM QC</button>
                </div>
              }

              <!-- Stage 3: Raw Material Issue + RM QC Gate -->
              @if (c.current_stage === 'RM_QC') {
                <div class="bg-white rounded-2xl border border-indigo-200 p-5 space-y-4">
                  <h3 class="font-bold text-slate-900">Stage 3: Raw Material Issue &amp; Incoming RM QC Gate</h3>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <select [(ngModel)]="rmForm.rm_stock_id" class="px-3 py-2 border rounded-xl">
                      <option value="">Select RM Heat Lot from Store</option>
                      @for (lot of rmLots(); track lot.id) {
                        <option [value]="lot.id">{{ lot.grade }} | Heat: {{ lot.heat_number }} (Avail: {{ lot.quantity_available }} {{ lot.unit }})</option>
                      }
                    </select>
                    <input type="number" [(ngModel)]="rmForm.rm_issued_qty" placeholder="Issue Qty" class="px-3 py-2 border rounded-xl" />
                  </div>
                  <div class="flex flex-wrap gap-2">
                    <button (click)="issueRm()" class="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">Issue R.M. from Store</button>
                    @if (c.status === 'RM_HOLD_RETURN') {
                      <button (click)="returnRm()" class="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold">Return Failed R.M. to Vendor &amp; Reset</button>
                    }
                  </div>
                  <div class="border-t pt-4 space-y-3">
                    <p class="text-xs font-bold uppercase text-slate-500">RM QC Gate (Heat No: {{ c.rm_heat_number || 'Not Issued' }})</p>
                    <input [(ngModel)]="qcForm.defect_reason" placeholder="Inspection notes / failure reason" class="w-full px-3 py-2 border rounded-xl text-sm" />
                    <div class="flex gap-2">
                      <button (click)="submitQc('RM_QC', 'PASS')" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">RM QC PASS → Next Stage</button>
                      <button (click)="submitQc('RM_QC', 'FAIL')" class="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold">RM QC FAIL → Hold / Return to Vendor</button>
                    </div>
                  </div>
                </div>
              }

              <!-- Stage 4: 5-Stage Sequential Heat Treatment -->
              @if (c.current_stage === 'HEAT_TREATMENT') {
                <div class="bg-white rounded-2xl border border-amber-300 p-5 space-y-4">
                  <div class="flex items-center justify-between">
                    <h3 class="font-bold text-slate-900">Stage 4: Heat Treatment (5 Sequential Sub-Processes)</h3>
                    <button (click)="createHtChallan()" class="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold">Generate Vendor Challan</button>
                  </div>
                  <div class="space-y-2">
                    @for (step of c.heatTreatments; track step.id) {
                      <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                        <div>
                          <span class="font-bold text-sm text-slate-900">Step {{ step.step_order }}: {{ step.process_name }}</span>
                          <span class="ml-2 px-2 py-0.5 rounded text-[11px] font-bold bg-white border">{{ step.status }}</span>
                          @if (step.actual_hardness) {
                            <span class="ml-2 text-xs text-slate-500">Hardness: {{ step.actual_hardness }}</span>
                          }
                        </div>
                        @if (step.status !== 'COMPLETED' && step.status !== 'SKIPPED') {
                          <div class="flex gap-1.5">
                            <button (click)="updateHtStep(step.id, 'COMPLETED')" class="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold">Mark Complete</button>
                            <button (click)="updateHtStep(step.id, 'SKIPPED')" class="px-3 py-1 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold">Skip</button>
                          </div>
                        }
                      </div>
                    }
                  </div>
                </div>
              }

              <!-- Stages 5, 6, 7: Roughing / CNC / VMC Floor Operations & QC Gates -->
              @if (c.current_stage === 'ROUGHING' || c.current_stage === 'CNC_QC' || c.current_stage === 'VMC_QC') {
                <div class="bg-white rounded-2xl border border-indigo-200 p-5 space-y-4">
                  <h3 class="font-bold text-slate-900">Shop-Floor Machining — {{ c.current_stage }}</h3>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                    <select [(ngModel)]="opForm.machine_id" class="px-3 py-2 border rounded-xl">
                      <option value="">Select Machine</option>
                      @for (m of machines(); track m.id) {
                        <option [value]="m.id">{{ m.name }} ({{ m.type }})</option>
                      }
                    </select>
                    <input [(ngModel)]="opForm.program_no" placeholder="Program No." class="px-3 py-2 border rounded-xl" />
                    <input type="number" [(ngModel)]="opForm.run_time_mins" placeholder="Run Time (mins)" class="px-3 py-2 border rounded-xl" />
                    <input type="number" [(ngModel)]="opForm.output_qty" placeholder="Output Qty" class="px-3 py-2 border rounded-xl" />
                  </div>
                  <div class="flex flex-wrap gap-2">
                    <button (click)="startOp(c.current_stage)" class="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Start {{ c.current_stage }}</button>
                    <button (click)="completeLatestOp(c.current_stage)" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Complete &amp; Log Output</button>
                  </div>

                  @if (c.current_stage === 'CNC_QC' || c.current_stage === 'VMC_QC') {
                    <div class="border-t pt-4 space-y-3">
                      <p class="text-xs font-bold uppercase text-indigo-700">{{ c.current_stage }} Quality Gate</p>
                      <div class="grid grid-cols-3 gap-2 text-sm">
                        <input type="number" [(ngModel)]="qcForm.passed_qty" placeholder="Passed Qty" class="px-3 py-2 border rounded-xl" />
                        <input type="number" [(ngModel)]="qcForm.rework_qty" placeholder="Rework Qty" class="px-3 py-2 border rounded-xl" />
                        <input type="number" [(ngModel)]="qcForm.rejected_qty" placeholder="Rejected (Scrap)" class="px-3 py-2 border rounded-xl" />
                      </div>
                      <input [(ngModel)]="qcForm.defect_reason" placeholder="Dimension notes / defect reason" class="w-full px-3 py-2 border rounded-xl text-sm" />
                      <div class="flex flex-wrap gap-2">
                        <button (click)="submitQc(c.current_stage, 'PASS')" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">PASS → Next Stage</button>
                        <button (click)="submitQc(c.current_stage, 'REWORK')" class="px-4 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold">REWORK Loop</button>
                        <button (click)="submitQc(c.current_stage, 'REJECT')" class="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold">REJECT → Scrap Log</button>
                      </div>
                    </div>
                  }
                </div>
              }

              <!-- Stage 8: Coating -->
              @if (c.current_stage === 'COATING') {
                <div class="bg-white rounded-2xl border border-emerald-200 p-5 space-y-3">
                  <h3 class="font-bold text-slate-900">Stage 8: Surface Coating ({{ c.coating_type }})</h3>
                  <div class="grid grid-cols-3 gap-3 text-sm">
                    <input [(ngModel)]="coatForm.coating_batch_no" placeholder="Batch No." class="px-3 py-2 border rounded-xl" />
                    <input type="number" [(ngModel)]="coatForm.coating_completed_qty" placeholder="Completed Qty" class="px-3 py-2 border rounded-xl" />
                    <input type="number" [(ngModel)]="coatForm.coating_cost" placeholder="Coating Cost (₹)" class="px-3 py-2 border rounded-xl" />
                  </div>
                  <div class="flex gap-2">
                    <button (click)="stageAction('SEND_COATING', coatForm)" class="px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold">Send for Coating / Challan</button>
                    <button (click)="stageAction('COMPLETE_COATING', coatForm)" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Complete Coating → Final QC</button>
                  </div>
                </div>
              }

              <!-- Stage 9: Final Inspection -->
              @if (c.current_stage === 'FINAL_INSPECTION') {
                <div class="bg-white rounded-2xl border border-indigo-200 p-5 space-y-3">
                  <h3 class="font-bold text-slate-900">Stage 9: Final Inspection &amp; Digital Sign-Off</h3>
                  <input [(ngModel)]="qcForm.dimension_notes" placeholder="Dimensional, visual & coating sign-off remarks" class="w-full px-3 py-2 border rounded-xl text-sm" />
                  <div class="flex gap-2">
                    <button (click)="submitQc('FINAL_INSPECTION', 'PASS')" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">PASS &amp; Sign-Off → Marking</button>
                    <button (click)="submitQc('FINAL_INSPECTION', 'REWORK')" class="px-4 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold">REWORK</button>
                    <button (click)="submitQc('FINAL_INSPECTION', 'HOLD')" class="px-4 py-2 rounded-xl bg-slate-700 text-white text-xs font-bold">HOLD</button>
                  </div>
                </div>
              }

              <!-- Stage 10: Marking -->
              @if (c.current_stage === 'MARKING') {
                <div class="bg-white rounded-2xl border border-emerald-200 p-5 space-y-3">
                  <h3 class="font-bold text-slate-900">Stage 10: Part Marking &amp; Serial / QR Traceability</h3>
                  <div class="grid grid-cols-3 gap-3 text-sm">
                    <input [(ngModel)]="markForm.marking_serial_from" placeholder="Serial From (auto if blank)" class="px-3 py-2 border rounded-xl" />
                    <input [(ngModel)]="markForm.marking_serial_to" placeholder="Serial To (auto if blank)" class="px-3 py-2 border rounded-xl" />
                    <input type="number" [(ngModel)]="markForm.marking_cost" placeholder="Marking Cost (₹)" class="px-3 py-2 border rounded-xl" />
                  </div>
                  <button (click)="stageAction('COMPLETE_MARKING', markForm)" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Complete Marking → Dispatch &amp; Billing</button>
                </div>
              }

              <!-- Stage 11: Dispatch & Billing -->
              @if (c.current_stage === 'DISPATCH_BILLING') {
                <div class="bg-white rounded-2xl border border-slate-900 p-5 space-y-3">
                  <h3 class="font-bold text-slate-900">Stage 11: Dispatch, Delivery Challan &amp; GST Billing</h3>
                  <div class="grid grid-cols-2 gap-3 text-sm">
                    <input [(ngModel)]="dispatchForm.transporter_name" placeholder="Transporter Name" class="px-3 py-2 border rounded-xl" />
                    <input [(ngModel)]="dispatchForm.vehicle_no" placeholder="Vehicle Number" class="px-3 py-2 border rounded-xl" />
                  </div>
                  <div class="flex flex-wrap gap-2">
                    @if (!c.invoice_id) {
                      <button (click)="generateInvoice()" class="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Generate GST Tax Invoice</button>
                    }
                    <button (click)="stageAction('DISPATCH_AND_COMPLETE', dispatchForm)" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Mark Dispatched &amp; Close Route Card</button>
                  </div>
                </div>
              }

              <!-- Stage History Timeline -->
              <div class="bg-white rounded-2xl border border-slate-200 p-5">
                <h3 class="text-sm font-bold text-slate-900 mb-3">Stage-Gate Audit Log</h3>
                <div class="space-y-2 max-h-72 overflow-y-auto text-xs">
                  @for (log of c.stageLogs; track log.id) {
                    <div class="flex justify-between gap-2 border-b border-slate-100 pb-2">
                      <div>
                        <span class="font-bold text-slate-800">{{ log.action }}</span>
                        <span class="text-slate-500"> ({{ log.from_stage || 'START' }} → {{ log.to_stage }})</span>
                        @if (log.notes) { <p class="text-slate-600 mt-0.5">{{ log.notes }}</p> }
                      </div>
                      <div class="text-right text-slate-400 shrink-0">
                        <div>{{ log.performed_by_name }}</div>
                        <div>{{ log.created_at | date: 'short' }}</div>
                      </div>
                    </div>
                  }
                </div>
              </div>
            </div>

            <!-- Right Column: Quick Summary & Controls -->
            <div class="space-y-4">
              <div class="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 text-sm">
                <h3 class="font-bold text-slate-900 mb-2">Live Status Summary</h3>
                <div class="flex justify-between"><span class="text-slate-500">Status</span><span class="font-bold">{{ c.status }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">RM Heat No</span><span class="font-mono text-xs font-bold">{{ c.rm_heat_number || '—' }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">RM QC</span><span class="font-bold">{{ c.rm_qc_status }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Heat Treat</span><span class="font-bold">{{ c.heat_treatment_status }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">CNC QC</span><span class="font-bold">{{ c.cnc_qc_status }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">VMC QC</span><span class="font-bold">{{ c.vmc_qc_status }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Final QC</span><span class="font-bold">{{ c.final_qc_status }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Invoice No</span><span class="font-bold">{{ c.invoice_no || '—' }}</span></div>
                <div class="pt-3 border-t flex gap-2">
                  @if (c.status === 'ACTIVE') {
                    <button (click)="stageAction('HOLD', {})" class="flex-1 py-1.5 rounded-lg bg-amber-100 text-amber-800 text-xs font-bold">Hold Job</button>
                  }
                  @if (c.status === 'HOLD') {
                    <button (click)="stageAction('RESUME', {})" class="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">Resume Job</button>
                  }
                </div>
              </div>
            </div>
          </div>
        }

        @if (activeTab() === 'traceability' && traceability(); as tr) {
          <div class="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-sm">
            <h2 class="text-lg font-bold text-slate-900">End-to-End Batch Traceability — {{ tr.route_card_no }}</h2>
            <pre class="bg-slate-900 text-emerald-300 p-4 rounded-xl text-xs overflow-x-auto max-h-[520px]">{{ tr | json }}</pre>
          </div>
        }

        @if (activeTab() === 'costing' && costing(); as cost) {
          <div class="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-sm">
            <h2 class="text-lg font-bold text-slate-900">Actual vs. Estimated Costing — {{ cost.route_card_no }}</h2>
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div class="p-4 rounded-xl bg-slate-50"><p class="text-xs text-slate-500">Estimated Cost</p><p class="text-xl font-black">₹{{ cost.estimated.total_estimated_cost | number: '1.0-2' }}</p></div>
              <div class="p-4 rounded-xl bg-slate-50"><p class="text-xs text-slate-500">Actual Cost</p><p class="text-xl font-black">₹{{ cost.actual.total_actual_cost | number: '1.0-2' }}</p></div>
              <div class="p-4 rounded-xl bg-slate-50"><p class="text-xs text-slate-500">Revenue / Quoted</p><p class="text-xl font-black text-emerald-700">₹{{ cost.revenue | number: '1.0-2' }}</p></div>
              <div class="p-4 rounded-xl bg-slate-50"><p class="text-xs text-slate-500">Actual Profit ({{ cost.actual_margin_pct }}%)</p><p class="text-xl font-black">₹{{ cost.actual_profit | number: '1.0-2' }}</p></div>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class RouteCardDetailComponent implements OnInit {
  readonly api = inject(ApiService);
  private readonly notify = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);

  readonly stages = ROUTE_CARD_STAGES;
  card = signal<any>(null);
  rmLots = signal<any[]>([]);
  machines = signal<any[]>([]);
  activeTab = signal<'workflow' | 'traceability' | 'costing'>('workflow');
  traceability = signal<any>(null);
  costing = signal<any>(null);

  poForm: any = { customer_po_no: '', customer_po_date: '' };
  rmForm: any = { rm_stock_id: '', rm_issued_qty: 10 };
  opForm: any = { machine_id: '', program_no: '', run_time_mins: 60, output_qty: 10 };
  qcForm: any = { passed_qty: null, rework_qty: 0, rejected_qty: 0, defect_reason: '', dimension_notes: '' };
  coatForm: any = { coating_batch_no: '', coating_completed_qty: null, coating_cost: 0 };
  markForm: any = { marking_serial_from: '', marking_serial_to: '', marking_cost: 0 };
  dispatchForm: any = { transporter_name: '', vehicle_no: '' };

  private cardId = 0;

  ngOnInit(): void {
    this.route.params.subscribe((p) => {
      this.cardId = Number(p['id']);
      this.loadCard();
    });
    this.api.get<any>('rm-inventory').subscribe({ next: (res) => this.rmLots.set(res.data || []) });
    this.api.get<any>('machines', { limit: 100 }).subscribe({ next: (res) => this.machines.set(res.machines || []) });
  }

  loadCard(): void {
    this.api.get<any>(`route-cards/${this.cardId}`).subscribe({
      next: (res) => {
        this.card.set(res.data);
        this.opForm.output_qty = res.data.good_qty;
        this.qcForm.passed_qty = res.data.good_qty;
        this.coatForm.coating_completed_qty = res.data.good_qty;
      },
    });
  }

  isStagePast(currentKey: string, order: number): boolean {
    const cur = this.stages.find((s) => s.key === currentKey)?.order ?? 0;
    return order < cur || currentKey === 'COMPLETED';
  }

  issueRm(): void {
    this.api.post<any>(`route-cards/${this.cardId}/rm-issue`, this.rmForm).subscribe({
      next: (res) => { this.card.set(res.data); this.notify.success('Raw material issued'); },
      error: (err) => this.notify.error(err.error?.error || 'RM issue failed'),
    });
  }

  returnRm(): void {
    this.api.post<any>(`route-cards/${this.cardId}/rm-return`, { restock_to_store: true }).subscribe({
      next: (res) => { this.card.set(res.data); this.notify.success('Failed RM returned to vendor'); },
      error: (err) => this.notify.error(err.error?.error || 'RM return failed'),
    });
  }

  createHtChallan(): void {
    this.api.post<any>(`route-cards/${this.cardId}/heat-treatment/challan`, { mode: 'VENDOR' }).subscribe({
      next: (res) => { this.card.set(res.data); this.notify.success('Heat Treatment Challan generated'); },
      error: (err) => this.notify.error(err.error?.error || 'Failed to generate challan'),
    });
  }

  updateHtStep(stepId: number, status: string): void {
    this.api.patch<any>(`route-cards/${this.cardId}/heat-treatment/${stepId}`, { status }).subscribe({
      next: (res) => { this.card.set(res.data); this.notify.success(`Heat Treat step → ${status}`); },
      error: (err) => this.notify.error(err.error?.error || 'Failed to update step'),
    });
  }

  startOp(stage: string): void {
    this.api.post<any>(`route-cards/${this.cardId}/operations/start`, { ...this.opForm, stage }).subscribe({
      next: (res) => { this.card.set(res.data.routeCard); this.notify.success(`${stage} run started`); },
      error: (err) => this.notify.error(err.error?.error || 'Failed to start operation'),
    });
  }

  completeLatestOp(stage: string): void {
    const actionMap: Record<string, string> = { ROUGHING: 'COMPLETE_ROUGHING', CNC_QC: 'COMPLETE_CNC', VMC_QC: 'COMPLETE_VMC' };
    this.stageAction(actionMap[stage], this.opForm);
  }

  submitQc(qcGate: string, decision: string): void {
    this.api.post<any>(`route-cards/${this.cardId}/qc-gate`, { ...this.qcForm, qc_gate: qcGate, decision }).subscribe({
      next: (res) => { this.card.set(res.data); this.notify.success(`${qcGate} → ${decision}`); },
      error: (err) => this.notify.error(err.error?.error || 'QC submission failed'),
    });
  }

  stageAction(action: string, extra: any): void {
    this.api.post<any>(`route-cards/${this.cardId}/stage-action`, { action, ...extra }).subscribe({
      next: (res) => { this.card.set(res.data); this.notify.success(`Action ${action} completed`); },
      error: (err) => this.notify.error(err.error?.error || 'Stage action failed'),
    });
  }

  generateInvoice(): void {
    const c = this.card();
    if (!c) return;
    this.api.post<any>('invoices', { route_card_id: c.id, customer_id: c.customer_id, invoice_type: 'Tax Invoice', tax_rate_pct: 18 }).subscribe({
      next: (inv) => {
        this.notify.success(`GST Invoice ${inv.invoice_number} created`);
        this.loadCard();
      },
      error: (err) => this.notify.error(err.error?.error || 'Invoice creation failed'),
    });
  }

  loadTraceability(): void {
    this.activeTab.set('traceability');
    this.api.get<any>(`route-cards/${this.cardId}/traceability`).subscribe({
      next: (res) => this.traceability.set(res.data),
    });
  }

  loadCosting(): void {
    this.activeTab.set('costing');
    this.api.get<any>(`route-cards/${this.cardId}/cost-comparison`).subscribe({
      next: (res) => this.costing.set(res.data),
    });
  }
}
