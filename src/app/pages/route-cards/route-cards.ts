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
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div class="min-w-0">
          <h1 class="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">11-Stage Job Cards</h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-1">Track jobs through Customer PO, RM QC, Optional Heat Treat (In/Out), Optional Rusting (In/Out), CNC, VMC, Optional Coating (In/Out), Final QC, Marking &amp; Dispatch</p>
        </div>
        <div class="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            (click)="exportAllMachineTimeExcel()"
            class="h-9 px-3.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 hover:border-slate-300 shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            title="Export CNC & VMC machine execution time for all visible Job Cards to Excel"
          >
            <span class="material-symbols-outlined text-[16px] text-emerald-600">table_view</span>
            <span class="hidden sm:inline">Export Time (Excel)</span>
            <span class="sm:hidden">Time XLS</span>
          </button>
          <button
            type="button"
            (click)="exportAllMachineTimePdf()"
            class="h-9 px-3.5 rounded-xl bg-indigo-50/80 border border-indigo-200 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 hover:border-indigo-300 shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            title="View & download CNC & VMC machine execution time PDF summary for all visible Job Cards"
          >
            <span class="material-symbols-outlined text-[16px]">schedule</span>
            <span class="hidden sm:inline">Time Report (PDF)</span>
            <span class="sm:hidden">Time PDF</span>
          </button>
          <button
            (click)="openCreateModal()"
            class="h-9 px-4 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold hover:bg-emerald-700 shadow-sm transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span class="material-symbols-outlined text-[17px]">add</span>
            <span>New Job Card</span>
          </button>
        </div>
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
                <th class="px-4 py-3">Date</th>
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
                  <td class="px-4 py-3 whitespace-nowrap">
                    @if (getJobCardActivityDate(rc); as actDate) {
                      <div class="font-semibold text-slate-800 text-xs">{{ actDate | date: 'dd MMM yyyy' }}</div>
                      <div class="text-[11px] text-slate-400">{{ actDate | date: 'hh:mm a' }}</div>
                    } @else {
                      <span class="text-slate-400">—</span>
                    }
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
                  <td class="px-4 py-3 text-right whitespace-nowrap">
                    <div class="inline-flex flex-col items-end gap-1.5">
                      <div class="flex items-center justify-end gap-1.5">
                        <a
                          [routerLink]="['/route-cards', rc.id]"
                          class="h-7 px-3 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 shadow-2xs transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <span>Open Console</span>
                          <span class="material-symbols-outlined text-[13px]">arrow_forward</span>
                        </a>
                        <button
                          type="button"
                          (click)="api.openPdf('pdf/route-card/' + rc.id)"
                          class="h-7 px-2.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold hover:bg-slate-200 transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                          title="Open Job Card PDF"
                        >
                          <span class="material-symbols-outlined text-[13px]">picture_as_pdf</span>
                          <span>PDF</span>
                        </button>
                      </div>
                      <div class="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          (click)="openMachineTimeReportPdf(rc)"
                          class="h-7 px-2 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold hover:bg-indigo-100 transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                          title="Open Machine Execution Time Report (PDF)"
                        >
                          <span class="material-symbols-outlined text-[13px]">schedule</span>
                          <span>Time PDF</span>
                        </button>
                        <button
                          type="button"
                          (click)="exportSingleMachineTimeExcel(rc)"
                          class="h-7 px-2 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 text-[11px] font-semibold hover:bg-teal-100 transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                          title="Download Machine Execution Time Report (Excel)"
                        >
                          <span class="material-symbols-outlined text-[13px]">table_view</span>
                          <span>Time XLS</span>
                        </button>
                        @if (isAdmin()) {
                          <button
                            type="button"
                            (click)="confirmDeleteJobCard(rc)"
                            [disabled]="!!rc.invoice_id"
                            class="h-7 w-7 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 hover:text-rose-700 transition-colors cursor-pointer inline-flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
                            [title]="rc.invoice_id ? 'Cannot delete invoiced Job Card' : 'Delete Job Card'"
                          >
                            <span class="material-symbols-outlined text-[15px]">delete</span>
                          </button>
                        }
                      </div>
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
          <div class="bg-white rounded-2xl max-w-3xl w-full p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto">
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

            <!-- Multi-Pass Process Flow Builder (Same as Quotation Step 2) -->
            <div class="space-y-3 border-t pt-3">
              <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <p class="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">Click to Add Process Step (Can Be Added Multiple Times)</p>
                <div class="flex flex-wrap gap-2">
                  <button type="button" (click)="addFlowStep('CNC_QC')" class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer">
                    + Add CNC
                  </button>
                  <button type="button" (click)="addFlowStep('VMC_QC')" class="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer">
                    + Add VMC
                  </button>
                  <button type="button" (click)="addFlowStep('HEAT_TREATMENT')" class="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer">
                    + Add Heat Treat
                  </button>
                  <button type="button" (click)="addFlowStep('RUSTING')" class="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer">
                    + Add Rusting
                  </button>
                  <button type="button" (click)="addFlowStep('COATING')" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                    + Add Coating
                  </button>
                  <button type="button" (click)="addFlowStep('ROUGHING')" class="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer">
                    + Roughing
                  </button>
                  <button type="button" (click)="addFlowStep('MILLING')" class="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer">
                    + Milling
                  </button>
                  <button type="button" (click)="addFlowStep('LASER_CUTTING')" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer">
                    + Laser Cutting
                  </button>
                  <button type="button" (click)="addFlowStep('WATERJET_CUTTING')" class="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold cursor-pointer">
                    + Waterjet Cutting
                  </button>
                  <button type="button" (click)="addFlowStep('PROFILE_CUTTING')" class="px-3 py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-xs font-bold cursor-pointer">
                    + Profile Cutting
                  </button>
                  <button type="button" (click)="addFlowStep('CUSTOM')" class="px-3 py-1.5 rounded-lg bg-white border-2 border-dashed border-indigo-400 text-indigo-700 hover:bg-indigo-50 text-xs font-extrabold cursor-pointer">
                    + Custom Process
                  </button>
                </div>
              </div>

              <!-- Fixed Start Indicator -->
              <div class="flex items-center gap-2 text-[11px] font-bold text-slate-500 px-1">
                <span class="px-2 py-0.5 rounded bg-slate-200 text-slate-700">Fixed Start</span>
                <span>Quote / PO → Raw Material + R.M. QC</span>
              </div>

              <!-- Ordered Multi-Pass Process Steps -->
              <div class="space-y-2.5">
                @for (step of flowSteps(); track step.uid; let i = $index) {
                  <div class="p-3 rounded-xl border space-y-2 transition-all" [ngClass]="flowCardBorderClass(step.stage)">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="flex items-center gap-2 flex-1 min-w-[200px]">
                        <span class="w-6 h-6 rounded-full bg-slate-900 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                          {{ i + 1 }}
                        </span>
                        <span class="px-2 py-0.5 rounded-md text-[11px] font-extrabold shrink-0" [ngClass]="flowBadgeClass(step.stage)">
                          {{ processLabel(step.stage) }}
                        </span>
                        <input
                          [(ngModel)]="step.label"
                          placeholder="Operation name (e.g. CNC Roughing / Op-1)"
                          class="flex-1 min-w-[140px] px-2.5 py-1 border border-slate-300 rounded-lg bg-white text-xs font-bold text-slate-800"
                        />
                      </div>

                      <div class="flex items-center gap-1 text-[11px] shrink-0">
                        <button
                          type="button"
                          (click)="moveFlowStep(i, -1)"
                          [disabled]="i === 0"
                          class="px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 font-bold cursor-pointer"
                          title="Move Step Up"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          (click)="moveFlowStep(i, 1)"
                          [disabled]="i === flowSteps().length - 1"
                          class="px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 font-bold cursor-pointer"
                          title="Move Step Down"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          (click)="duplicateFlowStep(i)"
                          class="px-2 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold cursor-pointer"
                          title="Repeat this process again"
                        >
                          + Repeat
                        </button>
                        <button
                          type="button"
                          (click)="removeFlowStep(i)"
                          class="px-2 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold cursor-pointer"
                          title="Remove step"
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    @if (step.stage === 'HEAT_TREATMENT') {
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pl-8">
                        <select [(ngModel)]="step.sub_type" class="px-2.5 py-1.5 border rounded-lg bg-white font-semibold">
                          <option value="Quenching and Tempering">Quenching and Tempering</option>
                          <option value="Stress Relieving">Stress Relieving</option>
                          <option value="Hardening">Hardening</option>
                          <option value="Annealing">Annealing</option>
                          <option value="Carburising">Carburising</option>
                          <option value="Induction Hardening">Induction Hardening</option>
                          <option value="Nitriding">Nitriding</option>
                          <option value="Custom">Custom (Manual)</option>
                        </select>
                        <input
                          [(ngModel)]="step.department"
                          placeholder="Hardness / Depth (e.g. 28-34 HRC, 1.2mm)"
                          class="px-2.5 py-1.5 border rounded-lg bg-white"
                        />
                        <select [(ngModel)]="step.mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                          <option value="VENDOR">Mode: Outsourced (Vendor)</option>
                          <option value="IN_HOUSE">Mode: In-House</option>
                        </select>
                        @if (step.mode === 'VENDOR') {
                          <select [(ngModel)]="step.vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                            <option value="">Select HT Vendor (Optional)</option>
                            @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                          </select>
                        } @else {
                          <div class="px-2.5 py-1.5 border rounded-lg bg-amber-50 text-amber-800 font-semibold">In-House Furnace</div>
                        }
                        <div class="sm:col-span-2 mt-1 p-2.5 rounded-lg bg-white border border-amber-200 space-y-2">
                          <div class="flex flex-wrap items-center justify-between gap-1">
                            <span class="text-[10px] font-extrabold uppercase text-amber-800">Heat Treatment Sub-Processes Flow</span>
                            <div class="flex flex-wrap gap-1">
                              <button type="button" (click)="addHtSubStep(step, 'Quenching and Tempering')" class="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer">+ Quenching &amp; Tempering</button>
                              <button type="button" (click)="addHtSubStep(step, 'Stress Relieving')" class="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer">+ Stress Relieving</button>
                              <button type="button" (click)="addHtSubStep(step, 'Hardening')" class="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer">+ Hardening</button>
                              <button type="button" (click)="addHtSubStep(step, 'Annealing')" class="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer">+ Annealing</button>
                              <button type="button" (click)="addHtSubStep(step, 'Carburising')" class="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer">+ Carburising</button>
                              <button type="button" (click)="addHtSubStep(step, 'Induction Hardening')" class="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer">+ Induction</button>
                              <button type="button" (click)="addHtSubStep(step, 'Nitriding')" class="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer">+ Nitriding</button>
                              <button type="button" (click)="addHtSubStep(step, 'Custom')" class="px-1.5 py-0.5 rounded border border-dashed border-amber-400 text-amber-900 text-[10px] font-bold cursor-pointer">+ Custom</button>
                            </div>
                          </div>
                          @if (step.ht_sub_steps?.length) {
                            <div class="space-y-1.5">
                              @for (sub of step.ht_sub_steps; track sub.uid; let si = $index) {
                                <div class="flex flex-wrap items-center gap-1.5 bg-amber-50/50 p-1.5 rounded-lg border border-amber-100">
                                  <span class="text-[10px] font-extrabold text-amber-900 w-4">{{ si + 1 }}.</span>
                                  <input [(ngModel)]="sub.name" placeholder="HT Process Name" class="flex-1 min-w-[120px] px-2 py-1 border rounded bg-white text-[11px] font-bold" />
                                  <input [(ngModel)]="sub.spec" placeholder="Hardness / Depth" class="w-36 px-2 py-1 border rounded bg-white text-[11px]" />
                                  <button type="button" (click)="moveHtSubStep(step, si, -1)" [disabled]="si === 0" class="px-1.5 py-0.5 rounded border bg-white text-[10px] font-bold disabled:opacity-40 cursor-pointer">↑</button>
                                  <button type="button" (click)="moveHtSubStep(step, si, 1)" [disabled]="si === step.ht_sub_steps.length - 1" class="px-1.5 py-0.5 rounded border bg-white text-[10px] font-bold disabled:opacity-40 cursor-pointer">↓</button>
                                  <button type="button" (click)="removeHtSubStep(step, si)" class="px-1.5 py-0.5 rounded border border-rose-200 bg-rose-50 text-rose-700 text-[10px] font-bold cursor-pointer">✕</button>
                                </div>
                              }
                            </div>
                          }
                        </div>
                      </div>
                    } @else if (step.stage === 'RUSTING') {
                      <div class="grid grid-cols-3 gap-2 text-xs pl-8">
                        <select [(ngModel)]="step.sub_type" class="px-2.5 py-1.5 border rounded-lg bg-white">
                          <option value="Anti-Rust Oil Dip">Anti-Rust Oil Dip</option>
                          <option value="De-Rusting / Pickling">De-Rusting / Pickling</option>
                          <option value="Rust Preventive Treatment">Rust Preventive</option>
                          <option value="Passivation">Passivation</option>
                          <option value="Shot Blasting / Rust Removal">Shot Blasting</option>
                        </select>
                        <select [(ngModel)]="step.mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                          <option value="IN_HOUSE">In-House</option>
                          <option value="VENDOR">Outsourced (Vendor)</option>
                        </select>
                        @if (step.mode === 'VENDOR') {
                          <select [(ngModel)]="step.vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                            <option value="">Select Vendor</option>
                            @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                          </select>
                        } @else {
                          <input [(ngModel)]="step.department" placeholder="In-House Bay" class="px-2.5 py-1.5 border rounded-lg bg-white" />
                        }
                      </div>
                    } @else if (step.stage === 'COATING') {
                      <div class="grid grid-cols-3 gap-2 text-xs pl-8">
                        <select [(ngModel)]="step.sub_type" class="px-2.5 py-1.5 border rounded-lg bg-white">
                          <option value="Black Oxide">Black Oxide</option>
                          <option value="Zinc Plating">Zinc Plating</option>
                          <option value="Hard Chrome">Hard Chrome</option>
                          <option value="Nickel Plating">Nickel Plating</option>
                          <option value="Anodizing">Anodizing</option>
                          <option value="Powder Coating">Powder Coating</option>
                          <option value="Phosphating">Phosphating</option>
                        </select>
                        <select [(ngModel)]="step.mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                          <option value="VENDOR">Outsourced (Vendor)</option>
                          <option value="IN_HOUSE">In-House</option>
                        </select>
                        @if (step.mode === 'VENDOR') {
                          <select [(ngModel)]="step.vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                            <option value="">Select Vendor</option>
                            @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                          </select>
                        } @else {
                          <input [(ngModel)]="step.department" placeholder="In-House Shop" class="px-2.5 py-1.5 border rounded-lg bg-white" />
                        }
                      </div>
                    } @else if (step.stage === 'LASER_CUTTING' || step.stage === 'WATERJET_CUTTING' || step.stage === 'PROFILE_CUTTING') {
                      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs pl-8">
                        <div class="px-2.5 py-1.5 border rounded-lg bg-rose-50 text-rose-800 font-bold flex items-center">
                          Outsourced (Vendor)
                        </div>
                        <select [(ngModel)]="step.vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                          <option value="">Select Vendor (Optional)</option>
                          @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                        </select>
                        <select [(ngModel)]="step.pricing_basis" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold">
                          <option value="AREA_MM">Pricing: Area / Length (mm)</option>
                          <option value="HOURLY">Pricing: Hourly (₹/hr)</option>
                          <option value="DIRECT">Pricing: Direct ₹</option>
                        </select>
                      </div>
                    } @else if (step.stage === 'ROUGHING' || step.stage === 'MILLING' || step.stage === 'CUSTOM') {
                      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs pl-8">
                        <select [(ngModel)]="step.mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                          <option value="IN_HOUSE">Mode: In-House</option>
                          <option value="VENDOR">Mode: Outsourced (Vendor)</option>
                        </select>
                        @if (step.mode === 'VENDOR') {
                          <select [(ngModel)]="step.vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                            <option value="">Select Vendor</option>
                            @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                          </select>
                        } @else {
                          <input [(ngModel)]="step.department" placeholder="In-House Bay / Machine" class="px-2.5 py-1.5 border rounded-lg bg-white" />
                        }
                        <select [(ngModel)]="step.pricing_basis" class="px-2.5 py-1.5 border rounded-lg bg-white font-bold">
                          <option value="HOURLY">Pricing: Hourly (₹/hr)</option>
                          <option value="AREA_MM">Pricing: Area / Length (mm)</option>
                          <option value="DIRECT">Pricing: Direct ₹</option>
                        </select>
                      </div>
                    }
                  </div>
                } @empty {
                  <div class="p-6 rounded-xl border-2 border-dashed border-slate-200 text-center text-xs text-slate-500">
                    No process steps added yet. Click <strong>+ Add CNC</strong>, <strong>+ Add VMC</strong>, <strong>+ Add Heat Treat</strong>, etc. above to build your flow.
                  </div>
                }
              </div>

              <!-- Fixed End Indicator + Live Route Preview -->
              <div class="flex items-center gap-2 text-[11px] font-bold text-slate-500 px-1">
                <span class="px-2 py-0.5 rounded bg-slate-200 text-slate-700">Fixed End</span>
                <span>Final Inspection → Marking → Dispatch</span>
              </div>

              @if (flowSteps().length > 0) {
                <div class="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs space-y-1">
                  <span class="text-[10px] font-extrabold uppercase tracking-wider text-indigo-800 block">Final Process Route Preview ({{ flowSteps().length }} Steps)</span>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-bold text-[11px]">R.M. + QC</span>
                    <span class="text-slate-400 font-bold">→</span>
                    @for (st of flowSteps(); track st.uid; let i = $index) {
                      <span class="px-2 py-0.5 rounded font-bold text-[11px]" [ngClass]="flowBadgeClass(st.stage)">
                        {{ i + 1 }}. {{ st.label || processLabel(st.stage) }}
                      </span>
                      <span class="text-slate-400 font-bold">→</span>
                    }
                    <span class="px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-bold text-[11px]">Final QC &amp; Dispatch</span>
                  </div>
                </div>
              }
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
              <label class="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input type="checkbox" [(ngModel)]="sendEmailOnCreate" class="rounded border-slate-300" />
                <span>Send Order Confirmed email to customer</span>
              </label>
              <div class="flex gap-2">
                <button (click)="showCreate.set(false)" class="px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer">Cancel</button>
                <button (click)="create()" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer">
                  Create Job Card
                </button>
              </div>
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
  sendEmailOnCreate = false;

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

  flowSteps = signal<any[]>([]);
  private stepUidCounter = 0;

  processLabel(key: string): string {
    return this.stages.find((stage) => stage.key === key)?.shortLabel || this.stageDefaultName(key);
  }

  private stageDefaultName(stage: string): string {
    switch (stage) {
      case 'HEAT_TREATMENT':
        return 'Heat Treatment';
      case 'RUSTING':
        return 'Rusting';
      case 'CNC_QC':
        return 'CNC';
      case 'VMC_QC':
        return 'VMC';
      case 'COATING':
        return 'Coating';
      case 'ROUGHING':
        return 'Roughing';
      case 'MILLING':
        return 'Milling';
      case 'LASER_CUTTING':
        return 'Laser Cutting';
      case 'WATERJET_CUTTING':
        return 'Waterjet Cutting';
      case 'PROFILE_CUTTING':
        return 'Profile Cutting';
      case 'CUSTOM':
        return 'Custom Process';
      default:
        return stage;
    }
  }

  private nextStepUid(stage: string): string {
    this.stepUidCounter += 1;
    return `step_${Date.now()}_${this.stepUidCounter}_${stage.toLowerCase()}`;
  }

  flowBadgeClass(key: string): string {
    switch (key) {
      case 'HEAT_TREATMENT':
        return 'bg-amber-100 text-amber-800';
      case 'RUSTING':
        return 'bg-orange-100 text-orange-800';
      case 'CNC_QC':
        return 'bg-indigo-100 text-indigo-800';
      case 'VMC_QC':
        return 'bg-violet-100 text-violet-800';
      case 'COATING':
        return 'bg-emerald-100 text-emerald-800';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  }

  flowCardBorderClass(stage: string): string {
    switch (stage) {
      case 'CNC_QC':
        return 'border-indigo-200 bg-indigo-50/40';
      case 'VMC_QC':
        return 'border-violet-200 bg-violet-50/40';
      case 'HEAT_TREATMENT':
        return 'border-amber-200 bg-amber-50/40';
      case 'RUSTING':
        return 'border-orange-200 bg-orange-50/40';
      case 'COATING':
        return 'border-emerald-200 bg-emerald-50/40';
      default:
        return 'border-slate-200 bg-slate-50/40';
    }
  }

  addFlowStep(stage: string): void {
    const existing = this.flowSteps();
    const count = existing.filter((s) => s.stage === stage).length;
    const compulsoryVendor = ['LASER_CUTTING', 'WATERJET_CUTTING', 'PROFILE_CUTTING'].includes(stage);
    const newStep = {
      step_no: existing.length + 1,
      uid: this.nextStepUid(stage),
      stage,
      label: `${this.stageDefaultName(stage)} #${count + 1}`,
      mode: compulsoryVendor || stage === 'COATING' ? 'VENDOR' : 'IN_HOUSE',
      sub_type:
        stage === 'HEAT_TREATMENT'
          ? 'Quenching and Tempering'
          : stage === 'RUSTING'
            ? 'Anti-Rust Oil Dip'
            : stage === 'COATING'
              ? 'Black Oxide'
              : null,
      pricing_basis: compulsoryVendor ? 'AREA_MM' : stage === 'ROUGHING' || stage === 'MILLING' || stage === 'CUSTOM' ? 'HOURLY' : 'DIRECT',
      vendor_id: '',
      department: '',
    };
    this.flowSteps.set([...existing, newStep]);
  }

  duplicateFlowStep(index: number): void {
    const existing = [...this.flowSteps()];
    const src = existing[index];
    if (!src) return;
    const count = existing.filter((s) => s.stage === src.stage).length;
    const clone = {
      ...src,
      uid: this.nextStepUid(src.stage),
      label: `${this.stageDefaultName(src.stage)} #${count + 1}`,
    };
    existing.splice(index + 1, 0, clone);
    this.flowSteps.set(existing.map((s, idx) => ({ ...s, step_no: idx + 1 })));
  }

  removeFlowStep(index: number): void {
    const existing = [...this.flowSteps()];
    existing.splice(index, 1);
    this.flowSteps.set(existing.map((s, idx) => ({ ...s, step_no: idx + 1 })));
  }

  moveFlowStep(index: number, delta: number): void {
    const next = index + delta;
    const list = [...this.flowSteps()];
    if (next < 0 || next >= list.length) return;
    const [item] = list.splice(index, 1);
    list.splice(next, 0, item);
    this.flowSteps.set(list.map((s, idx) => ({ ...s, step_no: idx + 1 })));
  }

  addHtSubStep(step: any, name: string): void {
    if (!Array.isArray(step.ht_sub_steps)) step.ht_sub_steps = [];
    step.ht_sub_steps.push({
      uid: `htsub_${Date.now()}_${++this.stepUidCounter}`,
      name: name === 'Custom' ? '' : name,
      spec: '',
    });
  }

  moveHtSubStep(step: any, index: number, delta: number): void {
    if (!Array.isArray(step.ht_sub_steps)) return;
    const next = index + delta;
    if (next < 0 || next >= step.ht_sub_steps.length) return;
    const [item] = step.ht_sub_steps.splice(index, 1);
    step.ht_sub_steps.splice(next, 0, item);
  }

  removeHtSubStep(step: any, index: number): void {
    if (!Array.isArray(step.ht_sub_steps)) return;
    step.ht_sub_steps.splice(index, 1);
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
    this.flowSteps.set([
      {
        step_no: 1,
        uid: this.nextStepUid('CNC_QC'),
        stage: 'CNC_QC',
        label: 'CNC #1',
        mode: 'IN_HOUSE',
        sub_type: null,
        pricing_basis: 'DIRECT',
        vendor_id: '',
        department: '',
      },
      {
        step_no: 2,
        uid: this.nextStepUid('VMC_QC'),
        stage: 'VMC_QC',
        label: 'VMC #1',
        mode: 'IN_HOUSE',
        sub_type: null,
        pricing_basis: 'DIRECT',
        vendor_id: '',
        department: '',
      },
    ]);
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
    const steps = this.flowSteps();
    if (steps.length === 0) {
      this.notify.error('Please add at least one process step');
      return;
    }
    const cncRequired = steps.some((s) => s.stage === 'CNC_QC');
    const vmcRequired = steps.some((s) => s.stage === 'VMC_QC');
    if (!cncRequired && !vmcRequired) {
      this.notify.error('At least one of CNC or VMC is required');
      return;
    }

    const htStep = steps.find((s) => s.stage === 'HEAT_TREATMENT');
    const rustStep = steps.find((s) => s.stage === 'RUSTING');
    const coatStep = steps.find((s) => s.stage === 'COATING');
    const seq: string[] = [];
    for (const st of steps) {
      if (PROCESS_STAGE_KEYS.includes(st.stage) && !seq.includes(st.stage)) {
        seq.push(st.stage);
      }
    }
    for (const k of PROCESS_STAGE_KEYS) {
      if (!seq.includes(k)) seq.push(k);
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

          const payload: any = {
            ...this.form,
            cnc_required: cncRequired,
            vmc_required: vmcRequired,
            heat_treatment_required: Boolean(htStep),
            heat_treatment_mode: htStep?.mode || 'IN_HOUSE',
            heat_treatment_vendor_id: htStep?.vendor_id || '',
            heat_treatment_department: htStep?.department || '',
            rusting_required: Boolean(rustStep),
            rusting_type: rustStep?.sub_type || 'Anti-Rust Oil Dip',
            rusting_mode: rustStep?.mode || 'IN_HOUSE',
            rusting_vendor_id: rustStep?.vendor_id || '',
            rusting_department: rustStep?.department || '',
            coating_required: Boolean(coatStep),
            coating_type: coatStep?.sub_type || 'Black Oxide',
            coating_mode: coatStep?.mode || 'VENDOR',
            coating_vendor_id: coatStep?.vendor_id || '',
            coating_department: coatStep?.department || '',
            process_sequence: seq,
            process_flow: { steps },
          };
          if (!payload.customer_id) delete payload.customer_id;
          if (!payload.heat_treatment_vendor_id) delete payload.heat_treatment_vendor_id;
          if (!payload.rusting_vendor_id) delete payload.rusting_vendor_id;
          if (!payload.coating_vendor_id) delete payload.coating_vendor_id;
          payload.send_customer_email = !!this.sendEmailOnCreate;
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

  getJobCardActivityDate(rc: any): Date | null {
    const candidates: any[] = [
      rc?.updatedAt,
      rc?.updated_at,
      rc?.completed_at,
      rc?.dispatched_at,
      rc?.dispatch_assigned_at,
      rc?.marking_completed_at,
      rc?.final_signoff_at,
      rc?.coating_received_at,
      rc?.coating_sent_at,
      rc?.vmc_completed_at,
      rc?.vmc_started_at,
      rc?.cnc_completed_at,
      rc?.cnc_started_at,
      rc?.roughing_completed_at,
      rc?.roughing_started_at,
      rc?.rusting_received_at,
      rc?.rusting_sent_at,
      rc?.heat_treatment_returned_at,
      rc?.heat_treatment_sent_at,
      rc?.rm_issued_at,
      rc?.createdAt,
      rc?.created_at,
    ];
    if (Array.isArray(rc?.operationLogs)) {
      for (const op of rc.operationLogs) {
        candidates.push(op?.ended_at, op?.started_at, op?.updatedAt, op?.createdAt);
      }
    }
    let latestTs = 0;
    for (const val of candidates) {
      if (!val) continue;
      const t = new Date(val).getTime();
      if (!Number.isNaN(t) && t > latestTs) latestTs = t;
    }
    return latestTs > 0 ? new Date(latestTs) : null;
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
