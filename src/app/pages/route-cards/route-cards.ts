import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import * as XLSX from 'xlsx';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { DialogService } from '../../core/services/dialog.service';
import { NotificationService } from '../../core/services/notification.service';
import { isAdminRole, PROCESS_STAGE_KEYS, ROUTE_CARD_STAGES } from '../../core/constants/role.constants';

@Component({
  selector: 'app-route-cards',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 class="text-xl sm:text-2xl font-bold text-slate-900">11-Stage Job Cards</h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-1">Track jobs through Customer PO, RM QC, Optional Heat Treat (In/Out), Optional Rusting (In/Out), CNC, VMC, Optional Coating (In/Out), Final QC, Marking &amp; Dispatch</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            (click)="exportAllMachineTimeExcel()"
            class="px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 hover:border-slate-400 shadow-sm cursor-pointer inline-flex items-center gap-1.5"
            title="Export CNC & VMC machine execution time for all visible Job Cards to Excel"
          >
            <span class="material-symbols-outlined text-[16px] text-emerald-600">table_view</span>
            <span class="hidden sm:inline">Export Time (Excel)</span>
            <span class="sm:hidden">Time XLS</span>
          </button>
          <button
            type="button"
            (click)="exportAllMachineTimePdf()"
            class="px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold hover:bg-indigo-100 shadow-sm cursor-pointer inline-flex items-center gap-1.5"
            title="View & download CNC & VMC machine execution time PDF summary for all visible Job Cards"
          >
            <span class="material-symbols-outlined text-[16px]">schedule</span>
            <span class="hidden sm:inline">Time Report (PDF)</span>
            <span class="sm:hidden">Time PDF</span>
          </button>
          <button (click)="openCreateModal()" class="flex-1 sm:flex-none px-4 py-2 sm:py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold hover:bg-emerald-700 shadow-sm cursor-pointer whitespace-nowrap">
            + New Job Card
          </button>
        </div>
      </div>

      <!-- Stage Filter Pills (scrollable single row on mobile) -->
      <div class="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        <button
          (click)="selectStage('')"
          [ngClass]="!selectedStage ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'"
          class="px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          All Stages
        </button>
        @for (st of stages; track st.key) {
          <button
            (click)="selectStage(st.key)"
            [ngClass]="selectedStage === st.key ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'"
            class="px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {{ st.order }}. {{ st.shortLabel }}
          </button>
        }
      </div>

      <!-- Search Bar -->
      <div class="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 flex flex-col sm:flex-row gap-2.5 sm:gap-3">
        <input [(ngModel)]="search" (ngModelChange)="onSearchChange()" placeholder="Search Job Card No, Part, Customer PO, Heat No..." class="flex-1 min-w-0 px-3.5 py-2 border border-slate-200 rounded-xl text-sm" />
        <select [(ngModel)]="statusFilter" (ngModelChange)="load()" class="px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white sm:w-48">
          <option value="">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="REWORK">REWORK</option>
          <option value="HOLD">HOLD</option>
          <option value="RM_HOLD_RETURN">RM HOLD / RETURN</option>
          <option value="SCRAPPED">SCRAPPED</option>
          <option value="COMPLETED">COMPLETED</option>
        </select>
      </div>

      <!-- Mobile Job Cards List (< md) -->
      <div class="md:hidden space-y-3">
        @for (rc of routeCards(); track rc.id) {
          @let mt = getMachineTimeSummary(rc);
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <a [routerLink]="['/job-cards', rc.id]" class="text-emerald-700 font-extrabold text-sm hover:underline">{{ rc.route_card_no }}</a>
                <p class="font-bold text-slate-900 text-sm truncate mt-0.5">{{ rc.part_name }}</p>
                <p class="text-xs text-slate-500 truncate">{{ rc.customer?.company_name || rc.customer_name || '—' }} • PO: {{ rc.customer_po_no || 'Pending' }}</p>
              </div>
              <span
                class="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                [class.bg-emerald-100]="rc.status === 'COMPLETED' || rc.status === 'ACTIVE'"
                [class.text-emerald-800]="rc.status === 'COMPLETED' || rc.status === 'ACTIVE'"
                [class.bg-amber-100]="rc.status === 'REWORK' || rc.status === 'HOLD'"
                [class.text-amber-800]="rc.status === 'REWORK' || rc.status === 'HOLD'"
                [class.bg-rose-100]="rc.status === 'SCRAPPED' || rc.status === 'RM_HOLD_RETURN'"
                [class.text-rose-800]="rc.status === 'SCRAPPED' || rc.status === 'RM_HOLD_RETURN'"
              >
                {{ rc.status }}
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold">{{ rc.current_stage }}</span>
              <span class="text-slate-500">Good/Rej: <strong class="text-slate-800">{{ rc.good_qty }} / {{ rc.rejected_qty }}</strong></span>
              <span class="text-emerald-700 font-bold ml-auto">⏱ {{ mt.totalFormatted }}</span>
            </div>
            <div class="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
              <a [routerLink]="['/route-cards', rc.id]" class="flex-1 text-center px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold">Open Console</a>
              <button (click)="api.openPdf('pdf/route-card/' + rc.id)" class="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer">PDF</button>
              <button type="button" (click)="openMachineTimeReportPdf(rc)" class="px-2.5 py-2 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer">Time</button>
              @if (isAdmin()) {
                <button
                  type="button"
                  (click)="confirmDeleteJobCard(rc)"
                  [disabled]="!!rc.invoice_id"
                  class="px-3 py-2 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-40"
                >
                  Delete
                </button>
              }
            </div>
          </div>
        } @empty {
          <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-400">No job cards match your filter.</div>
        }
      </div>

      <!-- Desktop Job Cards Table (md+) -->
      <div class="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3">Job Card</th>
                <th class="px-4 py-3">Customer / PO</th>
                <th class="px-4 py-3">Part / Material</th>
                <th class="px-4 py-3">Machine Execution Time</th>
                <th class="px-4 py-3">Current Stage</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3">Good / Rej</th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (rc of routeCards(); track rc.id) {
                @let mt = getMachineTimeSummary(rc);
                <tr class="hover:bg-slate-50/70">
                  <td class="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">
                    <a [routerLink]="['/job-cards', rc.id]" class="text-emerald-700 hover:underline">{{ rc.route_card_no }}</a>
                  </td>
                  <td class="px-4 py-3">
                    <div class="font-semibold text-slate-800">{{ rc.customer?.company_name || rc.customer_name || '—' }}</div>
                    <div class="text-xs text-slate-500">PO: {{ rc.customer_po_no || 'Pending' }}</div>
                  </td>
                  <td class="px-4 py-3">
                    <a [routerLink]="['/job-cards', rc.id]" class="font-semibold text-slate-800 hover:text-emerald-700 hover:underline block">{{ rc.part_name }}</a>
                    <div class="text-xs text-slate-500">{{ rc.material_grade || '—' }} • Heat: {{ rc.rm_heat_number || '—' }}</div>
                  </td>
                  <td class="px-4 py-3">
                    <div class="space-y-1 text-[11px] min-w-[150px]">
                      @if (rc.cnc_required !== false) {
                        <div class="flex items-center justify-between gap-2" [title]="mt.cncMachine">
                          <span class="font-bold text-indigo-700">CNC:</span>
                          <span class="font-bold text-slate-800">{{ mt.cncFormatted }}</span>
                        </div>
                      }
                      @if (rc.vmc_required !== false) {
                        <div class="flex items-center justify-between gap-2" [title]="mt.vmcMachine">
                          <span class="font-bold text-violet-700">VMC:</span>
                          <span class="font-bold text-slate-800">{{ mt.vmcFormatted }}</span>
                        </div>
                      }
                      <div class="flex items-center justify-between gap-2 pt-0.5 border-t border-slate-100">
                        <span class="font-extrabold text-slate-500 uppercase text-[10px]">Total:</span>
                        <span class="font-extrabold text-emerald-700">{{ mt.totalFormatted }}</span>
                      </div>
                    </div>
                  </td>
                  <td class="px-4 py-3">
                    <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">{{ rc.current_stage }}</span>
                  </td>
                  <td class="px-4 py-3">
                    <span
                      class="px-2.5 py-1 rounded-full text-xs font-bold"
                      [class.bg-emerald-100]="rc.status === 'COMPLETED' || rc.status === 'ACTIVE'"
                      [class.text-emerald-800]="rc.status === 'COMPLETED' || rc.status === 'ACTIVE'"
                      [class.bg-amber-100]="rc.status === 'REWORK' || rc.status === 'HOLD'"
                      [class.text-amber-800]="rc.status === 'REWORK' || rc.status === 'HOLD'"
                      [class.bg-rose-100]="rc.status === 'SCRAPPED' || rc.status === 'RM_HOLD_RETURN'"
                      [class.text-rose-800]="rc.status === 'SCRAPPED' || rc.status === 'RM_HOLD_RETURN'"
                    >
                      {{ rc.status }}
                    </span>
                  </td>
                  <td class="px-4 py-3 font-semibold text-slate-700 whitespace-nowrap">{{ rc.good_qty }} / {{ rc.rejected_qty }}</td>
                  <td class="px-4 py-3 text-right">
                    <div class="flex items-center justify-end gap-1.5 flex-wrap">
                      <a [routerLink]="['/route-cards', rc.id]" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 whitespace-nowrap">Open Console</a>
                      <button
                        type="button"
                        (click)="openMachineTimeReportPdf(rc)"
                        class="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold hover:bg-indigo-100 cursor-pointer whitespace-nowrap"
                        title="Open Machine Execution Time Report (PDF)"
                      >
                        Time PDF
                      </button>
                      <button
                        type="button"
                        (click)="exportSingleMachineTimeExcel(rc)"
                        class="px-2 py-1 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 text-xs font-bold hover:bg-teal-100 cursor-pointer whitespace-nowrap"
                        title="Download Machine Execution Time Report (Excel)"
                      >
                        Time XLS
                      </button>
                      <button (click)="api.openPdf('pdf/route-card/' + rc.id)" class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 cursor-pointer">PDF</button>
                      @if (isAdmin()) {
                        <button
                          type="button"
                          (click)="confirmDeleteJobCard(rc)"
                          [disabled]="!!rc.invoice_id"
                          class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          [title]="rc.invoice_id ? 'Cannot delete invoiced Job Card' : 'Delete Job Card'"
                        >
                          Delete
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="9" class="px-4 py-10 text-center text-slate-400">No job cards match your filter.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Create Job Card Modal -->
      @if (showCreate()) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div class="flex items-center justify-between">
              <h2 class="text-lg font-extrabold text-slate-900">Create New Job Card</h2>
              <button (click)="showCreate.set(false)" class="text-slate-400 hover:text-slate-700 font-bold cursor-pointer">✕</button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div class="sm:col-span-2">
                <label class="block font-bold text-slate-600 mb-1">Customer</label>
                <select [(ngModel)]="form.customer_id" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white text-sm">
                  <option value="">Select Customer</option>
                  @for (c of customers(); track c.id) {
                    <option [value]="c.id">{{ c.company_name }}</option>
                  }
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-600 mb-1">Part Name *</label>
                <input [(ngModel)]="form.part_name" placeholder="e.g. Precision Gear Shaft" class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
              </div>
              <div>
                <label class="block font-bold text-slate-600 mb-1">Part Number</label>
                <input [(ngModel)]="form.part_number" placeholder="e.g. PGS-001" class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
              </div>
              <div>
                <label class="block font-bold text-slate-600 mb-1">Customer PO No.</label>
                <input [(ngModel)]="form.customer_po_no" placeholder="e.g. PO-2026-101" class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
              </div>
              <div>
                <label class="block font-bold text-slate-600 mb-1">Job Quantity (Pcs) *</label>
                <input type="number" min="1" [(ngModel)]="form.quantity" class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-bold" />
              </div>

              <!-- Raw Material Grade + Live Stock Availability Check -->
              <div>
                <label class="block font-bold text-indigo-800 mb-1">Raw Material Grade *</label>
                <input
                  list="jc-material-grades"
                  [(ngModel)]="form.material_grade"
                  (ngModelChange)="checkMaterialStock()"
                  placeholder="Select or type grade (e.g. EN24, SS304)"
                  class="w-full px-3 py-2 border-2 border-indigo-200 rounded-xl text-sm font-bold"
                />
                <datalist id="jc-material-grades">
                  @for (g of allGradeOptions(); track g) {
                    <option [value]="g"></option>
                  }
                </datalist>
              </div>
              <div>
                <label class="block font-bold text-indigo-800 mb-1">Required R.M. Stock Qty (KG / Nos)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  [(ngModel)]="form.rm_required_qty"
                  (ngModelChange)="checkMaterialStock()"
                  placeholder="e.g. 15"
                  class="w-full px-3 py-2 border-2 border-indigo-200 rounded-xl text-sm font-bold"
                />
              </div>

              <!-- Live Stock Status Banner -->
              @if (form.material_grade?.trim()) {
                <div class="sm:col-span-2">
                  @if (checkingStock()) {
                    <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 font-semibold">
                      Checking Raw Material stock availability...
                    </div>
                  } @else if (stockCheck(); as sc) {
                    @if (sc.available) {
                      <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 flex items-center justify-between gap-2">
                        <div>
                          <span class="font-extrabold">✓ In Stock: {{ sc.total_available }} {{ sc.unit }} available</span>
                          <span class="ml-1.5 text-emerald-700">({{ sc.lots?.length || 0 }} heat lot(s) matching "{{ form.material_grade }}")</span>
                        </div>
                        <span class="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">READY</span>
                      </div>
                    } @else {
                      <div class="p-3 rounded-xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div class="font-extrabold">⚠️ Raw Material "{{ form.material_grade }}" NOT available in stock!</div>
                          <div class="text-[11px] text-rose-700 mt-0.5">
                            Available: <strong>{{ sc.total_available }} {{ sc.unit }}</strong> • Required: <strong>{{ form.rm_required_qty || '> 0' }}</strong>. First add stock, then proceed.
                          </div>
                        </div>
                        <button
                          type="button"
                          (click)="openStockPopup()"
                          class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold cursor-pointer"
                        >
                          + Add Stock First
                        </button>
                      </div>
                    }
                  }
                </div>
              }

              <div>
                <label class="block font-bold text-slate-600 mb-1">Target Due Date</label>
                <input type="date" [(ngModel)]="form.due_date" class="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
              </div>
              <div>
                <label class="block font-bold text-slate-600 mb-1">Priority</label>
                <select [(ngModel)]="form.priority" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white text-sm">
                  <option value="Normal">Priority: Normal</option>
                  <option value="High">Priority: High</option>
                  <option value="Urgent">Priority: Urgent</option>
                </select>
              </div>
            </div>

            <!-- Optional Process Checkboxes + In-House / Vendor -->
            <div class="space-y-2.5 border-t pt-3">
              <p class="text-xs font-bold uppercase text-slate-500">Optional Processes (Check what applies to this job)</p>

              <!-- Heat Treatment -->
              <div class="p-3 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="form.heat_treatment_required" />
                  Heat Treatment Required?
                </label>
                @if (form.heat_treatment_required) {
                  <div class="grid grid-cols-2 gap-2 text-xs">
                    <select [(ngModel)]="form.heat_treatment_mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="IN_HOUSE">In-House</option>
                      <option value="VENDOR">Outsourced (Vendor)</option>
                    </select>
                    @if (form.heat_treatment_mode === 'VENDOR') {
                      <select [(ngModel)]="form.heat_treatment_vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                        <option value="">Select HT Vendor</option>
                        @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                      </select>
                    } @else {
                      <input [(ngModel)]="form.heat_treatment_department" placeholder="In-House Furnace / Dept" class="px-2.5 py-1.5 border rounded-lg bg-white" />
                    }
                  </div>
                }
              </div>

              <!-- Rusting -->
              <div class="p-3 rounded-xl border border-orange-200 bg-orange-50/40 space-y-2">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="form.rusting_required" />
                  Rusting Required?
                </label>
                @if (form.rusting_required) {
                  <div class="grid grid-cols-3 gap-2 text-xs">
                    <select [(ngModel)]="form.rusting_type" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="Anti-Rust Oil Dip">Anti-Rust Oil Dip</option>
                      <option value="De-Rusting / Pickling">De-Rusting / Pickling</option>
                      <option value="Rust Preventive Treatment">Rust Preventive</option>
                      <option value="Passivation">Passivation</option>
                      <option value="Shot Blasting / Rust Removal">Shot Blasting</option>
                    </select>
                    <select [(ngModel)]="form.rusting_mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="IN_HOUSE">In-House</option>
                      <option value="VENDOR">Outsourced (Vendor)</option>
                    </select>
                    @if (form.rusting_mode === 'VENDOR') {
                      <select [(ngModel)]="form.rusting_vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                        <option value="">Select Vendor</option>
                        @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                      </select>
                    } @else {
                      <input [(ngModel)]="form.rusting_department" placeholder="In-House Anti-Rust Bay" class="px-2.5 py-1.5 border rounded-lg bg-white" />
                    }
                  </div>
                }
              </div>

              <div class="p-3 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-2">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="form.cnc_required" />
                  CNC Required?
                </label>
              </div>
              <div class="p-3 rounded-xl border border-violet-200 bg-violet-50/40 space-y-2">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="form.vmc_required" />
                  VMC Required?
                </label>
              </div>

              <!-- Coating -->
              <div class="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="form.coating_required" />
                  Coating Required?
                </label>
                @if (form.coating_required) {
                  <div class="grid grid-cols-3 gap-2 text-xs">
                    <select [(ngModel)]="form.coating_type" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="Black Oxide">Black Oxide</option>
                      <option value="Zinc Plating">Zinc Plating</option>
                      <option value="Hard Chrome">Hard Chrome</option>
                      <option value="Nickel Plating">Nickel Plating</option>
                      <option value="Anodizing">Anodizing</option>
                      <option value="Powder Coating">Powder Coating</option>
                      <option value="Phosphating">Phosphating</option>
                    </select>
                    <select [(ngModel)]="form.coating_mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="VENDOR">Outsourced (Vendor)</option>
                      <option value="IN_HOUSE">In-House</option>
                    </select>
                    @if (form.coating_mode === 'VENDOR') {
                      <select [(ngModel)]="form.coating_vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                        <option value="">Select Vendor</option>
                        @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                      </select>
                    } @else {
                      <input [(ngModel)]="form.coating_department" placeholder="In-House Coating Shop" class="px-2.5 py-1.5 border rounded-lg bg-white" />
                    }
                  </div>
                }
              </div>
            </div>

            <div class="space-y-2 border-t pt-3">
              <p class="text-xs font-bold uppercase text-slate-500">Process order</p>
              <p class="text-[11px] text-slate-500">Quote, raw material, final inspection, marking, and dispatch stay fixed. These steps run after raw material, in the order below.</p>
              @for (key of form.process_sequence; track key; let i = $index) {
                <div class="flex items-center justify-between px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                  <span class="font-semibold text-slate-700">{{ i + 1 }}. {{ processLabel(key) }}</span>
                  <span class="flex gap-1">
                    <button type="button" (click)="moveProcess(i, -1)" [disabled]="i === 0" class="px-2 py-0.5 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer">Up</button>
                    <button type="button" (click)="moveProcess(i, 1)" [disabled]="i === form.process_sequence.length - 1" class="px-2 py-0.5 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer">Down</button>
                  </span>
                </div>
              }
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button (click)="showCreate.set(false)" class="px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer">Cancel</button>
              <button (click)="create()" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer">
                Create Job Card
              </button>
            </div>
          </div>
        </div>
      }

      <!-- POPUP MODAL: RAW MATERIAL NOT AVAILABLE IN STOCK (FIRST ADD STOCK, THEN PROCEED) -->
      @if (showStockPopup()) {
        <div class="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border-2 border-rose-300">
            <div class="flex items-start gap-3">
              <div class="w-11 h-11 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center text-xl font-black shrink-0">
                ⚠️
              </div>
              <div>
                <h3 class="text-lg font-extrabold text-rose-900">Raw Material Stock Not Available!</h3>
                <p class="text-xs text-slate-600 mt-1">
                  Selected material <strong class="text-slate-900">"{{ form.material_grade }}"</strong> is not available in sufficient quantity in Raw Material Stock
                  (Available: <strong class="text-rose-700">{{ stockCheck()?.total_available || 0 }} {{ stockCheck()?.unit || 'KG' }}</strong>
                  @if (form.rm_required_qty > 0) { , Required: <strong>{{ form.rm_required_qty }}</strong> }).
                </p>
                <p class="text-xs font-bold text-rose-800 mt-1.5">
                  Please add Raw Material Stock first, then proceed to create this Job Card.
                </p>
              </div>
            </div>

            @if (!showQuickAddStock()) {
              <div class="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  (click)="showStockPopup.set(false)"
                  class="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Change Material
                </button>
                <button
                  type="button"
                  (click)="goToRmStockPage()"
                  class="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                >
                  Open Raw Material Stock Page
                </button>
                <button
                  type="button"
                  (click)="startQuickAddStock()"
                  class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  + Add Stock Now &amp; Proceed
                </button>
              </div>
            } @else {
              <!-- Inline Quick Add Raw Material Stock Form -->
              <div class="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-3 text-xs">
                <p class="font-extrabold text-emerald-900 uppercase">Quick Add Raw Material Stock Lot</p>
                <div class="grid grid-cols-2 gap-2.5">
                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Material Grade *</label>
                    <input [(ngModel)]="quickStockForm.grade" class="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-bold" />
                  </div>
                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Material Name *</label>
                    <input [(ngModel)]="quickStockForm.material_name" class="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white" />
                  </div>
                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Heat Number *</label>
                    <input [(ngModel)]="quickStockForm.heat_number" placeholder="e.g. HT-2026-101" class="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono" />
                  </div>
                  <div>
                    <label class="block font-bold text-emerald-800 mb-1">Stock Qty to Add *</label>
                    <input type="number" min="1" step="any" [(ngModel)]="quickStockForm.quantity_available" class="w-full px-2.5 py-1.5 border-2 border-emerald-300 rounded-lg bg-white font-bold" />
                  </div>
                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Unit</label>
                    <select [(ngModel)]="quickStockForm.unit" class="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white">
                      <option value="KG">KG</option>
                      <option value="NOS">NOS</option>
                      <option value="BAR">BAR</option>
                      <option value="METER">METER</option>
                    </select>
                  </div>
                  <div>
                    <label class="block font-bold text-slate-700 mb-1">Unit Cost (₹)</label>
                    <input type="number" min="0" [(ngModel)]="quickStockForm.unit_cost" class="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white" />
                  </div>
                </div>
                <div class="flex justify-end gap-2 pt-1">
                  <button type="button" (click)="showStockPopup.set(false)" class="px-3 py-1.5 rounded-lg border bg-white text-slate-700 font-bold cursor-pointer">
                    Cancel
                  </button>
                  <button type="button" (click)="saveQuickStock()" class="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer">
                    ✓ Save Stock &amp; Return to Job Card
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class RouteCardsComponent implements OnInit {
  readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  isAdmin(): boolean {
    return isAdminRole(this.auth.currentUser());
  }

  confirmDeleteJobCard(rc: any): void {
    if (!rc || !this.isAdmin()) return;
    if (rc.invoice_id) {
      this.notify.error(`Cannot delete Job Card ${rc.route_card_no} because GST Invoice ${rc.invoice_no || ''} is already generated.`);
      return;
    }
    this.dialogs
      .confirm({
        title: `Delete Job Card ${rc.route_card_no}?`,
        message: `This will permanently delete "${rc.part_name}" and all its stage logs, QC logs, and process movements. Any issued RM stock will be automatically restored to inventory.`,
        tone: 'danger',
        confirmText: 'Delete Job Card',
      })
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.api.delete<any>(`route-cards/${rc.id}`).subscribe({
          next: (res) => {
            this.notify.success(res?.message || `Job Card ${rc.route_card_no} deleted`);
            this.load();
          },
          error: (err) => this.notify.error(err?.error?.error || 'Failed to delete Job Card'),
        });
      });
  }

  readonly stages = ROUTE_CARD_STAGES;
  routeCards = signal<any[]>([]);
  customers = signal<any[]>([]);
  vendors = signal<any[]>([]);
  materials = signal<any[]>([]);
  rmStocks = signal<any[]>([]);

  selectedStage = '';
  statusFilter = '';
  search = '';
  showCreate = signal(false);

  checkingStock = signal(false);
  stockCheck = signal<any>(null);
  showStockPopup = signal(false);
  showQuickAddStock = signal(false);

  allGradeOptions = computed(() => {
    const set = new Set<string>();
    for (const s of this.rmStocks()) {
      if (s.grade) set.add(s.grade);
    }
    for (const m of this.materials()) {
      if (m.material_code) set.add(m.material_code);
      if (m.material_name) set.add(m.material_name);
    }
    return Array.from(set);
  });

  form: any = {
    customer_id: '',
    part_name: '',
    part_number: '',
    customer_po_no: '',
    material_grade: 'EN24',
    rm_required_qty: 10,
    quantity: 10,
    due_date: '',
    priority: 'Normal',
    heat_treatment_required: true,
    heat_treatment_mode: 'IN_HOUSE',
    heat_treatment_vendor_id: '',
    heat_treatment_department: '',
    rusting_required: false,
    rusting_type: 'Anti-Rust Oil Dip',
    rusting_mode: 'IN_HOUSE',
    rusting_vendor_id: '',
    rusting_department: '',
    cnc_required: true,
    vmc_required: true,
    coating_required: true,
    coating_type: 'Black Oxide',
    coating_mode: 'VENDOR',
    coating_vendor_id: '',
    coating_department: '',
    process_sequence: [...PROCESS_STAGE_KEYS],
    release_immediately: true,
  };

  processLabel(key: string): string {
    return this.stages.find((stage) => stage.key === key)?.shortLabel || key;
  }

  moveProcess(index: number, delta: number): void {
    const next = index + delta;
    const list = [...this.form.process_sequence];
    if (next < 0 || next >= list.length) return;
    const [item] = list.splice(index, 1);
    list.splice(next, 0, item);
    this.form.process_sequence = list;
  }

  quickStockForm: any = {
    grade: '',
    material_name: '',
    shape: 'Round Bar',
    heat_number: '',
    quantity_available: 100,
    unit: 'KG',
    unit_cost: 150,
    min_stock_level: 20,
  };

  ngOnInit(): void {
    this.route.queryParams.subscribe((p) => {
      this.selectedStage = p['stage'] || '';
      this.load();
    });
    this.api.get<any>('customers', { limit: 200 }).subscribe({
      next: (res) => this.customers.set(res.customers || []),
      error: () => {},
    });
    this.api.get<any>('vendors', { limit: 200 }).subscribe({
      next: (res) => this.vendors.set(res.vendors || res.data || []),
      error: () => {},
    });
    this.api.get<any>('materials', { limit: 200 }).subscribe({
      next: (res) => this.materials.set(res.materials || res.data || []),
      error: () => {},
    });
    this.loadRmStocks();
  }

  loadRmStocks(): void {
    this.api.get<any>('rm-inventory').subscribe({
      next: (res) => this.rmStocks.set(res.data || []),
      error: () => {},
    });
  }

  openCreateModal(): void {
    this.showCreate.set(true);
    this.showStockPopup.set(false);
    this.showQuickAddStock.set(false);
    this.loadRmStocks();
    this.checkMaterialStock();
  }

  checkMaterialStock(): void {
    const grade = String(this.form.material_grade || '').trim();
    if (!grade) {
      this.stockCheck.set(null);
      return;
    }
    this.checkingStock.set(true);
    const reqQty = Number(this.form.rm_required_qty || 0);
    this.api
      .get<any>('rm-inventory/check-availability', {
        grade,
        required_qty: reqQty > 0 ? reqQty : 0.001,
      })
      .subscribe({
        next: (res) => {
          this.stockCheck.set(res.data || null);
          this.checkingStock.set(false);
        },
        error: () => {
          this.checkingStock.set(false);
        },
      });
  }

  openStockPopup(): void {
    this.showQuickAddStock.set(false);
    this.showStockPopup.set(true);
  }

  startQuickAddStock(): void {
    const grade = String(this.form.material_grade || '').trim();
    const minNeeded = Math.max(Number(this.form.rm_required_qty || 0), 50);
    this.quickStockForm = {
      grade,
      material_name: grade,
      shape: 'Round Bar',
      heat_number: `HT-${grade.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8)}-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 900) + 100)}`,
      quantity_available: minNeeded,
      unit: 'KG',
      unit_cost: 150,
      min_stock_level: 20,
    };
    this.showQuickAddStock.set(true);
  }

  saveQuickStock(): void {
    if (!this.quickStockForm.grade?.trim() || !this.quickStockForm.heat_number?.trim()) {
      this.notify.error('Grade and Heat Number are required');
      return;
    }
    this.api.post<any>('rm-inventory', this.quickStockForm).subscribe({
      next: () => {
        this.notify.success(`Added ${this.quickStockForm.quantity_available} ${this.quickStockForm.unit} of ${this.quickStockForm.grade} to Raw Material Stock!`);
        this.showQuickAddStock.set(false);
        this.showStockPopup.set(false);
        this.loadRmStocks();
        this.checkMaterialStock();
      },
      error: (err) => this.notify.error(err.error?.error || 'Failed to add raw material stock'),
    });
  }

  goToRmStockPage(): void {
    this.showStockPopup.set(false);
    this.showCreate.set(false);
    this.router.navigate(['/rm-inventory'], {
      queryParams: { add: '1', grade: this.form.material_grade || '' },
    });
  }

  selectStage(stage: string): void {
    this.selectedStage = stage;
    this.load();
  }

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  onSearchChange(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.load(), 300);
  }

  load(): void {
    const params: any = {};
    if (this.selectedStage) params.stage = this.selectedStage;
    if (this.statusFilter) params.status = this.statusFilter;
    if (this.search.trim()) params.search = this.search.trim();
    this.api.get<any>('route-cards', params).subscribe({
      next: (res) => this.routeCards.set(res.data || []),
      error: (err) => this.notify.error(err?.error?.error || 'Failed to load Job Cards'),
    });
  }

  create(): void {
    if (!this.form.part_name?.trim()) {
      this.notify.error('Part name is required');
      return;
    }
    const grade = String(this.form.material_grade || '').trim();
    if (!grade) {
      this.notify.error('Please select a Raw Material Grade');
      return;
    }
    if (!this.form.cnc_required && !this.form.vmc_required) {
      this.notify.error('At least one of CNC or VMC is required');
      return;
    }

    // Always verify live Raw Material Stock before proceeding to create Job Card!
    const reqQty = Number(this.form.rm_required_qty || 0);
    this.api
      .get<any>('rm-inventory/check-availability', {
        grade,
        required_qty: reqQty > 0 ? reqQty : 0.001,
      })
      .subscribe({
        next: (checkRes) => {
          const sc = checkRes.data;
          this.stockCheck.set(sc);
          if (!sc || !sc.available) {
            this.showQuickAddStock.set(false);
            this.showStockPopup.set(true);
            return;
          }

          const payload = { ...this.form };
          if (!payload.customer_id) delete payload.customer_id;
          if (!payload.heat_treatment_vendor_id) delete payload.heat_treatment_vendor_id;
          if (!payload.rusting_vendor_id) delete payload.rusting_vendor_id;
          if (!payload.coating_vendor_id) delete payload.coating_vendor_id;
          this.api.post<any>('route-cards', payload).subscribe({
            next: (res) => {
              this.notify.success(`Job Card ${res.data.route_card_no} created`);
              this.showCreate.set(false);
              this.router.navigate(['/route-cards', res.data.id]);
            },
            error: (err) => {
              if (String(err.error?.error || '').toLowerCase().includes('stock')) {
                this.showStockPopup.set(true);
              } else {
                this.notify.error(err.error?.error || 'Failed to create Job Card');
              }
            },
          });
        },
        error: () => this.notify.error('Could not verify Raw Material stock availability'),
      });
  }

  private formatDateTime(val: any): string {
    if (!val) return '—';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  }

  private getOpDurationSeconds(op: any): number {
    if (!op) return 0;
    if (op.status === 'IN_PROGRESS' && op.started_at) {
      return Math.max(0, Math.floor((Date.now() - new Date(op.started_at).getTime()) / 1000));
    }
    if (op.started_at && op.ended_at) {
      return Math.max(0, Math.floor((new Date(op.ended_at).getTime() - new Date(op.started_at).getTime()) / 1000));
    }
    const mins = Number(op.run_time_mins || 0);
    return mins > 0 ? Math.round(mins * 60) : 0;
  }

  private formatSimpleDuration(totalSeconds: number): string {
    const sec = Math.max(0, Math.round(Number(totalSeconds) || 0));
    if (sec === 0) return '0s';
    if (sec < 60) return `${sec}s`;
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const remSec = sec % 60;
    if (hrs > 0) {
      return remSec > 0 ? `${hrs}h ${mins}m ${remSec}s` : `${hrs}h ${mins}m`;
    }
    return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
  }

  private getStageStartEnd(logs: any[], fallbackStart: any, fallbackEnd: any, isRunning: boolean) {
    let startTs: number | null = null;
    let endTs: number | null = null;
    let anyRunning = isRunning;

    for (const op of logs) {
      if (op.started_at) {
        const t = new Date(op.started_at).getTime();
        if (!Number.isNaN(t) && (startTs === null || t < startTs)) startTs = t;
      }
      if (op.status === 'IN_PROGRESS') {
        anyRunning = true;
      } else if (op.ended_at) {
        const t = new Date(op.ended_at).getTime();
        if (!Number.isNaN(t) && (endTs === null || t > endTs)) endTs = t;
      }
    }

    if (startTs === null && fallbackStart) {
      const t = new Date(fallbackStart).getTime();
      if (!Number.isNaN(t)) startTs = t;
    }
    if (!anyRunning && endTs === null && fallbackEnd) {
      const t = new Date(fallbackEnd).getTime();
      if (!Number.isNaN(t)) endTs = t;
    }

    return {
      startTime: startTs !== null ? this.formatDateTime(new Date(startTs)) : '—',
      endTime: anyRunning ? 'Running Now' : endTs !== null ? this.formatDateTime(new Date(endTs)) : '—',
    };
  }

  getMachineTimeSummary(rc: any) {
    const logs: any[] = Array.isArray(rc?.operationLogs) ? rc.operationLogs : [];
    const cncLogs = logs.filter((l) => l.stage === 'CNC_QC');
    const vmcLogs = logs.filter((l) => l.stage === 'VMC_QC');
    const roughLogs = logs.filter((l) => l.stage === 'ROUGHING');

    const cncSeconds =
      cncLogs.length > 0
        ? cncLogs.reduce((sum, op) => sum + this.getOpDurationSeconds(op), 0)
        : rc?.cnc_started_at && rc?.cnc_completed_at
          ? Math.max(0, Math.floor((new Date(rc.cnc_completed_at).getTime() - new Date(rc.cnc_started_at).getTime()) / 1000))
          : rc?.cnc_status === 'IN_PROGRESS' && rc?.cnc_started_at
            ? Math.max(0, Math.floor((Date.now() - new Date(rc.cnc_started_at).getTime()) / 1000))
            : Math.round(Number(rc?.cnc_run_time_mins || 0) * 60);

    const vmcSeconds =
      vmcLogs.length > 0
        ? vmcLogs.reduce((sum, op) => sum + this.getOpDurationSeconds(op), 0)
        : rc?.vmc_started_at && rc?.vmc_completed_at
          ? Math.max(0, Math.floor((new Date(rc.vmc_completed_at).getTime() - new Date(rc.vmc_started_at).getTime()) / 1000))
          : rc?.vmc_status === 'IN_PROGRESS' && rc?.vmc_started_at
            ? Math.max(0, Math.floor((Date.now() - new Date(rc.vmc_started_at).getTime()) / 1000))
            : Math.round(Number(rc?.vmc_run_time_mins || 0) * 60);

    const roughSeconds =
      roughLogs.length > 0
        ? roughLogs.reduce((sum, op) => sum + this.getOpDurationSeconds(op), 0)
        : Math.round(Number(rc?.roughing_run_time_mins || 0) * 60);

    const cncNames = Array.from(
      new Set(cncLogs.map((l) => l.machine_name).filter(Boolean))
    );
    const vmcNames = Array.from(
      new Set(vmcLogs.map((l) => l.machine_name).filter(Boolean))
    );

    const cncMachine =
      rc?.cnc_required === false
        ? 'Not Used'
        : cncNames.join(', ') || rc?.cncMachine?.name || 'Not Assigned Yet';
    const vmcMachine =
      rc?.vmc_required === false
        ? 'Not Used'
        : vmcNames.join(', ') || rc?.vmcMachine?.name || 'Not Assigned Yet';

    const cncRunning = cncLogs.some((l) => l.status === 'IN_PROGRESS') || rc?.cnc_status === 'IN_PROGRESS';
    const vmcRunning = vmcLogs.some((l) => l.status === 'IN_PROGRESS') || rc?.vmc_status === 'IN_PROGRESS';

    const cncSpan =
      rc?.cnc_required === false
        ? { startTime: '—', endTime: '—' }
        : this.getStageStartEnd(cncLogs, rc?.cnc_started_at, rc?.cnc_completed_at, cncRunning);
    const vmcSpan =
      rc?.vmc_required === false
        ? { startTime: '—', endTime: '—' }
        : this.getStageStartEnd(vmcLogs, rc?.vmc_started_at, rc?.vmc_completed_at, vmcRunning);

    const totalSeconds = cncSeconds + vmcSeconds + roughSeconds;

    return {
      cncSeconds,
      vmcSeconds,
      roughSeconds,
      totalSeconds,
      cncMachine,
      vmcMachine,
      cncStartTime: cncSpan.startTime,
      cncEndTime: cncSpan.endTime,
      vmcStartTime: vmcSpan.startTime,
      vmcEndTime: vmcSpan.endTime,
      cncFormatted:
        rc?.cnc_required === false
          ? 'Not Used'
          : cncSeconds > 0
          ? `${this.formatSimpleDuration(cncSeconds)}${cncRunning ? ' (Live)' : ''}`
          : cncRunning
          ? 'Running'
          : '0s',
      vmcFormatted:
        rc?.vmc_required === false
          ? 'Not Used'
          : vmcSeconds > 0
          ? `${this.formatSimpleDuration(vmcSeconds)}${vmcRunning ? ' (Live)' : ''}`
          : vmcRunning
          ? 'Running'
          : '0s',
      totalFormatted: this.formatSimpleDuration(totalSeconds),
      logs,
    };
  }

  openMachineTimeReportPdf(rc: any): void {
    this.api.openPdf(
      `pdf/machine-time-report/${rc.id}`,
      `Machine Execution Time — ${rc.route_card_no}`
    );
  }

  exportAllMachineTimePdf(): void {
    const query = new URLSearchParams();
    if (this.selectedStage) query.set('stage', this.selectedStage);
    if (this.statusFilter) query.set('status', this.statusFilter);
    if (this.search.trim()) query.set('search', this.search.trim());
    const qs = query.toString();
    this.api.openPdf(
      `pdf/machine-time-summary${qs ? `?${qs}` : ''}`,
      'All Job Cards — Machine Execution Time Report'
    );
  }

  exportSingleMachineTimeExcel(rc: any): void {
    const mt = this.getMachineTimeSummary(rc);
    const machineMap = new Map<
      string,
      {
        process: string;
        machine: string;
        runs: number;
        seconds: number;
        status: string;
        startedAt: number | null;
        endedAt: number | null;
        isRunning: boolean;
      }
    >();

    for (const op of mt.logs) {
      const process = op.stage === 'CNC_QC' ? 'CNC' : op.stage === 'VMC_QC' ? 'VMC' : op.stage === 'ROUGHING' ? 'Roughing' : op.stage;
      const machine = op.machine_name || (op.stage === 'CNC_QC' ? rc.cncMachine?.name : rc.vmcMachine?.name) || `${process} Machine`;
      const key = `${process}::${machine}`;
      const sec = this.getOpDurationSeconds(op);
      if (!machineMap.has(key)) {
        machineMap.set(key, {
          process,
          machine,
          runs: 0,
          seconds: 0,
          status: op.status || 'COMPLETED',
          startedAt: null,
          endedAt: null,
          isRunning: false,
        });
      }
      const entry = machineMap.get(key)!;
      entry.runs += 1;
      entry.seconds += sec;
      if (op.started_at) {
        const sTs = new Date(op.started_at).getTime();
        if (!Number.isNaN(sTs) && (entry.startedAt === null || sTs < entry.startedAt)) {
          entry.startedAt = sTs;
        }
      }
      if (op.status === 'IN_PROGRESS') {
        entry.status = 'IN PROGRESS';
        entry.isRunning = true;
        entry.endedAt = null;
      } else if (!entry.isRunning && op.ended_at) {
        const eTs = new Date(op.ended_at).getTime();
        if (!Number.isNaN(eTs) && (entry.endedAt === null || eTs > entry.endedAt)) {
          entry.endedAt = eTs;
        }
      }
    }

    if (!mt.logs.some((l) => l.stage === 'CNC_QC')) {
      machineMap.set('CNC::DEFAULT', {
        process: 'CNC',
        machine: mt.cncMachine,
        runs: mt.cncSeconds > 0 || rc.cnc_started_at ? 1 : 0,
        seconds: mt.cncSeconds,
        status: rc.cnc_required === false ? 'SKIPPED' : rc.cnc_status || 'PENDING',
        startedAt: rc.cnc_started_at ? new Date(rc.cnc_started_at).getTime() : null,
        endedAt: rc.cnc_completed_at ? new Date(rc.cnc_completed_at).getTime() : null,
        isRunning: rc.cnc_status === 'IN_PROGRESS',
      });
    }
    if (!mt.logs.some((l) => l.stage === 'VMC_QC')) {
      machineMap.set('VMC::DEFAULT', {
        process: 'VMC',
        machine: mt.vmcMachine,
        runs: mt.vmcSeconds > 0 || rc.vmc_started_at ? 1 : 0,
        seconds: mt.vmcSeconds,
        status: rc.vmc_required === false ? 'SKIPPED' : rc.vmc_status || 'PENDING',
        startedAt: rc.vmc_started_at ? new Date(rc.vmc_started_at).getTime() : null,
        endedAt: rc.vmc_completed_at ? new Date(rc.vmc_completed_at).getTime() : null,
        isRunning: rc.vmc_status === 'IN_PROGRESS',
      });
    }

    const summaryRows: any[] = Array.from(machineMap.values()).map((m) => ({
      'Job Card No': rc.route_card_no,
      'Customer': rc.customer?.company_name || rc.customer_name || '—',
      'Part Name': rc.part_name || '—',
      'Process': m.process,
      'Machine Used': m.machine,
      'Status': m.status,
      'Runs': m.runs,
      'Start Time': m.status === 'SKIPPED' || m.startedAt === null ? '—' : this.formatDateTime(new Date(m.startedAt)),
      'End Time':
        m.status === 'SKIPPED'
          ? '—'
          : m.isRunning
          ? 'Running Now'
          : m.endedAt !== null
          ? this.formatDateTime(new Date(m.endedAt))
          : '—',
      'Execution Time': m.status === 'SKIPPED' ? 'Not Used' : this.formatSimpleDuration(m.seconds),
      'Execution Time (Mins)': m.status === 'SKIPPED' ? 0 : Number((m.seconds / 60).toFixed(2)),
    }));

    summaryRows.push({
      'Job Card No': rc.route_card_no,
      'Customer': '',
      'Part Name': 'TOTAL MACHINE EXECUTION TIME',
      'Process': 'ALL',
      'Machine Used': '',
      'Status': '',
      'Runs': mt.logs.length,
      'Start Time': '',
      'End Time': '',
      'Execution Time': mt.totalFormatted,
      'Execution Time (Mins)': Number((mt.totalSeconds / 60).toFixed(2)),
    });

    const wb = XLSX.utils.book_new();
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    wsSummary['!cols'] = [
      { wch: 16 }, { wch: 24 }, { wch: 26 }, { wch: 10 }, { wch: 26 }, { wch: 13 }, { wch: 7 },
      { wch: 24 }, { wch: 24 }, { wch: 16 }, { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Machine Time Summary');

    if (mt.logs.length > 0) {
      const runRows = mt.logs.map((op: any) => {
        const sec = this.getOpDurationSeconds(op);
        return {
          'Job Card No': rc.route_card_no,
          'Process': op.stage === 'CNC_QC' ? 'CNC' : op.stage === 'VMC_QC' ? 'VMC' : op.stage,
          'Run #': op.run_no,
          'Rework': op.is_rework ? 'Yes' : 'No',
          'Machine Name': op.machine_name || '—',
          'Operator': op.operator_name || '—',
          'Start Time': this.formatDateTime(op.started_at),
          'End Time': op.status === 'IN_PROGRESS' ? 'Running Now' : this.formatDateTime(op.ended_at),
          'Execution Time': this.formatSimpleDuration(sec),
          'Execution Time (Mins)': Number((sec / 60).toFixed(2)),
        };
      });
      const wsRuns = XLSX.utils.json_to_sheet(runRows);
      wsRuns['!cols'] = [
        { wch: 16 }, { wch: 10 }, { wch: 8 }, { wch: 8 }, { wch: 26 }, { wch: 18 },
        { wch: 24 }, { wch: 24 }, { wch: 16 }, { wch: 20 },
      ];
      XLSX.utils.book_append_sheet(wb, wsRuns, 'Run-by-Run Log');
    }

    XLSX.writeFile(wb, `Machine-Time-${rc.route_card_no}.xlsx`);
    this.notify.success(`Exported Machine Execution Time Excel for ${rc.route_card_no}`);
  }

  exportAllMachineTimeExcel(): void {
    const cards = this.routeCards();
    if (!cards.length) {
      this.notify.warning('No Job Cards to export');
      return;
    }

    let grandCncSec = 0;
    let grandVmcSec = 0;
    let grandTotalSec = 0;

    const rows: any[] = cards.map((rc) => {
      const mt = this.getMachineTimeSummary(rc);
      grandCncSec += mt.cncSeconds;
      grandVmcSec += mt.vmcSeconds;
      grandTotalSec += mt.totalSeconds;

      const usedProcesses = [
        rc.cnc_required !== false ? 'CNC' : null,
        rc.vmc_required !== false ? 'VMC' : null,
      ]
        .filter(Boolean)
        .join(' + ');

      return {
        'Job Card No': rc.route_card_no,
        'Customer': rc.customer?.company_name || rc.customer_name || '—',
        'Part Name': rc.part_name || '—',
        'Qty': rc.quantity || 0,
        'Machines Used': usedProcesses || 'None',
        'CNC Machine': mt.cncMachine,
        'CNC Start Time': mt.cncStartTime,
        'CNC End Time': mt.cncEndTime,
        'CNC Execution Time': mt.cncFormatted,
        'CNC Mins': rc.cnc_required === false ? 0 : Number((mt.cncSeconds / 60).toFixed(2)),
        'VMC Machine': mt.vmcMachine,
        'VMC Start Time': mt.vmcStartTime,
        'VMC End Time': mt.vmcEndTime,
        'VMC Execution Time': mt.vmcFormatted,
        'VMC Mins': rc.vmc_required === false ? 0 : Number((mt.vmcSeconds / 60).toFixed(2)),
        'Total Execution Time': mt.totalFormatted,
        'Total Mins': Number((mt.totalSeconds / 60).toFixed(2)),
        'Current Stage': rc.current_stage,
        'Status': rc.status,
      };
    });

    rows.push({
      'Job Card No': 'TOTAL',
      'Customer': `${cards.length} Job Card(s)`,
      'Part Name': '',
      'Qty': '',
      'Machines Used': '',
      'CNC Machine': '',
      'CNC Start Time': '',
      'CNC End Time': '',
      'CNC Execution Time': this.formatSimpleDuration(grandCncSec),
      'CNC Mins': Number((grandCncSec / 60).toFixed(2)),
      'VMC Machine': '',
      'VMC Start Time': '',
      'VMC End Time': '',
      'VMC Execution Time': this.formatSimpleDuration(grandVmcSec),
      'VMC Mins': Number((grandVmcSec / 60).toFixed(2)),
      'Total Execution Time': this.formatSimpleDuration(grandTotalSec),
      'Total Mins': Number((grandTotalSec / 60).toFixed(2)),
      'Current Stage': '',
      'Status': '',
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 16 }, { wch: 24 }, { wch: 26 }, { wch: 8 }, { wch: 14 },
      { wch: 24 }, { wch: 24 }, { wch: 24 }, { wch: 16 }, { wch: 10 },
      { wch: 24 }, { wch: 24 }, { wch: 24 }, { wch: 16 }, { wch: 10 },
      { wch: 18 }, { wch: 11 }, { wch: 16 }, { wch: 12 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Job Card Machine Time');

    // Sheet 2: Detailed Machine-Wise Runs across all visible Job Cards
    const runRows: any[] = [];
    for (const rc of cards) {
      const logs: any[] = Array.isArray(rc.operationLogs) ? rc.operationLogs : [];
      for (const op of logs) {
        const sec = this.getOpDurationSeconds(op);
        runRows.push({
          'Job Card No': rc.route_card_no,
          'Part Name': rc.part_name || '—',
          'Process': op.stage === 'CNC_QC' ? 'CNC' : op.stage === 'VMC_QC' ? 'VMC' : op.stage,
          'Run #': op.run_no,
          'Rework': op.is_rework ? 'Yes' : 'No',
          'Machine Name': op.machine_name || '—',
          'Operator': op.operator_name || '—',
          'Start Time': this.formatDateTime(op.started_at),
          'End Time': op.status === 'IN_PROGRESS' ? 'Running Now' : this.formatDateTime(op.ended_at),
          'Execution Time': this.formatSimpleDuration(sec),
          'Execution Time (Mins)': Number((sec / 60).toFixed(2)),
        });
      }
    }
    if (runRows.length > 0) {
      const wsRuns = XLSX.utils.json_to_sheet(runRows);
      wsRuns['!cols'] = [
        { wch: 16 }, { wch: 26 }, { wch: 10 }, { wch: 8 }, { wch: 8 },
        { wch: 26 }, { wch: 18 }, { wch: 24 }, { wch: 24 }, { wch: 16 }, { wch: 20 },
      ];
      XLSX.utils.book_append_sheet(wb, wsRuns, 'Machine-Wise Runs');
    }

    XLSX.writeFile(wb, `Job-Cards-Machine-Execution-Time.xlsx`);
    this.notify.success(`Exported Machine Execution Time Excel (${cards.length} Job Cards)`);
  }
}
