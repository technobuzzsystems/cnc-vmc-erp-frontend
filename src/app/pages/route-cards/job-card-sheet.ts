import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-job-card-sheet',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-5">
      @if (loading()) {
        <div class="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 text-sm">
          Loading Job Card...
        </div>
      } @else if (card(); as c) {
        <!-- Top Action Header Bar (Matches Hindustan ERP Style — Hidden on Print) -->
        <div class="no-print bg-white rounded-2xl border border-slate-200 px-3.5 sm:px-5 py-3.5 sm:py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3.5 min-w-0">
            <a
              routerLink="/route-cards"
              class="w-10 h-10 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700 font-bold shrink-0 transition-colors"
              title="Back to Job Cards"
            >
              ←
            </a>
            <div class="min-w-0">
              <div class="flex items-center gap-2.5 flex-wrap">
                <h1 class="text-xl font-extrabold text-slate-900 tracking-tight">{{ c.route_card_no }}</h1>
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-indigo-50 text-indigo-700 uppercase">
                  {{ c.current_stage.replace('_', ' ') }}
                </span>
                <span
                  class="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase"
                  [ngClass]="
                    c.status === 'COMPLETED' || c.status === 'ACTIVE'
                      ? 'bg-emerald-50 text-emerald-700'
                      : c.status === 'REWORK' || c.status === 'HOLD'
                      ? 'bg-amber-50 text-amber-800'
                      : 'bg-rose-50 text-rose-700'
                  "
                >
                  {{ c.status }}
                </span>
              </div>
              <p class="text-xs text-slate-500 mt-0.5 truncate">
                {{ c.customer?.company_name || c.customer_name || 'Walk-in Customer' }} • {{ c.part_name }} • {{ (c.created_at || c.createdAt) | date: 'yyyy-MM-dd' }}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <a
              [routerLink]="['/route-cards', c.id]"
              class="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
            >
              Open 11-Stage Console →
            </a>
            <button
              type="button"
              (click)="api.openPdf('pdf/route-card/' + c.id, 'Job Card ' + c.route_card_no)"
              class="px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
            >
              PDF Preview
            </button>
            <button
              type="button"
              (click)="printCard()"
              class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm cursor-pointer"
            >
              Print Card
            </button>
          </div>
        </div>

        <!-- Main Full-Screen Split: Printable Job Card Sheet (Left) + Uploaded Files Sidebar (Right) -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <!-- LEFT: FULL-PAGE PRODUCTION DOCUMENT JOB CARD SHEET -->
          <div class="xl:col-span-8 print-sheet-container">
            <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 print-sheet">
              <!-- 1. Company Header (Logo + Name) + Right Bordered Document Box -->
              <div class="flex flex-wrap items-start justify-between gap-4 pb-5">
                <div class="flex items-start gap-4 min-w-0">
                  <img
                    src="/ultramode-logo.jpg"
                    alt="Ultramode Engineering Logo"
                    class="w-20 h-20 sm:w-24 sm:h-24 object-contain shrink-0 bg-white rounded-md"
                  />
                  <div class="space-y-0.5 min-w-0">
                    <h2 class="text-lg sm:text-xl font-black text-[#1b365d] tracking-tight uppercase">
                      ULTRAMODE ENGINEERING
                    </h2>
                    <p class="text-[11px] text-slate-500 pt-1">
                      Factory/Office: MIDC Industrial Area, Pune, Maharashtra
                    </p>
                    <p class="text-[11px] text-slate-500">
                      E-Mail: sales&#64;cncvmcerp.com &nbsp;•&nbsp; GSTIN: 27AABCC1234D1Z5
                    </p>
                    <p class="text-[11px] text-slate-500">
                      Phone: +91 9876543210 &nbsp;•&nbsp; State: Maharashtra, Code: 27
                    </p>
                  </div>
                </div>

                <div class="border-2 border-[#1b365d] px-4 py-2.5 text-right min-w-[185px] shrink-0">
                  <p class="text-[10px] font-bold uppercase tracking-widest text-slate-500">PRODUCTION DOCUMENT</p>
                  <p class="text-xl font-black text-[#1b365d] leading-tight mt-0.5">JOB CARD</p>
                  <p class="text-xs font-extrabold text-[#1b365d] mt-1 font-mono">{{ c.route_card_no }}</p>
                  <p class="text-[11px] text-slate-500 mt-0.5">Date {{ (c.created_at || c.createdAt) | date: 'dd MMM yyyy' }}</p>
                </div>
              </div>

              <!-- 2. Dark Navy Work Order Banner -->
              <div class="bg-[#1b365d] text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold uppercase tracking-wide">
                <span>CNC &amp; VMC MANUFACTURING WORK ORDER</span>
                <span class="text-slate-200 text-[11px]">
                  {{ c.customer_po_no ? ('PO: ' + c.customer_po_no) : 'WITHOUT PO' }}
                  &nbsp;•&nbsp;
                  {{ c.rm_heat_number ? ('HEAT: ' + c.rm_heat_number) : 'WITH MATERIAL' }}
                </span>
              </div>

              <!-- 3. Customer & Job Reference Split Box -->
              <div class="grid grid-cols-1 md:grid-cols-12 border-x border-b border-slate-300">
                <div class="md:col-span-7 p-4 md:border-r border-slate-300 space-y-1">
                  <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">CUSTOMER</p>
                  <p class="text-base font-black text-slate-900">{{ c.customer?.company_name || c.customer_name || 'Walk-in / Direct Customer' }}</p>
                  <p class="text-xs text-slate-600">
                    {{ c.customer?.contact_person || '—' }}
                    @if (c.customer?.mobile) { &nbsp;•&nbsp; {{ c.customer.mobile }} }
                  </p>
                  <p class="text-xs text-slate-500">{{ c.customer?.address || '—' }}</p>
                </div>
                <div class="md:col-span-5 divide-y divide-slate-300 text-xs">
                  <div class="px-4 py-2.5 flex items-center justify-between">
                    <span class="font-bold uppercase text-[10px] text-slate-500">JOB NO.</span>
                    <span class="font-extrabold text-slate-900 font-mono">{{ c.route_card_no }}</span>
                  </div>
                  <div class="px-4 py-2.5 flex items-center justify-between">
                    <span class="font-bold uppercase text-[10px] text-slate-500">JOB DATE</span>
                    <span class="font-extrabold text-slate-900">{{ (c.created_at || c.createdAt) | date: 'dd MMM yyyy' }}</span>
                  </div>
                  <div class="px-4 py-2.5 flex items-center justify-between">
                    <span class="font-bold uppercase text-[10px] text-slate-500">DISPATCH</span>
                    <span class="font-extrabold text-slate-900">
                      {{ c.dispatched_at ? (c.dispatched_at | date: 'dd MMM yyyy') : (c.due_date ? ('Due ' + c.due_date) : '—') }}
                    </span>
                  </div>
                </div>
              </div>

              <!-- 4. Two-Column Specification & Machining/Quality Table -->
              <div class="grid grid-cols-1 md:grid-cols-2 border-x border-slate-300">
                <!-- Left Sub-Table -->
                <div class="md:border-r border-slate-300">
                  <div class="bg-[#1b365d] text-white px-4 py-2 text-xs font-extrabold uppercase tracking-wide">
                    JOB SPECIFICATION
                  </div>
                  <table class="w-full text-xs border-collapse">
                    <tbody class="divide-y divide-slate-200">
                      <tr>
                        <td class="px-3.5 py-2.5 text-slate-500 border-r border-slate-200 w-[38%]">Part Name</td>
                        <td class="px-3.5 py-2.5 font-bold text-slate-900">{{ c.part_name }}</td>
                      </tr>
                      <tr>
                        <td class="px-3.5 py-2.5 text-slate-500 border-r border-slate-200">Part No. / Drawing</td>
                        <td class="px-3.5 py-2.5 font-bold text-slate-900">{{ c.part_number || '—' }} / {{ c.drawing_no || '—' }}</td>
                      </tr>
                      <tr>
                        <td class="px-3.5 py-2.5 text-slate-500 border-r border-slate-200">Material Grade</td>
                        <td class="px-3.5 py-2.5 font-bold text-slate-900">{{ c.material_grade || c.rmStock?.grade || '—' }}</td>
                      </tr>
                      <tr>
                        <td class="px-3.5 py-2.5 text-slate-500 border-r border-slate-200">RM Heat / Batch</td>
                        <td class="px-3.5 py-2.5 font-bold text-slate-900 font-mono">
                          {{ c.rm_heat_number || '—' }}@if (c.rm_batch_number) { / {{ c.rm_batch_number }} }
                        </td>
                      </tr>
                      <tr>
                        <td class="px-3.5 py-2.5 text-slate-500 border-r border-slate-200">RM Issued / QC</td>
                        <td class="px-3.5 py-2.5 font-bold text-slate-900">{{ c.rm_issued_qty || 0 }} • QC: {{ c.rm_qc_status || 'PENDING' }}</td>
                      </tr>
                      <tr>
                        <td class="px-3.5 py-2.5 text-slate-500 border-r border-slate-200">Stage / Priority</td>
                        <td class="px-3.5 py-2.5 font-bold text-slate-900">{{ c.current_stage }} ({{ c.priority || 'Normal' }})</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <!-- Right Sub-Table -->
                <div>
                  <div class="bg-[#1b365d] text-white px-4 py-2 text-xs font-extrabold uppercase tracking-wide">
                    MACHINING &amp; QUALITY
                  </div>
                  <table class="w-full text-xs border-collapse">
                    <tbody class="divide-y divide-slate-200">
                      <tr>
                        <td class="px-3.5 py-2.5 text-slate-500 border-r border-slate-200 w-[40%]">CNC Machine</td>
                        <td class="px-3.5 py-2.5 font-bold text-slate-900">{{ c.cnc_required === false ? 'Skipped' : getMachineName(c, 'CNC_QC') }}</td>
                      </tr>
                      <tr>
                        <td class="px-3.5 py-2.5 text-slate-500 border-r border-slate-200">CNC Operator / QC</td>
                        <td class="px-3.5 py-2.5 font-bold text-slate-900">{{ c.cnc_required === false ? 'Skipped' : (getOperatorName(c, 'CNC_QC') + ' • QC: ' + (c.cnc_qc_status || 'PENDING')) }}</td>
                      </tr>
                      <tr>
                        <td class="px-3.5 py-2.5 text-slate-500 border-r border-slate-200">VMC Machine</td>
                        <td class="px-3.5 py-2.5 font-bold text-slate-900">{{ c.vmc_required === false ? 'Skipped' : getMachineName(c, 'VMC_QC') }}</td>
                      </tr>
                      <tr>
                        <td class="px-3.5 py-2.5 text-slate-500 border-r border-slate-200">VMC Operator / QC</td>
                        <td class="px-3.5 py-2.5 font-bold text-slate-900">{{ c.vmc_required === false ? 'Skipped' : (getOperatorName(c, 'VMC_QC') + ' • QC: ' + (c.vmc_qc_status || 'PENDING')) }}</td>
                      </tr>
                      <tr>
                        <td class="px-3.5 py-2.5 text-slate-500 border-r border-slate-200">Final QC / Cert</td>
                        <td class="px-3.5 py-2.5 font-bold text-slate-900">
                          {{ c.final_qc_status || 'PENDING' }}
                          @if (c.final_inspection_cert_no) { ({{ c.final_inspection_cert_no }}) }
                        </td>
                      </tr>
                      <tr>
                        <td class="px-3.5 py-2.5 text-slate-500 border-r border-slate-200">Dispatch Operator</td>
                        <td class="px-3.5 py-2.5 font-bold text-slate-900">{{ c.dispatchOperator?.full_name || 'Unassigned' }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- 5. Process & Quantity Schedule Table -->
              <div class="bg-[#1b365d] text-white px-4 py-2 text-xs font-extrabold uppercase tracking-wide">
                PROCESS &amp; QUANTITY SCHEDULE
              </div>
              <div class="overflow-x-auto border-x border-b border-slate-300">
                <table class="w-full text-xs border-collapse">
                  <thead class="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b border-slate-300">
                    <tr>
                      <th class="px-3.5 py-2.5 text-left border-r border-slate-200 w-[35%]">PARTICULAR</th>
                      <th class="px-3.5 py-2.5 text-center border-r border-slate-200 w-[16%]">REQ / OUT QTY</th>
                      <th class="px-3.5 py-2.5 text-center border-r border-slate-200 w-[16%]">ACTUAL / IN QTY</th>
                      <th class="px-3.5 py-2.5 text-left">REMARK / STATUS</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-200">
                    <tr>
                      <td class="px-3.5 py-2.5 font-bold text-slate-900 border-r border-slate-200">Job Qty. (Ordered / Good)</td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.quantity || 0 }}</td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.good_qty || 0 }}</td>
                      <td class="px-3.5 py-2.5 text-slate-600">Rework: {{ c.rework_qty || 0 }} • Rejected: {{ c.rejected_qty || 0 }}</td>
                    </tr>
                    <tr>
                      <td class="px-3.5 py-2.5 font-bold text-slate-900 border-r border-slate-200">
                        Heat Treatment <span class="text-slate-400 font-semibold ml-1">[{{ c.heat_treatment_required ? 'Y' : 'N' }}]</span>
                      </td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.heat_treatment_required ? (c.heat_treatment_out_qty || c.quantity) : 0 }}</td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.heat_treatment_required ? (c.heat_treatment_in_qty || 0) : '—' }}</td>
                      <td class="px-3.5 py-2.5 text-slate-600">{{ getHtSummary(c) }}</td>
                    </tr>
                    <tr>
                      <td class="px-3.5 py-2.5 font-bold text-slate-900 border-r border-slate-200">
                        Rusting Process <span class="text-slate-400 font-semibold ml-1">[{{ c.rusting_required ? 'Y' : 'N' }}]</span>
                      </td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.rusting_required ? (c.rusting_out_qty || c.quantity) : 0 }}</td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.rusting_required ? (c.rusting_in_qty || 0) : '—' }}</td>
                      <td class="px-3.5 py-2.5 text-slate-600">
                        {{ c.rusting_required ? ((c.rusting_type || 'Rusting') + ' (' + c.rusting_mode + ') • ' + c.rusting_status) : 'Skipped' }}
                      </td>
                    </tr>
                    <tr>
                      <td class="px-3.5 py-2.5 font-bold text-slate-900 border-r border-slate-200">
                        CNC Machining + QC <span class="text-slate-400 font-semibold ml-1">[{{ c.cnc_required === false ? 'N' : 'Y' }}]</span>
                      </td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.cnc_required === false ? 0 : (c.quantity || 0) }}</td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.cnc_required === false ? '—' : (c.cnc_output_qty || 0) }}</td>
                      <td class="px-3.5 py-2.5 text-slate-600">{{ c.cnc_required === false ? 'Skipped' : ((c.cnc_status || 'PENDING') + ' • ' + (c.cnc_run_time_mins || 0) + 'm • QC: ' + (c.cnc_qc_status || 'PENDING')) }}</td>
                    </tr>
                    <tr>
                      <td class="px-3.5 py-2.5 font-bold text-slate-900 border-r border-slate-200">
                        VMC Machining + QC <span class="text-slate-400 font-semibold ml-1">[{{ c.vmc_required === false ? 'N' : 'Y' }}]</span>
                      </td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.vmc_required === false ? 0 : (c.cnc_output_qty || c.good_qty || 0) }}</td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.vmc_required === false ? '—' : (c.vmc_output_qty || 0) }}</td>
                      <td class="px-3.5 py-2.5 text-slate-600">{{ c.vmc_required === false ? 'Skipped' : ((c.vmc_status || 'PENDING') + ' • ' + (c.vmc_run_time_mins || 0) + 'm • QC: ' + (c.vmc_qc_status || 'PENDING')) }}</td>
                    </tr>
                    <tr>
                      <td class="px-3.5 py-2.5 font-bold text-slate-900 border-r border-slate-200">
                        Surface Coating <span class="text-slate-400 font-semibold ml-1">[{{ c.coating_required ? 'Y' : 'N' }}]</span>
                      </td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.coating_required ? (c.coating_out_qty || c.good_qty) : 0 }}</td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.coating_required ? (c.coating_in_qty || c.coating_completed_qty || 0) : '—' }}</td>
                      <td class="px-3.5 py-2.5 text-slate-600">
                        {{ c.coating_required ? ((c.coating_type || 'Coating') + ' (' + c.coating_mode + ') • ' + c.coating_status) : 'Skipped' }}
                      </td>
                    </tr>
                    <tr>
                      <td class="px-3.5 py-2.5 font-bold text-slate-900 border-r border-slate-200">Part Marking &amp; Traceability</td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.good_qty || 0 }}</td>
                      <td class="px-3.5 py-2.5 text-center font-extrabold text-slate-900 border-r border-slate-200">{{ c.marking_completed_qty || 0 }}</td>
                      <td class="px-3.5 py-2.5 text-slate-600">
                        {{ c.marking_serial_from ? (c.marking_type + ' • ' + c.marking_serial_from + '..' + c.marking_serial_to) : ((c.marking_type || 'Laser Marking') + ' • ' + (c.marking_status || 'PENDING')) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- 6. Three-Column Sign-Off Bar -->
              <div class="grid grid-cols-3 gap-6 px-6 py-6 border-x border-b border-slate-300 text-center">
                <div>
                  <p class="text-xs font-extrabold text-slate-900 min-h-[18px]">{{ getPreparedBy(c) }}</p>
                  <div class="border-b border-slate-400 my-1.5"></div>
                  <p class="text-[10px] font-bold uppercase tracking-wider text-slate-500">JOB CARD PREPARED</p>
                </div>
                <div>
                  <p class="text-xs font-extrabold text-slate-900 min-h-[18px]">{{ getInspectedBy(c) }}</p>
                  <div class="border-b border-slate-400 my-1.5"></div>
                  <p class="text-[10px] font-bold uppercase tracking-wider text-slate-500">INSPECTED BY</p>
                </div>
                <div>
                  <p class="text-xs font-extrabold text-slate-900 min-h-[18px]">System Administrator</p>
                  <div class="border-b border-slate-400 my-1.5"></div>
                  <p class="text-[10px] font-bold uppercase tracking-wider text-slate-500">APPROVED BY</p>
                </div>
              </div>

              <!-- 7. References for Billing (2x2 Grid) -->
              <div class="bg-[#1b365d] text-white px-4 py-2 text-xs font-extrabold uppercase tracking-wide">
                REFERENCES FOR BILLING
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 border-x border-b border-slate-300 text-xs">
                <div class="p-3.5 border-b sm:border-r border-slate-300">
                  <p class="text-[10px] font-bold uppercase text-slate-400">DELIVERY CHALLAN / GATE PASS</p>
                  <p class="font-extrabold text-slate-900 mt-1">
                    {{ c.challan_no || c.gate_pass_no ? ((c.challan_no || '—') + ' / ' + (c.gate_pass_no || '—')) : '—' }}
                  </p>
                </div>
                <div class="p-3.5 border-b border-slate-300">
                  <p class="text-[10px] font-bold uppercase text-slate-400">OUR GST INVOICE NO.</p>
                  <p class="font-extrabold text-slate-900 mt-1">{{ c.invoice_no || 'N/A' }}</p>
                </div>
                <div class="p-3.5 sm:border-r border-b sm:border-b-0 border-slate-300">
                  <p class="text-[10px] font-bold uppercase text-slate-400">CUSTOMER PO NO.</p>
                  <p class="font-extrabold text-slate-900 mt-1">{{ c.customer_po_no || 'Without PO' }}</p>
                </div>
                <div class="p-3.5">
                  <p class="text-[10px] font-bold uppercase text-slate-400">DISPATCH / BILLING DATE</p>
                  <p class="font-extrabold text-slate-900 mt-1">{{ c.dispatched_at ? (c.dispatched_at | date: 'dd MMM yyyy') : '—' }}</p>
                </div>
              </div>

              <!-- Footer -->
              <p class="text-center text-[11px] text-slate-400 mt-4">
                Please verify this job card and give approval before machining. This is a computer-generated document of CNC &amp; VMC Precision Engineering Pvt. Ltd.
              </p>
            </div>
          </div>

          <!-- RIGHT: UPLOADED FILES & QUICK ACTIONS SIDEBAR (Matches Image 2!) -->
          <div class="xl:col-span-4 space-y-4 no-print">
            <!-- Uploaded Files Card -->
            <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div>
                <h3 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">UPLOADED FILES</h3>
                <p class="text-xs text-slate-500 mt-1">
                  Upload drawings (CAD/STEP), Customer PO, Mill Test Certs, Heat Treat or QC reports for this job.
                </p>
              </div>

              <div class="space-y-2.5 text-xs">
                <select [(ngModel)]="uploadDocType" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold">
                  <option value="DRAWING_CAD">AutoCAD Drawing (DWG / DXF / PDF)</option>
                  <option value="DRAWING_STEP">3D STEP / IGES Drawing</option>
                  <option value="CUSTOMER_PO">Customer PO</option>
                  <option value="RM_TEST_CERT">RM Mill Test Certificate (MTC)</option>
                  <option value="HT_TEST_CERT">Heat Treatment Certificate</option>
                  <option value="QC_REPORT">QC Inspection Report</option>
                  <option value="FINAL_INSPECTION_CERT">Final Inspection Certificate</option>
                  <option value="DISPATCH_DOC">Dispatch / Challan Document</option>
                  <option value="OTHER">Other Attachment</option>
                </select>

                <input
                  #fileInput
                  type="file"
                  (change)="onFileSelected($event)"
                  class="hidden"
                />

                <button
                  type="button"
                  (click)="fileInput.click()"
                  [disabled]="uploading()"
                  class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shadow-sm transition-colors"
                >
                  {{ uploading() ? 'Uploading...' : 'Upload File' }}
                </button>
              </div>

              <!-- Uploaded Attachments List -->
              <div class="space-y-2.5 pt-1">
                @for (att of c.attachments || []; track att.id) {
                  <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/60 flex items-start justify-between gap-3">
                    <div class="min-w-0">
                      <span class="inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-extrabold uppercase">
                        {{ att.doc_type.replace('_', ' ') }}
                      </span>
                      <p class="text-xs font-bold text-slate-900 mt-1 truncate" [title]="att.filename">{{ att.filename }}</p>
                      @if (att.file_size) {
                        <p class="text-[10px] text-slate-400 mt-0.5">{{ (att.file_size / 1024) | number: '1.1-1' }} KB</p>
                      }
                    </div>
                    <div class="flex flex-col items-end gap-1 shrink-0 text-xs">
                      <a
                        [href]="getAttachmentUrl(att.file_path)"
                        target="_blank"
                        class="font-bold text-emerald-700 hover:underline"
                      >
                        Open
                      </a>
                      <button
                        type="button"
                        (click)="removeAttachment(att.id)"
                        class="font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                } @empty {
                  <div class="p-4 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                    No files uploaded for this Job Card yet.
                  </div>
                }
              </div>
            </div>

            <!-- Quick Stage Documents & Console Shortcut -->
            <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">QUICK DOCUMENTS &amp; WORKFLOW</h3>
              <div class="grid grid-cols-2 gap-2 text-xs">
                @if (c.heat_treatment_required) {
                  <button (click)="api.openPdf('pdf/job-work-challan/' + c.id + '?type=heat_treatment', 'Heat Treat Challan')" class="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold cursor-pointer">
                    HT Challan PDF
                  </button>
                }
                @if (c.rusting_required) {
                  <button (click)="api.openPdf('pdf/job-work-challan/' + c.id + '?type=rusting', 'Rusting Challan')" class="px-3 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-900 font-bold cursor-pointer">
                    Rusting Slip PDF
                  </button>
                }
                @if (c.coating_required) {
                  <button (click)="api.openPdf('pdf/job-work-challan/' + c.id + '?type=coating', 'Coating Challan')" class="px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 font-bold cursor-pointer">
                    Coating Slip PDF
                  </button>
                }
                <button (click)="api.openPdf('pdf/qc-certificate/' + c.id, 'Final QC Certificate')" class="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-bold cursor-pointer">
                  QC Cert PDF
                </button>
                <button (click)="api.openPdf('pdf/dispatch-pack/' + c.id, 'Dispatch Pack')" class="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold cursor-pointer">
                  Dispatch PDF
                </button>
              </div>
              <a
                [routerLink]="['/route-cards', c.id]"
                class="block w-full text-center py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold"
              >
                Open 11-Stage Execution Console →
              </a>
            </div>
          </div>
        </div>
      }

      <style>
        @media print {
          .print-sheet-container { width: 100% !important; max-width: 100% !important; }
          .print-sheet { border: none !important; box-shadow: none !important; padding: 0 !important; }
        }
      </style>
    </div>
  `,
})
export class JobCardSheetComponent implements OnInit {
  readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly notify = inject(NotificationService);
  private readonly dialogs = inject(DialogService);

  card = signal<any>(null);
  loading = signal(true);
  uploading = signal(false);
  uploadDocType = 'DRAWING_CAD';

  private cardId = 0;
  private readonly serverOrigin = environment.apiBaseUrl.replace(/\/api\/?$/, '');

  ngOnInit(): void {
    this.route.params.subscribe((p) => {
      this.cardId = Number(p['id']);
      this.loadCard();
    });
  }

  loadCard(): void {
    this.loading.set(true);
    this.api.get<any>(`route-cards/${this.cardId}`).subscribe({
      next: (res) => {
        this.card.set(res.data);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.notify.error(err?.error?.error || 'Failed to load Job Card');
      },
    });
  }

  printCard(): void {
    window.print();
  }

  getMachineName(c: any, stage: string): string {
    if (stage === 'CNC_QC') {
      return c.cncMachine?.name || (c.operationLogs || []).find((o: any) => o.stage === 'CNC_QC')?.machine_name || '—';
    }
    return c.vmcMachine?.name || (c.operationLogs || []).find((o: any) => o.stage === 'VMC_QC')?.machine_name || '—';
  }

  getOperatorName(c: any, stage: string): string {
    if (stage === 'CNC_QC') {
      return c.cncOperator?.full_name || (c.operationLogs || []).find((o: any) => o.stage === 'CNC_QC')?.operator_name || '—';
    }
    return c.vmcOperator?.full_name || (c.operationLogs || []).find((o: any) => o.stage === 'VMC_QC')?.operator_name || '—';
  }

  getHtSummary(c: any): string {
    if (!c.heat_treatment_required) return 'Skipped';
    const steps = (c.heatTreatments || []).slice().sort((a: any, b: any) => a.step_order - b.step_order);
    const active = steps.find((s: any) => s.status === 'IN_PROGRESS');
    if (active) return `In Process: #${active.step_order} ${active.process_name} (${active.qty || c.good_qty} Pcs)`;
    const done = steps.filter((s: any) => s.status === 'COMPLETED').length;
    return `${c.heat_treatment_status} • ${done}/5 Steps`;
  }

  getPreparedBy(c: any): string {
    const logs = c.stageLogs || [];
    return logs[logs.length - 1]?.performed_by_name || 'Production Planner';
  }

  getInspectedBy(c: any): string {
    return c.final_signoff_name || (c.qcLogs || [])[0]?.inspector_name || '';
  }

  getAttachmentUrl(filePath: string): string {
    if (!filePath) return '#';
    if (filePath.startsWith('http://') || filePath.startsWith('https://')) return filePath;
    return `${this.serverOrigin}${filePath.startsWith('/') ? '' : '/'}${filePath}`;
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const fd = new FormData();
    fd.append('file', file);
    fd.append('doc_type', this.uploadDocType);

    this.uploading.set(true);
    this.api.uploadFile<any>(`route-cards/${this.cardId}/attachments`, fd).subscribe({
      next: () => {
        this.notify.success(`Uploaded ${file.name}`);
        this.uploading.set(false);
        input.value = '';
        this.loadCard();
      },
      error: (err) => {
        this.uploading.set(false);
        input.value = '';
        this.notify.error(err?.error?.error || 'Failed to upload file');
      },
    });
  }

  removeAttachment(attachmentId: number): void {
    this.dialogs
      .confirm({
        title: 'Remove Uploaded File?',
        message: 'Are you sure you want to remove this uploaded file from the Job Card?',
        tone: 'danger',
        confirmText: 'Remove',
      })
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.api.delete<any>(`route-cards/${this.cardId}/attachments/${attachmentId}`).subscribe({
          next: () => {
            this.notify.success('Attachment removed');
            this.loadCard();
          },
          error: (err) => this.notify.error(err?.error?.error || 'Failed to remove attachment'),
        });
      });
  }
}
