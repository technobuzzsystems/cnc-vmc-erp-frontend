import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';
import { PROCESS_STAGE_KEYS, ROUTE_CARD_STAGES } from '../../core/constants/role.constants';

@Component({
  selector: 'app-inquiries',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Stage 1: Quotations &amp; Cost Estimation</h1>
          <p class="text-sm text-slate-500 mt-1">Step 1: Create Quote → Step 2: Select Job Card Process Flow → Step 3: Cost Sheet (Selected Processes Only)</p>
        </div>
        <button (click)="openCreateModal()" class="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 shadow-sm cursor-pointer">
          + New Quotation
        </button>
      </div>

      <!-- Filter Bar -->
      <div class="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <input [(ngModel)]="search" (ngModelChange)="loadInquiries()" placeholder="Search quote code, part, customer..." class="flex-1 min-w-[220px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm" />
        <select [(ngModel)]="statusFilter" (ngModelChange)="loadInquiries()" class="px-3.5 py-2 border border-slate-200 rounded-xl text-sm">
          <option value="">All Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Estimated">Estimated</option>
          <option value="Quoted">Quoted</option>
          <option value="Revised">Revised</option>
          <option value="Approved">Approved</option>
          <option value="Converted">Converted</option>
        </select>
      </div>

      <!-- Table -->
      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3">Quote No</th>
                <th class="px-4 py-3">Customer</th>
                <th class="px-4 py-3">Part / Material</th>
                <th class="px-4 py-3">Process Flow</th>
                <th class="px-4 py-3">Qty</th>
                <th class="px-4 py-3">Quoted Price</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (inq of inquiries(); track inq.id) {
                <tr class="hover:bg-slate-50/70">
                  <td class="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">
                    {{ inq.inquiry_code }}
                    <span class="text-[11px] font-medium text-slate-400">Rev {{ inq.revision_no || 1 }}</span>
                  </td>
                  <td class="px-4 py-3">
                    <div class="font-semibold text-slate-800">{{ inq.company_name || inq.customer_name || '—' }}</div>
                    <div class="text-xs text-slate-500">{{ inq.mobile || inq.email || '' }}</div>
                  </td>
                  <td class="px-4 py-3">
                    <div class="font-semibold text-slate-800">{{ inq.part_name || '—' }}</div>
                    <div class="text-xs text-slate-500">{{ inq.part_number || '' }} {{ inq.material_grade ? '• ' + inq.material_grade : '' }}</div>
                  </td>
                  <td class="px-4 py-3">
                    @if (inq.process_flow; as pf) {
                      <div class="flex flex-wrap gap-1 text-[10px] font-bold max-w-[200px]">
                        @for (key of orderedSelectedFlowKeys(pf); track key) {
                          <span class="px-1.5 py-0.5 rounded" [ngClass]="flowBadgeClass(key)">
                            {{ processLabel(key) }}
                          </span>
                        }
                      </div>
                    } @else if (inq.status === 'Converted') {
                      <span class="text-xs text-slate-400">—</span>
                    } @else {
                      <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
                        Flow Not Set
                      </span>
                    }
                  </td>
                  <td class="px-4 py-3 font-semibold">{{ inq.quantity }}</td>
                  <td class="px-4 py-3 font-bold text-emerald-700 whitespace-nowrap">
                    {{ inq.latest_estimation ? ('₹' + (inq.latest_estimation.quoted_price | number: '1.0-2')) : 'Not Estimated' }}
                  </td>
                  <td class="px-4 py-3">
                    <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">{{ inq.status }}</span>
                  </td>
                  <td class="px-4 py-3 text-right">
                    <div class="flex items-center justify-end gap-1.5 flex-wrap">
                      @if (inq.status !== 'Converted') {
                        <button
                          (click)="openFlowModal(inq)"
                          [ngClass]="inq.process_flow ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-amber-500 text-white hover:bg-amber-600'"
                          class="px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          {{ inq.process_flow ? 'Flow ✓' : 'Select Flow' }}
                        </button>
                      }
                      <button (click)="openEstimateModal(inq)" class="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 cursor-pointer whitespace-nowrap">
                        Cost Sheet
                      </button>
                      <button (click)="openPdf(inq.id)" class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 cursor-pointer">
                        PDF
                      </button>
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="8" class="px-4 py-10 text-center text-slate-400">No quotations found.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Step 1: Create Quotation Modal -->
      @if (showCreateModal()) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div>
              <span class="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">Step 1 of 3</span>
              <h2 class="text-lg font-bold text-slate-900">New Quotation / Inquiry</h2>
            </div>
            <div class="grid grid-cols-2 gap-3 text-sm">
              <div class="col-span-2">
                <label class="block text-xs font-bold text-slate-600 mb-1">Existing Customer (Optional)</label>
                <select [(ngModel)]="createForm.customer_id" class="w-full px-3 py-2 border rounded-xl">
                  <option value="">— Walk-in / New Lead —</option>
                  @for (c of customers(); track c.id) {
                    <option [value]="c.id">{{ c.company_name }} ({{ c.mobile }})</option>
                  }
                </select>
              </div>
              @if (!createForm.customer_id) {
                <input [(ngModel)]="createForm.company_name" placeholder="Company Name *" class="px-3 py-2 border rounded-xl" />
                <input [(ngModel)]="createForm.mobile" placeholder="Mobile *" class="px-3 py-2 border rounded-xl" />
                <input [(ngModel)]="createForm.email" placeholder="Email" class="col-span-2 px-3 py-2 border rounded-xl" />
              }
              <input [(ngModel)]="createForm.part_name" placeholder="Part Name *" class="px-3 py-2 border rounded-xl" />
              <input [(ngModel)]="createForm.part_number" placeholder="Part Number" class="px-3 py-2 border rounded-xl" />
              <input [(ngModel)]="createForm.material_grade" placeholder="Material Grade (e.g. EN24)" class="px-3 py-2 border rounded-xl" />
              <input type="number" [(ngModel)]="createForm.quantity" placeholder="Quantity" class="px-3 py-2 border rounded-xl" />
              <textarea [(ngModel)]="createForm.notes" rows="2" placeholder="Notes / Specifications" class="col-span-2 px-3 py-2 border rounded-xl"></textarea>
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button (click)="showCreateModal.set(false)" class="px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer">Cancel</button>
              <button (click)="saveInquiry()" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer">Create Quote → Select Flow</button>
            </div>
          </div>
        </div>
      }

      <!-- Step 2: Select Job Card Process Flow Modal -->
      @if (flowTarget(); as target) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div>
              <span class="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">Step 2 of 3 • Process Flow Setup</span>
              <h2 class="text-lg font-bold text-slate-900">Select Job Card Process Flow — {{ target.inquiry_code }}</h2>
              <p class="text-xs text-slate-500 mt-0.5">
                Select which processes are required for <strong>{{ target.part_name || target.inquiry_code }}</strong>. Your Cost Sheet will show only the selected processes.
              </p>
            </div>

            <div class="space-y-3 border-t pt-3">
              <p class="text-xs font-bold uppercase text-slate-500">Optional Processes (Check only if required for this job)</p>

              <!-- 1. Heat Treatment -->
              <div class="p-3 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="flowForm.heat_treatment_required" />
                  Heat Treatment Required?
                </label>
                @if (flowForm.heat_treatment_required) {
                  <div class="grid grid-cols-2 gap-2 text-xs">
                    <select [(ngModel)]="flowForm.heat_treatment_mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="IN_HOUSE">Mode: In-House</option>
                      <option value="VENDOR">Mode: Outsourced (Vendor)</option>
                    </select>
                    @if (flowForm.heat_treatment_mode === 'VENDOR') {
                      <select [(ngModel)]="flowForm.heat_treatment_vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                        <option value="">Select HT Vendor</option>
                        @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                      </select>
                    } @else {
                      <input [(ngModel)]="flowForm.heat_treatment_department" placeholder="In-House Furnace / Dept" class="px-2.5 py-1.5 border rounded-lg bg-white" />
                    }
                  </div>
                }
              </div>

              <!-- 2. Rusting -->
              <div class="p-3 rounded-xl border border-orange-200 bg-orange-50/40 space-y-2">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="flowForm.rusting_required" />
                  Rusting Required?
                </label>
                @if (flowForm.rusting_required) {
                  <div class="grid grid-cols-3 gap-2 text-xs">
                    <select [(ngModel)]="flowForm.rusting_type" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="Anti-Rust Oil Dip">Anti-Rust Oil Dip</option>
                      <option value="De-Rusting / Pickling">De-Rusting / Pickling</option>
                      <option value="Rust Preventive Treatment">Rust Preventive</option>
                      <option value="Passivation">Passivation</option>
                      <option value="Shot Blasting / Rust Removal">Shot Blasting</option>
                    </select>
                    <select [(ngModel)]="flowForm.rusting_mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="IN_HOUSE">In-House</option>
                      <option value="VENDOR">Outsourced (Vendor)</option>
                    </select>
                    @if (flowForm.rusting_mode === 'VENDOR') {
                      <select [(ngModel)]="flowForm.rusting_vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                        <option value="">Select Vendor</option>
                        @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                      </select>
                    } @else {
                      <input [(ngModel)]="flowForm.rusting_department" placeholder="In-House Bay" class="px-2.5 py-1.5 border rounded-lg bg-white" />
                    }
                  </div>
                }
              </div>

              <!-- 3. CNC -->
              <div class="p-3 rounded-xl border border-indigo-200 bg-indigo-50/40">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="flowForm.cnc_required" />
                  CNC Required?
                </label>
              </div>

              <!-- 4. VMC -->
              <div class="p-3 rounded-xl border border-violet-200 bg-violet-50/40">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="flowForm.vmc_required" />
                  VMC Required?
                </label>
              </div>

              <!-- 5. Coating -->
              <div class="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="flowForm.coating_required" />
                  Coating Required?
                </label>
                @if (flowForm.coating_required) {
                  <div class="grid grid-cols-3 gap-2 text-xs">
                    <select [(ngModel)]="flowForm.coating_type" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="Black Oxide">Black Oxide</option>
                      <option value="Zinc Plating">Zinc Plating</option>
                      <option value="Hard Chrome">Hard Chrome</option>
                      <option value="Nickel Plating">Nickel Plating</option>
                      <option value="Anodizing">Anodizing</option>
                      <option value="Powder Coating">Powder Coating</option>
                      <option value="Phosphating">Phosphating</option>
                    </select>
                    <select [(ngModel)]="flowForm.coating_mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="VENDOR">Outsourced (Vendor)</option>
                      <option value="IN_HOUSE">In-House</option>
                    </select>
                    @if (flowForm.coating_mode === 'VENDOR') {
                      <select [(ngModel)]="flowForm.coating_vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                        <option value="">Select Vendor</option>
                        @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                      </select>
                    } @else {
                      <input [(ngModel)]="flowForm.coating_department" placeholder="In-House Shop" class="px-2.5 py-1.5 border rounded-lg bg-white" />
                    }
                  </div>
                }
              </div>
            </div>

            <!-- Process Order -->
            <div class="space-y-2 border-t pt-3">
              <p class="text-xs font-bold uppercase text-slate-500">Process Order</p>
              <p class="text-[11px] text-slate-500">Quote, raw material, final inspection, marking, and dispatch stay fixed. Selected steps run after raw material in the order below.</p>
              @for (key of flowForm.process_sequence; track key; let i = $index) {
                <div
                  class="flex items-center justify-between px-3 py-1.5 rounded-lg border text-xs"
                  [ngClass]="isFlowKeySelected(flowForm, key) ? 'border-slate-200 bg-slate-50' : 'border-dashed border-slate-200 bg-slate-50/40 opacity-55'"
                >
                  <span class="font-semibold text-slate-700">
                    {{ i + 1 }}. {{ processLabel(key) }}
                    @if (!isFlowKeySelected(flowForm, key)) {
                      <span class="ml-1 text-[10px] font-bold text-slate-400">(Skipped)</span>
                    }
                  </span>
                  <span class="flex gap-1">
                    <button type="button" (click)="moveFlowProcess(i, -1)" [disabled]="i === 0" class="px-2 py-0.5 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer">Up</button>
                    <button type="button" (click)="moveFlowProcess(i, 1)" [disabled]="i === flowForm.process_sequence.length - 1" class="px-2 py-0.5 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer">Down</button>
                  </span>
                </div>
              }
            </div>

            <div class="flex flex-wrap justify-end gap-2 pt-2 border-t">
              <button (click)="flowTarget.set(null)" class="px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer">Cancel</button>
              <button (click)="saveFlow(false)" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-bold cursor-pointer">Save Flow</button>
              <button (click)="saveFlow(true)" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer">Save Flow &amp; Open Cost Sheet →</button>
            </div>
          </div>
        </div>
      }

      <!-- Step 3: CNC/VMC Cost Estimation Modal (Shows ONLY Selected Process Fields!) -->
      @if (estimateTarget(); as target) {
        @let flow = target.process_flow;
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span class="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">Step 3 of 3 • Dynamic Cost Sheet</span>
                <h2 class="text-lg font-bold text-slate-900">CNC &amp; VMC Cost Sheet — {{ target.inquiry_code }}</h2>
              </div>
              @if (target.status !== 'Converted') {
                <button
                  type="button"
                  (click)="editFlowFromCostSheet(target)"
                  class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Edit Process Flow
                </button>
              }
            </div>

            <!-- Selected Process Flow Summary Strip -->
            @if (flow) {
              <div class="px-3.5 py-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-wrap items-center gap-1.5 text-xs">
                <span class="font-bold text-indigo-900 mr-1">Selected Flow:</span>
                @for (key of orderedSelectedFlowKeys(flow); track key; let last = $last) {
                  <span class="px-2 py-0.5 rounded-md font-bold" [ngClass]="flowBadgeClass(key)">{{ processLabel(key) }}</span>
                  @if (!last) {
                    <span class="text-slate-400 font-bold">→</span>
                  }
                }
              </div>
            }

            <p class="text-xs text-slate-500">Showing only the processes selected in your saved Job Card Process Flow.</p>

            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <!-- Core Always-Visible Fields -->
              <div><label class="text-xs font-bold text-slate-500">Quantity</label><input type="number" [(ngModel)]="estForm.quantity" class="w-full px-3 py-2 border rounded-xl mt-1" /></div>
              <div><label class="text-xs font-bold text-slate-500">RM Weight (kg)</label><input type="number" [(ngModel)]="estForm.rm_weight_kg" class="w-full px-3 py-2 border rounded-xl mt-1" /></div>
              <div><label class="text-xs font-bold text-slate-500">RM Rate (₹/kg)</label><input type="number" [(ngModel)]="estForm.rm_rate_per_kg" class="w-full px-3 py-2 border rounded-xl mt-1" /></div>

              <!-- Selected Optional Processes Only -->
              @if (flow?.heat_treatment_required) {
                <div><label class="text-xs font-bold text-amber-700">Heat Treat (₹)</label><input type="number" [(ngModel)]="estForm.heat_treatment_cost" class="w-full px-3 py-2 border border-amber-300 rounded-xl mt-1" /></div>
              }
              @if (flow?.rusting_required) {
                <div><label class="text-xs font-bold text-orange-700">Rusting (₹)</label><input type="number" [(ngModel)]="estForm.rusting_cost" class="w-full px-3 py-2 border border-orange-300 rounded-xl mt-1" /></div>
              }
              @if (flow?.coating_required) {
                <div><label class="text-xs font-bold text-emerald-700">Coating (₹)</label><input type="number" [(ngModel)]="estForm.coating_cost" class="w-full px-3 py-2 border border-emerald-300 rounded-xl mt-1" /></div>
              }
              @if (flow?.cnc_required !== false) {
                <div><label class="text-xs font-bold text-indigo-700">CNC Hrs</label><input type="number" [(ngModel)]="estForm.cnc_hours" class="w-full px-3 py-2 border border-indigo-200 rounded-xl mt-1" /></div>
                <div><label class="text-xs font-bold text-indigo-700">CNC ₹/hr</label><input type="number" [(ngModel)]="estForm.cnc_rate" class="w-full px-3 py-2 border border-indigo-200 rounded-xl mt-1" /></div>
              }
              @if (flow?.vmc_required !== false) {
                <div><label class="text-xs font-bold text-violet-700">VMC Hrs</label><input type="number" [(ngModel)]="estForm.vmc_hours" class="w-full px-3 py-2 border border-violet-200 rounded-xl mt-1" /></div>
                <div><label class="text-xs font-bold text-violet-700">VMC ₹/hr</label><input type="number" [(ngModel)]="estForm.vmc_rate" class="w-full px-3 py-2 border border-violet-200 rounded-xl mt-1" /></div>
              }

              <!-- Core Finishing & Margin Fields -->
              <div><label class="text-xs font-bold text-slate-500">Marking Cost (₹)</label><input type="number" [(ngModel)]="estForm.marking_cost" class="w-full px-3 py-2 border rounded-xl mt-1" /></div>
              <div><label class="text-xs font-bold text-slate-500">Profit Margin (%)</label><input type="number" [(ngModel)]="estForm.profit_margin_pct" class="w-full px-3 py-2 border rounded-xl mt-1" /></div>
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button (click)="estimateTarget.set(null)" class="px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer">Cancel</button>
              <button (click)="saveEstimation()" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer">Calculate &amp; Save</button>
            </div>
          </div>
        </div>
      }

      <!-- 1-Click Convert to Customer PO & Job Card Modal -->
      @if (convertTarget(); as target) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h2 class="text-lg font-bold text-slate-900">Convert Quote {{ target.inquiry_code }} → Job Card</h2>

            <!-- Live Raw Material Stock Availability Check -->
            @if (target.material_grade) {
              @if (checkingConvertStock()) {
                <div class="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-600">
                  Checking Raw Material stock for <strong>{{ target.material_grade }}</strong>...
                </div>
              } @else if (convertStockCheck(); as sc) {
                @if (sc.available) {
                  <div class="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between gap-2">
                    <span>
                      <strong>✓ Material In Stock:</strong> {{ target.material_grade }} — Available
                      <strong>{{ sc.total_available }} {{ sc.unit }}</strong>
                    </span>
                    <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">READY</span>
                  </div>
                } @else {
                  <div class="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong>⚠ Stock Not Available:</strong> Material <strong>{{ target.material_grade }}</strong> has
                      <strong>{{ sc.total_available || 0 }}</strong> in stock. Add stock first to proceed.
                    </span>
                    <button
                      type="button"
                      (click)="openStockPopup()"
                      class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] cursor-pointer shrink-0"
                    >
                      + Add Stock
                    </button>
                  </div>
                }
              }
            }

            <div class="grid grid-cols-2 gap-3 text-sm">
              <input [(ngModel)]="convertForm.customer_po_no" placeholder="Customer PO Number *" class="px-3 py-2 border rounded-xl" />
              <input type="date" [(ngModel)]="convertForm.due_date" class="px-3 py-2 border rounded-xl" />
              <select [(ngModel)]="convertForm.priority" class="col-span-2 px-3 py-2 border rounded-xl">
                <option value="Normal">Priority: Normal</option>
                <option value="High">Priority: High</option>
                <option value="Urgent">Priority: Urgent</option>
              </select>
            </div>

            <!-- Optional Process Configuration -->
            <div class="space-y-3 border-t pt-3">
              <p class="text-xs font-bold uppercase text-slate-500">Optional Processes (Check only if required for this job)</p>

              <!-- 1. Heat Treatment -->
              <div class="p-3 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="convertForm.heat_treatment_required" />
                  Heat Treatment Required?
                </label>
                @if (convertForm.heat_treatment_required) {
                  <div class="grid grid-cols-2 gap-2 text-xs">
                    <select [(ngModel)]="convertForm.heat_treatment_mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="IN_HOUSE">Mode: In-House</option>
                      <option value="VENDOR">Mode: Outsourced (Vendor)</option>
                    </select>
                    @if (convertForm.heat_treatment_mode === 'VENDOR') {
                      <select [(ngModel)]="convertForm.heat_treatment_vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                        <option value="">Select HT Vendor</option>
                        @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                      </select>
                    } @else {
                      <input [(ngModel)]="convertForm.heat_treatment_department" placeholder="In-House Furnace / Dept" class="px-2.5 py-1.5 border rounded-lg bg-white" />
                    }
                  </div>
                }
              </div>

              <!-- 2. Rusting -->
              <div class="p-3 rounded-xl border border-orange-200 bg-orange-50/40 space-y-2">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="convertForm.rusting_required" />
                  Rusting Required?
                </label>
                @if (convertForm.rusting_required) {
                  <div class="grid grid-cols-3 gap-2 text-xs">
                    <select [(ngModel)]="convertForm.rusting_type" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="Anti-Rust Oil Dip">Anti-Rust Oil Dip</option>
                      <option value="De-Rusting / Pickling">De-Rusting / Pickling</option>
                      <option value="Rust Preventive Treatment">Rust Preventive</option>
                      <option value="Passivation">Passivation</option>
                      <option value="Shot Blasting / Rust Removal">Shot Blasting</option>
                    </select>
                    <select [(ngModel)]="convertForm.rusting_mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="IN_HOUSE">In-House</option>
                      <option value="VENDOR">Outsourced (Vendor)</option>
                    </select>
                    @if (convertForm.rusting_mode === 'VENDOR') {
                      <select [(ngModel)]="convertForm.rusting_vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                        <option value="">Select Vendor</option>
                        @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                      </select>
                    } @else {
                      <input [(ngModel)]="convertForm.rusting_department" placeholder="In-House Bay" class="px-2.5 py-1.5 border rounded-lg bg-white" />
                    }
                  </div>
                }
              </div>

              <div class="p-3 rounded-xl border border-indigo-200 bg-indigo-50/40">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="convertForm.cnc_required" />
                  CNC Required?
                </label>
              </div>
              <div class="p-3 rounded-xl border border-violet-200 bg-violet-50/40">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="convertForm.vmc_required" />
                  VMC Required?
                </label>
              </div>

              <!-- 3. Coating -->
              <div class="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                <label class="flex items-center gap-2 font-bold text-sm text-slate-800 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="convertForm.coating_required" />
                  Coating Required?
                </label>
                @if (convertForm.coating_required) {
                  <div class="grid grid-cols-3 gap-2 text-xs">
                    <select [(ngModel)]="convertForm.coating_type" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="Black Oxide">Black Oxide</option>
                      <option value="Zinc Plating">Zinc Plating</option>
                      <option value="Hard Chrome">Hard Chrome</option>
                      <option value="Nickel Plating">Nickel Plating</option>
                      <option value="Anodizing">Anodizing</option>
                      <option value="Powder Coating">Powder Coating</option>
                      <option value="Phosphating">Phosphating</option>
                    </select>
                    <select [(ngModel)]="convertForm.coating_mode" class="px-2.5 py-1.5 border rounded-lg bg-white">
                      <option value="VENDOR">Outsourced (Vendor)</option>
                      <option value="IN_HOUSE">In-House</option>
                    </select>
                    @if (convertForm.coating_mode === 'VENDOR') {
                      <select [(ngModel)]="convertForm.coating_vendor_id" class="px-2.5 py-1.5 border rounded-lg bg-white">
                        <option value="">Select Vendor</option>
                        @for (v of vendors(); track v.id) { <option [value]="v.id">{{ v.vendor_name }}</option> }
                      </select>
                    } @else {
                      <input [(ngModel)]="convertForm.coating_department" placeholder="In-House Shop" class="px-2.5 py-1.5 border rounded-lg bg-white" />
                    }
                  </div>
                }
              </div>
            </div>

            <div class="space-y-2 border-t pt-3">
              <p class="text-xs font-bold uppercase text-slate-500">Process order</p>
              <p class="text-[11px] text-slate-500">Quote, raw material, final inspection, marking, and dispatch stay fixed. These steps run after raw material, in the order below.</p>
              @for (key of convertForm.process_sequence; track key; let i = $index) {
                <div class="flex items-center justify-between px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                  <span class="font-semibold text-slate-700">{{ i + 1 }}. {{ processLabel(key) }}</span>
                  <span class="flex gap-1">
                    <button type="button" (click)="moveProcess(i, -1)" [disabled]="i === 0" class="px-2 py-0.5 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer">Up</button>
                    <button type="button" (click)="moveProcess(i, 1)" [disabled]="i === convertForm.process_sequence.length - 1" class="px-2 py-0.5 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer">Down</button>
                  </span>
                </div>
              }
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button (click)="convertTarget.set(null)" class="px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer">Cancel</button>
              <button (click)="confirmConvert()" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer">Generate Job Card</button>
            </div>
          </div>
        </div>
      }

      <!-- Centered System Popup: Raw Material Stock Not Available -->
      @if (showStockPopup()) {
        <div class="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-rose-200">
            <div class="flex items-start gap-3.5">
              <div class="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-[26px]">warning</span>
              </div>
              <div class="space-y-1">
                <h3 class="text-lg font-extrabold text-slate-900">Raw Material Stock Not Available!</h3>
                <p class="text-sm text-slate-600 leading-relaxed">
                  {{
                    stockPopupMessage() ||
                      'Selected material "' +
                        (convertTarget()?.material_grade || '') +
                        '" is not available in Raw Material Stock (Available: ' +
                        (convertStockCheck()?.total_available || 0) +
                        '). Please add Raw Material Stock first, then proceed.'
                  }}
                </p>
              </div>
            </div>

            @if (!showQuickAddStock()) {
              <div class="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  (click)="showStockPopup.set(false)"
                  class="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Close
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
                    ✓ Save Stock &amp; Return to Quote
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
export class InquiriesComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotificationService);
  private readonly dialogs = inject(DialogService);
  private readonly router = inject(Router);

  inquiries = signal<any[]>([]);
  customers = signal<any[]>([]);
  vendors = signal<any[]>([]);
  search = '';
  statusFilter = '';

  showCreateModal = signal(false);
  flowTarget = signal<any>(null);
  estimateTarget = signal<any>(null);
  convertTarget = signal<any>(null);

  checkingConvertStock = signal(false);
  convertStockCheck = signal<any>(null);
  showStockPopup = signal(false);
  showQuickAddStock = signal(false);
  stockPopupMessage = signal('');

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

  createForm: any = { customer_id: '', company_name: '', mobile: '', email: '', part_name: '', part_number: '', material_grade: '', quantity: 10, notes: '' };
  flowForm: any = this.defaultFlowForm();
  estForm: any = { quantity: 10, rm_weight_kg: 20, rm_rate_per_kg: 145, heat_treatment_cost: 0, rusting_cost: 0, cnc_hours: 4, cnc_rate: 850, vmc_hours: 4, vmc_rate: 1200, coating_cost: 0, marking_cost: 500, profit_margin_pct: 20 };
  convertForm: any = {
    customer_po_no: '',
    due_date: '',
    priority: 'Normal',
    ...this.defaultFlowForm(),
  };

  private defaultFlowForm(saved?: any, est?: any): any {
    const seq = Array.isArray(saved?.process_sequence) && saved.process_sequence.length
      ? [...saved.process_sequence]
      : [...PROCESS_STAGE_KEYS];
    for (const k of PROCESS_STAGE_KEYS) {
      if (!seq.includes(k)) seq.push(k);
    }
    return {
      heat_treatment_required:
        saved?.heat_treatment_required !== undefined
          ? Boolean(saved.heat_treatment_required)
          : Number(est?.heat_treatment_cost || 0) > 0,
      heat_treatment_mode: saved?.heat_treatment_mode || 'IN_HOUSE',
      heat_treatment_vendor_id: saved?.heat_treatment_vendor_id || '',
      heat_treatment_department: saved?.heat_treatment_department || '',
      rusting_required:
        saved?.rusting_required !== undefined
          ? Boolean(saved.rusting_required)
          : Number(est?.rusting_cost || 0) > 0,
      rusting_type: saved?.rusting_type || 'Anti-Rust Oil Dip',
      rusting_mode: saved?.rusting_mode || 'IN_HOUSE',
      rusting_vendor_id: saved?.rusting_vendor_id || '',
      rusting_department: saved?.rusting_department || '',
      cnc_required:
        saved?.cnc_required !== undefined
          ? Boolean(saved.cnc_required)
          : est
            ? Number(est.cnc_hours || 0) > 0 || Number(est.cnc_cost || 0) > 0 || !(Number(est.vmc_hours || 0) > 0 || Number(est.vmc_cost || 0) > 0)
            : true,
      vmc_required:
        saved?.vmc_required !== undefined
          ? Boolean(saved.vmc_required)
          : est
            ? Number(est.vmc_hours || 0) > 0 || Number(est.vmc_cost || 0) > 0 || !(Number(est.cnc_hours || 0) > 0 || Number(est.cnc_cost || 0) > 0)
            : true,
      coating_required:
        saved?.coating_required !== undefined
          ? Boolean(saved.coating_required)
          : Number(est?.coating_cost || 0) > 0,
      coating_type: saved?.coating_type && saved.coating_type !== 'None' ? saved.coating_type : 'Black Oxide',
      coating_mode: saved?.coating_mode || 'VENDOR',
      coating_vendor_id: saved?.coating_vendor_id || '',
      coating_department: saved?.coating_department || '',
      process_sequence: seq,
    };
  }

  processLabel(key: string): string {
    return ROUTE_CARD_STAGES.find((stage) => stage.key === key)?.shortLabel || key;
  }

  isFlowKeySelected(flow: any, key: string): boolean {
    if (!flow) return false;
    if (key === 'HEAT_TREATMENT') return Boolean(flow.heat_treatment_required);
    if (key === 'RUSTING') return Boolean(flow.rusting_required);
    if (key === 'CNC_QC') return flow.cnc_required !== false;
    if (key === 'VMC_QC') return flow.vmc_required !== false;
    if (key === 'COATING') return Boolean(flow.coating_required);
    return false;
  }

  orderedSelectedFlowKeys(flow: any): string[] {
    if (!flow) return [];
    const seq: string[] = Array.isArray(flow.process_sequence) && flow.process_sequence.length
      ? flow.process_sequence
      : [...PROCESS_STAGE_KEYS];
    return seq.filter((key) => this.isFlowKeySelected(flow, key));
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

  moveFlowProcess(index: number, delta: number): void {
    const next = index + delta;
    const list = [...this.flowForm.process_sequence];
    if (next < 0 || next >= list.length) return;
    const [item] = list.splice(index, 1);
    list.splice(next, 0, item);
    this.flowForm.process_sequence = list;
  }

  moveProcess(index: number, delta: number): void {
    const next = index + delta;
    const list = [...this.convertForm.process_sequence];
    if (next < 0 || next >= list.length) return;
    const [item] = list.splice(index, 1);
    list.splice(next, 0, item);
    this.convertForm.process_sequence = list;
  }

  ngOnInit(): void {
    this.loadInquiries();
    this.api.get<any>('customers', { limit: 200 }).subscribe({
      next: (res) => this.customers.set(res.customers || []),
    });
    this.api.get<any>('vendors', { limit: 200 }).subscribe({
      next: (res) => this.vendors.set(res.vendors || res.data || []),
    });
  }

  loadInquiries(): void {
    const params: any = { limit: 50 };
    if (this.search.trim()) params.search = this.search.trim();
    if (this.statusFilter) params.status = this.statusFilter;
    this.api.get<any>('inquiries', params).subscribe({
      next: (res) => this.inquiries.set(res.inquiries || []),
    });
  }

  openCreateModal(): void {
    this.createForm = { customer_id: '', company_name: '', mobile: '', email: '', part_name: '', part_number: '', material_grade: '', quantity: 10, notes: '' };
    this.showCreateModal.set(true);
  }

  saveInquiry(): void {
    const payload = { ...this.createForm };
    if (!payload.customer_id) delete payload.customer_id;
    this.api.post<any>('inquiries', payload).subscribe({
      next: (created) => {
        this.notify.success('Quotation created! Now select the Job Card Process Flow.');
        this.showCreateModal.set(false);
        this.loadInquiries();
        if (created?.id) {
          this.openFlowModal(created);
        }
      },
      error: (err) => this.notify.error(err.error?.error || 'Failed to create quotation'),
    });
  }

  openFlowModal(inq: any): void {
    this.flowForm = this.defaultFlowForm(inq.process_flow, inq.latest_estimation);
    this.flowTarget.set(inq);
  }

  saveFlow(openCostSheetAfter: boolean): void {
    const target = this.flowTarget();
    if (!target) return;
    if (!this.flowForm.cnc_required && !this.flowForm.vmc_required) {
      this.notify.error('Please select at least one of CNC or VMC in the Job Card Process Flow.');
      return;
    }

    const payload = { ...this.flowForm };
    if (!payload.heat_treatment_vendor_id) delete payload.heat_treatment_vendor_id;
    if (!payload.rusting_vendor_id) delete payload.rusting_vendor_id;
    if (!payload.coating_vendor_id) delete payload.coating_vendor_id;

    this.api.patch<any>(`inquiries/${target.id}/process-flow`, payload).subscribe({
      next: (res) => {
        const updated = res?.inquiry || { ...target, process_flow: payload };
        this.notify.success(`Process Flow saved for ${updated.inquiry_code}`);
        this.flowTarget.set(null);
        this.inquiries.update((list) =>
          list.map((item) => (item.id === updated.id ? updated : item))
        );
        if (openCostSheetAfter) {
          this.openEstimateModal(updated);
        }
      },
      error: (err) => this.notify.error(err.error?.error || 'Failed to save process flow'),
    });
  }

  editFlowFromCostSheet(target: any): void {
    this.estimateTarget.set(null);
    this.openFlowModal(target);
  }

  openEstimateModal(inq: any): void {
    if (!inq.process_flow) {
      this.dialogs
        .confirm({
          title: 'Select Process Flow First',
          message: `Please select and save the Job Card Process Flow for ${inq.inquiry_code} first before opening the Cost Sheet.`,
          tone: 'warning',
          confirmText: 'Select Process Flow',
          cancelText: 'Cancel',
        })
        .subscribe((proceed) => {
          if (proceed) {
            this.openFlowModal(inq);
          }
        });
      return;
    }

    const flow = inq.process_flow;
    const est = inq.latest_estimation;
    this.estForm = {
      quantity: inq.quantity || 10,
      rm_weight_kg: est?.rm_weight_kg ?? 20,
      rm_rate_per_kg: est?.rm_rate_per_kg ?? 145,
      heat_treatment_cost: flow.heat_treatment_required ? (est?.heat_treatment_cost ?? 2000) : 0,
      rusting_cost: flow.rusting_required ? (est?.rusting_cost ?? 1000) : 0,
      cnc_hours: flow.cnc_required !== false ? (est?.cnc_hours || 4) : 0,
      cnc_rate: flow.cnc_required !== false ? (est?.cnc_rate || 850) : 0,
      vmc_hours: flow.vmc_required !== false ? (est?.vmc_hours || 4) : 0,
      vmc_rate: flow.vmc_required !== false ? (est?.vmc_rate || 1200) : 0,
      coating_cost: flow.coating_required ? (est?.coating_cost ?? 1500) : 0,
      marking_cost: est?.marking_cost ?? 500,
      profit_margin_pct: est?.profit_margin_pct ?? 20,
    };
    this.estimateTarget.set(inq);
  }

  saveEstimation(): void {
    const target = this.estimateTarget();
    if (!target) return;
    const flow = target.process_flow || {};
    const payload = {
      ...this.estForm,
      inquiry_id: target.id,
      heat_treatment_cost: flow.heat_treatment_required ? Number(this.estForm.heat_treatment_cost || 0) : 0,
      rusting_cost: flow.rusting_required ? Number(this.estForm.rusting_cost || 0) : 0,
      cnc_hours: flow.cnc_required !== false ? Number(this.estForm.cnc_hours || 0) : 0,
      cnc_rate: flow.cnc_required !== false ? Number(this.estForm.cnc_rate || 0) : 0,
      vmc_hours: flow.vmc_required !== false ? Number(this.estForm.vmc_hours || 0) : 0,
      vmc_rate: flow.vmc_required !== false ? Number(this.estForm.vmc_rate || 0) : 0,
      coating_cost: flow.coating_required ? Number(this.estForm.coating_cost || 0) : 0,
    };
    this.api.post<any>('inquiries/estimations', payload).subscribe({
      next: () => {
        this.notify.success('CNC/VMC Cost Sheet saved');
        this.estimateTarget.set(null);
        this.loadInquiries();
      },
      error: (err) => this.notify.error(err.error?.error || 'Failed to calculate estimation'),
    });
  }

  openConvertModal(inq: any): void {
    this.convertForm = {
      customer_po_no: '',
      due_date: '',
      priority: 'Normal',
      ...this.defaultFlowForm(inq.process_flow, inq.latest_estimation),
    };
    this.convertTarget.set(inq);
    this.showStockPopup.set(false);
    this.showQuickAddStock.set(false);
    this.stockPopupMessage.set('');
    this.checkConvertMaterialStock(inq);
  }

  checkConvertMaterialStock(inq?: any): void {
    const target = inq || this.convertTarget();
    const grade = String(target?.material_grade || '').trim();
    if (!grade) {
      this.convertStockCheck.set(null);
      return;
    }
    this.checkingConvertStock.set(true);
    const reqQty = Number(target?.latest_estimation?.rm_weight_kg || 0);
    this.api
      .get<any>('rm-inventory/check-availability', {
        grade,
        required_qty: reqQty > 0 ? reqQty : 0.001,
      })
      .subscribe({
        next: (res) => {
          this.convertStockCheck.set(res.data || null);
          this.checkingConvertStock.set(false);
        },
        error: () => {
          this.checkingConvertStock.set(false);
        },
      });
  }

  openStockPopup(message?: string): void {
    this.stockPopupMessage.set(message || '');
    this.showQuickAddStock.set(false);
    this.showStockPopup.set(true);
  }

  startQuickAddStock(): void {
    const target = this.convertTarget();
    const grade = String(target?.material_grade || '').trim();
    const minNeeded = Math.max(Number(target?.latest_estimation?.rm_weight_kg || 0), 50);
    this.quickStockForm = {
      grade,
      material_name: grade,
      shape: 'Round Bar',
      heat_number: `HT-${grade.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8) || 'RM'}-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 900) + 100)}`,
      quantity_available: minNeeded,
      unit: 'KG',
      unit_cost: Number(target?.latest_estimation?.rm_rate_per_kg || 150),
      min_stock_level: 20,
    };
    this.showQuickAddStock.set(true);
  }

  saveQuickStock(): void {
    if (!this.quickStockForm.grade?.trim() || !this.quickStockForm.heat_number?.trim()) {
      this.notify.error('Material Grade and Heat Number are required');
      return;
    }
    this.api.post<any>('rm-inventory', this.quickStockForm).subscribe({
      next: () => {
        this.notify.success(`Added ${this.quickStockForm.quantity_available} ${this.quickStockForm.unit} of ${this.quickStockForm.grade} to Raw Material Stock!`);
        this.showQuickAddStock.set(false);
        this.showStockPopup.set(false);
        this.checkConvertMaterialStock();
      },
      error: (err) => this.notify.error(err.error?.error || 'Failed to add raw material stock'),
    });
  }

  goToRmStockPage(): void {
    const grade = this.convertTarget()?.material_grade || '';
    this.showStockPopup.set(false);
    this.convertTarget.set(null);
    this.router.navigate(['/rm-inventory'], {
      queryParams: { add: '1', grade },
    });
  }

  confirmConvert(): void {
    const target = this.convertTarget();
    if (!target) return;
    if (!this.convertForm.cnc_required && !this.convertForm.vmc_required) {
      this.notify.error('At least one of CNC or VMC is required');
      return;
    }

    const grade = String(target.material_grade || '').trim();
    const runConversion = () => {
      const payload = { ...this.convertForm };
      if (!payload.heat_treatment_vendor_id) delete payload.heat_treatment_vendor_id;
      if (!payload.rusting_vendor_id) delete payload.rusting_vendor_id;
      if (!payload.coating_vendor_id) delete payload.coating_vendor_id;
      this.api.post<any>(`inquiries/${target.id}/convert-to-route-card`, payload).subscribe({
        next: (res) => {
          this.notify.success('Converted to Job Card!');
          this.convertTarget.set(null);
          if (res.routeCard?.id) {
            this.router.navigate(['/route-cards', res.routeCard.id]);
          } else {
            this.loadInquiries();
          }
        },
        error: (err) => {
          const msg = String(err.error?.error || 'Conversion failed');
          if (msg.toLowerCase().includes('stock')) {
            this.openStockPopup(msg);
          } else {
            this.notify.error(msg);
          }
        },
      });
    };

    if (!grade) {
      runConversion();
      return;
    }

    const reqQty = Number(target.latest_estimation?.rm_weight_kg || 0);
    this.api
      .get<any>('rm-inventory/check-availability', {
        grade,
        required_qty: reqQty > 0 ? reqQty : 0.001,
      })
      .subscribe({
        next: (checkRes) => {
          const sc = checkRes.data;
          this.convertStockCheck.set(sc);
          if (!sc || !sc.available) {
            this.openStockPopup(
              `Raw Material "${grade}" is not available in stock (Available: ${sc?.total_available || 0}). Please add Raw Material Stock first, then proceed.`
            );
            return;
          }
          runConversion();
        },
        error: () => runConversion(),
      });
  }

  openPdf(inquiryId: number): void {
    this.api.openPdf(`pdf/quotation/${inquiryId}`);
  }
}
