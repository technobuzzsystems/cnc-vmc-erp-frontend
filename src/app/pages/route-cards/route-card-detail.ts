import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { DialogService } from '../../core/services/dialog.service';
import { NotificationService } from '../../core/services/notification.service';
import { environment } from '../../../environments/environment';
import { isAdminRole, PROCESS_STAGE_KEYS, ROUTE_CARD_STAGES, stagePlanKeys } from '../../core/constants/role.constants';

@Component({
  selector: 'app-route-card-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-6">
      <!-- Top Header & PDF Buttons -->
      <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div class="min-w-0">
          <a routerLink="/route-cards" class="text-xs font-bold text-slate-500 hover:text-emerald-700">← Back to Job Cards</a>
          @if (card(); as c) {
            <h1 class="text-xl sm:text-2xl font-bold text-slate-900 mt-1 break-words">
              {{ c.route_card_no }} — {{ c.part_name }}
            </h1>
            <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
              Customer: <strong>{{ c.customer?.company_name || c.customer_name || '—' }}</strong> • PO: <strong>{{ c.customer_po_no || '—' }}</strong> • Grade: <strong>{{ c.material_grade || '—' }}</strong> • Good Qty: <strong>{{ c.good_qty }} / {{ c.quantity }} Pcs</strong>
            </p>
          }
        </div>
        @if (card(); as c) {
          <div class="flex flex-wrap gap-1.5 sm:gap-2">
            <a [routerLink]="['/job-cards', c.id]" class="px-2.5 sm:px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] sm:text-xs font-bold hover:bg-emerald-700">Job Card Sheet</a>
            <button (click)="api.openPdf('pdf/route-card/' + c.id)" class="px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] sm:text-xs font-bold hover:bg-slate-800 cursor-pointer">Job Card PDF</button>
            @if (c.heat_treatment_required) {
              <button (click)="api.openPdf('pdf/job-work-challan/' + c.id + '?type=heat_treatment')" class="px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-600 text-white text-[11px] sm:text-xs font-bold hover:bg-amber-700 cursor-pointer">HT Challan</button>
            }
            @if (c.rusting_required) {
              <button (click)="api.openPdf('pdf/job-work-challan/' + c.id + '?type=rusting')" class="px-2.5 sm:px-3 py-1.5 rounded-xl bg-orange-600 text-white text-[11px] sm:text-xs font-bold hover:bg-orange-700 cursor-pointer">Rusting Challan</button>
            }
            @if (c.coating_required) {
              <button (click)="api.openPdf('pdf/job-work-challan/' + c.id + '?type=coating')" class="px-2.5 sm:px-3 py-1.5 rounded-xl bg-teal-600 text-white text-[11px] sm:text-xs font-bold hover:bg-teal-700 cursor-pointer">Coating Challan</button>
            }
            <button (click)="api.openPdf('pdf/qc-certificate/' + c.id)" class="px-2.5 sm:px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-[11px] sm:text-xs font-bold hover:bg-indigo-700 cursor-pointer">QC Cert PDF</button>
            <button (click)="api.openPdf('pdf/dispatch/' + c.id)" class="px-2.5 sm:px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] sm:text-xs font-bold hover:bg-emerald-700 cursor-pointer">Dispatch Pack</button>
            @if (c.invoice_id) {
              <button (click)="api.openPdf('pdf/invoice/' + c.invoice_id)" class="px-2.5 sm:px-3 py-1.5 rounded-xl bg-blue-600 text-white text-[11px] sm:text-xs font-bold hover:bg-blue-700 cursor-pointer">GST Invoice</button>
            }
            @if (isAdmin() && c.status !== 'COMPLETED' && c.status !== 'SCRAPPED') {
              <button type="button" (click)="openFlowEditor(c)" class="px-2.5 sm:px-3 py-1.5 rounded-xl bg-violet-600 text-white text-[11px] sm:text-xs font-bold hover:bg-violet-700 cursor-pointer">
                ✎ Edit Flow
              </button>
            }
            @if (isAdmin()) {
              <button
                type="button"
                (click)="confirmDeleteJobCard(c)"
                [disabled]="!!c.invoice_id"
                [title]="c.invoice_id ? 'Cannot delete invoiced Job Card' : 'Delete Job Card'"
                class="px-2.5 sm:px-3 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] sm:text-xs font-bold hover:bg-rose-700 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Delete
              </button>
            }
          </div>
        }
      </div>

      @if (card(); as c) {
        <!-- 11-Stage Visual Progress Bar -->
        <div class="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm overflow-x-auto snap-x">
          <div class="flex items-center gap-2 min-w-[780px] sm:min-w-[920px]">
            @for (st of cardStages(c); track st.uid || st.key) {
              <div
                class="flex-1 p-2 sm:p-2.5 rounded-xl border text-center transition-all snap-start"
                [ngClass]="getStagePillClass(c, st)"
              >
                <div class="text-[10px] font-bold opacity-85">
                  @if (isStageSkipped(c, st.key)) { SKIPPED } @else { Stage {{ st.order }} }
                </div>
                <div class="text-[11px] sm:text-xs font-bold truncate mt-0.5">{{ st.shortLabel }}</div>
              </div>
            }
          </div>
        </div>

        <!-- Tabs (scrollable single row on mobile) -->
        <div class="flex flex-nowrap sm:flex-wrap gap-2 border-b border-slate-200 pb-3 overflow-x-auto -mx-1 px-1">
          <button
            (click)="activeTab.set('workflow')"
            [ngClass]="activeTab() === 'workflow' ? 'bg-slate-900 text-white border-slate-900 shadow-sm' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'"
            class="px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Stage Execution
          </button>
          <button
            (click)="activeTab.set('inout')"
            [ngClass]="activeTab() === 'inout' ? 'bg-slate-900 text-white border-slate-900 shadow-sm' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'"
            class="px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            IN / OUT Ledger ({{ (c.processMovements || []).length }})
          </button>
          <button
            (click)="loadTraceability()"
            [ngClass]="activeTab() === 'traceability' ? 'bg-slate-900 text-white border-slate-900 shadow-sm' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'"
            class="px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Batch Traceability
          </button>
          <button
            (click)="loadCosting()"
            [ngClass]="activeTab() === 'costing' ? 'bg-slate-900 text-white border-slate-900 shadow-sm' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'"
            class="px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Actual vs. Estimated
          </button>
        </div>

        <!-- TAB 1: STAGE EXECUTION -->
        @if (activeTab() === 'workflow') {
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <!-- Left 2 Cols: Active Stage Action Panel -->
            <div class="lg:col-span-2 space-y-5">

              <!-- Quantity Overview Strip (Always visible so operator never wonders what Qty is in hand!) -->
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div class="bg-white rounded-xl border border-slate-200 p-3">
                  <div class="text-[11px] font-bold uppercase text-slate-500">Order Qty</div>
                  <div class="text-xl font-black text-slate-900">{{ c.quantity }} <span class="text-xs font-semibold text-slate-400">Pcs</span></div>
                </div>
                <div class="bg-emerald-50 rounded-xl border border-emerald-200 p-3">
                  <div class="text-[11px] font-bold uppercase text-emerald-700">Available Good Qty</div>
                  <div class="text-xl font-black text-emerald-800">{{ c.good_qty }} <span class="text-xs font-semibold">Pcs</span></div>
                </div>
                <div class="bg-amber-50 rounded-xl border border-amber-200 p-3">
                  <div class="text-[11px] font-bold uppercase text-amber-700">Rework Qty</div>
                  <div class="text-xl font-black text-amber-800">{{ c.rework_qty || 0 }} <span class="text-xs font-semibold">Pcs</span></div>
                </div>
                <div class="bg-rose-50 rounded-xl border border-rose-200 p-3">
                  <div class="text-[11px] font-bold uppercase text-rose-700">Rejected / Scrap</div>
                  <div class="text-xl font-black text-rose-800">{{ c.rejected_qty || 0 }} <span class="text-xs font-semibold">Pcs</span></div>
                </div>
              </div>

              <!-- Stage 1: Release PO -->
              @if (c.current_stage === 'QUOTE_PO') {
                <div class="bg-white rounded-2xl border border-indigo-200 p-5 space-y-4">
                  <h3 class="font-bold text-slate-900">Stage 1: Release Customer PO to Store / RM QC</h3>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                      <label class="block text-xs font-bold text-slate-700 mb-1">Customer PO Number *</label>
                      <input [(ngModel)]="poForm.customer_po_no" placeholder="e.g. PO-2026-101" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                    </div>
                    <div>
                      <label class="block text-xs font-bold text-slate-700 mb-1">Customer PO Date</label>
                      <input type="date" [(ngModel)]="poForm.customer_po_date" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                    </div>
                  </div>
                  <button (click)="stageAction('RELEASE_PO', poForm)" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer">
                    Release PO → Stage 2 (Raw Material + QC)
                  </button>
                </div>
              }

              <!-- Stage 2: Raw Material Issue + RM QC Gate -->
              @if (c.current_stage === 'RM_QC') {
                <div class="bg-white rounded-2xl border border-indigo-200 p-5 space-y-5">
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 class="font-bold text-slate-900 text-base">Stage 2: Raw Material Issue &amp; Incoming RM QC Gate</h3>
                      <p class="text-xs text-slate-500 mt-0.5">Choose Company RM Stock (Store + Lab) or Customer-Provided Material (Inward + Inspection).</p>
                    </div>
                    <div class="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
                      <button
                        type="button"
                        (click)="rmSourceMode = 'COMPANY'"
                        [ngClass]="rmSourceMode === 'COMPANY' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'"
                        class="px-3 py-1 rounded-lg cursor-pointer"
                      >
                        Company RM Stock
                      </button>
                      <button
                        type="button"
                        (click)="rmSourceMode = 'CUSTOMER'"
                        [ngClass]="rmSourceMode === 'CUSTOMER' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'"
                        class="px-3 py-1 rounded-lg cursor-pointer"
                      >
                        Customer Provided Material
                      </button>
                    </div>
                  </div>

                  @if (rmSourceMode === 'CUSTOMER') {
                    <div class="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-3">
                      <span class="text-xs font-extrabold uppercase text-emerald-900 block">
                        Customer-Provided Material — Inward Entry &amp; Inspection
                      </span>
                      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <div>
                          <label class="block font-bold text-slate-700 mb-1">Customer Challan / Heat No. *</label>
                          <input [(ngModel)]="custRm.challan_no" placeholder="e.g. CUST-CH-101" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono" />
                        </div>
                        <div>
                          <label class="block font-bold text-slate-700 mb-1">Inward Qty (Pcs / Kg) *</label>
                          <input type="number" min="1" step="any" [(ngModel)]="custRm.inward_qty" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold" />
                        </div>
                        <div>
                          <label class="block font-bold text-slate-700 mb-1">Incoming Inspection Remarks</label>
                          <input [(ngModel)]="custRm.remarks" placeholder="Visual & dimension OK" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                        </div>
                      </div>
                      <div class="flex justify-end">
                        <button
                          type="button"
                          (click)="submitCustomerMaterialInward(c)"
                          class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                        >
                          ✓ Record Customer Material Inward &amp; Pass → {{ rmPassTarget(c) }}
                        </button>
                      </div>
                    </div>
                  } @else {
                  <!-- Step 1: Issue RM -->
                  <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-bold uppercase text-slate-700">Step 1: Issue Raw Material from Store</span>
                      @if (c.rm_heat_number) {
                        <span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                          Issued: {{ c.rm_issued_qty }} | Heat: {{ c.rm_heat_number }}
                        </span>
                      }
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Raw Material Heat Lot (from RM Store) *</label>
                        <select [(ngModel)]="rmForm.rm_stock_id" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                          <option value="">— Select RM Heat Lot —</option>
                          @for (lot of rmLots(); track lot.id) {
                            <option [value]="lot.id">{{ lot.grade }} | Heat: {{ lot.heat_number }} (Avail: {{ lot.quantity_available }} {{ lot.unit }})</option>
                          }
                        </select>
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Issue Quantity (Qty / Weight)</label>
                        <input type="number" [(ngModel)]="rmForm.rm_issued_qty" min="1" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                    </div>
                    <div class="flex flex-wrap gap-2">
                      <button (click)="issueRm()" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer">
                        1. Issue R.M. from Store
                      </button>
                      @if (c.status === 'RM_HOLD_RETURN') {
                        <button (click)="returnRm()" class="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer">
                          Return Failed R.M. to Vendor &amp; Reset
                        </button>
                      }
                    </div>
                  </div>

                  <!-- Step 2: RM QC Gate (Chemical + Mechanical Lab Inspection) -->
                  <div class="p-4 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="text-xs font-bold uppercase text-indigo-800">
                        Step 2: Incoming RM Lab &amp; Quality Gate (Heat No: {{ c.rm_heat_number || 'Not Issued Yet' }})
                      </span>
                      @if (rmLab.chemical_status === 'PASS' && rmLab.mechanical_status === 'PASS') {
                        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800">
                          ✓ Both Chemical &amp; Mechanical PASSED ({{ c.good_qty }} Pcs)
                        </span>
                      } @else if (rmLab.chemical_status === 'FAIL' || rmLab.mechanical_status === 'FAIL') {
                        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-100 text-rose-800">
                          ⚠ Lab Inspection FAILED — Send to Rework / Hold
                        </span>
                      }
                    </div>

                    <!-- Lab Report Upload & 2-Process Status -->
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-white p-3 rounded-xl border border-indigo-100">
                      <div>
                        <label class="block font-bold text-slate-700 mb-1">Upload Lab Report (PDF/Img)</label>
                        <input
                          type="file"
                          accept=".pdf,.png,.jpg,.jpeg"
                          (change)="onLabReportSelected($event)"
                          class="w-full text-[11px] text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                        />
                        @if (rmLab.report_name) {
                          <p class="text-[10px] font-bold text-emerald-700 mt-1 truncate">✓ {{ rmLab.report_name }}</p>
                        }
                      </div>
                      <div>
                        <label class="block font-bold text-slate-700 mb-1">Lab TC No.</label>
                        <input [(ngModel)]="rmLab.tc_no" placeholder="e.g. 2612120" class="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono" />
                      </div>
                      <div>
                        <label class="block font-bold text-slate-700 mb-1">1. Chemical Analysis *</label>
                        <select [(ngModel)]="rmLab.chemical_status" class="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-bold">
                          <option value="PENDING">PENDING</option>
                          <option value="PASS">PASS</option>
                          <option value="FAIL">FAIL</option>
                        </select>
                      </div>
                      <div>
                        <label class="block font-bold text-slate-700 mb-1">2. Mechanical / Hardness *</label>
                        <select [(ngModel)]="rmLab.mechanical_status" class="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-bold">
                          <option value="PENDING">PENDING</option>
                          <option value="PASS">PASS</option>
                          <option value="FAIL">FAIL</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label class="block text-xs font-bold text-slate-700 mb-1">RM Inspection Remarks / Failure Reason</label>
                      <input [(ngModel)]="qcForm.defect_reason" placeholder="e.g. Chemical & Mechanical Lab Report verified OK, or defect reason" class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white" />
                    </div>
                    <label class="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input type="checkbox" [(ngModel)]="sendEmailOnRmQc" class="rounded border-slate-300" />
                      <span>Send RM QC Passed tracking email to customer</span>
                    </label>
                    <div class="flex flex-wrap gap-2">
                      <button
                        (click)="submitRmLabQc('PASS')"
                        [disabled]="!c.rm_heat_number || rmLab.chemical_status !== 'PASS' || rmLab.mechanical_status !== 'PASS'"
                        class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                      >
                        2. RM QC PASS → {{ rmPassTarget(c) }}
                      </button>
                      <button
                        (click)="submitRmLabQc('FAIL')"
                        [disabled]="!c.rm_heat_number"
                        class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                      >
                        RM QC FAIL → Rework / Return to Vendor
                      </button>
                    </div>
                  </div>
                  }
                </div>
              }

              <!-- STAGES 3 (HEAT_TREATMENT), 4 (RUSTING), 7 (COATING) — UNIFIED IN/OUT STOCK PANEL -->
              @if ((c.current_stage === 'HEAT_TREATMENT' || c.current_stage === 'RUSTING' || c.current_stage === 'COATING') && !isBlockedByPriorCustomStep(c)) {
                <div class="bg-white rounded-2xl border-2 p-5 space-y-5"
                     [ngClass]="{
                       'border-amber-300': c.current_stage === 'HEAT_TREATMENT',
                       'border-orange-300': c.current_stage === 'RUSTING',
                       'border-teal-300': c.current_stage === 'COATING'
                     }">
                  <div class="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 class="font-bold text-slate-900 text-base">
                        @if (c.current_stage === 'HEAT_TREATMENT') { Stage 3: Heat Treatment — IN / OUT Stock Entry }
                        @if (c.current_stage === 'RUSTING') { Stage 4: Rusting Treatment — IN / OUT Stock Entry }
                        @if (c.current_stage === 'COATING') { Stage 7: Surface Coating — IN / OUT Stock Entry }
                      </h3>
                      <p class="text-xs text-slate-500 mt-0.5">
                        Supports <strong>In-House</strong> &amp; <strong>Outsourced (Vendor)</strong>, partial OUT dispatches, partial IN receipts &amp; live pending balance tracking.
                      </p>
                    </div>
                    <div class="flex gap-2">
                      <a routerLink="/process-inout" class="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold">
                        Open All Outside Stock Register
                      </a>
                      <button (click)="skipActiveOptionalStage(c.current_stage)" class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-bold cursor-pointer">
                        Not Required — Skip Stage
                      </button>
                    </div>
                  </div>

                  <!-- Live Process Stock Balance Strip (OUT vs IN vs Pending Outside) -->
                  <div class="grid grid-cols-3 gap-3">
                    <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
                      <div class="text-[11px] font-bold uppercase text-amber-800">Total Sent OUT</div>
                      <div class="text-xl font-black text-amber-900">{{ getProcessStats(c, c.current_stage).outQty }} <span class="text-xs font-semibold">Pcs</span></div>
                    </div>
                    <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div class="text-[11px] font-bold uppercase text-emerald-800">Total Received IN</div>
                      <div class="text-xl font-black text-emerald-900">{{ getProcessStats(c, c.current_stage).inQty }} <span class="text-xs font-semibold">Pcs</span></div>
                    </div>
                    <div class="p-3 rounded-xl border" [ngClass]="getProcessStats(c, c.current_stage).pendingQty > 0 ? 'bg-rose-50 border-rose-300' : 'bg-slate-50 border-slate-200'">
                      <div class="text-[11px] font-bold uppercase" [ngClass]="getProcessStats(c, c.current_stage).pendingQty > 0 ? 'text-rose-700' : 'text-slate-500'">Pending Outside (At Vendor/Dept)</div>
                      <div class="text-xl font-black" [ngClass]="getProcessStats(c, c.current_stage).pendingQty > 0 ? 'text-rose-700' : 'text-slate-700'">
                        {{ getProcessStats(c, c.current_stage).pendingQty }} <span class="text-xs font-semibold">Pcs</span>
                      </div>
                    </div>
                  </div>

                  <!-- BOX 1: RECORD OUT ENTRY (Send Stock Out) -->
                  <div class="p-4 rounded-xl border border-amber-200 bg-amber-50/30 space-y-3">
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-extrabold uppercase text-amber-900">Step 1: Record OUT Entry (Send Parts for Processing)</span>
                      <span class="text-[11px] font-semibold text-slate-500">Remaining in shop to send: {{ getRemainingToSend(c, c.current_stage) }} Pcs</span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Process Mode *</label>
                        <select [(ngModel)]="procOutForm.mode" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                          <option value="VENDOR">Outsourced (Vendor Job-Work)</option>
                          <option value="IN_HOUSE">In-House (Internal Transfer)</option>
                        </select>
                      </div>

                      @if (procOutForm.mode === 'VENDOR') {
                        <div>
                          <label class="block text-xs font-bold text-slate-700 mb-1">Select Vendor *</label>
                          <select [(ngModel)]="procOutForm.vendor_id" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                            <option value="">— Select Vendor —</option>
                            @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                          </select>
                        </div>
                      } @else {
                        <div>
                          <label class="block text-xs font-bold text-slate-700 mb-1">In-House Dept / Furnace / Bay *</label>
                          <input [(ngModel)]="procOutForm.vendor_or_dept_name" placeholder="e.g. Furnace-1 / Dip Tank-1" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                        </div>
                      }

                      @if (c.current_stage === 'RUSTING') {
                        <div>
                          <label class="block text-xs font-bold text-slate-700 mb-1">Rusting Treatment Type</label>
                          <select [(ngModel)]="procOutForm.sub_type" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                            <option value="Anti-Rust Oil Dip">Anti-Rust Oil Dip</option>
                            <option value="De-Rusting / Pickling">De-Rusting / Pickling</option>
                            <option value="Rust Preventive Treatment">Rust Preventive Treatment</option>
                            <option value="Passivation">Passivation</option>
                            <option value="Shot Blasting / Rust Removal">Shot Blasting / Rust Removal</option>
                          </select>
                        </div>
                      } @else if (c.current_stage === 'COATING') {
                        <div>
                          <label class="block text-xs font-bold text-slate-700 mb-1">Coating Type</label>
                          <select [(ngModel)]="procOutForm.sub_type" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                            <option value="Black Oxide">Black Oxide</option>
                            <option value="Zinc Plating">Zinc Plating</option>
                            <option value="Hard Chrome">Hard Chrome</option>
                            <option value="Nickel Plating">Nickel Plating</option>
                            <option value="Anodizing">Anodizing</option>
                            <option value="Powder Coating">Powder Coating</option>
                            <option value="Phosphating">Phosphating</option>
                            <option value="PVD / TiN">PVD / TiN</option>
                          </select>
                        </div>
                      } @else {
                        <div>
                          <label class="block text-xs font-bold text-slate-700 mb-1">HT Process Spec (e.g. Hardening)</label>
                          <input [(ngModel)]="procOutForm.sub_type" placeholder="e.g. Hardening + Tempering 54 HRC" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                        </div>
                      }

                      <div>
                        <label class="block text-xs font-bold text-amber-800 mb-1">Quantity Sent OUT (Pcs) *</label>
                        <input type="number" [(ngModel)]="procOutForm.quantity" min="1" class="w-full px-3 py-2 border-2 border-amber-300 rounded-xl bg-white font-bold" />
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Challan / Transfer Slip No.</label>
                        <input [(ngModel)]="procOutForm.challan_no" placeholder="Auto-generated if blank" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Expected Return Date</label>
                        <input type="date" [(ngModel)]="procOutForm.expected_return_date" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Vehicle / Carrier / Person</label>
                        <input [(ngModel)]="procOutForm.vehicle_or_carrier" placeholder="e.g. Tempo MH12 / Store Boy" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                      <div class="sm:col-span-2">
                        <label class="block text-xs font-bold text-slate-700 mb-1">OUT Dispatch Remarks</label>
                        <input [(ngModel)]="procOutForm.remarks" placeholder="Any special instructions for vendor / department" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                    </div>
                    <div class="flex flex-wrap gap-2">
                      <button (click)="submitProcessOut(c.current_stage)" class="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer">
                        ↑ Record OUT Entry (Send Stock)
                      </button>
                      @if (getProcessStats(c, c.current_stage).outQty > 0) {
                        <button (click)="openProcessChallanPdf(c.id, c.current_stage)" class="px-3 py-2 rounded-xl bg-white border border-amber-300 text-amber-800 text-xs font-bold cursor-pointer">
                          Print Job-Work Challan / Slip PDF
                        </button>
                      }
                    </div>
                  </div>

                  <!-- Single Heat Treatment Done Option -->
                  @if (c.current_stage === 'HEAT_TREATMENT') {
                    <div class="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3"
                      [ngClass]="isHtDone(c) ? 'bg-emerald-50/70 border-emerald-300' : 'bg-amber-50/50 border-amber-200'">
                      <div class="space-y-0.5">
                        <div class="flex items-center gap-2">
                          <span class="text-xs font-extrabold uppercase text-slate-800">Heat Treatment Status</span>
                          <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                            [ngClass]="isHtDone(c) ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'">
                            {{ isHtDone(c) ? '✓ HEAT TREAT DONE' : 'PENDING' }}
                          </span>
                        </div>
                        <p class="text-[11px] text-slate-600">Qty: <strong>{{ c.good_qty }} Pcs</strong></p>
                      </div>
                      <div class="flex items-center gap-2">
                        @if (!isHtDone(c)) {
                          <button
                            type="button"
                            (click)="markHeatTreatDone(c)"
                            class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                          >
                            ✓ Heat Treat Done
                          </button>
                        } @else {
                          <span class="text-xs font-bold text-emerald-700">✓ Completed</span>
                        }
                      </div>
                    </div>
                  }

                  <!-- BOX 2: RECORD IN ENTRY (Receive Stock Back) -->
                  <div class="p-4 rounded-xl border border-emerald-200 bg-emerald-50/30 space-y-3">
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-extrabold uppercase text-emerald-900">Step 2: Record IN Entry (Receive Material Back)</span>
                      <span class="text-[11px] font-bold" [ngClass]="getProcessStats(c, c.current_stage).pendingQty > 0 ? 'text-rose-700' : 'text-slate-400'">
                        Pending Outside: {{ getProcessStats(c, c.current_stage).pendingQty }} Pcs
                      </span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm">
                      <div>
                        <label class="block text-xs font-bold text-emerald-800 mb-1">Received OK Qty (Pcs) *</label>
                        <input type="number" [(ngModel)]="procInForm.quantity" min="0" [max]="getProcessStats(c, c.current_stage).pendingQty" class="w-full px-3 py-2 border-2 border-emerald-300 rounded-xl bg-white font-bold" />
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-rose-700 mb-1">Short / Damaged (Pcs)</label>
                        <input type="number" [(ngModel)]="procInForm.short_or_damaged_qty" min="0" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Test Cert / Batch No.</label>
                        <input [(ngModel)]="procInForm.test_cert_or_batch_no" placeholder="e.g. HTC-01 / CB-02" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Process Cost (₹)</label>
                        <input type="number" [(ngModel)]="procInForm.cost" min="0" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                      @if (c.current_stage === 'HEAT_TREATMENT') {
                        <div class="sm:col-span-4 p-3 rounded-xl bg-white border border-amber-200 space-y-2">
                          <div class="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p class="text-xs font-extrabold text-amber-900">Hardness Test Report / HT Test Certificate (PDF / Image)</p>
                              <p class="text-[11px] text-slate-500">Upload vendor test certificate (e.g. Rexel Heat PDF) to attach it to this Job Card &amp; auto-check hardness vs spec.</p>
                            </div>
                            <label class="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shrink-0">
                              {{ htUploading() ? 'Reading Cert...' : '📄 Upload Hardness Report' }}
                              <input type="file" accept=".pdf,.png,.jpg,.jpeg" class="hidden" [disabled]="htUploading()" (change)="onHardnessReportSelected($event)" />
                            </label>
                          </div>
                          @if (htReportResult(); as hr) {
                            <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-bold border"
                              [ngClass]="hr.passed === true ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : hr.passed === false ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-slate-50 border-slate-200 text-slate-700'">
                              <span>
                                {{ hr.passed === true ? '✓' : hr.passed === false ? '⚠' : '📎' }} {{ hr.summary }}
                                @if (hr.ocrUsed) { <span class="ml-1 text-[10px] font-semibold opacity-75">(OCR)</span> }
                              </span>
                              <a [href]="getFileUrl(hr.file_path)" target="_blank" class="underline shrink-0">Open Certificate →</a>
                            </div>
                          } @else if (c.heat_treatment_cert_url) {
                            <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-bold bg-emerald-50 border border-emerald-200 text-emerald-800">
                              <span>✓ HT Test Certificate Attached{{ c.heat_treatment_cert_no ? (' (#' + c.heat_treatment_cert_no + ')') : '' }}</span>
                              <a [href]="getFileUrl(c.heat_treatment_cert_url)" target="_blank" class="underline shrink-0">Open Certificate →</a>
                            </div>
                          }
                        </div>
                      }
                      <div class="sm:col-span-4">
                        <label class="block text-xs font-bold text-slate-700 mb-1">IN Receipt Remarks (Achieved Hardness / Finish / Condition)</label>
                        <input [(ngModel)]="procInForm.remarks" placeholder="e.g. 54 HRC achieved, all pieces received OK" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                    </div>
                    @if (getProcessStats(c, c.current_stage).pendingQty > ((procInForm.quantity || 0) + (procInForm.short_or_damaged_qty || 0))) {
                      <div class="p-2.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold">
                        ⚠️ {{ getProcessStats(c, c.current_stage).pendingQty - (procInForm.quantity || 0) - (procInForm.short_or_damaged_qty || 0) }} Pcs will still remain Pending Outside at Vendor/Dept! Uncheck below to stay in this stage, OR keep checked to move ahead now and receive those remaining pcs later from <u>Process IN / OUT Stock</u>.
                      </div>
                    }
                    <label class="flex items-center gap-2 text-xs font-bold text-emerald-900 bg-white border border-emerald-200 p-2.5 rounded-xl cursor-pointer">
                      <input type="checkbox" [(ngModel)]="procInForm.complete_stage" />
                      Mark stage COMPLETED &amp; move Job Card to next stage (uncheck if waiting for remaining pcs before moving ahead)
                    </label>
                    <button
                      (click)="submitProcessIn(c.current_stage)"
                      [disabled]="getProcessStats(c, c.current_stage).pendingQty <= 0"
                      class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                    >
                      ↓ Record IN Entry
                    </button>
                  </div>

                  <!-- Movement History for This Stage -->
                  @if (getProcessMovements(c, c.current_stage).length > 0) {
                    <div class="border border-slate-200 rounded-xl overflow-hidden">
                      <div class="bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 border-b border-slate-200">
                        IN / OUT Entries Logged for This Stage
                      </div>
                      <div class="overflow-x-auto">
                        <table class="w-full text-left text-xs">
                          <thead class="bg-slate-50 text-slate-500">
                            <tr>
                              <th class="px-3 py-2">Date</th>
                              <th class="px-3 py-2">Type</th>
                              <th class="px-3 py-2">Party / Dept</th>
                              <th class="px-3 py-2">Challan</th>
                              <th class="px-3 py-2 text-center">Qty</th>
                              <th class="px-3 py-2">Cost / Cert</th>
                            </tr>
                          </thead>
                          <tbody class="divide-y divide-slate-100">
                            @for (m of getProcessMovements(c, c.current_stage); track m.id) {
                              <tr>
                                <td class="px-3 py-2 text-slate-600">{{ m.movement_date | date: 'dd MMM HH:mm' }}</td>
                                <td class="px-3 py-2">
                                  <span class="px-2 py-0.5 rounded-full font-bold text-[10px]" [ngClass]="m.direction === 'OUT' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'">
                                    {{ m.direction === 'OUT' ? 'OUT ↑' : 'IN ↓' }}
                                  </span>
                                </td>
                                <td class="px-3 py-2 font-semibold text-slate-800">{{ m.vendor?.vendor_name || m.vendor_or_dept_name }} ({{ m.mode }})</td>
                                <td class="px-3 py-2 font-mono text-slate-700">{{ m.challan_no }}</td>
                                <td class="px-3 py-2 text-center font-bold">{{ m.quantity }} Pcs</td>
                                <td class="px-3 py-2 text-slate-600">{{ m.cost > 0 ? ('₹' + m.cost) : '' }} {{ m.test_cert_or_batch_no || '' }}</td>
                              </tr>
                            }
                          </tbody>
                        </table>
                      </div>
                    </div>
                  }
                </div>
              }

              <!-- STAGES 5 & 6: CNC / VMC MACHINING + QC GATE (CRYSTAL-CLEAR LABELS & GUIDED STEPS!) -->
              @if (c.current_stage === 'CNC_QC' || c.current_stage === 'VMC_QC') {
                <div class="bg-white rounded-2xl border-2 border-indigo-200 p-5 space-y-5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 class="font-bold text-slate-900 text-base">
                        {{ c.current_stage === 'CNC_QC' ? 'Stage 5: CNC Machining + CNC QC Gate' : 'Stage 6: VMC Machining + VMC QC Gate' }}
                      </h3>
                      <p class="text-xs text-slate-500 mt-0.5">
                        Follow Step 1 (Machine Run) → Step 2 (Quality Inspection Gate) in order.
                      </p>
                    </div>
                    <span
                      class="px-3 py-1 rounded-full text-xs font-extrabold"
                      [ngClass]="getMachiningStatus(c, c.current_stage) === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' : (getMachiningStatus(c, c.current_stage) === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800')"
                    >
                      Machining: {{ getMachiningStatus(c, c.current_stage) }}
                    </span>
                  </div>

                  <!-- STEP 1: Shop-Floor Machining Run -->
                  <div class="p-4 rounded-xl bg-blue-50/40 border border-blue-200 space-y-4">
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-extrabold uppercase text-blue-900">
                        Step 1: {{ c.current_stage === 'CNC_QC' ? 'CNC' : 'VMC' }} Machine Production Entry
                      </span>
                      <span class="text-[11px] font-semibold text-slate-500">Available Input Qty: {{ c.good_qty }} Pcs</span>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">
                          Select {{ c.current_stage === 'CNC_QC' ? 'CNC' : 'VMC' }} Machine *
                        </label>
                        <select [(ngModel)]="opForm.machine_id" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                          <option value="">— Select Machine —</option>
                          @for (m of filteredMachines(c.current_stage); track m.id) {
                            <option [value]="m.id">{{ m.name }} ({{ m.type }})</option>
                          }
                        </select>
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Program Number</label>
                        <input [(ngModel)]="opForm.program_no" placeholder="e.g. O1024" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">{{ c.current_stage === 'CNC_QC' ? 'CNC' : 'VMC' }} machine timer</label>
                        <div class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono text-lg font-black tracking-wide text-slate-900">
                          {{ liveRunLabel(c) }}
                        </div>
                        <p class="text-[10px] text-slate-500 mt-1">{{ liveRunHint(c) }}</p>
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-blue-800 mb-1">Machined Output Qty (Pcs)</label>
                        <input type="number" [(ngModel)]="opForm.output_qty" min="1" [max]="c.good_qty" class="w-full px-3 py-2 border-2 border-blue-300 rounded-xl bg-white font-bold" />
                      </div>
                    </div>

                    <div class="flex flex-wrap items-center gap-2">
                      <button
                        (click)="startOp(c.current_stage)"
                        [disabled]="getMachiningStatus(c, c.current_stage) === 'IN_PROGRESS'"
                        class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                      >
                        1A. Start {{ c.current_stage === 'CNC_QC' ? 'CNC' : 'VMC' }} Run
                      </button>
                      <button
                        (click)="completeLatestOp(c.current_stage)"
                        class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        1B. Complete Run &amp; Log Output
                      </button>
                    </div>
                  </div>

                  <!-- STEP 2: Quality Control Gate -->
                  <div class="p-4 rounded-xl border space-y-4" [ngClass]="getMachiningStatus(c, c.current_stage) === 'COMPLETED' ? 'bg-indigo-50/40 border-indigo-300' : 'bg-slate-50 border-slate-200 opacity-75'">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span class="text-xs font-extrabold uppercase text-indigo-900">
                          Step 2: {{ c.current_stage === 'CNC_QC' ? 'CNC Quality Inspection Gate' : 'VMC Quality Inspection Gate' }}
                        </span>
                        <p class="text-[11px] text-slate-600 mt-0.5">
                          Out of <strong>{{ c.good_qty }} Pcs</strong>, enter how many passed OK, need Rework, or are Rejected (Scrap):
                        </p>
                      </div>
                      @if (getMachiningStatus(c, c.current_stage) !== 'COMPLETED') {
                        <span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                          Complete Step 1 First to Unlock QC Gate
                        </span>
                      }
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                      <div>
                        <label class="block text-xs font-bold text-emerald-700 mb-1">Passed Qty (OK Pcs → Next Stage)</label>
                        <input type="number" [(ngModel)]="qcForm.passed_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border-2 border-emerald-300 rounded-xl bg-white font-bold text-emerald-900" />
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-amber-700 mb-1">Rework Qty (Pcs → Re-Machine)</label>
                        <input type="number" [(ngModel)]="qcForm.rework_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border-2 border-amber-300 rounded-xl bg-white font-bold text-amber-900" />
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-rose-700 mb-1">Rejected / Scrap Qty (Pcs → Scrap)</label>
                        <input type="number" [(ngModel)]="qcForm.rejected_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border-2 border-rose-300 rounded-xl bg-white font-bold text-rose-900" />
                      </div>
                    </div>

                    <div>
                      <label class="block text-xs font-bold text-slate-700 mb-1">Dimension Measurements / Defect Reason</label>
                      <input [(ngModel)]="qcForm.defect_reason" placeholder="e.g. All bores within ±0.01mm, OR 1 pc chipped on OD" class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white" />
                    </div>

                    <div class="flex flex-wrap gap-2">
                      <button
                        (click)="submitQc(c.current_stage, 'PASS')"
                        [disabled]="getMachiningStatus(c, c.current_stage) !== 'COMPLETED'"
                        class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                      >
                        ✓ QC PASS → {{ qcPassLabel(c) }}
                      </button>
                      <button
                        (click)="submitQc(c.current_stage, 'REWORK')"
                        [disabled]="getMachiningStatus(c, c.current_stage) !== 'COMPLETED'"
                        class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                      >
                        ↺ Send for REWORK Loop
                      </button>
                      <button
                        (click)="submitQc(c.current_stage, 'REJECT')"
                        [disabled]="getMachiningStatus(c, c.current_stage) !== 'COMPLETED'"
                        class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                      >
                        ✕ REJECT → Log to Scrap Register
                      </button>
                    </div>
                  </div>
                </div>
              }

              <!-- Stage 8: Final Inspection (Admin Only) -->
              <!-- Single Active Custom / Repeated Process Step Execution -->
              @if (getActiveCustomStep(c); as step) {
                @let st = customStepStates()[step.uid] || 'PENDING';
                @if (step.stage === 'CNC_QC' || step.stage === 'VMC_QC') {
                  <!-- FULL CNC / VMC UI & PARAMETERS FOR REPEATED PASSES (e.g. CNC #2, VMC #2, CNC #3...) -->
                  <div class="bg-white rounded-2xl border-2 border-indigo-200 p-4 sm:p-5 space-y-5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span class="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600">
                          Stage {{ step._flowOrder + 2 }} • {{ step.mode === 'VENDOR' ? 'Outsourced (Vendor)' : 'In-House' }}
                        </span>
                        <h3 class="font-bold text-slate-900 text-base">
                          {{ step.label || (step.stage === 'CNC_QC' ? 'CNC' : 'VMC') }} + {{ step.stage === 'CNC_QC' ? 'CNC' : 'VMC' }} QC Gate
                        </h3>
                        <p class="text-xs text-slate-500 mt-0.5">
                          Follow Step 1 (Machine Run) → Step 2 (Quality Inspection Gate) in order.
                        </p>
                      </div>
                      <span
                        class="px-3 py-1 rounded-full text-xs font-extrabold"
                        [ngClass]="st === 'DONE' ? 'bg-emerald-100 text-emerald-800' : (st === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800')"
                      >
                        Machining: {{ st === 'DONE' ? 'COMPLETED' : st === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'PENDING' }}
                      </span>
                    </div>

                    <!-- STEP 1: Shop-Floor Machining Run -->
                    <div class="p-4 rounded-xl bg-blue-50/40 border border-blue-200 space-y-4">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-xs font-extrabold uppercase text-blue-900">
                          Step 1: {{ step.stage === 'CNC_QC' ? 'CNC' : 'VMC' }} Machine Production Entry
                        </span>
                        <span class="text-[11px] font-semibold text-slate-500">Available Input Qty: {{ c.good_qty }} Pcs</span>
                      </div>

                      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                        <div>
                          <label class="block text-xs font-bold text-slate-700 mb-1">
                            Select {{ step.stage === 'CNC_QC' ? 'CNC' : 'VMC' }} Machine *
                          </label>
                          <select [(ngModel)]="opForm.machine_id" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                            <option value="">— Select Machine —</option>
                            @for (m of filteredMachines(step.stage); track m.id) {
                              <option [value]="m.id">{{ m.name }} ({{ m.type }})</option>
                            }
                          </select>
                        </div>
                        <div>
                          <label class="block text-xs font-bold text-slate-700 mb-1">Program Number</label>
                          <input [(ngModel)]="opForm.program_no" placeholder="e.g. O1024" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                        </div>
                        <div>
                          <label class="block text-xs font-bold text-slate-700 mb-1">{{ step.stage === 'CNC_QC' ? 'CNC' : 'VMC' }} machine timer</label>
                          <div class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono text-lg font-black tracking-wide text-slate-900">
                            {{ liveCustomRunLabel(step) }}
                          </div>
                          <p class="text-[10px] text-slate-500 mt-1">{{ liveCustomRunHint(step) }}</p>
                        </div>
                        <div>
                          <label class="block text-xs font-bold text-blue-800 mb-1">Machined Output Qty (Pcs)</label>
                          <input type="number" [(ngModel)]="opForm.output_qty" min="1" [max]="c.good_qty" class="w-full px-3 py-2 border-2 border-blue-300 rounded-xl bg-white font-bold" />
                        </div>
                      </div>

                      <div class="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          (click)="startCustomMachineRun(step)"
                          [disabled]="st === 'IN_PROGRESS'"
                          class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                        >
                          1A. Start {{ step.stage === 'CNC_QC' ? 'CNC' : 'VMC' }} Run
                        </button>
                        <button
                          type="button"
                          (click)="completeCustomMachineRun(step)"
                          class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          1B. Complete Run &amp; Log Output
                        </button>
                      </div>
                    </div>

                    <!-- STEP 2: Quality Control Gate -->
                    <div class="p-4 rounded-xl border space-y-4" [ngClass]="st === 'DONE' ? 'bg-indigo-50/40 border-indigo-300' : 'bg-slate-50 border-slate-200 opacity-75'">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span class="text-xs font-extrabold uppercase text-indigo-900">
                            Step 2: {{ step.stage === 'CNC_QC' ? 'CNC Quality Inspection Gate' : 'VMC Quality Inspection Gate' }}
                          </span>
                          <p class="text-[11px] text-slate-600 mt-0.5">
                            Out of <strong>{{ c.good_qty }} Pcs</strong>, enter how many passed OK, need Rework, or are Rejected (Scrap):
                          </p>
                        </div>
                        @if (st !== 'DONE') {
                          <span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                            Complete Step 1 First to Unlock QC Gate
                          </span>
                        }
                      </div>

                      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                        <div>
                          <label class="block text-xs font-bold text-emerald-700 mb-1">Passed Qty (OK Pcs → Next Stage)</label>
                          <input type="number" [(ngModel)]="qcForm.passed_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border-2 border-emerald-300 rounded-xl bg-white font-bold text-emerald-900" />
                        </div>
                        <div>
                          <label class="block text-xs font-bold text-amber-700 mb-1">Rework Qty (Pcs → Re-Machine)</label>
                          <input type="number" [(ngModel)]="qcForm.rework_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border-2 border-amber-300 rounded-xl bg-white font-bold text-amber-900" />
                        </div>
                        <div>
                          <label class="block text-xs font-bold text-rose-700 mb-1">Rejected / Scrap Qty (Pcs → Scrap)</label>
                          <input type="number" [(ngModel)]="qcForm.rejected_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border-2 border-rose-300 rounded-xl bg-white font-bold text-rose-900" />
                        </div>
                      </div>

                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Dimension Measurements / Defect Reason</label>
                        <input [(ngModel)]="qcForm.defect_reason" placeholder="e.g. All bores within ±0.01mm, OR 1 pc chipped on OD" class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white" />
                      </div>

                      <div class="flex flex-wrap gap-2">
                        <button
                          type="button"
                          (click)="submitCustomMachineQc(step, 'PASS')"
                          [disabled]="st !== 'DONE'"
                          class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                        >
                          ✓ QC PASS → Next Stage
                        </button>
                        <button
                          type="button"
                          (click)="submitCustomMachineQc(step, 'REWORK')"
                          [disabled]="st !== 'DONE'"
                          class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                        >
                          ↺ Send for REWORK Loop
                        </button>
                        <button
                          type="button"
                          (click)="submitCustomMachineQc(step, 'REJECT')"
                          [disabled]="st !== 'DONE'"
                          class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                        >
                          ✕ REJECT → Log to Scrap Register
                        </button>
                      </div>
                    </div>
                  </div>
                } @else {
                  <div class="bg-white rounded-2xl border border-indigo-200 p-5 space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span class="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600">
                          Step {{ step._idx + 1 }} of {{ step._total }}
                        </span>
                        <h3 class="font-bold text-slate-900 text-base">{{ step.label || step.stage }}</h3>
                        <p class="text-xs text-slate-500">{{ step.mode === 'VENDOR' ? 'Outsourced (Vendor)' : 'In-House' }}</p>
                      </div>
                      <span
                        class="px-2.5 py-1 rounded-full text-xs font-extrabold"
                        [ngClass]="
                          st === 'IN_PROGRESS'
                            ? 'bg-amber-500 text-white'
                            : st === 'DONE'
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                        "
                      >
                        {{ st === 'IN_PROGRESS' ? '● IN PROCESS' : st === 'DONE' ? 'QC PENDING' : 'PENDING' }}
                      </span>
                    </div>
                    <div class="flex flex-wrap gap-2">
                      @if (st === 'PENDING') {
                        <button
                          type="button"
                          (click)="setCustomStepState(step, 'IN_PROGRESS')"
                          class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                        >
                          Start
                        </button>
                      }
                      @if (st === 'IN_PROGRESS') {
                        <button
                          type="button"
                          (click)="setCustomStepState(step, 'DONE')"
                          class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                        >
                          Complete
                        </button>
                      }
                      @if (st === 'DONE') {
                        <button
                          type="button"
                          (click)="setCustomStepState(step, 'PASSED')"
                          class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                        >
                          ✓ QC Pass → Next
                        </button>
                        <button
                          type="button"
                          (click)="setCustomStepState(step, 'IN_PROGRESS')"
                          class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                        >
                          ↺ Rework
                        </button>
                        <button
                          type="button"
                          (click)="setCustomStepState(step, 'PENDING')"
                          class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                        >
                          ✕ Fail
                        </button>
                      }
                    </div>
                  </div>
                }
              }

              @if (c.current_stage === 'FINAL_INSPECTION' && !isBlockedByPriorCustomStep(c)) {
                <div class="bg-white rounded-2xl border border-indigo-200 p-5 space-y-4">
                  <div class="flex items-center justify-between gap-2">
                    <h3 class="font-bold text-slate-900">Stage 8: Final Inspection &amp; Digital Sign-Off (Admin Only)</h3>
                    @if (isAdmin()) {
                      <a routerLink="/final-inspection-marking" class="text-xs font-bold text-indigo-700 hover:underline">Open Admin Final QC Module →</a>
                    }
                  </div>
                  @if (!isAdmin()) {
                    <div class="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                      🔒 Final Inspection Sign-Off is restricted to Admin only. Please notify Admin to complete Stage 8.
                    </div>
                  } @else {
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div>
                        <label class="block text-xs font-bold text-emerald-700 mb-1">Final Accepted Good Qty (Pcs)</label>
                        <input type="number" [(ngModel)]="qcForm.passed_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border-2 border-emerald-300 rounded-xl font-bold" />
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-rose-700 mb-1">Final Rejected / Scrap Qty (Pcs)</label>
                        <input type="number" [(ngModel)]="qcForm.rejected_qty" min="0" [max]="c.good_qty" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                      </div>
                      <div class="sm:col-span-2">
                        <label class="block text-xs font-bold text-slate-700 mb-1">Final Dimensional, Visual &amp; Coating Sign-Off Notes</label>
                        <input [(ngModel)]="qcForm.dimension_notes" placeholder="e.g. 100% dimensions verified per drawing, visual & finish OK" class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
                      </div>
                    </div>
                    <label class="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input type="checkbox" [(ngModel)]="sendEmailOnFinalQc" class="rounded border-slate-300" />
                      <span>Send Final QC Passed email to customer</span>
                    </label>
                    <div class="flex flex-wrap gap-2">
                      <label class="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer">
                        📄 Upload CMM Report PDF (Auto-QC)
                        <input type="file" accept="application/pdf" class="hidden" (change)="onCmmReportSelected($event)" />
                      </label>
                      <button type="button" (click)="api.openPdf('pdf/qc-certificate/' + c.id)" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer">Preview Final QC Report (PDF)</button>
                      <button (click)="submitQc('FINAL_INSPECTION', 'PASS')" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">✓ PASS &amp; Issue Final QC Certificate → Marking</button>
                      <button (click)="submitQc('FINAL_INSPECTION', 'REWORK')" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer">↺ Send for REWORK</button>
                      <button (click)="submitQc('FINAL_INSPECTION', 'HOLD')" class="px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer">⏸ Put on HOLD</button>
                    </div>
                  }
                </div>
              }

              <!-- Stage 9: Marking (Admin Only) -->
              @if (c.current_stage === 'MARKING') {
                <div class="bg-white rounded-2xl border border-emerald-200 p-5 space-y-4">
                  <div class="flex items-center justify-between gap-2">
                    <h3 class="font-bold text-slate-900">Stage 9: Part Marking &amp; Serial / QR Traceability (Admin Only)</h3>
                    @if (isAdmin()) {
                      <a routerLink="/final-inspection-marking" class="text-xs font-bold text-emerald-700 hover:underline">Open Admin Marking Module →</a>
                    }
                  </div>
                  @if (!isAdmin()) {
                    <div class="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                      🔒 Part Marking is restricted to Admin only. Please notify Admin to complete Stage 9.
                    </div>
                  } @else {
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Serial Number From (auto if blank)</label>
                        <input [(ngModel)]="markForm.marking_serial_from" placeholder="e.g. RC-001" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Serial Number To (auto if blank)</label>
                        <input [(ngModel)]="markForm.marking_serial_to" placeholder="e.g. RC-010" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Marking Cost (₹)</label>
                        <input type="number" [(ngModel)]="markForm.marking_cost" min="0" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                      </div>
                    </div>
                    <button (click)="stageAction('COMPLETE_MARKING', markForm)" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                      Complete Marking → Stage 10 (Dispatch &amp; Billing)
                    </button>
                  }
                </div>
              }

              <!-- Stage 10: Dispatch & Billing -->
              @if (c.current_stage === 'DISPATCH_BILLING') {
                <div class="bg-white rounded-2xl border border-slate-900 p-5 space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <h3 class="font-bold text-slate-900">Stage 10: Dispatch, Delivery Challan &amp; GST Billing</h3>
                    @if (c.dispatchOperator) {
                      <span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                        Assigned Dispatch Operator: {{ c.dispatchOperator.full_name }} ({{ '@' + c.dispatchOperator.username }})
                      </span>
                    } @else {
                      <span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                        Dispatch Operator: Unassigned
                      </span>
                    }
                  </div>

                  <!-- Admin: Assign Dispatch Operator (Hindustan ERP Style) -->
                  @if (isAdmin()) {
                    <div class="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200 flex flex-wrap items-end gap-3">
                      <div class="flex-1 min-w-[200px]">
                        <label class="block text-xs font-extrabold text-indigo-900 mb-1">Assign Dispatch Operator</label>
                        <select [(ngModel)]="selectedDispatchOperatorId" class="w-full px-3 py-2 border border-indigo-300 rounded-xl bg-white text-xs font-semibold">
                          <option value="">— Select Dispatch Operator —</option>
                          @for (op of dispatchOperators(); track op.id) {
                            <option [value]="op.id">{{ op.full_name }} ({{ '@' + op.username }})</option>
                          }
                        </select>
                      </div>
                      <button
                        (click)="assignDispatchOperator()"
                        class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Assign to Dispatch Operator
                      </button>
                    </div>
                  }

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <label class="block text-xs font-bold text-slate-700 mb-1">Transporter / Courier Name</label>
                      <input [(ngModel)]="dispatchForm.transporter_name" placeholder="e.g. FastTrack Logistics" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                    </div>
                    <div>
                      <label class="block text-xs font-bold text-slate-700 mb-1">Vehicle Number</label>
                      <input [(ngModel)]="dispatchForm.vehicle_no" placeholder="e.g. MH12AB1234" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                    </div>
                  </div>
                  @if (isAdmin() && !c.invoice_id) {
                    <div class="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
                      <div class="text-xs text-amber-900">
                        <span class="font-extrabold">Raw Material Rate (Pre-Invoice Check):</span>
                        <span class="ml-1.5 font-bold">₹{{ (c.rm_unit_cost || 0) | number: '1.0-2' }}/unit × {{ c.rm_issued_qty || c.quantity || 1 }} = ₹{{ (c.rm_total_cost || 0) | number: '1.0-2' }}</span>
                      </div>
                      <button
                        type="button"
                        (click)="openRmRateEditor(c)"
                        class="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                      >
                        ✎ Edit RM Rate
                      </button>
                    </div>
                  }
                  <label class="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input type="checkbox" [(ngModel)]="dispatchForm.send_customer_email" class="rounded border-slate-300" />
                    <span>Send Dispatch confirmation email to customer</span>
                  </label>
                  <div class="flex flex-wrap gap-2">
                    @if (!c.invoice_id && isAdmin()) {
                      <button (click)="generateInvoice()" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer">
                        1. Generate GST Tax Invoice
                      </button>
                    }
                    <button (click)="stageAction('DISPATCH_AND_COMPLETE', dispatchForm)" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                      2. Mark Dispatched &amp; Close Job Card
                    </button>
                  </div>
                </div>
              }

              <!-- Stage History Timeline -->
              <div class="bg-white rounded-2xl border border-slate-200 p-5">
                <h3 class="text-sm font-bold text-slate-900 mb-3">Stage-Gate &amp; IN/OUT Audit Log</h3>
                <div class="space-y-2 max-h-72 overflow-y-auto text-xs">
                  @for (log of c.stageLogs; track log.id) {
                    <div class="flex justify-between gap-2 border-b border-slate-100 pb-2">
                      <div>
                        <span class="font-bold text-slate-800">{{ log.action }}</span>
                        <span class="text-slate-500"> ({{ log.from_stage || 'START' }} → {{ log.to_stage }})</span>
                        @if (log.notes) { <p class="text-slate-600 mt-0.5 break-words">{{ formatAuditNote(log) }}</p> }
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

            <!-- Right Column: Live Status, Optional Stage Toggles & Process Outside Stock -->
            <div class="space-y-4">
              <div class="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 text-sm">
                <h3 class="font-bold text-slate-900 mb-2">Live Status Summary</h3>
                <div class="flex justify-between"><span class="text-slate-500">Status</span><span class="font-bold">{{ c.status }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">RM Heat No</span><span class="font-mono text-xs font-bold">{{ c.rm_heat_number || '—' }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">RM QC</span><span class="font-bold">{{ c.rm_qc_status }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Heat Treat</span><span class="font-bold">{{ c.heat_treatment_required ? c.heat_treatment_status : 'SKIPPED' }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Rusting</span><span class="font-bold">{{ c.rusting_required ? c.rusting_status : 'SKIPPED' }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">CNC</span><span class="font-bold">{{ c.cnc_required === false ? 'SKIPPED' : c.cnc_qc_status }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">VMC</span><span class="font-bold">{{ c.vmc_required === false ? 'SKIPPED' : c.vmc_qc_status }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Coating</span><span class="font-bold">{{ c.coating_required ? c.coating_status : 'SKIPPED' }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Final QC</span><span class="font-bold">{{ c.final_qc_status }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Dispatch Op</span><span class="font-bold text-emerald-700">{{ c.dispatchOperator?.full_name || 'Unassigned' }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">RM Rate / Total</span><span class="font-bold text-slate-900">₹{{ (c.rm_unit_cost || 0) | number: '1.0-2' }} / ₹{{ (c.rm_total_cost || 0) | number: '1.0-2' }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Invoice No</span><span class="font-bold">{{ c.invoice_no || '—' }}</span></div>
                @if (isAdmin() && !c.invoice_id) {
                  <button
                    type="button"
                    (click)="openRmRateEditor(c)"
                    class="w-full py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold cursor-pointer mt-1"
                  >
                    ✎ Edit RM Rate (Before Invoice)
                  </button>
                  <button
                    type="button"
                    (click)="openCostSheetForCard(c)"
                    [disabled]="openingCostSheet()"
                    class="w-full py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {{ openingCostSheet() ? 'Opening Cost Sheet...' : (c.inquiry_id ? '📊 Edit Cost Sheet' : '📊 Create & Link Cost Sheet') }}
                  </button>
                }
                <div class="pt-3 border-t flex gap-2">
                  @if (c.status === 'ACTIVE') {
                    <button (click)="stageAction('HOLD', {})" class="flex-1 py-1.5 rounded-lg bg-amber-100 text-amber-800 text-xs font-bold cursor-pointer">Hold Job</button>
                  }
                  @if (c.status === 'HOLD') {
                    <button (click)="stageAction('RESUME', {})" class="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer">Resume Job</button>
                  }
                </div>
              </div>

              <!-- Optional Stages Toggle Card -->
              @if (c.status !== 'COMPLETED' && c.status !== 'SCRAPPED') {
                <div class="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5 text-xs">
                  <h3 class="font-bold text-sm text-slate-900">Optional Stages (Yes / No)</h3>
                  <label class="flex items-center justify-between p-2 rounded-lg bg-amber-50/60 border border-amber-100 cursor-pointer">
                    <span class="font-semibold text-slate-700">Heat Treatment Required</span>
                    <input type="checkbox" [checked]="c.heat_treatment_required" [disabled]="c.heat_treatment_status === 'COMPLETED' || c.heat_treatment_status === 'OUT_SENT'" (change)="toggleOptional('heat_treatment_required', $any($event.target).checked)" />
                  </label>
                  <label class="flex items-center justify-between p-2 rounded-lg bg-orange-50/60 border border-orange-100 cursor-pointer">
                    <span class="font-semibold text-slate-700">Rusting Required</span>
                    <input type="checkbox" [checked]="c.rusting_required" [disabled]="c.rusting_status === 'COMPLETED' || c.rusting_status === 'OUT_SENT'" (change)="toggleOptional('rusting_required', $any($event.target).checked)" />
                  </label>
                  <label class="flex items-center justify-between p-2 rounded-lg bg-indigo-50/60 border border-indigo-100 cursor-pointer">
                    <span class="font-semibold text-slate-700">CNC Required</span>
                    <input type="checkbox" [checked]="c.cnc_required !== false" [disabled]="machineChoiceLocked(c, 'cnc')" (change)="toggleOptional('cnc_required', $any($event.target).checked, $event)" />
                  </label>
                  <label class="flex items-center justify-between p-2 rounded-lg bg-violet-50/60 border border-violet-100 cursor-pointer">
                    <span class="font-semibold text-slate-700">VMC Required</span>
                    <input type="checkbox" [checked]="c.vmc_required !== false" [disabled]="machineChoiceLocked(c, 'vmc')" (change)="toggleOptional('vmc_required', $any($event.target).checked, $event)" />
                  </label>
                  <div class="pt-2 border-t space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                      <p class="font-bold text-sm text-slate-900">Process Flow &amp; Order</p>
                      @if (isAdmin()) {
                        <button
                          type="button"
                          (click)="openFlowEditor(c)"
                          class="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          ✎ Edit Full Flow
                        </button>
                      }
                    </div>
                    <p class="text-[11px] text-slate-500">
                      @if (isAdmin()) {
                        As Admin, you can reorder, add, remove, or change processes anytime after Job Card creation.
                      } @else {
                        Change this only before the first process stage starts. Quote, raw material, final inspection, marking, and dispatch stay fixed.
                      }
                    </p>
                    @for (key of sequenceDraft; track key; let i = $index) {
                      <div class="flex items-center justify-between px-2 py-1 rounded-lg border border-slate-200 bg-slate-50">
                        <span class="font-semibold text-slate-700">{{ i + 1 }}. {{ processLabel(key) }}</span>
                        <span class="flex gap-1">
                          <button type="button" (click)="moveSequence(i, -1)" [disabled]="!canReorder(c) || i === 0" class="px-2 py-0.5 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer">Up</button>
                          <button type="button" (click)="moveSequence(i, 1)" [disabled]="!canReorder(c) || i === sequenceDraft.length - 1" class="px-2 py-0.5 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer">Down</button>
                        </span>
                      </div>
                    }
                    <button type="button" (click)="saveSequence()" [disabled]="!canReorder(c)" class="w-full py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold disabled:opacity-40 cursor-pointer">Save process order</button>
                  </div>
                  <label class="flex items-center justify-between p-2 rounded-lg bg-teal-50/60 border border-teal-100 cursor-pointer">
                    <span class="font-semibold text-slate-700">Coating Required</span>
                    <input type="checkbox" [checked]="c.coating_required" [disabled]="c.coating_status === 'COMPLETED' || c.coating_status === 'OUT_SENT'" (change)="toggleOptional('coating_required', $any($event.target).checked)" />
                  </label>
                </div>
              }

              <!-- Process Stock IN / OUT Summary Card -->
              <div class="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
                <div class="flex items-center justify-between">
                  <h3 class="font-bold text-sm text-slate-900">Process IN / OUT Summary</h3>
                  <a routerLink="/process-inout" class="text-[11px] font-bold text-emerald-700 hover:underline">Full Register →</a>
                </div>
                @for (proc of ['HEAT_TREATMENT', 'RUSTING', 'COATING']; track proc) {
                  <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                    <div class="flex items-center justify-between">
                      <span class="font-bold text-slate-800">{{ proc === 'HEAT_TREATMENT' ? 'Heat Treatment' : (proc === 'RUSTING' ? 'Rusting' : 'Coating') }}</span>
                      @if (getProcessStats(c, proc).pendingQty > 0) {
                        <span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-extrabold text-[10px]">{{ getProcessStats(c, proc).pendingQty }} Pcs OUT</span>
                      }
                    </div>
                    <div class="text-slate-600">
                      OUT: <strong>{{ getProcessStats(c, proc).outQty }}</strong> Pcs | IN: <strong>{{ getProcessStats(c, proc).inQty }}</strong> Pcs
                    </div>
                  </div>
                }
              </div>
            </div>
          </div>
        }

        <!-- TAB 2: PROCESS IN / OUT LEDGER FOR THIS ROUTE CARD -->
        @if (activeTab() === 'inout') {
          <div class="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-lg font-bold text-slate-900">IN / OUT Stock Movements — {{ c.route_card_no }}</h2>
                <p class="text-xs text-slate-500">Complete Heat Treatment, Rusting &amp; Coating dispatch/receipt history for this job.</p>
              </div>
              <a routerLink="/process-inout" class="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold">Open Factory-Wide IN/OUT Register</a>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              @for (proc of ['HEAT_TREATMENT', 'RUSTING', 'COATING']; track proc) {
                <div class="p-3.5 rounded-xl border" [ngClass]="getProcessStats(c, proc).pendingQty > 0 ? 'bg-rose-50 border-rose-300' : 'bg-slate-50 border-slate-200'">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-bold uppercase text-slate-700">{{ proc === 'HEAT_TREATMENT' ? 'Heat Treatment' : (proc === 'RUSTING' ? 'Rusting' : 'Coating') }}</span>
                    @if (getProcessStats(c, proc).pendingQty > 0) {
                      <span class="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">{{ getProcessStats(c, proc).pendingQty }} Pcs Pending OUT</span>
                    } @else {
                      <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">Settled</span>
                    }
                  </div>
                  <div class="mt-2 text-xs text-slate-700 flex justify-between">
                    <span>Sent OUT: <strong>{{ getProcessStats(c, proc).outQty }} Pcs</strong></span>
                    <span>Received IN: <strong>{{ getProcessStats(c, proc).inQty }} Pcs</strong></span>
                  </div>
                </div>
              }
            </div>
            <div class="overflow-x-auto border border-slate-200 rounded-xl">
              <table class="w-full text-left text-xs">
                <thead class="bg-slate-50 text-slate-500 uppercase font-bold">
                  <tr>
                    <th class="px-3 py-2.5">Date &amp; Time</th>
                    <th class="px-3 py-2.5">Process</th>
                    <th class="px-3 py-2.5">Direction</th>
                    <th class="px-3 py-2.5">Mode / Vendor / Dept</th>
                    <th class="px-3 py-2.5">Challan / Slip</th>
                    <th class="px-3 py-2.5 text-center">Qty</th>
                    <th class="px-3 py-2.5">Cert / Batch / Cost</th>
                    <th class="px-3 py-2.5">Remarks</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  @for (m of c.processMovements || []; track m.id) {
                    <tr>
                      <td class="px-3 py-2.5 text-slate-600">{{ m.movement_date | date: 'dd MMM yyyy, hh:mm a' }}</td>
                      <td class="px-3 py-2.5 font-bold text-slate-800">{{ m.process_type }}</td>
                      <td class="px-3 py-2.5">
                        <span class="px-2 py-0.5 rounded-full font-bold text-[10px]" [ngClass]="m.direction === 'OUT' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'">
                          {{ m.direction === 'OUT' ? 'OUT ↑ Sent' : 'IN ↓ Received' }}
                        </span>
                      </td>
                      <td class="px-3 py-2.5 font-semibold text-slate-800">{{ m.vendor?.vendor_name || m.vendor_or_dept_name }} ({{ m.mode }})</td>
                      <td class="px-3 py-2.5 font-mono text-slate-700">{{ m.challan_no || '—' }}</td>
                      <td class="px-3 py-2.5 text-center font-bold">{{ m.quantity }} Pcs</td>
                      <td class="px-3 py-2.5">{{ m.test_cert_or_batch_no || '—' }} {{ m.cost > 0 ? ('• ₹' + m.cost) : '' }}</td>
                      <td class="px-3 py-2.5 text-slate-600">{{ m.remarks || '—' }}</td>
                    </tr>
                  } @empty {
                    <tr><td colspan="8" class="px-4 py-8 text-center text-slate-400">No Heat Treatment, Rusting, or Coating IN/OUT entries logged yet.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        <!-- TAB 3: VISUAL HUMAN-READABLE BATCH TRACEABILITY PASSPORT -->
        @if (activeTab() === 'traceability' && traceability(); as tr) {
          <div class="space-y-5">
            <!-- Header Banner -->
            <div class="bg-slate-900 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p class="text-xs font-bold uppercase tracking-wider text-emerald-300">End-to-End Batch Traceability Passport</p>
                <h2 class="text-xl font-extrabold mt-0.5">{{ tr.route_card_no }} — {{ tr.part?.part_name }}</h2>
                <p class="text-xs text-slate-300 mt-1">
                  Customer: <strong>{{ tr.customer_order?.customer_name || '—' }}</strong> • Quote: <strong>{{ tr.customer_order?.quote_no || '—' }}</strong> • PO: <strong>{{ tr.customer_order?.customer_po_no || '—' }}</strong>
                </p>
              </div>
              <div class="flex items-center gap-2">
                <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  {{ tr.current_stage }} • {{ tr.status }}
                </span>
                <button (click)="api.openPdf('pdf/qc-certificate/' + c.id)" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer">
                  Print QC Traceability PDF
                </button>
              </div>
            </div>

            <!-- Grid 1: Part Summary + Raw Material Traceability -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div class="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 class="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">1. Customer Order &amp; Part Details</h3>
                <div class="grid grid-cols-2 gap-y-2 text-xs">
                  <span class="text-slate-500">Part Name / No:</span><span class="font-bold text-slate-900">{{ tr.part?.part_name }} ({{ tr.part?.part_number || '—' }})</span>
                  <span class="text-slate-500">Drawing / Rev:</span><span class="font-semibold text-slate-800">{{ tr.part?.drawing_no || '—' }} / {{ tr.part?.drawing_rev || '—' }}</span>
                  <span class="text-slate-500">Ordered Qty:</span><span class="font-bold text-slate-900">{{ tr.part?.quantity_ordered }} Pcs</span>
                  <span class="text-slate-500">Good / Rework / Scrap:</span>
                  <span class="font-bold">
                    <span class="text-emerald-700">{{ tr.part?.good_qty }} OK</span> /
                    <span class="text-amber-700">{{ tr.part?.rework_qty }} RW</span> /
                    <span class="text-rose-700">{{ tr.part?.rejected_qty }} Rej</span>
                  </span>
                  <span class="text-slate-500">Customer PO Date:</span><span class="font-semibold text-slate-800">{{ tr.customer_order?.customer_po_date || '—' }}</span>
                </div>
              </div>

              <div class="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 class="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">2. Raw Material &amp; Heat Number Traceability</h3>
                <div class="grid grid-cols-2 gap-y-2 text-xs">
                  <span class="text-slate-500">Material Grade:</span><span class="font-bold text-slate-900">{{ tr.raw_material?.material_grade || '—' }}</span>
                  <span class="text-slate-500">Heat Number:</span><span class="font-mono font-bold text-indigo-700">{{ tr.raw_material?.heat_number || '—' }}</span>
                  <span class="text-slate-500">Batch Number:</span><span class="font-semibold text-slate-800">{{ tr.raw_material?.batch_number || '—' }}</span>
                  <span class="text-slate-500">Mill Test Cert (MTC):</span><span class="font-semibold text-slate-800">{{ tr.raw_material?.test_cert_no || '—' }}</span>
                  <span class="text-slate-500">Issued Qty &amp; Date:</span><span class="font-semibold text-slate-800">{{ tr.raw_material?.issued_qty || '—' }} • {{ tr.raw_material?.issued_at ? (tr.raw_material.issued_at | date:'dd MMM yyyy') : '—' }}</span>
                  <span class="text-slate-500">Incoming RM QC:</span>
                  <span><span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">{{ tr.raw_material?.rm_qc_status }}</span></span>
                </div>
              </div>
            </div>

            <!-- Grid 2: Optional Processes IN/OUT Summary (Heat Treat, Rusting, Coating) -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <!-- Heat Treatment -->
              <div class="bg-white rounded-2xl border border-amber-200 p-4 space-y-2 text-xs">
                <div class="flex items-center justify-between border-b border-amber-100 pb-2">
                  <h4 class="font-bold text-amber-900">3. Heat Treatment</h4>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">{{ tr.heat_treatment?.required ? tr.heat_treatment?.status : 'SKIPPED' }}</span>
                </div>
                <div class="flex justify-between"><span class="text-slate-500">Mode / Party:</span><span class="font-semibold text-right">{{ tr.heat_treatment?.vendor || tr.heat_treatment?.department || tr.heat_treatment?.mode || '—' }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Challan / Slip:</span><span class="font-mono font-bold">{{ tr.heat_treatment?.challan_no || '—' }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Sent OUT / Recv IN:</span><span class="font-bold">{{ tr.heat_treatment?.out_qty || 0 }} OUT / {{ tr.heat_treatment?.in_qty || 0 }} IN</span></div>
                @if ((tr.heat_treatment?.out_qty || 0) > (tr.heat_treatment?.in_qty || 0)) {
                  <div class="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold text-center">
                    ⚠️ {{ (tr.heat_treatment?.out_qty || 0) - (tr.heat_treatment?.in_qty || 0) }} Pcs Still Pending Outside!
                  </div>
                }
                <div class="flex justify-between"><span class="text-slate-500">Test Cert No:</span><span class="font-semibold">{{ tr.heat_treatment?.test_cert_no || '—' }}</span></div>
                @if (c.heat_treatment_cert_url) {
                  <div class="pt-1">
                    <a [href]="getFileUrl(c.heat_treatment_cert_url)" target="_blank" class="inline-flex items-center gap-1 text-amber-800 font-bold underline hover:text-amber-900">
                      📄 View Hardness Test Certificate →
                    </a>
                  </div>
                }
              </div>

              <!-- Rusting -->
              <div class="bg-white rounded-2xl border border-orange-200 p-4 space-y-2 text-xs">
                <div class="flex items-center justify-between border-b border-orange-100 pb-2">
                  <h4 class="font-bold text-orange-900">4. Rusting</h4>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-800">{{ tr.rusting?.required ? tr.rusting?.status : 'SKIPPED' }}</span>
                </div>
                <div class="flex justify-between"><span class="text-slate-500">Type:</span><span class="font-semibold">{{ tr.rusting?.rusting_type || '—' }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Mode / Party:</span><span class="font-semibold text-right">{{ tr.rusting?.vendor || tr.rusting?.department || tr.rusting?.mode || '—' }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Sent OUT / Recv IN:</span><span class="font-bold">{{ tr.rusting?.out_qty || 0 }} OUT / {{ tr.rusting?.in_qty || 0 }} IN</span></div>
                @if ((tr.rusting?.out_qty || 0) > (tr.rusting?.in_qty || 0)) {
                  <div class="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold text-center">
                    ⚠️ {{ (tr.rusting?.out_qty || 0) - (tr.rusting?.in_qty || 0) }} Pcs Still Pending Outside!
                  </div>
                }
              </div>

              <!-- Coating -->
              <div class="bg-white rounded-2xl border border-teal-200 p-4 space-y-2 text-xs">
                <div class="flex items-center justify-between border-b border-teal-100 pb-2">
                  <h4 class="font-bold text-teal-900">7. Surface Coating</h4>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800">{{ tr.coating?.required ? tr.coating?.status : 'SKIPPED' }}</span>
                </div>
                <div class="flex justify-between"><span class="text-slate-500">Type / Batch:</span><span class="font-semibold">{{ tr.coating?.coating_type || '—' }} ({{ tr.coating?.batch_no || '—' }})</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Mode / Party:</span><span class="font-semibold text-right">{{ tr.coating?.vendor || tr.coating?.department || tr.coating?.mode || '—' }}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Sent OUT / Recv IN:</span><span class="font-bold">{{ tr.coating?.out_qty || 0 }} OUT / {{ tr.coating?.in_qty || 0 }} IN</span></div>
                @if ((tr.coating?.out_qty || 0) > (tr.coating?.in_qty || 0)) {
                  <div class="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold text-center">
                    ⚠️ {{ (tr.coating?.out_qty || 0) - (tr.coating?.in_qty || 0) }} Pcs Still Pending Outside!
                  </div>
                }
              </div>
            </div>

            <!-- Machining Runs & Quality Gate History -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div class="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 class="text-sm font-bold text-slate-900">5 &amp; 6. CNC / VMC Machining Runs</h3>
                <div class="overflow-x-auto border border-slate-100 rounded-xl">
                  <table class="w-full text-left text-xs">
                    <thead class="bg-slate-50 text-slate-500 font-bold">
                      <tr><th class="px-3 py-2">Stage</th><th class="px-3 py-2">Machine / Operator</th><th class="px-3 py-2">Prog / Actual run</th><th class="px-3 py-2 text-right">In → Out</th></tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                      @for (op of tr.machining_operations || []; track $index) {
                        <tr>
                          <td class="px-3 py-2 font-bold">{{ op.stage === 'CNC_QC' ? 'CNC' : (op.stage === 'VMC_QC' ? 'VMC' : op.stage) }} @if (op.is_rework) { <span class="text-amber-600">(RW)</span> }</td>
                          <td class="px-3 py-2">{{ op.machine || '—' }}<div class="text-[10px] text-slate-400">{{ op.operator || '—' }}</div></td>
                          <td class="px-3 py-2">
                            <div>{{ op.program_no || '—' }}</div>
                            <div class="font-bold text-slate-900">{{ formatRunSpan(op) }}</div>
                            @if (op.started_at) {
                              <div class="text-[10px] text-slate-400">{{ op.started_at | date:'dd MMM, HH:mm:ss' }} → {{ op.ended_at ? (op.ended_at | date:'dd MMM, HH:mm:ss') : 'still running' }}</div>
                            }
                          </td>
                          <td class="px-3 py-2 text-right font-bold">{{ op.input_qty }} → {{ op.output_qty }}</td>
                        </tr>
                      } @empty {
                        <tr><td colspan="4" class="px-3 py-5 text-center text-slate-400">No machining runs logged yet.</td></tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>

              <div class="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 class="text-sm font-bold text-slate-900">Quality Gate Inspection History</h3>
                <div class="overflow-x-auto border border-slate-100 rounded-xl">
                  <table class="w-full text-left text-xs">
                    <thead class="bg-slate-50 text-slate-500 font-bold">
                      <tr><th class="px-3 py-2">QC Gate</th><th class="px-3 py-2">Result</th><th class="px-3 py-2">Pass / RW / Rej</th><th class="px-3 py-2">Inspector</th></tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                      @for (q of tr.quality_gates || []; track $index) {
                        <tr>
                          <td class="px-3 py-2 font-bold">{{ q.qc_gate }}</td>
                          <td class="px-3 py-2">
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold" [ngClass]="q.decision === 'PASS' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'">{{ q.decision }}</span>
                          </td>
                          <td class="px-3 py-2 font-semibold">{{ q.passed_qty }} / {{ q.rework_qty }} / {{ q.rejected_qty }}</td>
                          <td class="px-3 py-2 text-slate-600">{{ q.inspector_name || '—' }}</td>
                        </tr>
                      } @empty {
                        <tr><td colspan="4" class="px-3 py-5 text-center text-slate-400">No QC gates logged yet.</td></tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <!-- Final QC, Marking & Dispatch Card -->
            <div class="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 class="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">8–10. Final Inspection, Marking &amp; Dispatch Details</h3>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div class="p-3 rounded-xl bg-slate-50 space-y-1">
                  <div class="font-bold text-slate-700">Final Inspection</div>
                  <div>Status: <strong>{{ tr.final_inspection?.status || 'PENDING' }}</strong></div>
                  <div>Cert No: <strong class="font-mono text-indigo-700">{{ tr.final_inspection?.certificate_no || '—' }}</strong></div>
                  <div>Sign-Off: {{ tr.final_inspection?.signed_off_by || '—' }}</div>
                </div>
                <div class="p-3 rounded-xl bg-slate-50 space-y-1">
                  <div class="font-bold text-slate-700">Part Marking &amp; Serials</div>
                  <div>Type: <strong>{{ tr.marking_traceability?.marking_type || '—' }}</strong></div>
                  <div>Serial Range: <strong class="font-mono">{{ tr.marking_traceability?.serial_from ? (tr.marking_traceability.serial_from + ' → ' + tr.marking_traceability.serial_to) : '—' }}</strong></div>
                  <div>Marked Qty: {{ tr.marking_traceability?.completed_qty || 0 }} Pcs</div>
                </div>
                <div class="p-3 rounded-xl bg-slate-50 space-y-1">
                  <div class="font-bold text-slate-700">Dispatch &amp; GST Billing</div>
                  <div>GST Invoice: <strong class="font-mono text-emerald-700">{{ tr.dispatch_billing?.invoice_no || '—' }}</strong></div>
                  <div>Challan / GP: {{ tr.dispatch_billing?.challan_no || '—' }} / {{ tr.dispatch_billing?.gate_pass_no || '—' }}</div>
                  <div>Vehicle: {{ tr.dispatch_billing?.transporter_name || '—' }} ({{ tr.dispatch_billing?.vehicle_no || '—' }})</div>
                </div>
              </div>
            </div>
          </div>
        }

        <!-- TAB 4: ACTUAL VS ESTIMATED COSTING -->
        @if (activeTab() === 'costing' && costing(); as cost) {
          <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5 text-sm">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="text-lg font-bold text-slate-900">Actual vs. Estimated Costing — {{ cost.route_card_no }}</h2>
                <p class="text-xs text-slate-500">Compare quoted estimates vs. shop-floor actuals. Admin can edit RM rate before invoicing.</p>
              </div>
              @if (isAdmin()) {
                @if (!c.invoice_id) {
                  <div class="flex flex-wrap gap-2">
                    <button
                      type="button"
                      (click)="openCostSheetForCard(c)"
                      [disabled]="openingCostSheet()"
                      class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {{ openingCostSheet() ? 'Opening...' : (c.inquiry_id ? '📊 Edit Cost Sheet' : '📊 Create Cost Sheet') }}
                    </button>
                    <button
                      type="button"
                      (click)="openRmRateEditor(c)"
                      class="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                    >
                      ✎ Edit RM Rate (Before Invoice)
                    </button>
                  </div>
                } @else {
                  <span class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold">
                    🔒 RM Rate Locked (Invoiced: {{ c.invoice_no }})
                  </span>
                }
              }
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
              <div class="p-4 rounded-xl bg-slate-50"><p class="text-xs text-slate-500">Estimated Cost</p><p class="text-xl font-black">₹{{ cost.estimated.total_estimated_cost | number: '1.0-2' }}</p></div>
              <div class="p-4 rounded-xl bg-slate-50"><p class="text-xs text-slate-500">Actual Cost</p><p class="text-xl font-black">₹{{ cost.actual.total_actual_cost | number: '1.0-2' }}</p></div>
              <div class="p-4 rounded-xl bg-slate-50"><p class="text-xs text-slate-500">Revenue / Quoted</p><p class="text-xl font-black text-emerald-700">₹{{ cost.revenue | number: '1.0-2' }}</p></div>
              <div class="p-4 rounded-xl bg-slate-50"><p class="text-xs text-slate-500">Actual Profit ({{ cost.actual_margin_pct }}%)</p><p class="text-xl font-black" [class.text-emerald-700]="cost.actual_profit >= 0" [class.text-rose-600]="cost.actual_profit < 0">₹{{ cost.actual_profit | number: '1.0-2' }}</p></div>
            </div>

            <div class="overflow-x-auto border border-slate-200 rounded-xl">
              <table class="w-full text-left text-xs">
                <thead class="bg-slate-50 text-slate-500 uppercase font-bold">
                  <tr>
                    <th class="px-3.5 py-2.5">Cost Head</th>
                    <th class="px-3.5 py-2.5 text-right">Estimated (₹)</th>
                    <th class="px-3.5 py-2.5 text-right">Actual (₹)</th>
                    <th class="px-3.5 py-2.5 text-right">Variance (₹)</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  <tr>
                    <td class="px-3.5 py-2.5 font-bold text-slate-800">Raw Material ({{ c.rm_issued_qty || c.quantity || 1 }} × ₹{{ (c.rm_unit_cost || 0) | number: '1.0-2' }})</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ cost.estimated.rm_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right font-bold">₹{{ cost.actual.rm_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right font-bold" [class.text-rose-600]="cost.actual.rm_cost > cost.estimated.rm_cost" [class.text-emerald-700]="cost.actual.rm_cost <= cost.estimated.rm_cost">
                      ₹{{ (cost.actual.rm_cost - cost.estimated.rm_cost) | number: '1.0-2' }}
                    </td>
                  </tr>
                  <tr>
                    <td class="px-3.5 py-2.5 text-slate-700">Heat Treatment</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ cost.estimated.heat_treatment_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right font-semibold">₹{{ cost.actual.heat_treatment_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ (cost.actual.heat_treatment_cost - cost.estimated.heat_treatment_cost) | number: '1.0-2' }}</td>
                  </tr>
                  <tr>
                    <td class="px-3.5 py-2.5 text-slate-700">Rusting</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ cost.estimated.rusting_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right font-semibold">₹{{ cost.actual.rusting_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ (cost.actual.rusting_cost - cost.estimated.rusting_cost) | number: '1.0-2' }}</td>
                  </tr>
                  <tr>
                    <td class="px-3.5 py-2.5 text-slate-700">CNC Machining</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ cost.estimated.cnc_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right font-semibold">₹{{ cost.actual.cnc_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ (cost.actual.cnc_cost - cost.estimated.cnc_cost) | number: '1.0-2' }}</td>
                  </tr>
                  <tr>
                    <td class="px-3.5 py-2.5 text-slate-700">VMC Machining</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ cost.estimated.vmc_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right font-semibold">₹{{ cost.actual.vmc_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ (cost.actual.vmc_cost - cost.estimated.vmc_cost) | number: '1.0-2' }}</td>
                  </tr>
                  <tr>
                    <td class="px-3.5 py-2.5 text-slate-700">Coating</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ cost.estimated.coating_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right font-semibold">₹{{ cost.actual.coating_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ (cost.actual.coating_cost - cost.estimated.coating_cost) | number: '1.0-2' }}</td>
                  </tr>
                  <tr>
                    <td class="px-3.5 py-2.5 text-slate-700">Marking &amp; Scrap/Rework</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ cost.estimated.marking_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right font-semibold">₹{{ (cost.actual.marking_cost + cost.actual.rework_scrap_cost) | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ (cost.actual.marking_cost + cost.actual.rework_scrap_cost - cost.estimated.marking_cost) | number: '1.0-2' }}</td>
                  </tr>
                  <tr class="bg-slate-50 font-extrabold">
                    <td class="px-3.5 py-2.5 text-slate-900">Total Cost</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ cost.estimated.total_estimated_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right">₹{{ cost.actual.total_actual_cost | number: '1.0-2' }}</td>
                    <td class="px-3.5 py-2.5 text-right" [class.text-rose-600]="cost.cost_variance > 0" [class.text-emerald-700]="cost.cost_variance <= 0">
                      ₹{{ cost.cost_variance | number: '1.0-2' }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        }

        <!-- ADMIN MODAL: EDIT PROCESS FLOW AFTER JOB CARD CREATION -->
        @if (showFlowEditor()) {
          <div class="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
            <div class="bg-white rounded-2xl max-w-2xl w-full shadow-2xl max-h-[94dvh] flex flex-col overflow-hidden">
              <div class="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <span class="text-[10px] font-extrabold uppercase tracking-wider text-violet-700">Admin Process Flow Editor</span>
                  <h2 class="text-base sm:text-lg font-bold text-slate-900">Edit Process Flow — {{ c.route_card_no }}</h2>
                </div>
                <button type="button" (click)="showFlowEditor.set(false)" class="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer">✕</button>
              </div>

              <div class="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p class="text-[11px] font-bold uppercase text-slate-600">Quick Add Process Step</p>
                  <div class="flex flex-wrap gap-1.5">
                    <button type="button" (click)="addEditorStep('HEAT_TREATMENT')" class="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer">+ Heat Treat</button>
                    <button type="button" (click)="addEditorStep('CNC_QC')" class="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer">+ CNC</button>
                    <button type="button" (click)="addEditorStep('VMC_QC')" class="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer">+ VMC</button>
                    <button type="button" (click)="addEditorStep('RUSTING')" class="px-2.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold cursor-pointer">+ Rusting</button>
                    <button type="button" (click)="addEditorStep('COATING')" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">+ Coating</button>
                    <button type="button" (click)="addEditorStep('ROUGHING')" class="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer">+ Roughing</button>
                    <button type="button" (click)="addEditorStep('MILLING')" class="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer">+ Milling</button>
                    <button type="button" (click)="addEditorStep('LASER_CUTTING')" class="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer">+ Laser Cutting</button>
                    <button type="button" (click)="addEditorStep('WATERJET_CUTTING')" class="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold cursor-pointer">+ Waterjet</button>
                    <button type="button" (click)="addEditorStep('PROFILE_CUTTING')" class="px-2.5 py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-xs font-bold cursor-pointer">+ Profile Cut</button>
                    <button type="button" (click)="addEditorStep('CUSTOM')" class="px-2.5 py-1.5 rounded-lg bg-white border-2 border-dashed border-indigo-400 text-indigo-700 hover:bg-indigo-50 text-xs font-bold cursor-pointer">+ Custom</button>
                  </div>
                </div>

                <div class="space-y-2.5">
                  @for (step of editorSteps(); track step.uid; let i = $index) {
                    <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex items-center gap-2 flex-1 min-w-[180px]">
                          <span class="w-6 h-6 rounded-full bg-slate-900 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">{{ i + 1 }}</span>
                          <span class="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-extrabold shrink-0">{{ flowStageName(step.stage) }}</span>
                          <input [(ngModel)]="step.label" placeholder="Operation label" class="flex-1 min-w-[110px] px-2.5 py-1 border border-slate-300 rounded-lg bg-white text-xs font-bold" />
                        </div>
                        <div class="flex items-center gap-1 text-[11px] shrink-0">
                          <button type="button" (click)="moveEditorStep(i, -1)" [disabled]="i === 0" class="px-2 py-1 rounded-lg border border-slate-300 bg-white disabled:opacity-40 font-bold cursor-pointer">↑</button>
                          <button type="button" (click)="moveEditorStep(i, 1)" [disabled]="i === editorSteps().length - 1" class="px-2 py-1 rounded-lg border border-slate-300 bg-white disabled:opacity-40 font-bold cursor-pointer">↓</button>
                          <button type="button" (click)="duplicateEditorStep(i)" class="px-2 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 font-bold cursor-pointer">+ Repeat</button>
                          <button type="button" (click)="removeEditorStep(i)" class="px-2 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-bold cursor-pointer">✕</button>
                        </div>
                      </div>
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pl-0 sm:pl-8">
                        <select [(ngModel)]="step.mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                          <option value="IN_HOUSE">Mode: In-House</option>
                          <option value="VENDOR">Mode: Outsourced (Vendor)</option>
                        </select>
                        @if (step.mode === 'VENDOR') {
                          <select [(ngModel)]="step.vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                            <option value="">Select Vendor (Optional)</option>
                            @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                          </select>
                        } @else {
                          <input [(ngModel)]="step.department" placeholder="Department / Furnace / Bay" class="px-2.5 py-1.5 border rounded-lg bg-white" />
                        }
                      </div>
                    </div>
                  } @empty {
                    <div class="p-6 rounded-xl border-2 border-dashed border-slate-200 text-center text-xs text-slate-500">
                      Add at least one process step above to build this Job Card's flow.
                    </div>
                  }
                </div>

                @if (editorSteps().length > 0) {
                  <div class="p-3 rounded-xl bg-violet-50 border border-violet-200 text-xs space-y-1.5">
                    <span class="text-[10px] font-extrabold uppercase text-violet-800 block">Updated Route Preview</span>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-bold text-[11px]">R.M. + QC</span>
                      @for (st of editorSteps(); track st.uid; let i = $index) {
                        <span class="text-slate-400 font-bold">→</span>
                        <span class="px-2 py-0.5 rounded bg-white border border-violet-200 text-violet-900 font-bold text-[11px]">{{ i + 1 }}. {{ st.label || flowStageName(st.stage) }}</span>
                      }
                      <span class="text-slate-400 font-bold">→</span>
                      <span class="px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-bold text-[11px]">Final QC &amp; Dispatch</span>
                    </div>
                  </div>
                }
              </div>

              <div class="px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap justify-end gap-2">
                <button type="button" (click)="showFlowEditor.set(false)" class="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold cursor-pointer">Cancel</button>
                <button
                  type="button"
                  (click)="saveFlowEditor()"
                  [disabled]="savingFlow() || editorSteps().length === 0"
                  class="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  {{ savingFlow() ? 'Saving...' : 'Save Process Flow' }}
                </button>
              </div>
            </div>
          </div>
        }

        <!-- ADMIN MODAL: EDIT RM RATE BEFORE INVOICING -->
        @if (showRmRateEditor()) {
          <div class="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4">
            <div class="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl max-h-[92dvh] overflow-y-auto">
              <div>
                <span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">Pre-Invoice Adjustment (Admin Only)</span>
                <h2 class="text-lg font-bold text-slate-900">Edit Raw Material Rate — {{ c.route_card_no }}</h2>
                <p class="text-xs text-slate-500 mt-0.5">Actual RM Cost &amp; total job cost update automatically. Locked once GST Invoice is generated.</p>
              </div>

              <div class="space-y-3 text-sm">
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between text-xs">
                  <span class="text-slate-500">Current RM Cost</span>
                  <span class="font-bold text-slate-900">₹{{ (c.rm_unit_cost || 0) | number: '1.0-2' }}/unit × {{ c.rm_issued_qty || c.quantity || 1 }} = ₹{{ (c.rm_total_cost || 0) | number: '1.0-2' }}</span>
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">New RM Rate (₹ / unit) *</label>
                  <input type="number" min="0" step="any" [(ngModel)]="rmRateForm.rm_unit_cost" class="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold" />
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">RM Quantity (kg / pcs)</label>
                  <input type="number" min="0.001" step="any" [(ngModel)]="rmRateForm.rm_issued_qty" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">Reason / Remark (Optional)</label>
                  <input [(ngModel)]="rmRateForm.reason" placeholder="e.g. Updated supplier invoice rate" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                </div>
                <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center text-xs">
                  <span class="font-bold text-emerald-800">New Total RM Cost</span>
                  <span class="text-base font-black text-emerald-800">₹{{ ((rmRateForm.rm_unit_cost || 0) * (rmRateForm.rm_issued_qty || 0)) | number: '1.0-2' }}</span>
                </div>
              </div>

              <div class="flex justify-end gap-2 pt-2">
                <button type="button" (click)="showRmRateEditor.set(false)" class="px-4 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold cursor-pointer">Cancel</button>
                <button
                  type="button"
                  (click)="saveRmRate()"
                  [disabled]="savingRmRate()"
                  class="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  {{ savingRmRate() ? 'Saving...' : 'Update RM Rate' }}
                </button>
              </div>
            </div>
          </div>
        }
      } @else {
        <div class="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm font-semibold text-slate-500">
          Loading Job Card details...
        </div>
      }
    </div>
  `,
})
export class RouteCardDetailComponent implements OnInit, OnDestroy {
  readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly serverOrigin = environment.apiBaseUrl.replace(/\/api\/?$/, '');

  htUploading = signal(false);
  htReportResult = signal<any>(null);

  getFileUrl(filePath: string): string {
    if (!filePath) return '#';
    if (filePath.startsWith('http://') || filePath.startsWith('https://')) return filePath;
    return `${this.serverOrigin}${filePath.startsWith('/') ? '' : '/'}${filePath}`;
  }

  onHardnessReportSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    this.htUploading.set(true);

    this.api.uploadFile<any>(`route-cards/${this.cardId}/parse-ht-report`, formData).subscribe({
      next: (res) => {
        this.htUploading.set(false);
        this.htReportResult.set(res);
        if (res?.cert_no) this.procInForm.test_cert_or_batch_no = res.cert_no;
        if (res?.summary) this.procInForm.remarks = res.summary;

        const c = this.card();
        const stats = c ? this.getProcessStats(c, 'HEAT_TREATMENT') : { pendingQty: 0 };

        if (res?.passed === true) {
          this.notify.success(`Hardness Report PASSED — ${res.summary}`);
          if (stats.pendingQty > 0) {
            // Auto-record IN entry & advance to next stage (just like Stage 2 Lab & Stage 8 CMM reports!)
            this.procInForm.quantity = stats.pendingQty;
            this.procInForm.short_or_damaged_qty = 0;
            this.procInForm.complete_stage = true;
            this.submitProcessIn('HEAT_TREATMENT');
            return;
          }
          // If no OUT stock was logged yet, refresh card and mark HT sub-steps done
          this.loadCard();
          return;
        } else if (res?.passed === false) {
          // Out of spec — DO NOT move to next stage!
          this.notify.error(`Hardness Report FAILED (Out of Spec) — Holding at Heat Treatment! ${res.summary}`);
        } else {
          this.notify.info(`Hardness Report attached. Could not auto-detect HRC/HBW/HV values — please verify manually & click Record IN Entry.`);
        }
        this.loadCard();
      },
      error: (err) => {
        this.htUploading.set(false);
        this.notify.error(err?.error?.error || 'Failed to upload Hardness Test Report');
      },
    });
    input.value = '';
  }

  showFlowEditor = signal(false);
  savingFlow = signal(false);
  editorSteps = signal<any[]>([]);

  showRmRateEditor = signal(false);
  savingRmRate = signal(false);
  openingCostSheet = signal(false);
  rmRateForm: { rm_unit_cost: number; rm_issued_qty: number; reason: string } = {
    rm_unit_cost: 0,
    rm_issued_qty: 1,
    reason: '',
  };

  readonly stages = ROUTE_CARD_STAGES;
  card = signal<any>(null);
  rmLots = signal<any[]>([]);
  machines = signal<any[]>([]);
  vendors = signal<any[]>([]);
  dispatchOperators = signal<any[]>([]);
  activeTab = signal<'workflow' | 'inout' | 'traceability' | 'costing'>('workflow');
  traceability = signal<any>(null);
  costing = signal<any>(null);

  selectedDispatchOperatorId: any = '';
  poForm: any = { customer_po_no: '', customer_po_date: '' };
  rmForm: any = { rm_stock_id: '', rm_issued_qty: 10 };

  procOutForm: any = {
    mode: 'VENDOR',
    vendor_id: '',
    vendor_or_dept_name: '',
    sub_type: '',
    quantity: 10,
    challan_no: '',
    expected_return_date: '',
    vehicle_or_carrier: '',
    remarks: '',
  };

  procInForm: any = {
    quantity: 10,
    short_or_damaged_qty: 0,
    test_cert_or_batch_no: '',
    cost: 0,
    remarks: '',
    complete_stage: true,
  };

  opForm: any = { machine_id: '', program_no: '', output_qty: 10 };
  private readonly nowTick = signal(Date.now());
  private timerId: ReturnType<typeof setInterval> | null = null;
  qcForm: any = { passed_qty: 0, rework_qty: 0, rejected_qty: 0, defect_reason: '', dimension_notes: '' };
  sendEmailOnRmQc = false;
  sendEmailOnFinalQc = true;
  markForm: any = { marking_serial_from: '', marking_serial_to: '', marking_cost: 0 };
  dispatchForm: any = { transporter_name: '', vehicle_no: '', send_customer_email: true };

  private cardId = 0;

  isAdmin(): boolean {
    return isAdminRole(this.auth.currentUser());
  }

  ngOnDestroy(): void {
    if (this.timerId) clearInterval(this.timerId);
  }

  liveRunLabel(c: any): string {
    this.nowTick();
    const started = this.openRunStartedAt(c);
    if (!started) return '0h 0m 0s';
    const seconds = Math.max(0, Math.floor((Date.now() - new Date(started).getTime()) / 1000));
    return this.formatDuration(seconds);
  }

  liveRunHint(c: any): string {
    const started = this.openRunStartedAt(c);
    if (!started) return 'Timer starts when you click Start';
    return `Running since ${new Date(started).toLocaleTimeString()}`;
  }

  private openRunStartedAt(c: any): string | null {
    if (!c || this.getMachiningStatus(c, c.current_stage) !== 'IN_PROGRESS') return null;
    const logs = c.operationLogs || [];
    const open = [...logs].reverse().find((op: any) => op.stage === c.current_stage && op.status === 'IN_PROGRESS' && op.started_at);
    if (open?.started_at) return open.started_at;
    if (c.current_stage === 'CNC_QC') return c.cnc_started_at || null;
    if (c.current_stage === 'VMC_QC') return c.vmc_started_at || null;
    return null;
  }

  private openCustomRunStartedAt(step: any): string | null {
    if (!step?.uid) return null;
    if ((this.customStepStates()[step.uid] || 'PENDING') !== 'IN_PROGRESS') return null;
    const fromMap = this.customStepStartedAt()[step.uid];
    if (fromMap) return fromMap;
    return null;
  }

  liveCustomRunLabel(step: any): string {
    this.nowTick();
    const started = this.openCustomRunStartedAt(step);
    if (!started) return '0h 0m 0s';
    const seconds = Math.max(0, Math.floor((Date.now() - new Date(started).getTime()) / 1000));
    return this.formatDuration(seconds);
  }

  liveCustomRunHint(step: any): string {
    const started = this.openCustomRunStartedAt(step);
    if (!started) return 'Timer starts when you click Start';
    return `Running since ${new Date(started).toLocaleTimeString()}`;
  }

  ngOnInit(): void {
    this.timerId = setInterval(() => {
      const c = this.card();
      if (this.openRunStartedAt(c) || this.openCustomRunStartedAt(this.getActiveCustomStep(c))) {
        this.nowTick.set(Date.now());
      }
    }, 1000);
    this.route.params.subscribe((p) => {
      this.cardId = Number(p['id']);
      this.loadCard();
    });
    if (this.isAdmin() || this.auth.hasPermission('rm_inventory.view')) {
      this.api.get<any>('rm-inventory').subscribe({ next: (res) => this.rmLots.set(res.data || []), error: () => {} });
    }
    if (this.isAdmin() || this.auth.hasPermission('machines.view')) {
      this.api.get<any>('machines', { limit: 100 }).subscribe({
        next: (res) => {
          this.machines.set(res.machines || []);
          if (this.card()) this.autoSelectStageMachine(this.card().current_stage);
        },
        error: () => {},
      });
    }
    if (this.isAdmin() || this.auth.hasPermission('vendors.view')) {
      this.api.get<any>('vendors', { limit: 200 }).subscribe({
        next: (res) => this.vendors.set(res.vendors || res.data || []),
        error: () => {},
      });
    }
    if (this.isAdmin()) {
      this.api.get<any>('route-cards/dispatch-operators').subscribe({
        next: (res) => this.dispatchOperators.set(res.data || []),
        error: () => {},
      });
    }
  }

  loadCard(): void {
    this.api.get<any>(`route-cards/${this.cardId}`).subscribe({
      next: (res) => {
        const d = res.data;
        this.card.set(d);
        this.selectedDispatchOperatorId = d.dispatch_operator_id || '';
        this.sequenceDraft = this.sequenceFromCard(d);
        this.syncFormsFromCard(d);
      },
    });
  }

  assignDispatchOperator(): void {
    this.stageAction('ASSIGN_DISPATCH_OPERATOR', {
      dispatch_operator_id: this.selectedDispatchOperatorId ? Number(this.selectedDispatchOperatorId) : null,
    });
  }

  private autoSelectStageMachine(stage: string): void {
    const list = this.filteredMachines(stage);
    if (list.length > 0 && !list.some((m) => String(m.id) === String(this.opForm.machine_id))) {
      this.opForm.machine_id = list[0].id;
    }
  }

  filteredMachines(stage: string): any[] {
    const all = this.machines();
    const targetType = stage === 'CNC_QC' ? 'CNC' : stage === 'VMC_QC' ? 'VMC' : null;
    if (!targetType) return all;
    const matched = all.filter((m) => String(m.type).toUpperCase() === targetType);
    return matched.length > 0 ? matched : all;
  }

  getMachiningStatus(c: any, stage: string): string {
    return stage === 'CNC_QC' ? c.cnc_status || 'PENDING' : c.vmc_status || 'PENDING';
  }

  getProcessMovements(c: any, processType: string): any[] {
    return (c.processMovements || []).filter((m: any) => m.process_type === processType);
  }

  getProcessStats(c: any, processType: string): { outQty: number; inQty: number; shortQty: number; pendingQty: number } {
    const list = this.getProcessMovements(c, processType);
    if (list.length > 0) {
      const outQty = list.filter((m) => m.direction === 'OUT').reduce((s, m) => s + Number(m.quantity || 0), 0);
      const inQty = list.filter((m) => m.direction === 'IN').reduce((s, m) => s + Number(m.quantity || 0), 0);
      const shortQty = list.filter((m) => m.direction === 'IN').reduce((s, m) => s + Number(m.short_or_damaged_qty || 0), 0);
      return { outQty, inQty, shortQty, pendingQty: Math.max(0, outQty - inQty - shortQty) };
    }
    // Fallback to legacy columns if card existed before movements table
    if (processType === 'HEAT_TREATMENT') {
      const outQty = Number(c.heat_treatment_out_qty || 0);
      const inQty = Number(c.heat_treatment_in_qty || 0);
      return { outQty, inQty, shortQty: 0, pendingQty: Math.max(0, outQty - inQty) };
    }
    if (processType === 'RUSTING') {
      const outQty = Number(c.rusting_out_qty || 0);
      const inQty = Number(c.rusting_in_qty || 0);
      return { outQty, inQty, shortQty: 0, pendingQty: Math.max(0, outQty - inQty) };
    }
    const outQty = Number(c.coating_out_qty || 0);
    const inQty = Number(c.coating_in_qty || c.coating_completed_qty || 0);
    return { outQty, inQty, shortQty: 0, pendingQty: Math.max(0, outQty - inQty) };
  }

  getRemainingToSend(c: any, processType: string): number {
    const stats = this.getProcessStats(c, processType);
    return Math.max(0, Number(c.good_qty || c.quantity || 0) - stats.outQty);
  }

  private syncFormsFromCard(d: any): void {
    const restoredCustom: Record<string, 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'PASSED'> = {};
    const restoredStarts: Record<string, string> = {};
    for (const log of d.stageLogs || []) {
      if (log?.action === 'UPDATE_CUSTOM_STEP' && typeof log.notes === 'string') {
        const m = log.notes.match(/^\[CUSTOM_STEP:([^:]+):(PENDING|IN_PROGRESS|DONE|PASSED)\]/);
        if (m && !restoredCustom[m[1]]) {
          restoredCustom[m[1]] = m[2] as any;
        }
        if (m && m[2] === 'IN_PROGRESS' && !restoredStarts[m[1]] && (log.created_at || log.createdAt)) {
          restoredStarts[m[1]] = String(log.created_at || log.createdAt);
        }
      }
    }
    this.customStepStates.set(restoredCustom);
    this.customStepStartedAt.set(restoredStarts);

    const qty = d.good_qty || d.quantity || 1;
    this.rmForm.rm_issued_qty = qty;
    this.opForm.output_qty = qty;
    this.qcForm.passed_qty = qty;
    this.qcForm.rework_qty = 0;
    this.qcForm.rejected_qty = 0;
    const activeCustom = this.getActiveCustomStep(d);
    this.autoSelectStageMachine(activeCustom && (activeCustom.stage === 'CNC_QC' || activeCustom.stage === 'VMC_QC') ? activeCustom.stage : d.current_stage);

    if (['HEAT_TREATMENT', 'RUSTING', 'COATING'].includes(d.current_stage)) {
      const stats = this.getProcessStats(d, d.current_stage);
      const remToSend = Math.max(1, qty - stats.outQty);
      if (d.current_stage === 'HEAT_TREATMENT') {
        this.procOutForm = {
          mode: d.heat_treatment_mode || 'VENDOR',
          vendor_id: d.heat_treatment_vendor_id || '',
          vendor_or_dept_name: d.heat_treatment_department || 'In-House Heat Treat Furnace',
          sub_type: 'Hardening + Tempering',
          quantity: stats.outQty < qty ? remToSend : qty,
          challan_no: '',
          expected_return_date: '',
          vehicle_or_carrier: '',
          remarks: '',
        };
      } else if (d.current_stage === 'RUSTING') {
        this.procOutForm = {
          mode: d.rusting_mode || 'IN_HOUSE',
          vendor_id: d.rusting_vendor_id || '',
          vendor_or_dept_name: d.rusting_department || 'In-House Anti-Rust Bay',
          sub_type: d.rusting_type && d.rusting_type !== 'None' ? d.rusting_type : 'Anti-Rust Oil Dip',
          quantity: stats.outQty < qty ? remToSend : qty,
          challan_no: '',
          expected_return_date: '',
          vehicle_or_carrier: '',
          remarks: '',
        };
      } else {
        this.procOutForm = {
          mode: d.coating_mode || 'VENDOR',
          vendor_id: d.coating_vendor_id || '',
          vendor_or_dept_name: d.coating_department || 'In-House Coating Shop',
          sub_type: d.coating_type && d.coating_type !== 'None' ? d.coating_type : 'Black Oxide',
          quantity: stats.outQty < qty ? remToSend : qty,
          challan_no: '',
          expected_return_date: '',
          vehicle_or_carrier: '',
          remarks: '',
        };
      }
      this.procInForm = {
        quantity: stats.pendingQty > 0 ? stats.pendingQty : qty,
        short_or_damaged_qty: 0,
        test_cert_or_batch_no: '',
        cost: 0,
        remarks: '',
        complete_stage: true,
      };
    }
  }

  getStagePillClass(c: any, st: { key: string; uid?: string; order: number }): string {
    const stages = this.cardStages(c);
    const activeCustom = this.getActiveCustomStep(c);
    if (activeCustom) {
      const activeOrder = stages.find((s: any) => s.uid === activeCustom.uid)?.order ?? 0;
      if (st.uid && st.uid === activeCustom.uid) return 'bg-indigo-600 text-white border-indigo-600 ring-2 ring-indigo-200 shadow-sm';
      if (st.order < activeOrder) return 'bg-emerald-600 text-white border-emerald-600';
      return 'bg-slate-50 text-slate-400 border-slate-200';
    }
    if (this.isStageSkipped(c, st.key)) {
      return 'border-dashed border-slate-200 bg-slate-100 text-slate-400';
    }
    // Only highlight the FIRST matching pill for core stage (prevents CNC #1 AND CNC #2 both lighting up!)
    const activeStagePill = stages.find((s: any) => s.key === c.current_stage && !this.isStageSkipped(c, s.key));
    const activeOrder = activeStagePill?.order ?? 0;
    if (c.current_stage === 'COMPLETED') {
      return 'bg-emerald-600 text-white border-emerald-600';
    }
    if (activeStagePill && st.order === activeStagePill.order) {
      return 'bg-indigo-600 text-white border-indigo-600 ring-2 ring-indigo-200 shadow-sm';
    }
    if (activeOrder > 0 && st.order < activeOrder) {
      return 'bg-emerald-600 text-white border-emerald-600';
    }
    return 'bg-slate-50 text-slate-400 border-slate-200';
  }

  sequenceDraft: string[] = [...PROCESS_STAGE_KEYS];

  getEffectiveFlowSteps(c: any): any[] {
    if (Array.isArray(c?.inquiry?.process_flow?.steps) && c.inquiry.process_flow.steps.length > 0) {
      return c.inquiry.process_flow.steps;
    }
    const logs: any[] = c?.stageLogs || [];
    for (const log of logs) {
      if (log?.action === 'UPDATE_PROCESS_FLOW' && typeof log.notes === 'string' && log.notes.startsWith('[PROCESS_FLOW_DATA]')) {
        try {
          const parsed = JSON.parse(log.notes.slice('[PROCESS_FLOW_DATA]'.length));
          if (Array.isArray(parsed?.steps) && parsed.steps.length > 0) return parsed.steps;
        } catch {
          // ignore malformed snapshot
        }
      }
    }
    return [];
  }

  formatAuditNote(log: any): string {
    const raw = String(log?.notes || '');
    if (log?.action === 'UPDATE_PROCESS_FLOW' && raw.startsWith('[PROCESS_FLOW_DATA]')) {
      try {
        const parsed = JSON.parse(raw.slice('[PROCESS_FLOW_DATA]'.length));
        if (Array.isArray(parsed?.steps) && parsed.steps.length > 0) {
          return `Process flow updated by Admin: ${parsed.steps.map((s: any, i: number) => `${i + 1}. ${s.label || s.stage}`).join(' → ')}`;
        }
      } catch {
        return 'Process flow updated by Admin';
      }
    }
    return raw;
  }

  flowStageName(stage: string): string {
    const map: Record<string, string> = {
      HEAT_TREATMENT: 'Heat Treatment',
      RUSTING: 'Rusting',
      CNC_QC: 'CNC',
      VMC_QC: 'VMC',
      COATING: 'Coating',
      ROUGHING: 'Roughing',
      MILLING: 'Milling',
      LASER_CUTTING: 'Laser Cutting',
      WATERJET_CUTTING: 'Waterjet Cutting',
      PROFILE_CUTTING: 'Profile Cutting',
      CUSTOM: 'Custom',
    };
    return map[stage] || stage;
  }

  openFlowEditor(c: any): void {
    const existing = this.getEffectiveFlowSteps(c);
    if (existing.length > 0) {
      this.editorSteps.set(existing.map((s: any, idx: number) => ({ ...s, uid: s.uid || `edit_${Date.now()}_${idx}` })));
    } else {
      const seq = this.sequenceFromCard(c);
      const built: any[] = [];
      for (const stage of seq) {
        const required =
          stage === 'HEAT_TREATMENT'
            ? c.heat_treatment_required !== false
            : stage === 'RUSTING'
              ? Boolean(c.rusting_required)
              : stage === 'CNC_QC'
                ? c.cnc_required !== false
                : stage === 'VMC_QC'
                  ? c.vmc_required !== false
                  : Boolean(c.coating_required);
        if (!required) continue;
        built.push({
          uid: `step_${Date.now()}_${built.length + 1}`,
          stage,
          label: `${this.flowStageName(stage)} #1`,
          mode: stage === 'COATING' ? c.coating_mode || 'VENDOR' : stage === 'HEAT_TREATMENT' ? c.heat_treatment_mode || 'IN_HOUSE' : stage === 'RUSTING' ? c.rusting_mode || 'IN_HOUSE' : 'IN_HOUSE',
          vendor_id: stage === 'COATING' ? c.coating_vendor_id || '' : stage === 'HEAT_TREATMENT' ? c.heat_treatment_vendor_id || '' : stage === 'RUSTING' ? c.rusting_vendor_id || '' : '',
          department: stage === 'COATING' ? c.coating_department || '' : stage === 'HEAT_TREATMENT' ? c.heat_treatment_department || '' : stage === 'RUSTING' ? c.rusting_department || '' : '',
          sub_type: stage === 'RUSTING' ? c.rusting_type || 'Anti-Rust Oil Dip' : stage === 'COATING' ? c.coating_type || 'Black Oxide' : null,
        });
      }
      this.editorSteps.set(built);
    }
    this.showFlowEditor.set(true);
  }

  addEditorStep(stage: string): void {
    const cur = [...this.editorSteps()];
    const count = cur.filter((s) => s.stage === stage).length + 1;
    const isVendorDefault = ['LASER_CUTTING', 'WATERJET_CUTTING', 'PROFILE_CUTTING', 'COATING'].includes(stage);
    cur.push({
      uid: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      stage,
      label: `${this.flowStageName(stage)} #${count}`,
      mode: isVendorDefault ? 'VENDOR' : 'IN_HOUSE',
      vendor_id: '',
      department: '',
      sub_type: stage === 'RUSTING' ? 'Anti-Rust Oil Dip' : stage === 'COATING' ? 'Black Oxide' : null,
    });
    this.editorSteps.set(cur);
  }

  moveEditorStep(index: number, delta: number): void {
    const list = [...this.editorSteps()];
    const next = index + delta;
    if (next < 0 || next >= list.length) return;
    const [item] = list.splice(index, 1);
    list.splice(next, 0, item);
    this.editorSteps.set(list);
  }

  duplicateEditorStep(index: number): void {
    const list = [...this.editorSteps()];
    const src = list[index];
    if (!src) return;
    const count = list.filter((s) => s.stage === src.stage).length + 1;
    list.splice(index + 1, 0, {
      ...src,
      uid: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: `${this.flowStageName(src.stage)} #${count}`,
    });
    this.editorSteps.set(list);
  }

  removeEditorStep(index: number): void {
    const list = [...this.editorSteps()];
    list.splice(index, 1);
    this.editorSteps.set(list);
  }

  saveFlowEditor(): void {
    const steps = this.editorSteps();
    if (!steps.length) {
      this.notify.error('Please keep at least one process step.');
      return;
    }
    this.savingFlow.set(true);
    this.api
      .post<any>(`route-cards/${this.cardId}/stage-action`, {
        action: 'UPDATE_PROCESS_FLOW',
        steps,
      })
      .subscribe({
        next: (res) => {
          this.savingFlow.set(false);
          this.showFlowEditor.set(false);
          if (res?.data) {
            this.card.set(res.data);
            this.sequenceDraft = this.sequenceFromCard(res.data);
            this.syncFormsFromCard(res.data);
          }
          this.notify.success('Process flow updated successfully!');
        },
        error: (err) => {
          this.savingFlow.set(false);
          this.notify.error(err?.error?.error || 'Failed to update process flow');
        },
      });
  }

  openRmRateEditor(c: any): void {
    this.rmRateForm = {
      rm_unit_cost: Number(c?.rm_unit_cost || 0),
      rm_issued_qty: Number(c?.rm_issued_qty || c?.quantity || 1),
      reason: '',
    };
    this.showRmRateEditor.set(true);
  }

  saveRmRate(): void {
    const rate = Number(this.rmRateForm.rm_unit_cost);
    const qty = Number(this.rmRateForm.rm_issued_qty);
    if (!Number.isFinite(rate) || rate < 0) {
      this.notify.error('Please enter a valid RM rate (>= 0).');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      this.notify.error('RM quantity must be greater than 0.');
      return;
    }
    this.savingRmRate.set(true);
    this.api
      .patch<any>(`route-cards/${this.cardId}/rm-rate`, {
        rm_unit_cost: rate,
        rm_issued_qty: qty,
        reason: this.rmRateForm.reason?.trim() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.savingRmRate.set(false);
          this.showRmRateEditor.set(false);
          if (res?.data) {
            this.card.set(res.data);
            this.syncFormsFromCard(res.data);
          }
          if (this.activeTab() === 'costing') {
            this.loadCosting();
          }
          this.notify.success('Raw Material rate updated successfully!');
        },
        error: (err) => {
          this.savingRmRate.set(false);
          this.notify.error(err?.error?.error || 'Failed to update RM rate');
        },
      });
  }

  confirmDeleteJobCard(c: any): void {
    if (!c || !this.isAdmin()) return;
    if (c.invoice_id) {
      this.notify.error(`Cannot delete Job Card ${c.route_card_no} because GST Invoice ${c.invoice_no || ''} is already generated.`);
      return;
    }
    this.dialogs
      .confirm({
        title: `Delete Job Card ${c.route_card_no}?`,
        message: `This will permanently delete "${c.part_name}" and all its stage logs, QC logs, and process movements. Any issued RM stock will be restored to inventory.`,
        tone: 'danger',
        confirmText: 'Delete Job Card',
      })
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.api.delete<any>(`route-cards/${c.id}`).subscribe({
          next: (res) => {
            this.notify.success(res?.message || `Job Card ${c.route_card_no} deleted`);
            this.router.navigate(['/route-cards']);
          },
          error: (err) => this.notify.error(err?.error?.error || 'Failed to delete Job Card'),
        });
      });
  }

  cardStages(c: any): Array<{ key: string; uid?: string; order: number; shortLabel: string; label: string; hasQcGate: boolean; isOptional: boolean }> {
    const customSteps: any[] = this.getEffectiveFlowSteps(c);
    if (customSteps.length > 0) {
      const start = ['QUOTE_PO', 'RM_QC'].map((key) => {
        const meta = this.stages.find((s) => s.key === key);
        return { ...(meta || { key, shortLabel: key, label: key, hasQcGate: false, isOptional: false }) };
      });
      const middle = customSteps.map((st) => {
        const meta = this.stages.find((s) => s.key === st.stage);
        return {
          key: st.stage,
          uid: st.uid,
          shortLabel: st.label || meta?.shortLabel || st.stage,
          label: st.label || meta?.label || st.stage,
          hasQcGate: meta?.hasQcGate || false,
          isOptional: false,
        };
      });
      const end = ['FINAL_INSPECTION', 'MARKING', 'DISPATCH_BILLING', 'COMPLETED'].map((key) => {
        const meta = this.stages.find((s) => s.key === key);
        return { ...(meta || { key, shortLabel: key, label: key, hasQcGate: false, isOptional: false }) };
      });
      return [...start, ...middle, ...end].map((s, idx) => ({ ...s, order: idx + 1 }));
    }
    return stagePlanKeys(c?.process_sequence).map((key, index) => {
      const meta = this.stages.find((stage) => stage.key === key);
      return { ...(meta || { key, shortLabel: key, label: key, hasQcGate: false, isOptional: false }), order: index + 1 };
    });
  }

  sequenceFromCard(c: any): string[] {
    const keys = stagePlanKeys(c?.process_sequence);
    return keys.filter((key) => (PROCESS_STAGE_KEYS as readonly string[]).includes(key));
  }

  processLabel(key: string): string {
    return this.stages.find((stage) => stage.key === key)?.shortLabel || key;
  }

  canReorder(c: any): boolean {
    if (!c || ['COMPLETED', 'SCRAPPED'].includes(c.status)) return false;
    if (this.isAdmin()) return true;
    if (!['QUOTE_PO', 'RM_QC'].includes(c.current_stage)) return false;
    const statuses = [c.heat_treatment_status, c.rusting_status, c.cnc_status, c.vmc_status, c.coating_status];
    return statuses.every((status) => !status || status === 'PENDING' || status === 'SKIPPED');
  }

  moveSequence(index: number, delta: number): void {
    const next = index + delta;
    const list = [...this.sequenceDraft];
    if (next < 0 || next >= list.length) return;
    const [item] = list.splice(index, 1);
    list.splice(next, 0, item);
    this.sequenceDraft = list;
  }

  saveSequence(): void {
    this.stageAction('SET_PROCESS_SEQUENCE', { process_sequence: this.sequenceDraft });
  }

  formatRunSpan(op: any): string {
    if (op?.elapsed_seconds != null) return this.formatDuration(Number(op.elapsed_seconds));
    if (op?.started_at && op?.ended_at) {
      const seconds = Math.max(0, Math.floor((new Date(op.ended_at).getTime() - new Date(op.started_at).getTime()) / 1000));
      return this.formatDuration(seconds);
    }
    const mins = Number(op?.run_time_mins || 0);
    return this.formatDuration(Math.round(mins * 60));
  }

  formatDuration(totalSeconds: number): string {
    const total = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    return `${hours}h ${minutes}m ${seconds}s`;
  }

  rmPassTarget(c: any): string {
    const labels: Record<string, string> = {
      HEAT_TREATMENT: 'Heat Treatment',
      RUSTING: 'Rusting',
      CNC_QC: 'CNC + QC',
      VMC_QC: 'VMC + QC',
      COATING: 'Coating',
      FINAL_INSPECTION: 'Final Inspection',
    };
    const next = this.nextStageKey(c, 'RM_QC');
    return labels[next] || next;
  }

  isStagePast(c: any, currentKey: string, order: number): boolean {
    const cur = this.cardStages(c).find((s) => s.key === currentKey)?.order ?? 0;
    return order < cur || currentKey === 'COMPLETED';
  }

  isStageSkipped(c: any, key: string): boolean {
    if (key === 'HEAT_TREATMENT') return c.heat_treatment_required === false;
    if (key === 'RUSTING') return c.rusting_required !== true;
    if (key === 'COATING') return c.coating_required === false || c.coating_type === 'None';
    if (key === 'CNC_QC') return c.cnc_required === false;
    if (key === 'VMC_QC') return c.vmc_required === false;
    return false;
  }

  machineChoiceLocked(c: any, which: 'cnc' | 'vmc'): boolean {
    const status = which === 'cnc' ? c.cnc_status : c.vmc_status;
    return !!status && status !== 'PENDING' && status !== 'SKIPPED';
  }

  qcPassLabel(c: any): string {
    const next = this.nextStageKey(c, c.current_stage);
    if (c.current_stage === 'CNC_QC' && next === 'VMC_QC') return 'Stage 6 (VMC + QC)';
    if (c.current_stage === 'VMC_QC' && next === 'COATING') return 'Stage 7 (Coating)';
    if (c.current_stage === 'VMC_QC' && next === 'FINAL_INSPECTION') return 'Stage 8 (Final Inspection)';
    const labels: Record<string, string> = {
      CNC_QC: 'CNC + QC',
      VMC_QC: 'VMC + QC',
      COATING: 'Coating',
      FINAL_INSPECTION: 'Final Inspection',
      MARKING: 'Marking',
      DISPATCH_BILLING: 'Dispatch',
      COMPLETED: 'Completed',
    };
    return labels[next] || next;
  }

  private nextStageKey(c: any, fromKey: string): string {
    const order = stagePlanKeys(c?.process_sequence);
    let idx = order.indexOf(fromKey);
    while (idx < order.length - 1) {
      idx += 1;
      if (!this.isStageSkipped(c, order[idx])) return order[idx];
    }
    return 'COMPLETED';
  }

  toggleOptional(field: string, value: boolean, event?: Event): void {
    const c = this.card();
    if (c && (field === 'cnc_required' || field === 'vmc_required') && !value) {
      const otherOn = field === 'cnc_required' ? c.vmc_required !== false : c.cnc_required !== false;
      if (!otherOn) {
        const input = event?.target as HTMLInputElement | undefined;
        if (input) input.checked = true;
        this.notify.error('At least one of CNC or VMC is required');
        return;
      }
    }
    this.stageAction('UPDATE_OPTIONAL_STAGES', { [field]: value });
  }

  skipActiveOptionalStage(stage: string): void {
    const map: Record<string, string> = {
      HEAT_TREATMENT: 'SKIP_HEAT_TREATMENT',
      RUSTING: 'SKIP_RUSTING',
      COATING: 'SKIP_COATING',
    };
    if (map[stage]) this.stageAction(map[stage], {});
  }

  submitProcessOut(processType: string): void {
    const payload = { ...this.procOutForm, process_type: processType, direction: 'OUT' };
    if (!payload.vendor_id) delete payload.vendor_id;
    this.api.post<any>(`route-cards/${this.cardId}/process-movements`, payload).subscribe({
      next: (res) => {
        this.card.set(res.data);
        this.syncFormsFromCard(res.data);
        this.notify.success(`${processType} OUT entry recorded!`);
      },
      error: (err) => this.notify.error(err.error?.error || 'Failed to record OUT entry'),
    });
  }

  submitProcessIn(processType: string): void {
    const payload = { ...this.procInForm, process_type: processType, direction: 'IN' };
    this.api.post<any>(`route-cards/${this.cardId}/process-movements`, payload).subscribe({
      next: (res) => {
        this.card.set(res.data);
        this.syncFormsFromCard(res.data);
        this.notify.success(`${processType} IN entry recorded!`);
      },
      error: (err) => this.notify.error(err.error?.error || 'Failed to record IN entry'),
    });
  }

  openProcessChallanPdf(id: number, processType: string): void {
    const typeMap: Record<string, string> = { HEAT_TREATMENT: 'heat_treatment', RUSTING: 'rusting', COATING: 'coating' };
    this.api.openPdf(`pdf/job-work-challan/${id}?type=${typeMap[processType] || 'heat_treatment'}`);
  }

  issueRm(): void {
    if (!this.rmForm?.rm_stock_id && !String(this.rmForm?.rm_heat_number || '').trim()) {
      this.notify.error('Please select a Raw Material Heat Lot from RM Store first.');
      return;
    }
    this.api.post<any>(`route-cards/${this.cardId}/rm-issue`, this.rmForm).subscribe({
      next: (res) => {
        this.card.set(res.data);
        this.syncFormsFromCard(res.data);
        this.notify.success('Raw material issued');
        if (this.rmLab.chemical_status === 'PASS' && this.rmLab.mechanical_status === 'PASS') {
          this.submitRmLabQc('PASS');
        }
      },
      error: (err) => this.notify.error(err.error?.error || 'RM issue failed'),
    });
  }

  returnRm(): void {
    this.api.post<any>(`route-cards/${this.cardId}/rm-return`, { restock_to_store: true }).subscribe({
      next: (res) => { this.card.set(res.data); this.syncFormsFromCard(res.data); this.notify.success('Failed RM returned to vendor'); },
      error: (err) => this.notify.error(err.error?.error || 'RM return failed'),
    });
  }

  isHtDone(card: any): boolean {
    const steps = Array.isArray(card?.heatTreatments) ? card.heatTreatments : [];
    return steps.length > 0 && steps.every((s: any) => s.status === 'COMPLETED' || s.status === 'SKIPPED');
  }

  markHeatTreatDone(card: any): void {
    const steps = (Array.isArray(card?.heatTreatments) ? card.heatTreatments : []).filter(
      (s: any) => s.status !== 'COMPLETED' && s.status !== 'SKIPPED'
    );
    if (!steps.length) return;
    let remaining = steps.length;
    for (const s of steps) {
      this.api.patch<any>(`route-cards/${this.cardId}/heat-treatment/${s.id}`, { status: 'COMPLETED' }).subscribe({
        next: (res) => {
          remaining -= 1;
          if (remaining === 0) {
            this.card.set(res.data);
            this.syncFormsFromCard(res.data);
            this.notify.success('Heat Treatment marked Done!');
          }
        },
        error: (err) => this.notify.error(err.error?.error || 'Failed to mark Heat Treatment done'),
      });
    }
  }

  updateHtStep(stepId: number, status: string): void {
    this.api.patch<any>(`route-cards/${this.cardId}/heat-treatment/${stepId}`, { status }).subscribe({
      next: (res) => { this.card.set(res.data); this.syncFormsFromCard(res.data); this.notify.success(`Heat Treat step → ${status}`); },
      error: (err) => this.notify.error(err.error?.error || 'Failed to update step'),
    });
  }

  startOp(stage: string): void {
    this.api.post<any>(`route-cards/${this.cardId}/operations/start`, { ...this.opForm, stage }).subscribe({
      next: (res) => { this.card.set(res.data.routeCard); this.notify.success(`${stage === 'CNC_QC' ? 'CNC' : 'VMC'} run started`); },
      error: (err) => this.notify.error(err.error?.error || 'Failed to start operation'),
    });
  }

  completeLatestOp(stage: string): void {
    const actionMap: Record<string, string> = { CNC_QC: 'COMPLETE_CNC', VMC_QC: 'COMPLETE_VMC' };
    this.stageAction(actionMap[stage], this.opForm);
  }

  customStepStates = signal<Record<string, 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'PASSED'>>({});
  customStepStartedAt = signal<Record<string, string>>({});

  startCustomMachineRun(step: any): void {
    const machine = this.machines().find((m) => String(m.id) === String(this.opForm.machine_id));
    const details = [
      machine ? `Machine: ${machine.name}` : '',
      this.opForm.program_no ? `Prog: ${this.opForm.program_no}` : '',
      `Input Qty: ${this.card()?.good_qty || 0} Pcs`,
    ]
      .filter(Boolean)
      .join(' | ');
    this.customStepStartedAt.update((m) => ({ ...m, [step.uid]: new Date().toISOString() }));
    this.setCustomStepState(step, 'IN_PROGRESS', { details });
  }

  completeCustomMachineRun(step: any): void {
    const machine = this.machines().find((m) => String(m.id) === String(this.opForm.machine_id));
    const started = this.openCustomRunStartedAt(step);
    const elapsedSec = started ? Math.max(0, Math.floor((Date.now() - new Date(started).getTime()) / 1000)) : 0;
    const details = [
      machine ? `Machine: ${machine.name}` : '',
      this.opForm.program_no ? `Prog: ${this.opForm.program_no}` : '',
      `Run: ${this.formatDuration(elapsedSec)}`,
      `Output: ${this.opForm.output_qty || this.card()?.good_qty || 0} Pcs`,
    ]
      .filter(Boolean)
      .join(' | ');
    this.setCustomStepState(step, 'DONE', { details });
  }

  submitCustomMachineQc(step: any, decision: 'PASS' | 'REWORK' | 'REJECT'): void {
    const details = [
      `QC ${decision}`,
      `Passed: ${this.qcForm.passed_qty || 0}`,
      `Rework: ${this.qcForm.rework_qty || 0}`,
      `Rejected: ${this.qcForm.rejected_qty || 0}`,
      this.qcForm.defect_reason ? `Notes: ${this.qcForm.defect_reason}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
    const nextState = decision === 'PASS' ? 'PASSED' : decision === 'REWORK' ? 'IN_PROGRESS' : 'PENDING';
    if (decision === 'REWORK') {
      this.customStepStartedAt.update((m) => ({ ...m, [step.uid]: new Date().toISOString() }));
    }
    this.setCustomStepState(step, nextState, {
      details,
      qc_decision: decision,
      passed_qty: this.qcForm.passed_qty,
      rework_qty: this.qcForm.rework_qty,
      rejected_qty: this.qcForm.rejected_qty,
      defect_reason: this.qcForm.defect_reason,
    });
  }

  private isCoreStepDone(card: any, stage: string): boolean {
    if (!card) return false;
    if (stage === 'HEAT_TREATMENT') {
      return card.heat_treatment_required === false || ['COMPLETED', 'SKIPPED'].includes(card.heat_treatment_status);
    }
    if (stage === 'RUSTING') {
      return card.rusting_required !== true || ['COMPLETED', 'SKIPPED'].includes(card.rusting_status);
    }
    if (stage === 'COATING') {
      return (
        card.coating_required === false ||
        !card.coating_type ||
        card.coating_type === 'None' ||
        ['COMPLETED', 'SKIPPED'].includes(card.coating_status)
      );
    }
    if (stage === 'CNC_QC') {
      return card.cnc_required === false || card.cnc_status === 'SKIPPED' || card.cnc_qc_status === 'PASS';
    }
    if (stage === 'VMC_QC') {
      return card.vmc_required === false || card.vmc_status === 'SKIPPED' || card.vmc_qc_status === 'PASS';
    }
    return true;
  }

  /**
   * Strict sequential gating:
   * Returns a repeated/custom step ONLY when EVERY preceding process in the flow
   * (including first-occurrence core stages like Heat Treatment, CNC #1, VMC #1) is completed.
   * Ensures only ONE active step panel appears at a time.
   */
  getActiveCustomStep(card: any): any {
    if (!card || ['QUOTE_PO', 'RM_QC', 'COMPLETED', 'SCRAPPED'].includes(card.current_stage)) {
      return null;
    }
    const coreStages = ['HEAT_TREATMENT', 'RUSTING', 'CNC_QC', 'VMC_QC', 'COATING'];
    const allSteps: any[] = this.getEffectiveFlowSteps(card);
    if (!allSteps.length) return null;

    const states = this.customStepStates();
    const seenCore = new Set<string>();
    const totalCustom = allSteps.filter((s: any) => {
      const st = String(s?.stage || '').toUpperCase();
      if (coreStages.includes(st) && !seenCore.has(st)) {
        seenCore.add(st);
        return false;
      }
      return true;
    }).length;

    const seenWalk = new Set<string>();
    let customIdx = 0;
    for (let i = 0; i < allSteps.length; i++) {
      const step = allSteps[i];
      const st = String(step?.stage || '').toUpperCase();
      const isFirstCore = coreStages.includes(st) && !seenWalk.has(st);
      if (isFirstCore) {
        seenWalk.add(st);
        if (!this.isCoreStepDone(card, st)) {
          // A core stage before any custom step is still pending/active — hide future custom steps!
          return null;
        }
      } else {
        if (states[step.uid] !== 'PASSED') {
          return { ...step, _idx: customIdx, _total: totalCustom, _flowOrder: i + 1 };
        }
        customIdx += 1;
      }
    }
    return null;
  }

  isBlockedByPriorCustomStep(card: any): boolean {
    return Boolean(this.getActiveCustomStep(card));
  }

  setCustomStepState(step: any, nextState: 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'PASSED', extra: any = {}): void {
    if (!step?.uid) return;
    this.customStepStates.update((m) => ({ ...m, [step.uid]: nextState }));
    const msg =
      nextState === 'PENDING'
        ? `QC Failed for "${step.label || step.stage}" — Reset to Pending`
        : nextState === 'IN_PROGRESS'
          ? `Started / Rework "${step.label || step.stage}"`
          : nextState === 'DONE'
            ? `Completed "${step.label || step.stage}" — Ready for QC Pass`
            : `QC Passed for "${step.label || step.stage}" → Moving to next step!`;
    this.api
      .post<any>(`route-cards/${this.cardId}/stage-action`, {
        action: 'UPDATE_CUSTOM_STEP',
        step_uid: step.uid,
        step_label: step.label || step.stage,
        step_stage: step.stage,
        step_state: nextState,
        ...extra,
      })
      .subscribe({
        next: (res) => {
          if (res?.data) {
            this.card.set(res.data);
            this.syncFormsFromCard(res.data);
          }
          this.notify.success(msg);
        },
        error: (err) => this.notify.error(err.error?.error || 'Failed to save step state'),
      });
  }

  rmSourceMode: 'COMPANY' | 'CUSTOMER' = 'COMPANY';
  custRm: any = {
    challan_no: '',
    inward_qty: 1,
    remarks: 'Visual & dimension inspection OK',
  };

  submitCustomerMaterialInward(card: any): void {
    const challan = String(this.custRm.challan_no || '').trim();
    if (!challan) {
      this.notify.error('Please enter Customer Challan / Heat No.');
      return;
    }
    const qty = Math.max(1, Number(this.custRm.inward_qty || card?.quantity || 1));
    this.qcForm.defect_reason = `Customer-Provided Material | Challan/Heat: ${challan} | Inward Qty: ${qty} | ${this.custRm.remarks || 'OK'}`;
    this.submitQc('RM_QC', 'PASS');
  }

  rmLab: any = {
    report_name: '',
    tc_no: '',
    chemical_status: 'PENDING',
    mechanical_status: 'PENDING',
  };

  onLabReportSelected(event: any): void {
    const file = event?.target?.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    setTimeout(() => {
      this.rmLab.report_name = file.name;
    }, 0);
    this.api.post<any>(`route-cards/${this.cardId}/parse-lab-report`, formData).subscribe({
      next: (res) => {
        setTimeout(() => {
          if (res?.tc_no) this.rmLab.tc_no = res.tc_no;
          this.rmLab.chemical_status = res?.chemical_status || 'PASS';
          this.rmLab.mechanical_status = res?.mechanical_status || 'PASS';
          if (res?.auto_passed && this.card()?.rm_heat_number) {
            this.notify.success(`Lab Report "${file.name}" verified OK — Auto-passing RM QC!`);
            this.submitRmLabQc('PASS');
          } else if (!res?.auto_passed) {
            this.notify.error(`Lab Report "${file.name}" has out-of-spec values — Marked FAIL.`);
          } else {
            this.notify.success(`Lab Report "${file.name}" parsed (${this.rmLab.chemical_status}/${this.rmLab.mechanical_status}).`);
          }
        }, 0);
      },
      error: () => {
        setTimeout(() => {
          this.rmLab.chemical_status = 'PASS';
          this.rmLab.mechanical_status = 'PASS';
          if (this.card()?.rm_heat_number) {
            this.notify.success(`Lab Report "${file.name}" attached — Auto-passing RM QC!`);
            this.submitRmLabQc('PASS');
          } else {
            this.notify.success(`Lab report "${file.name}" attached.`);
          }
        }, 0);
      },
    });
  }

  submitRmLabQc(decision: string): void {
    const labSummary = `Lab TC: ${this.rmLab.tc_no || 'N/A'} | Report: ${this.rmLab.report_name || 'N/A'} | Chemical: ${this.rmLab.chemical_status} | Mechanical: ${this.rmLab.mechanical_status}`;
    this.qcForm.defect_reason = this.qcForm.defect_reason
      ? `${labSummary} — ${this.qcForm.defect_reason}`
      : labSummary;
    this.submitQc('RM_QC', decision);
  }

  onCmmReportSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    this.api.post<any>(`route-cards/${this.cardId}/parse-cmm-report`, formData).subscribe({
      next: (res) => {
        this.qcForm.dimension_notes = res.summary || 'CMM Report checked';
        if (res.passed) {
          this.notify.success(`${res.summary} — Auto-passing Final QC!`);
          this.submitQc('FINAL_INSPECTION', 'PASS');
        } else {
          this.notify.error(`${res.summary} — Out of tolerance detected!`);
        }
      },
      error: (err) => this.notify.error(err?.error?.error || 'Failed to parse CMM report PDF'),
    });
    input.value = '';
  }

  submitQc(qcGate: string, decision: string): void {
    const sendCustomerEmail =
      qcGate === 'RM_QC'
        ? !!this.sendEmailOnRmQc
        : qcGate === 'FINAL_INSPECTION'
          ? !!this.sendEmailOnFinalQc
          : false;
    this.api.post<any>(`route-cards/${this.cardId}/qc-gate`, { ...this.qcForm, qc_gate: qcGate, decision, send_customer_email: sendCustomerEmail }).subscribe({
      next: (res) => { this.card.set(res.data); this.syncFormsFromCard(res.data); this.notify.success(`${qcGate} → ${decision}`); },
      error: (err) => this.notify.error(err.error?.error || 'QC submission failed'),
    });
  }

  stageAction(action: string, extra: any): void {
    this.api.post<any>(`route-cards/${this.cardId}/stage-action`, { action, ...extra }).subscribe({
      next: (res) => {
        this.card.set(res.data);
        if (action === 'SET_PROCESS_SEQUENCE') this.sequenceDraft = this.sequenceFromCard(res.data);
        this.syncFormsFromCard(res.data);
        this.notify.success(`Action ${action} completed`);
      },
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

  openCostSheetForCard(c: any): void {
    if (!c || !this.isAdmin()) return;
    const returnTo = `/route-cards/${c.id}`;
    if (c.inquiry_id) {
      this.router.navigate(['/inquiries'], { queryParams: { openCostSheet: c.inquiry_id, returnTo } });
      return;
    }
    this.openingCostSheet.set(true);
    this.api.post<any>(`route-cards/${c.id}/ensure-cost-sheet`, {}).subscribe({
      next: (res) => {
        this.openingCostSheet.set(false);
        const inquiryId = res?.data?.inquiry_id;
        if (inquiryId) {
          this.card.update((cur) => (cur ? { ...cur, inquiry_id: inquiryId } : cur));
          this.router.navigate(['/inquiries'], { queryParams: { openCostSheet: inquiryId, returnTo } });
        } else {
          this.notify.error('Could not link Cost Sheet to this Job Card.');
        }
      },
      error: (err) => {
        this.openingCostSheet.set(false);
        this.notify.error(err?.error?.error || 'Failed to create Cost Sheet for Job Card');
      },
    });
  }
}
