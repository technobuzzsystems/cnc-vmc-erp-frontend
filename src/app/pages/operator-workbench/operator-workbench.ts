import { Component, OnDestroy, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { stagePlanKeys } from '../../core/constants/role.constants';

type OperatorStage = 'HEAT_TREATMENT' | 'RUSTING' | 'CNC_QC' | 'VMC_QC' | 'COATING' | 'DISPATCH_BILLING';

interface StageMeta {
  title: string;
  subtitle: string;
  badge: string;
  accentBg: string;
  accentBorder: string;
  nextStageHint: string;
}

const STAGE_META: Record<OperatorStage, StageMeta> = {
  HEAT_TREATMENT: {
    title: 'Heat Treatment Operator Workbench',
    subtitle: 'Update live status (In Process / Completed / Skipped) & Qty across all 5 Heat Treatment sub-processes',
    badge: 'Stage 3 • 5 Heat Treat Processes',
    accentBg: 'bg-amber-600',
    accentBorder: 'border-amber-200',
    nextStageHint: 'Rusting / CNC Machining',
  },
  RUSTING: {
    title: 'Rusting Operator Workbench',
    subtitle: 'Manage Rusting OUT / IN entries, perform Rusting QC inspection & forward OK parts to CNC',
    badge: 'Stage 4 • Rusting + QC',
    accentBg: 'bg-orange-600',
    accentBorder: 'border-orange-200',
    nextStageHint: 'CNC Machining',
  },
  CNC_QC: {
    title: 'CNC Operator Workbench',
    subtitle: 'Run CNC machining operations, complete CNC QC inspection & pass OK parts to VMC',
    badge: 'Stage 5 • CNC + QC Gate',
    accentBg: 'bg-indigo-600',
    accentBorder: 'border-indigo-200',
    nextStageHint: 'VMC Machining',
  },
  VMC_QC: {
    title: 'VMC Operator Workbench',
    subtitle: 'Run VMC machining operations, complete VMC QC inspection & pass OK parts to Coating / Final QC',
    badge: 'Stage 6 • VMC + QC Gate',
    accentBg: 'bg-violet-600',
    accentBorder: 'border-violet-200',
    nextStageHint: 'Coating / Admin Final Inspection',
  },
  COATING: {
    title: 'Coating Operator Workbench',
    subtitle: 'Manage Coating OUT / IN entries, perform Coating QC inspection & hand over to Admin Final Inspection',
    badge: 'Stage 7 • Coating + QC',
    accentBg: 'bg-teal-600',
    accentBorder: 'border-teal-200',
    nextStageHint: 'Admin Final Inspection',
  },
  DISPATCH_BILLING: {
    title: 'My Assigned Dispatch Queue',
    subtitle: 'View Job Cards assigned to you by Admin, print Dispatch Pack / GST Invoice & complete dispatch',
    badge: 'Stage 10 • Assigned Dispatches',
    accentBg: 'bg-emerald-600',
    accentBorder: 'border-emerald-200',
    nextStageHint: 'Completed & Dispatched',
  },
};

@Component({
  selector: 'app-operator-workbench',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-5">
      <!-- Top Role Banner -->
      <div class="bg-white rounded-2xl border p-5 shadow-sm flex flex-wrap items-center justify-between gap-4" [ngClass]="meta().accentBorder">
        <div>
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold text-white uppercase tracking-wide" [ngClass]="meta().accentBg">
              {{ meta().badge }}
            </span>
            <span class="text-xs font-semibold text-slate-500">
              Logged in as <strong>{{ auth.currentUser()?.full_name || auth.currentUser()?.username }}</strong>
            </span>
          </div>
          <h1 class="text-2xl font-extrabold text-slate-900 mt-1.5">{{ meta().title }}</h1>
          <p class="text-xs text-slate-500 mt-0.5">{{ meta().subtitle }}</p>
        </div>
        <div class="flex items-center gap-2">
          <div class="px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-center">
            <p class="text-[10px] font-bold uppercase text-slate-400">Active Queue</p>
            <p class="text-xl font-black text-slate-900">{{ cards().length }}</p>
          </div>
          <button
            (click)="loadQueue()"
            class="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            ↻ Refresh Queue
          </button>
        </div>
      </div>

      <!-- Main Split Layout: Left Queue List + Right Action Workspace -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <!-- Left Column: Stage Queue -->
        <div class="lg:col-span-4 space-y-3">
          <div class="bg-white rounded-2xl border border-slate-200 p-3 space-y-2">
            <input
              [(ngModel)]="searchTerm"
              placeholder="Search RC No, Part, Customer, PO..."
              class="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white"
            />
          </div>

          @if (loading()) {
            <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
              Loading your work queue...
            </div>
          } @else {
            <div class="space-y-2.5 max-h-[72vh] overflow-y-auto pr-1">
              @for (rc of filteredCards(); track rc.id) {
                <button
                  type="button"
                  (click)="selectCard(rc.id)"
                  class="w-full text-left p-4 rounded-2xl border transition-all cursor-pointer"
                  [ngClass]="
                    selectedCard()?.id === rc.id
                      ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'
                  "
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-xs font-extrabold" [ngClass]="selectedCard()?.id === rc.id ? 'text-emerald-300' : 'text-emerald-700'">
                      {{ rc.route_card_no }}
                    </span>
                    <span
                      class="px-2 py-0.5 rounded-full text-[10px] font-bold"
                      [ngClass]="
                        rc.status === 'REWORK'
                          ? 'bg-amber-500 text-white'
                          : selectedCard()?.id === rc.id
                          ? 'bg-white/15 text-white'
                          : 'bg-slate-100 text-slate-700'
                      "
                    >
                      {{ rc.status }}
                    </span>
                  </div>
                  <p class="font-bold text-sm mt-1 truncate">{{ rc.part_name }}</p>
                  <p class="text-[11px] mt-0.5 truncate" [ngClass]="selectedCard()?.id === rc.id ? 'text-slate-300' : 'text-slate-500'">
                    {{ rc.customer?.company_name || rc.customer_name || '—' }} • PO: {{ rc.customer_po_no || '—' }}
                  </p>
                  <div class="flex items-center justify-between mt-2.5 pt-2 border-t text-[11px]" [ngClass]="selectedCard()?.id === rc.id ? 'border-white/15 text-slate-200' : 'border-slate-100 text-slate-600'">
                    <span>Good Qty: <strong>{{ rc.good_qty }} / {{ rc.quantity }} Pcs</strong></span>
                    @if (stage() === 'HEAT_TREATMENT') {
                      <span class="font-bold text-amber-400">{{ getActiveHtLabel(rc) }}</span>
                    } @else if (stage() === 'DISPATCH_BILLING') {
                      <span class="font-bold">{{ rc.invoice_no || 'No Invoice Yet' }}</span>
                    } @else {
                      <span>Due: {{ rc.due_date || '—' }}</span>
                    }
                  </div>
                </button>
              } @empty {
                <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-2">
                  <p class="text-sm font-bold text-slate-700">No Pending Jobs in Queue</p>
                  <p class="text-xs text-slate-400">
                    @if (stage() === 'DISPATCH_BILLING') {
                      Jobs assigned to you by Admin for Dispatch will appear here automatically.
                    } @else {
                      When a Job Card reaches this stage, it will appear here ready for action.
                    }
                  </p>
                </div>
              }
            </div>
          }
        </div>

        <!-- Right Column: Selected Job Card Workbench -->
        <div class="lg:col-span-8">
          @if (!selectedCard()) {
            <div class="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
              <p class="text-base font-bold text-slate-600">Select a Job Card from the left queue</p>
              <p class="text-xs mt-1">All stage actions, QC inspection &amp; next-stage handover controls will open here.</p>
            </div>
          } @else if (selectedCard(); as c) {
            <div class="space-y-4">
              <!-- Job Header Card -->
              <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="font-mono text-sm font-black text-emerald-700">{{ c.route_card_no }}</span>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">{{ c.priority }} Priority</span>
                      @if (c.status === 'REWORK') {
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white">REWORK REQUIRED</span>
                      }
                    </div>
                    <h2 class="text-xl font-extrabold text-slate-900 mt-1">{{ c.part_name }}</h2>
                    <p class="text-xs text-slate-500 mt-0.5">
                      Customer: <strong>{{ c.customer?.company_name || c.customer_name || '—' }}</strong> •
                      Material: <strong>{{ c.material_grade || '—' }}</strong> •
                      Heat No: <strong class="font-mono">{{ c.rm_heat_number || '—' }}</strong>
                    </p>
                  </div>
                  <div class="flex items-center gap-2">
                    <button
                      (click)="api.openPdf('pdf/route-card/' + c.id)"
                      class="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      Job Card PDF
                    </button>
                    <a
                      [routerLink]="['/route-cards', c.id]"
                      class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                    >
                      Full Details →
                    </a>
                  </div>
                </div>

                <!-- Live Qty Strip -->
                <div class="grid grid-cols-4 gap-2.5 mt-4 pt-3 border-t border-slate-100 text-center">
                  <div class="p-2.5 rounded-xl bg-slate-50">
                    <p class="text-[10px] font-bold uppercase text-slate-400">Ordered</p>
                    <p class="text-base font-black text-slate-900">{{ c.quantity }} Pcs</p>
                  </div>
                  <div class="p-2.5 rounded-xl bg-emerald-50">
                    <p class="text-[10px] font-bold uppercase text-emerald-700">Available Good</p>
                    <p class="text-base font-black text-emerald-800">{{ c.good_qty }} Pcs</p>
                  </div>
                  <div class="p-2.5 rounded-xl bg-amber-50">
                    <p class="text-[10px] font-bold uppercase text-amber-700">Rework</p>
                    <p class="text-base font-black text-amber-800">{{ c.rework_qty }} Pcs</p>
                  </div>
                  <div class="p-2.5 rounded-xl bg-rose-50">
                    <p class="text-[10px] font-bold uppercase text-rose-700">Rejected / Scrap</p>
                    <p class="text-base font-black text-rose-800">{{ c.rejected_qty }} Pcs</p>
                  </div>
                </div>
              </div>

              <!-- ============================================================ -->
              <!-- WORKBENCH 1: HEAT TREATMENT (5 SEQUENTIAL PROCESSES + QTY)   -->
              <!-- ============================================================ -->
              @if (stage() === 'HEAT_TREATMENT') {
                <div class="bg-white rounded-2xl border-2 border-amber-200 p-5 space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 class="text-base font-extrabold text-slate-900">5 Heat Treatment Sub-Processes (Live Status &amp; Qty)</h3>
                      <p class="text-xs text-slate-500">
                        Update each process to <strong>In Process</strong> or <strong>Completed</strong> with exact Quantity — Admin sees this live on Dashboard!
                      </p>
                    </div>
                    <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-900">
                      Mode: {{ c.heat_treatment_mode === 'VENDOR' ? ('Outsourced — ' + (c.heatTreatmentVendor?.vendor_name || 'Vendor')) : (c.heat_treatment_department || 'In-House Furnace') }}
                    </span>
                  </div>

                  <div class="space-y-3">
                    @for (step of c.heatTreatments || []; track step.id) {
                      <div
                        class="p-4 rounded-2xl border-2 transition-all"
                        [ngClass]="
                          step.status === 'IN_PROGRESS'
                            ? 'bg-amber-50 border-amber-400 shadow-sm'
                            : step.status === 'COMPLETED'
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : step.status === 'SKIPPED'
                            ? 'bg-slate-50 border-slate-200 opacity-70'
                            : 'bg-white border-slate-200'
                        "
                      >
                        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                          <div class="flex items-center gap-2.5">
                            <span
                              class="w-7 h-7 rounded-full flex items-center justify-center text-xs font-black"
                              [ngClass]="
                                step.status === 'COMPLETED'
                                  ? 'bg-emerald-600 text-white'
                                  : step.status === 'IN_PROGRESS'
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-slate-200 text-slate-700'
                              "
                            >
                              {{ step.step_order }}
                            </span>
                            <div>
                              <h4 class="text-sm font-extrabold text-slate-900">{{ step.process_name }}</h4>
                              @if (step.started_at || step.completed_at) {
                                <p class="text-[10px] text-slate-500">
                                  @if (step.started_at) { Started: {{ step.started_at | date: 'dd MMM HH:mm' }} }
                                  @if (step.completed_at) { • Done: {{ step.completed_at | date: 'dd MMM HH:mm' }} }
                                </p>
                              }
                            </div>
                          </div>
                          <span
                            class="px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase"
                            [ngClass]="
                              step.status === 'IN_PROGRESS'
                                ? 'bg-amber-500 text-white'
                                : step.status === 'COMPLETED'
                                ? 'bg-emerald-600 text-white'
                                : step.status === 'SKIPPED'
                                ? 'bg-slate-200 text-slate-600'
                                : 'bg-slate-100 text-slate-700'
                            "
                          >
                            {{ step.status === 'IN_PROGRESS' ? '● IN PROCESS' : step.status }}
                          </span>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                          <div>
                            <label class="block text-[11px] font-bold text-slate-700 mb-1">Qty in Process (Pcs)</label>
                            <input
                              type="number"
                              min="0"
                              [max]="c.quantity"
                              [(ngModel)]="htDraft[step.id].qty"
                              [disabled]="step.status === 'COMPLETED' || step.status === 'SKIPPED'"
                              class="w-full px-2.5 py-1.5 border border-slate-300 rounded-xl bg-white font-bold"
                            />
                          </div>
                          <div>
                            <label class="block text-[11px] font-bold text-slate-700 mb-1">Temp (°C)</label>
                            <input
                              [(ngModel)]="htDraft[step.id].temperature_c"
                              placeholder="e.g. 850"
                              [disabled]="step.status === 'COMPLETED' || step.status === 'SKIPPED'"
                              class="w-full px-2.5 py-1.5 border border-slate-300 rounded-xl bg-white"
                            />
                          </div>
                          <div>
                            <label class="block text-[11px] font-bold text-slate-700 mb-1">Actual Hardness</label>
                            <input
                              [(ngModel)]="htDraft[step.id].actual_hardness"
                              placeholder="e.g. 54 HRC"
                              [disabled]="step.status === 'COMPLETED' || step.status === 'SKIPPED'"
                              class="w-full px-2.5 py-1.5 border border-slate-300 rounded-xl bg-white"
                            />
                          </div>
                          <div>
                            <label class="block text-[11px] font-bold text-slate-700 mb-1">Remarks</label>
                            <input
                              [(ngModel)]="htDraft[step.id].remarks"
                              placeholder="Furnace / batch note"
                              [disabled]="step.status === 'COMPLETED' || step.status === 'SKIPPED'"
                              class="w-full px-2.5 py-1.5 border border-slate-300 rounded-xl bg-white"
                            />
                          </div>
                        </div>

                        @if (step.status !== 'COMPLETED' && step.status !== 'SKIPPED') {
                          <div class="flex flex-wrap gap-2 mt-3 pt-3 border-t border-slate-200/70">
                            @if (step.status !== 'IN_PROGRESS') {
                              <button
                                (click)="updateHtStep(c.id, step.id, 'IN_PROGRESS')"
                                class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                              >
                                ▶ Start (Mark In Process)
                              </button>
                            } @else {
                              <button
                                (click)="updateHtStep(c.id, step.id, 'IN_PROGRESS')"
                                class="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                              >
                                💾 Save In-Process Qty / Temp
                              </button>
                            }
                            <button
                              (click)="updateHtStep(c.id, step.id, 'COMPLETED')"
                              class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                            >
                              ✓ Mark Process Completed
                            </button>
                            <button
                              (click)="updateHtStep(c.id, step.id, 'SKIPPED')"
                              class="px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                            >
                              Skip Step
                            </button>
                          </div>
                        }
                      </div>
                    }
                  </div>

                  <!-- Vendor OUT / IN Settlement Banner if Outsourced -->
                  @if (c.heat_treatment_mode === 'VENDOR' && c.heat_treatment_status === 'OUT_SENT' && !c.heat_treatment_returned_at) {
                    <div class="p-4 rounded-xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-3">
                      <div class="text-xs text-rose-900">
                        <p class="font-bold">Outsourced Heat Treatment Pending Material IN</p>
                        <p class="mt-0.5">Once all 5 sub-processes are done and vendor returns the parts, record the Material IN entry to send to {{ meta().nextStageHint }}.</p>
                      </div>
                      <a [routerLink]="['/route-cards', c.id]" class="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold">
                        Open IN/OUT Form →
                      </a>
                    </div>
                  }
                </div>
              }

              <!-- ============================================================ -->
              <!-- WORKBENCH 2 & 5: RUSTING & COATING (OUT + IN + QC INSPECTION)-->
              <!-- ============================================================ -->
              @if (stage() === 'RUSTING' || stage() === 'COATING') {
                <div class="bg-white rounded-2xl border-2 p-5 space-y-5" [ngClass]="meta().accentBorder">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 class="text-base font-extrabold text-slate-900">
                        {{ stage() === 'RUSTING' ? 'Rusting Process & QC Inspection' : 'Surface Coating Process & QC Inspection' }}
                      </h3>
                      <p class="text-xs text-slate-500">
                        Step 1: Send OUT (In-House / Vendor) → Step 2: Receive IN + QC Inspect → Send OK Qty to <strong>{{ forwardHint(c) }}</strong>.
                      </p>
                    </div>
                    <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-slate-100 text-slate-800">
                      OUT: {{ getProcStats(c, stage()).outQty }} | IN: {{ getProcStats(c, stage()).inQty }} | Pending: {{ getProcStats(c, stage()).pendingQty }} Pcs
                    </span>
                  </div>

                  <!-- Step 1: OUT Entry -->
                  <div class="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-3">
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-extrabold uppercase text-amber-900">Step 1: Material OUT Entry (Send for Processing)</span>
                      <span class="text-[11px] font-semibold text-amber-800">Remaining in Shop: {{ getProcStats(c, stage()).availableInShop }} Pcs</span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label class="block font-bold text-slate-700 mb-1">Mode</label>
                        <select [(ngModel)]="procOutForm.mode" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                          <option value="IN_HOUSE">In-House</option>
                          <option value="VENDOR">Outsourced Vendor</option>
                        </select>
                      </div>
                      @if (procOutForm.mode === 'VENDOR') {
                        <div>
                          <label class="block font-bold text-slate-700 mb-1">Vendor</label>
                          <select [(ngModel)]="procOutForm.vendor_id" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                            <option value="">— Select Vendor —</option>
                            @for (v of vendors(); track v.id) {
                              <option [value]="v.id">{{ v.vendor_name }}</option>
                            }
                          </select>
                        </div>
                      } @else {
                        <div>
                          <label class="block font-bold text-slate-700 mb-1">In-House Bay / Dept</label>
                          <input [(ngModel)]="procOutForm.vendor_or_dept_name" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                        </div>
                      }
                      <div>
                        <label class="block font-bold text-amber-900 mb-1">Qty to Send OUT (Pcs)</label>
                        <input type="number" [(ngModel)]="procOutForm.quantity" min="1" class="w-full px-3 py-2 border-2 border-amber-300 rounded-xl bg-white font-bold" />
                      </div>
                    </div>
                    <button
                      (click)="submitProcessOut(c.id)"
                      [disabled]="getProcStats(c, stage()).availableInShop <= 0"
                      class="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                    >
                      ↑ Record {{ stage() === 'RUSTING' ? 'Rusting' : 'Coating' }} OUT Entry
                    </button>
                  </div>

                  <!-- Step 2: IN Entry + QC Inspection + Send to Next Stage -->
                  <div class="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-3">
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-extrabold uppercase text-emerald-900">
                        Step 2: Receive IN + QC Inspection &amp; Forward to {{ forwardHint(c) }}
                      </span>
                      <span class="text-[11px] font-bold text-emerald-800">Pending to Inspect: {{ getProcStats(c, stage()).pendingQty }} Pcs</span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <label class="block font-bold text-emerald-800 mb-1">QC Passed OK Qty (Pcs) *</label>
                        <input type="number" [(ngModel)]="procInForm.quantity" min="0" [max]="getProcStats(c, stage()).pendingQty" class="w-full px-3 py-2 border-2 border-emerald-300 rounded-xl bg-white font-bold" />
                      </div>
                      <div>
                        <label class="block font-bold text-rose-700 mb-1">QC Rejected / Scrap Qty</label>
                        <input type="number" [(ngModel)]="procInForm.short_or_damaged_qty" min="0" class="w-full px-3 py-2 border border-rose-200 rounded-xl bg-white font-bold text-rose-700" />
                      </div>
                      <div>
                        <label class="block font-bold text-slate-700 mb-1">{{ stage() === 'COATING' ? 'Coating Batch No.' : 'Slip / Batch Ref' }}</label>
                        <input [(ngModel)]="procInForm.test_cert_or_batch_no" placeholder="e.g. BATCH-01" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                      <div>
                        <label class="block font-bold text-slate-700 mb-1">Process Cost (₹)</label>
                        <input type="number" [(ngModel)]="procInForm.cost" min="0" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                      <div class="sm:col-span-4">
                        <label class="block font-bold text-slate-700 mb-1">QC Inspection Notes / Defect Reason (if any rejected)</label>
                        <input [(ngModel)]="procInForm.remarks" placeholder="e.g. Surface finish & thickness OK; passed QC" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                    </div>
                    <button
                      (click)="submitProcessInWithQc(c.id)"
                      [disabled]="getProcStats(c, stage()).pendingQty <= 0"
                      class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                    >
                      ✓ Complete QC Inspection &amp; Send OK Parts → {{ forwardHint(c) }}
                    </button>
                  </div>
                </div>
              }

              <!-- ============================================================ -->
              <!-- WORKBENCH 3 & 4: CNC & VMC OPERATOR (RUN + QC INSPECTION)    -->
              <!-- ============================================================ -->
              @if (stage() === 'CNC_QC' || stage() === 'VMC_QC') {
                <div class="bg-white rounded-2xl border-2 border-indigo-200 p-5 space-y-5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 class="text-base font-extrabold text-slate-900">
                        {{ stage() === 'CNC_QC' ? 'CNC Machining Run + CNC QC Inspection' : 'VMC Machining Run + VMC QC Inspection' }}
                      </h3>
                      <p class="text-xs text-slate-500">
                        Complete Step 1 (Machining) → Step 2 (QC Inspection) to pass OK parts to <strong>{{ forwardHint(c) }}</strong>.
                      </p>
                    </div>
                    <span
                      class="px-3 py-1 rounded-full text-xs font-extrabold"
                      [ngClass]="
                        getMachiningStatus(c) === 'COMPLETED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : getMachiningStatus(c) === 'IN_PROGRESS'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-amber-100 text-amber-800'
                      "
                    >
                      Machining: {{ getMachiningStatus(c) }}
                    </span>
                  </div>

                  <!-- Step 1: Machine Run -->
                  <div class="p-4 rounded-xl bg-blue-50/50 border border-blue-200 space-y-3">
                    <p class="text-xs font-extrabold uppercase text-blue-900">
                      Step 1: {{ stage() === 'CNC_QC' ? 'CNC' : 'VMC' }} Machine Run Entry
                    </p>
                    <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <label class="block font-bold text-slate-700 mb-1">{{ stage() === 'CNC_QC' ? 'CNC' : 'VMC' }} Machine *</label>
                        <select [(ngModel)]="opForm.machine_id" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                          <option value="">— Select Machine —</option>
                          @for (m of stageMachines(); track m.id) {
                            <option [value]="m.id">{{ m.name }} ({{ m.type }})</option>
                          }
                        </select>
                      </div>
                      <div>
                        <label class="block font-bold text-slate-700 mb-1">Program No.</label>
                        <input [(ngModel)]="opForm.program_no" placeholder="e.g. O1024" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                      <div>
                        <label class="block font-bold text-slate-700 mb-1">{{ stage() === 'CNC_QC' ? 'CNC' : 'VMC' }} machine timer</label>
                        <div class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono text-base font-black text-slate-900">
                          {{ liveRunLabel(c) }}
                        </div>
                      </div>
                      <div>
                        <label class="block font-bold text-blue-800 mb-1">Output Qty (Pcs)</label>
                        <input type="number" [(ngModel)]="opForm.output_qty" min="1" [max]="c.good_qty" class="w-full px-3 py-2 border-2 border-blue-300 rounded-xl bg-white font-bold" />
                      </div>
                    </div>
                    <div class="flex flex-wrap gap-2">
                      <button
                        (click)="startMachining(c.id)"
                        [disabled]="getMachiningStatus(c) === 'IN_PROGRESS'"
                        class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                      >
                        1A. Start {{ stage() === 'CNC_QC' ? 'CNC' : 'VMC' }} Run
                      </button>
                      <button
                        (click)="completeMachining(c.id)"
                        class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                      >
                        1B. Complete Machining Run
                      </button>
                      <button
                        type="button"
                        (click)="openCmmReport(c.id)"
                        class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                      >
                        CMM Report (PDF)
                      </button>
                    </div>
                  </div>

                  <!-- Step 2: QC Gate Inspection -->
                  <div class="p-4 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-3">
                    <div class="flex items-center justify-between">
                      <p class="text-xs font-extrabold uppercase text-indigo-900">
                        Step 2: {{ stage() === 'CNC_QC' ? 'CNC' : 'VMC' }} QC Inspection &amp; Handover
                      </p>
                      @if (getMachiningStatus(c) !== 'COMPLETED') {
                        <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">Complete Step 1B first</span>
                      }
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label class="block font-bold text-emerald-700 mb-1">Passed OK Qty (Pcs)</label>
                        <input type="number" [(ngModel)]="qcForm.passed_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border-2 border-emerald-300 rounded-xl bg-white font-bold" />
                      </div>
                      <div>
                        <label class="block font-bold text-amber-700 mb-1">Rework Qty (Pcs)</label>
                        <input type="number" [(ngModel)]="qcForm.rework_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                      <div>
                        <label class="block font-bold text-rose-700 mb-1">Rejected / Scrap Qty (Pcs)</label>
                        <input type="number" [(ngModel)]="qcForm.rejected_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                      <div class="sm:col-span-3">
                        <label class="block font-bold text-slate-700 mb-1">Dimensional Measurement &amp; QC Notes</label>
                        <input [(ngModel)]="qcForm.dimension_notes" placeholder="e.g. Bore & OD within ±0.02mm tolerance" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                    </div>
                    <div class="flex flex-wrap gap-2">
                      <button
                        (click)="submitQc(c.id, 'PASS')"
                        [disabled]="getMachiningStatus(c) !== 'COMPLETED'"
                        class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer"
                      >
                        ✓ PASS QC → Send to {{ forwardHint(c) }}
                      </button>
                      <button
                        (click)="submitQc(c.id, 'REWORK')"
                        [disabled]="getMachiningStatus(c) !== 'COMPLETED'"
                        class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                      >
                        ↺ Mark REWORK
                      </button>
                      <button
                        (click)="submitQc(c.id, 'REJECT')"
                        [disabled]="getMachiningStatus(c) !== 'COMPLETED'"
                        class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                      >
                        ✕ REJECT → Scrap Register
                      </button>
                    </div>
                  </div>
                </div>
              }

              <!-- ============================================================ -->
              <!-- WORKBENCH 6: ASSIGNED DISPATCH OPERATOR                      -->
              <!-- ============================================================ -->
              @if (stage() === 'DISPATCH_BILLING') {
                <div class="bg-white rounded-2xl border-2 border-emerald-300 p-5 space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 class="text-base font-extrabold text-slate-900">Assigned Dispatch Execution</h3>
                      <p class="text-xs text-slate-500">
                        Assigned to you by Admin
                        @if (c.dispatch_assigned_at) { on {{ c.dispatch_assigned_at | date: 'dd MMM yyyy, hh:mm a' }} }
                      </p>
                    </div>
                    <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800">
                      Final QC Cert: {{ c.final_inspection_cert_no || 'VERIFIED' }}
                    </span>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <div>
                      <span class="text-slate-400 font-bold uppercase text-[10px]">Serial Range Marked</span>
                      <p class="font-mono font-bold text-slate-900 mt-0.5">{{ c.marking_serial_from || '—' }} → {{ c.marking_serial_to || '—' }}</p>
                    </div>
                    <div>
                      <span class="text-slate-400 font-bold uppercase text-[10px]">Dispatch Qty</span>
                      <p class="font-extrabold text-emerald-700 mt-0.5">{{ c.good_qty }} Pcs</p>
                    </div>
                    <div>
                      <span class="text-slate-400 font-bold uppercase text-[10px]">GST Tax Invoice</span>
                      <p class="font-mono font-bold text-slate-900 mt-0.5">{{ c.invoice_no || 'Pending from Admin/Accounts' }}</p>
                    </div>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label class="block font-bold text-slate-700 mb-1">Transporter / Courier Name *</label>
                      <input [(ngModel)]="dispatchForm.transporter_name" placeholder="e.g. FastTrack Logistics" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                    </div>
                    <div>
                      <label class="block font-bold text-slate-700 mb-1">Vehicle Number *</label>
                      <input [(ngModel)]="dispatchForm.vehicle_no" placeholder="e.g. MH12AB1234" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                    </div>
                  </div>

                  <label class="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer pt-1">
                    <input type="checkbox" [(ngModel)]="dispatchForm.send_customer_email" class="rounded border-slate-300" />
                    <span>Send Dispatch confirmation email to customer</span>
                  </label>

                  <div class="flex flex-wrap gap-2 pt-2">
                    <button
                      (click)="api.openPdf('pdf/dispatch-pack/' + c.id)"
                      class="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
                    >
                      Print Dispatch Pack PDF
                    </button>
                    @if (c.invoice_id) {
                      <button
                        (click)="api.openPdf('pdf/invoice/' + c.invoice_id)"
                        class="px-3.5 py-2 rounded-xl bg-white border border-indigo-300 hover:bg-indigo-50 text-xs font-bold text-indigo-800 cursor-pointer"
                      >
                        Print GST Invoice PDF
                      </button>
                    }
                    <button
                      (click)="completeDispatch(c.id)"
                      class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                    >
                      ✓ Mark Dispatched &amp; Close Job
                    </button>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class OperatorWorkbenchComponent implements OnInit, OnDestroy {
  readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly notify = inject(NotificationService);

  stage = signal<OperatorStage>('HEAT_TREATMENT');
  meta = computed(() => STAGE_META[this.stage()]);

  forwardHint(c: any): string {
    const plan = stagePlanKeys(c?.process_sequence);
    const standard = stagePlanKeys(null);
    if (plan.some((key, index) => key !== standard[index])) {
      const idx = plan.indexOf(this.stage());
      for (let i = idx + 1; i < plan.length; i += 1) {
        if (!this.planStageSkipped(c, plan[i])) return this.planHint(plan[i]);
      }
    }
    const stage = this.stage();
    if (stage === 'CNC_QC') {
      if (c?.vmc_required === false) {
        if (c?.coating_required === false || c?.coating_type === 'None') return 'Admin Final Inspection';
        return 'Coating';
      }
      return 'VMC Machining';
    }
    if (stage === 'RUSTING') {
      if (c?.cnc_required === false) {
        if (c?.vmc_required !== false) return 'VMC Machining';
        if (c?.coating_required === false || c?.coating_type === 'None') return 'Admin Final Inspection';
        return 'Coating';
      }
      return 'CNC Machining';
    }
    return this.meta().nextStageHint;
  }

  private planStageSkipped(c: any, key: string): boolean {
    if (key === 'HEAT_TREATMENT') return c?.heat_treatment_required === false;
    if (key === 'RUSTING') return c?.rusting_required !== true;
    if (key === 'COATING') return c?.coating_required === false || !c?.coating_type || c?.coating_type === 'None';
    if (key === 'CNC_QC') return c?.cnc_required === false;
    if (key === 'VMC_QC') return c?.vmc_required === false;
    return false;
  }

  private planHint(key: string): string {
    const labels: Record<string, string> = {
      HEAT_TREATMENT: 'Heat Treatment',
      RUSTING: 'Rusting',
      CNC_QC: 'CNC Machining',
      VMC_QC: 'VMC Machining',
      COATING: 'Coating',
      FINAL_INSPECTION: 'Admin Final Inspection',
      MARKING: 'Marking',
      DISPATCH_BILLING: 'Dispatch',
      COMPLETED: 'Completed & Dispatched',
    };
    return labels[key] || this.meta().nextStageHint;
  }

  loading = signal(true);
  cards = signal<any[]>([]);
  selectedCard = signal<any>(null);
  machines = signal<any[]>([]);
  vendors = signal<any[]>([]);
  searchTerm = '';

  htDraft: Record<number, { qty: number; temperature_c: string; actual_hardness: string; remarks: string }> = {};
  procOutForm: any = { mode: 'IN_HOUSE', vendor_id: '', vendor_or_dept_name: '', quantity: 1 };
  procInForm: any = { quantity: 1, short_or_damaged_qty: 0, test_cert_or_batch_no: '', cost: 0, remarks: '' };
  opForm: any = { machine_id: '', program_no: '', output_qty: 1 };
  private readonly nowTick = signal(Date.now());
  private timerId: ReturnType<typeof setInterval> | null = null;
  qcForm: any = { passed_qty: 0, rework_qty: 0, rejected_qty: 0, dimension_notes: '' };
  dispatchForm: any = { transporter_name: '', vehicle_no: '' };

  filteredCards = computed(() => {
    const q = this.searchTerm.trim().toLowerCase();
    const list = this.cards();
    if (!q) return list;
    return list.filter((rc) =>
      [rc.route_card_no, rc.part_name, rc.customer?.company_name, rc.customer_name, rc.customer_po_no]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  });

  stageMachines = computed(() => {
    const target = this.stage() === 'CNC_QC' ? 'cnc' : 'vmc';
    const all = this.machines();
    const filtered = all.filter((m) => String(m.type || '').toLowerCase().includes(target));
    return filtered.length ? filtered : all;
  });

  ngOnInit(): void {
    this.timerId = setInterval(() => this.nowTick.set(Date.now()), 1000);
    this.route.data.subscribe((d) => {
      const st = (d['operatorStage'] || 'HEAT_TREATMENT') as OperatorStage;
      this.stage.set(st);
      this.selectedCard.set(null);
      this.loadReferenceData(st);
      this.loadQueue();
    });
  }

  private loadReferenceData(st: OperatorStage): void {
    if (st === 'CNC_QC' || st === 'VMC_QC') {
      this.api.get<any>('machines', { limit: 100 }).subscribe({
        next: (res) => this.machines.set(res.machines || res.data || []),
      });
    }
    if (st === 'RUSTING' || st === 'COATING' || st === 'HEAT_TREATMENT') {
      this.api.get<any>('vendors', { limit: 200 }).subscribe({
        next: (res) => this.vendors.set(res.vendors || res.data || []),
      });
    }
  }

  loadQueue(preserveId?: number): void {
    this.loading.set(true);
    this.api.get<any>('route-cards', { stage: this.stage() }).subscribe({
      next: (res) => {
        const list = (res.data || []).filter((c: any) => !['COMPLETED', 'SCRAPPED'].includes(c.status));
        this.cards.set(list);
        this.loading.set(false);
        const targetId = preserveId && list.some((x: any) => x.id === preserveId) ? preserveId : list[0]?.id;
        if (targetId) {
          this.selectCard(targetId);
        } else {
          this.selectedCard.set(null);
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.notify.error(err?.error?.error || 'Failed to load operator queue');
      },
    });
  }

  selectCard(id: number): void {
    this.api.get<any>(`route-cards/${id}`).subscribe({
      next: (res) => {
        const c = res.data;
        this.selectedCard.set(c);
        this.hydrateDrafts(c);
      },
      error: (err) => this.notify.error(err?.error?.error || 'Failed to load Route Card details'),
    });
  }

  private hydrateDrafts(c: any): void {
    const qty = Number(c.good_qty || c.quantity || 1);
    // Heat Treatment 5-step drafts
    const nextDraft: Record<number, any> = {};
    for (const s of c.heatTreatments || []) {
      nextDraft[s.id] = {
        qty: Number(s.qty || c.heat_treatment_out_qty || qty),
        temperature_c: s.temperature_c || '',
        actual_hardness: s.actual_hardness || '',
        remarks: s.remarks || '',
      };
    }
    this.htDraft = nextDraft;

    // Rusting / Coating OUT & IN forms
    if (this.stage() === 'RUSTING' || this.stage() === 'COATING') {
      const stats = this.getProcStats(c, this.stage());
      const defaultMode = this.stage() === 'COATING' ? c.coating_mode || 'VENDOR' : c.rusting_mode || 'IN_HOUSE';
      this.procOutForm = {
        mode: defaultMode,
        vendor_id: this.stage() === 'COATING' ? c.coating_vendor_id || '' : c.rusting_vendor_id || '',
        vendor_or_dept_name:
          this.stage() === 'COATING'
            ? c.coating_department || 'In-House Coating Shop'
            : c.rusting_department || 'In-House Anti-Rust Bay',
        quantity: stats.availableInShop > 0 ? stats.availableInShop : qty,
      };
      this.procInForm = {
        quantity: stats.pendingQty > 0 ? stats.pendingQty : qty,
        short_or_damaged_qty: 0,
        test_cert_or_batch_no: c.coating_batch_no || '',
        cost: 0,
        remarks: '',
      };
    }

    // CNC / VMC forms
    const defaultMachine = this.stageMachines()[0]?.id || '';
    this.opForm = {
      machine_id:
        this.stage() === 'CNC_QC'
          ? c.cnc_machine_id || defaultMachine
          : c.vmc_machine_id || defaultMachine,
      program_no: this.stage() === 'CNC_QC' ? c.cnc_program_no || '' : c.vmc_program_no || '',
      output_qty: qty,
    };
    this.qcForm = { passed_qty: qty, rework_qty: 0, rejected_qty: 0, dimension_notes: '' };

    // Dispatch form
    this.dispatchForm = {
      transporter_name: c.transporter_name || '',
      vehicle_no: c.vehicle_no || '',
      send_customer_email: true,
    };
  }

  getActiveHtLabel(rc: any): string {
    const steps = rc.heatTreatments || [];
    const inProc = steps.find((s: any) => s.status === 'IN_PROGRESS');
    if (inProc) return `In Process: #${inProc.step_order} ${inProc.process_name} (${inProc.qty || rc.good_qty} Pcs)`;
    const done = steps.filter((s: any) => s.status === 'COMPLETED').length;
    return `${done}/${steps.length || 5} Processes Done`;
  }

  updateHtStep(cardId: number, stepId: number, status: 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED'): void {
    const d = this.htDraft[stepId] || { qty: 0, temperature_c: '', actual_hardness: '', remarks: '' };
    this.api
      .patch<any>(`route-cards/${cardId}/heat-treatment/${stepId}`, {
        status,
        qty: Number(d.qty || 0),
        temperature_c: d.temperature_c || undefined,
        actual_hardness: d.actual_hardness || undefined,
        remarks: d.remarks || undefined,
      })
      .subscribe({
        next: (res) => {
          const updated = res.data;
          this.notify.success(
            updated.current_stage !== 'HEAT_TREATMENT'
              ? `Heat Treatment completed! Job moved to ${updated.current_stage}.`
              : `Sub-process updated to ${status === 'IN_PROGRESS' ? 'IN PROCESS' : status} (${d.qty} Pcs).`
          );
          this.loadQueue(updated.current_stage === 'HEAT_TREATMENT' ? cardId : undefined);
        },
        error: (err) => this.notify.error(err?.error?.error || 'Failed to update Heat Treatment step'),
      });
  }

  getProcStats(c: any, procType: string) {
    const moves = (c.processMovements || []).filter((m: any) => m.process_type === procType);
    const outQty = moves.filter((m: any) => m.direction === 'OUT').reduce((s: number, m: any) => s + Number(m.quantity || 0), 0);
    const inQty = moves.filter((m: any) => m.direction === 'IN').reduce((s: number, m: any) => s + Number(m.quantity || 0), 0);
    const shortQty = moves.filter((m: any) => m.direction === 'IN').reduce((s: number, m: any) => s + Number(m.short_or_damaged_qty || 0), 0);
    const pendingQty = Math.max(0, outQty - inQty - shortQty);
    const availableInShop = Math.max(0, Number(c.good_qty || c.quantity || 0) - outQty);
    return { outQty, inQty, shortQty, pendingQty, availableInShop };
  }

  submitProcessOut(cardId: number): void {
    this.api
      .post<any>(`route-cards/${cardId}/process-movements`, {
        process_type: this.stage(),
        direction: 'OUT',
        mode: this.procOutForm.mode,
        vendor_id: this.procOutForm.mode === 'VENDOR' && this.procOutForm.vendor_id ? Number(this.procOutForm.vendor_id) : undefined,
        vendor_or_dept_name: this.procOutForm.mode === 'IN_HOUSE' ? this.procOutForm.vendor_or_dept_name : undefined,
        quantity: Number(this.procOutForm.quantity || 1),
      })
      .subscribe({
        next: () => {
          this.notify.success(`${this.stage()} OUT entry recorded!`);
          this.loadQueue(cardId);
        },
        error: (err) => this.notify.error(err?.error?.error || 'Failed to record OUT entry'),
      });
  }

  submitProcessInWithQc(cardId: number): void {
    this.api
      .post<any>(`route-cards/${cardId}/process-movements`, {
        process_type: this.stage(),
        direction: 'IN',
        quantity: Number(this.procInForm.quantity || 0),
        short_or_damaged_qty: Number(this.procInForm.short_or_damaged_qty || 0),
        test_cert_or_batch_no: this.procInForm.test_cert_or_batch_no || undefined,
        cost: Number(this.procInForm.cost || 0),
        remarks: this.procInForm.remarks || undefined,
        defect_reason: this.procInForm.remarks || undefined,
        record_qc: true,
        complete_stage: true,
      })
      .subscribe({
        next: (res) => {
          this.notify.success(`QC Inspection saved! Job forwarded to ${res.data?.current_stage}.`);
          this.loadQueue(res.data?.current_stage === this.stage() ? cardId : undefined);
        },
        error: (err) => this.notify.error(err?.error?.error || 'Failed to complete QC inspection'),
      });
  }

  ngOnDestroy(): void {
    if (this.timerId) clearInterval(this.timerId);
  }

  liveRunLabel(c: any): string {
    this.nowTick();
    const status = this.getMachiningStatus(c);
    const started = this.stage() === 'CNC_QC' ? c?.cnc_started_at : c?.vmc_started_at;
    const completed = this.stage() === 'CNC_QC' ? c?.cnc_completed_at : c?.vmc_completed_at;
    if (!started) return '0h 0m 0s';
    const endMs = status === 'COMPLETED' && completed ? new Date(completed).getTime() : status === 'IN_PROGRESS' ? Date.now() : null;
    if (!endMs) return '0h 0m 0s';
    const total = Math.max(0, Math.floor((endMs - new Date(started).getTime()) / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    return `${hours}h ${minutes}m ${seconds}s`;
  }

  getMachiningStatus(c: any): string {
    return this.stage() === 'CNC_QC' ? c.cnc_status || 'PENDING' : c.vmc_status || 'PENDING';
  }

  startMachining(cardId: number): void {
    const action = this.stage() === 'CNC_QC' ? 'START_CNC' : 'START_VMC';
    this.api.post<any>(`route-cards/${cardId}/stage-action`, { action, ...this.opForm }).subscribe({
      next: () => {
        this.notify.success(`${this.stage() === 'CNC_QC' ? 'CNC' : 'VMC'} machining started!`);
        this.loadQueue(cardId);
      },
      error: (err) => this.notify.error(err?.error?.error || 'Failed to start machining'),
    });
  }

  completeMachining(cardId: number): void {
    const action = this.stage() === 'CNC_QC' ? 'COMPLETE_CNC' : 'COMPLETE_VMC';
    this.api.post<any>(`route-cards/${cardId}/stage-action`, { action, ...this.opForm }).subscribe({
      next: () => {
        this.notify.success('Machining completed! Now submit Step 2 QC Inspection.');
        this.loadQueue(cardId);
      },
      error: (err) => this.notify.error(err?.error?.error || 'Failed to complete machining'),
    });
  }

  submitQc(cardId: number, decision: 'PASS' | 'REWORK' | 'REJECT'): void {
    this.api
      .post<any>(`route-cards/${cardId}/qc-gate`, {
        qc_gate: this.stage(),
        decision,
        passed_qty: Number(this.qcForm.passed_qty || 0),
        rework_qty: Number(this.qcForm.rework_qty || 0),
        rejected_qty: Number(this.qcForm.rejected_qty || 0),
        dimension_notes: this.qcForm.dimension_notes || undefined,
        defect_reason: decision !== 'PASS' ? this.qcForm.dimension_notes || `${decision} at ${this.stage()}` : undefined,
      })
      .subscribe({
        next: (res) => {
          this.notify.success(`QC ${decision} recorded! Stage is now ${res.data?.current_stage}.`);
          this.loadQueue(res.data?.current_stage === this.stage() ? cardId : undefined);
        },
        error: (err) => this.notify.error(err?.error?.error || 'Failed to submit QC Gate'),
      });
  }

  completeDispatch(cardId: number): void {
    this.api
      .post<any>(`route-cards/${cardId}/stage-action`, {
        action: 'DISPATCH_AND_COMPLETE',
        ...this.dispatchForm,
        send_customer_email: this.dispatchForm.send_customer_email !== false,
      })
      .subscribe({
        next: () => {
          this.notify.success('Job Dispatched & Closed successfully!');
          this.loadQueue();
        },
        error: (err) => this.notify.error(err?.error?.error || 'Failed to complete dispatch'),
      });
  }

  openCmmReport(cardId: number): void {
    this.api.openPdf(`pdf/cmm-report/${cardId}?stage=${this.stage()}`);
  }
}
