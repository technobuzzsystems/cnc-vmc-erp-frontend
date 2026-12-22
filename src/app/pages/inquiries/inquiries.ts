import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';
import { PROCESS_STAGE_KEYS, ROUTE_CARD_STAGES } from '../../core/constants/role.constants';

@Component({
  selector: 'app-inquiries',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      @if (!detailTarget(); as _unused) {
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 class="text-xl sm:text-2xl font-bold text-slate-900">Stage 1: Quotations &amp; Cost Estimation</h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-1">Step 1: Create Quote → Step 2: Select Job Card Process Flow → Step 3: Cost Sheet (Selected Processes Only)</p>
        </div>
        <button (click)="openCreateModal()" class="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 shadow-sm cursor-pointer shrink-0">
          + New Quotation
        </button>
      </div>

      <!-- Filter Bar -->
      <div class="space-y-2">
        <div class="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-stretch sm:items-center">
          <input [(ngModel)]="search" (ngModelChange)="loadInquiries()" placeholder="Search quote code, part, customer..." class="flex-1 min-w-0 px-3.5 py-2 border border-slate-200 rounded-xl text-sm" />
          <select [(ngModel)]="statusFilter" (ngModelChange)="loadInquiries()" class="px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white sm:w-44">
            <option value="">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Estimated">Estimated</option>
            <option value="Quoted">Quoted</option>
            <option value="Revised">Revised</option>
            <option value="Approved">Approved</option>
            <option value="Converted">Converted</option>
          </select>
          <button
            type="button"
            (click)="printSelectedTogether()"
            [ngClass]="selectedQuoteIds().length >= 2 ? 'bg-slate-800 hover:bg-slate-900 text-white shadow-sm' : 'bg-slate-300 text-white hover:bg-slate-400'"
            class="px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Print selected together{{ selectedQuoteIds().length > 0 ? ' (' + selectedQuoteIds().length + ')' : '' }}
          </button>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 px-1">
          <p class="text-xs text-slate-500">Tick two or more quotations of the same customer to print them on one sheet.</p>
          @if (selectedQuoteIds().length > 0) {
            <button type="button" (click)="clearSelectedQuotes()" class="text-xs font-bold text-indigo-600 hover:underline cursor-pointer">
              Clear selected ({{ selectedQuoteIds().length }})
            </button>
          }
        </div>
      </div>

      <!-- Mobile Card List (< md) -->
      <div class="md:hidden space-y-3">
        @for (inq of inquiries(); track inq.id) {
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  @if (isAdmin()) {
                    <button type="button" (click)="openDetailView(inq)" class="text-indigo-700 font-extrabold text-sm hover:underline cursor-pointer">
                      {{ inq.inquiry_code }}
                    </button>
                  } @else {
                    <span class="font-extrabold text-sm text-slate-900">{{ inq.inquiry_code }}</span>
                  }
                  <span class="text-[11px] text-slate-400">Rev {{ inq.revision_no || 1 }}</span>
                </div>
                <p class="font-semibold text-sm text-slate-800 truncate mt-0.5">{{ inq.company_name || inq.customer_name || '—' }}</p>
                <p class="text-xs text-slate-500 truncate">{{ inq.part_name || '—' }} {{ inq.material_grade ? '• ' + inq.material_grade : '' }}</p>
              </div>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 shrink-0">{{ inq.status }}</span>
            </div>
            <div class="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
              <span class="text-slate-500">Qty: <strong class="text-slate-800">{{ inq.quantity }}</strong></span>
              @if (inq.latest_estimation; as le) {
                <span class="font-extrabold text-emerald-700 text-sm">₹{{ le.quoted_price | number: '1.0-2' }}</span>
              } @else {
                <span class="text-slate-400 font-semibold">Not Estimated</span>
              }
            </div>
            <div class="flex flex-wrap gap-1.5">
              @if (inq.status !== 'Approved' && inq.status !== 'Converted') {
                <button
                  (click)="openFlowModal(inq)"
                  [ngClass]="inq.process_flow ? 'bg-slate-100 text-slate-700' : 'bg-amber-500 text-white'"
                  class="flex-1 min-w-[85px] px-2.5 py-2 rounded-lg text-xs font-bold cursor-pointer"
                >
                  {{ inq.process_flow ? 'Flow ✓' : 'Select Flow' }}
                </button>
              }
              <button (click)="openEstimateModal(inq)" class="flex-1 min-w-[85px] px-2.5 py-2 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold cursor-pointer">
                {{ isQuoteLocked(inq) ? 'View Cost' : 'Cost Sheet' }}
              </button>
              <button (click)="openPdf(inq.id)" class="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer">PDF</button>
              @if (canDeleteQuotation()) {
                <button (click)="confirmDeleteQuotation(inq)" class="px-3 py-2 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer">Delete</button>
              }
            </div>
          </div>
        } @empty {
          <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-400">No quotations found.</div>
        }
      </div>

      <!-- Desktop Table (md+) -->
      <div class="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th class="px-3 py-3 w-10"></th>
                <th class="px-4 py-3">Quote No</th>
                <th class="px-4 py-3">Date</th>
                <th class="px-4 py-3">Customer</th>
                <th class="px-4 py-3">Part / Material</th>
                <th class="px-4 py-3">Qty</th>
                <th class="px-4 py-3">Quoted Price</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (inq of inquiries(); track inq.id) {
                <tr class="hover:bg-slate-50/70" [class.bg-indigo-50/40]="isQuoteSelected(inq.id)">
                  <td class="px-3 py-3">
                    <input
                      type="checkbox"
                      [checked]="isQuoteSelected(inq.id)"
                      (change)="toggleQuoteSelection(inq, $event)"
                      class="w-4 h-4 rounded border-slate-300 text-emerald-600 cursor-pointer"
                    />
                  </td>
                  <td class="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">
                    @if (isAdmin()) {
                      <button
                        type="button"
                        (click)="openDetailView(inq)"
                        class="text-indigo-700 hover:text-indigo-900 hover:underline font-extrabold cursor-pointer"
                        title="Open Quotation Details &amp; Approve"
                      >
                        {{ inq.inquiry_code }}
                      </button>
                    } @else {
                      <span>{{ inq.inquiry_code }}</span>
                    }
                    <span class="text-[11px] font-medium text-slate-400 ml-1">Rev {{ inq.revision_no || 1 }}</span>
                  </td>
                  <td class="px-4 py-3 whitespace-nowrap">
                    @if (getQuotationActivityDate(inq); as actDate) {
                      <div class="font-semibold text-slate-800 text-xs">{{ actDate | date: 'dd MMM yyyy' }}</div>
                      <div class="text-[11px] text-slate-400">{{ actDate | date: 'hh:mm a' }}</div>
                    } @else {
                      <span class="text-slate-400">—</span>
                    }
                  </td>
                  <td class="px-4 py-3">
                    <div class="font-semibold text-slate-800">{{ inq.company_name || inq.customer_name || '—' }}</div>
                    <div class="text-xs text-slate-500">{{ inq.mobile || inq.email || '' }}</div>
                  </td>
                  <td class="px-4 py-3">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="font-semibold text-slate-800">{{ inq.part_name || '—' }}</span>
                      @if (inq.quote_type === 'ASSEMBLY' || (inq.latest_estimation?.cost_breakdown?.items?.length || 0) > 1) {
                        <span class="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 text-[10px] font-extrabold">
                          ASSEMBLY ({{ inq.latest_estimation?.cost_breakdown?.items?.length || 'BOM' }})
                        </span>
                      }
                    </div>
                    <div class="text-xs text-slate-500">{{ inq.part_number || '' }} {{ inq.material_grade ? '• ' + inq.material_grade : '' }}</div>
                  </td>
                  <td class="px-4 py-3 font-semibold">{{ inq.quantity }}</td>
                  <td class="px-4 py-3 font-bold text-emerald-700 whitespace-nowrap">
                    @if (inq.latest_estimation; as le) {
                      <div>₹{{ le.quoted_price | number: '1.0-2' }}</div>
                      @if (le.currency && le.currency !== 'INR' && le.exchange_rate > 0) {
                        <div class="text-[11px] font-semibold text-indigo-600">
                          {{ le.currency === 'USD' ? '$' : '€' }} {{ (le.quoted_price / le.exchange_rate) | number: '1.2-2' }}
                        </div>
                      }
                    } @else {
                      <span class="text-slate-400 font-semibold">Not Estimated</span>
                    }
                  </td>
                  <td class="px-4 py-3">
                    <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">{{ inq.status }}</span>
                  </td>
                  <td class="px-4 py-3 text-right">
                    <div class="flex items-center justify-end gap-1.5 flex-wrap">
                      @if (inq.status !== 'Approved' && inq.status !== 'Converted') {
                        <button
                          (click)="openFlowModal(inq)"
                          [ngClass]="inq.process_flow ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-amber-500 text-white hover:bg-amber-600'"
                          class="px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          {{ inq.process_flow ? 'Flow ✓' : 'Select Flow' }}
                        </button>
                      }
                      <button (click)="openEstimateModal(inq)" class="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 cursor-pointer whitespace-nowrap">
                        {{ isQuoteLocked(inq) ? 'View Cost' : 'Cost Sheet' }}
                      </button>
                      <button (click)="openPdf(inq.id)" class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 cursor-pointer">
                        PDF
                      </button>
                      @if (canDeleteQuotation()) {
                        <button
                          type="button"
                          (click)="confirmDeleteQuotation(inq)"
                          class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                          title="Delete Quotation"
                        >
                          Delete
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="9" class="px-4 py-10 text-center text-slate-400">No quotations found.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      } @else if (detailTarget(); as q) {
        <!-- Admin Quotation Detail & Approval Screen -->
        <div class="space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <button
                type="button"
                (click)="detailTarget.set(null)"
                class="text-xs font-bold text-emerald-700 hover:underline cursor-pointer mb-1 inline-block"
              >
                ← Back to Quotations
              </button>
              <div class="flex items-center gap-3">
                <h1 class="text-2xl font-extrabold text-slate-900">{{ q.inquiry_code }}</h1>
                <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                  Rev {{ q.revision_no || 1 }} • {{ q.status }}
                </span>
              </div>
              <p class="text-xs text-slate-500 mt-0.5">
                Review quotation details, process flow, and costing. Approving sends this quotation directly to Job Cards (11-Stage).
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              @if (q.status === 'Converted' || q.route_card) {
                <span class="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
                  ✓ Approved &amp; Sent to Job Card
                </span>
                <button
                  type="button"
                  (click)="goToJobCards()"
                  class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                >
                  Open Job Cards →
                </button>
              } @else if (isAdmin()) {
                <label class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-bold cursor-pointer">
                  <input type="checkbox" [(ngModel)]="approveSendEmail" class="rounded border-blue-300" />
                  <span>Send Order Email</span>
                </label>
                <button
                  type="button"
                  (click)="approveAndCreateJobCard(q)"
                  [disabled]="approvingQuote()"
                  class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                >
                  {{ approvingQuote() ? 'Approving...' : '✓ Approve & Send to Job Card' }}
                </button>
              }
              <button
                type="button"
                (click)="openOrderConfirmationPdf(q.id)"
                class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shadow-sm"
              >
                Order Confirmation (PDF)
              </button>
              <button
                type="button"
                (click)="openPdf(q.id)"
                class="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Print / PDF
              </button>
              @if (canDeleteQuotation()) {
                <button
                  type="button"
                  (click)="confirmDeleteQuotation(q)"
                  class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer shadow-sm"
                >
                  Delete Quotation
                </button>
              }
            </div>
          </div>

          <!-- Summary Cards Row (like Image 2) -->
          <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-sm font-extrabold text-slate-900">Quotation Summary</h2>
                <p class="text-xs text-slate-500">Part, material, process flow &amp; pricing breakdown</p>
              </div>
              @if (q.process_flow; as pf) {
                <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                  @for (st of getFlowSteps(pf); track st.uid; let i = $index; let last = $last) {
                    <span class="px-2 py-0.5 rounded-full font-bold" [ngClass]="flowBadgeClass(st.stage)">
                      {{ i + 1 }}. {{ st.label || processLabel(st.stage) }}
                    </span>
                    @if (!last) { <span class="text-slate-300 font-bold">→</span> }
                  }
                </div>
              }
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div class="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p class="text-[11px] font-bold text-slate-500">Quantity</p>
                <p class="text-base font-extrabold text-slate-900 mt-0.5">{{ q.quantity }} Pcs</p>
              </div>
              <div class="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p class="text-[11px] font-bold text-slate-500">Material Grade</p>
                <p class="text-base font-extrabold text-slate-900 mt-0.5">{{ q.material_grade || '—' }}</p>
              </div>
              <div class="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p class="text-[11px] font-bold text-slate-500">RM Cost</p>
                <p class="text-base font-extrabold text-slate-900 mt-0.5">₹{{ (q.latest_estimation?.material_cost || 0) | number: '1.0-2' }}</p>
              </div>
              <div class="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p class="text-[11px] font-bold text-slate-500">Unit Price</p>
                <p class="text-base font-extrabold text-slate-900 mt-0.5">
                  ₹{{ (isAdmin() && adminQuotedPrice > 0 && q.quantity > 0 ? adminQuotedPrice / q.quantity : (q.latest_estimation?.unit_price || 0)) | number: '1.0-2' }}
                </p>
              </div>
              <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <p class="text-[11px] font-bold text-emerald-700">Quotation Amount (₹)</p>
                @if (isAdmin() && q.latest_estimation && !q.is_invoiced) {
                  <div class="flex items-center gap-1.5 mt-1">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      [(ngModel)]="adminQuotedPrice"
                      class="w-full px-2 py-1 rounded-lg border border-emerald-300 bg-white text-sm font-extrabold text-emerald-900"
                    />
                    <button
                      type="button"
                      (click)="saveAdminQuotedPrice(q)"
                      [disabled]="savingAmount()"
                      class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-extrabold cursor-pointer shrink-0"
                    >
                      {{ savingAmount() ? '...' : 'Save' }}
                    </button>
                  </div>
                } @else {
                  <p class="text-base font-extrabold text-emerald-800 mt-0.5">₹{{ (q.latest_estimation?.quoted_price || 0) | number: '1.0-2' }}</p>
                }
              </div>
            </div>
          </div>

          <!-- Customer & Part Details + Optional PO for Approval -->
          <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <label class="block text-xs font-bold text-slate-500 mb-1">Customer *</label>
              <div class="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800">
                {{ q.company_name || q.customer_name || '—' }}
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-500 mb-1">Contact / Mobile</label>
              <div class="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800">
                {{ q.mobile || q.email || '—' }}
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-500 mb-1">Part Name &amp; Number</label>
              <div class="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800">
                {{ q.part_name || '—' }} {{ q.part_number ? '(' + q.part_number + ')' : '' }}
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-500 mb-1">Customer PO No (Optional for Approval)</label>
              <input
                [(ngModel)]="approvePoNo"
                placeholder="e.g. PO-2026-101 (leave blank if pending)"
                [disabled]="q.status === 'Converted'"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold text-slate-800"
              />
            </div>
            @if (isAdmin()) {
              <div class="md:col-span-2">
                <label class="block text-xs font-bold text-slate-500 mb-1">Terms of Delivery (Shown on Quotation PDF)</label>
                <div class="flex flex-col sm:flex-row gap-2 items-start">
                  <textarea
                    [(ngModel)]="adminDeliveryTerms"
                    rows="2"
                    placeholder="NOTE: This is Order quantity actual qty will vary , refer Delivery note."
                    class="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-medium text-slate-800 text-sm"
                  ></textarea>
                  <button
                    type="button"
                    (click)="saveAdminDeliveryTerms(q)"
                    [disabled]="savingDeliveryTerms()"
                    class="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    {{ savingDeliveryTerms() ? 'Saving...' : 'Save Terms' }}
                  </button>
                </div>
                <p class="text-[11px] text-slate-400 mt-1">Leave blank to use default note on PDF, or enter custom Terms of Delivery.</p>
              </div>
            }
          </div>
        </div>
      }

      <!-- Step 1: Create Quotation Modal -->
      @if (showCreateModal()) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-2.5 sm:p-4">
          <div class="bg-white rounded-2xl max-w-lg w-full p-4 sm:p-6 space-y-4 shadow-2xl max-h-[92dvh] overflow-y-auto">
            <div>
              <span class="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">Step 1 of 3</span>
              <h2 class="text-lg font-bold text-slate-900">New Quotation / Inquiry</h2>
            </div>

            <!-- Quotation Type Selector: Single Part vs Multi-Part Assembly -->
            <div class="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                (click)="createForm.quote_type = 'SINGLE_PART'"
                [ngClass]="createForm.quote_type !== 'ASSEMBLY' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'"
                class="py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer"
              >
                1-Part Quotation
              </button>
              <button
                type="button"
                (click)="createForm.quote_type = 'ASSEMBLY'"
                [ngClass]="createForm.quote_type === 'ASSEMBLY' ? 'bg-white text-violet-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'"
                class="py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer"
              >
                Multi-Part Assembly (BOM)
              </button>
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
              <input
                [(ngModel)]="createForm.part_name"
                [placeholder]="createForm.quote_type === 'ASSEMBLY' ? 'Assembly Name * (e.g. Pressure Test Device)' : 'Part Name *'"
                class="px-3 py-2 border rounded-xl"
              />
              <input
                [(ngModel)]="createForm.part_number"
                [placeholder]="createForm.quote_type === 'ASSEMBLY' ? 'Assembly / Drawing No' : 'Part Number'"
                class="px-3 py-2 border rounded-xl"
              />
              <input
                [(ngModel)]="createForm.material_grade"
                [placeholder]="createForm.quote_type === 'ASSEMBLY' ? 'Primary Material (Optional)' : 'Material Grade (e.g. EN24)'"
                class="px-3 py-2 border rounded-xl"
              />
              <input
                type="number"
                min="1"
                [(ngModel)]="createForm.quantity"
                [placeholder]="createForm.quote_type === 'ASSEMBLY' ? 'No. of Assemblies' : 'Quantity'"
                class="px-3 py-2 border rounded-xl"
              />
              <textarea [(ngModel)]="createForm.notes" rows="2" placeholder="Notes / Specifications" class="col-span-2 px-3 py-2 border rounded-xl"></textarea>
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button (click)="showCreateModal.set(false)" class="px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer">Cancel</button>
              <button (click)="saveInquiry()" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer">Create Quote → Select Flow</button>
            </div>
          </div>
        </div>
      }

      <!-- Step 2: Multi-Pass Job Card Process Flow Builder Modal -->
      @if (flowTarget(); as target) {
        <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div class="bg-white rounded-2xl max-w-2xl w-full shadow-2xl max-h-[94dvh] flex flex-col overflow-hidden">
            <!-- Header -->
            <div class="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex items-start justify-between gap-3">
              <div>
                <span class="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">Step 2 of 3 • Multi-Pass Process Routing</span>
                <h2 class="text-lg font-extrabold text-slate-900">Build Job Card Process Flow — {{ target.inquiry_code }}</h2>
                <p class="text-xs text-slate-500 mt-0.5">
                  Add any process <strong>multiple times</strong> (e.g. CNC → Heat Treat → CNC → VMC → CNC) and arrange the exact order for <strong>{{ target.part_name || target.inquiry_code }}</strong>.
                </p>
              </div>
              <button type="button" (click)="flowTarget.set(null)" class="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-200 font-bold cursor-pointer">✕</button>
            </div>

            <!-- Scrollable Builder Body -->
            <div class="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <!-- Quick-Add Process Buttons -->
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

                    <!-- Per-Step Details for Heat Treat, Rusting & Coating -->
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
                        <!-- Multi-Process Sub-Steps under Heat Treatment -->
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

            <!-- Footer -->
            <div class="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex flex-wrap justify-end gap-2">
              <button (click)="flowTarget.set(null)" class="px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold cursor-pointer">Cancel</button>
              <button (click)="saveFlow(false)" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-bold cursor-pointer">Save Flow</button>
              <button (click)="saveFlow(true)" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer">Save Flow &amp; Open Cost Sheet →</button>
            </div>
          </div>
        </div>
      }

      <!-- Step 3: Flexible Single-Part & Multi-Part Assembly Cost Sheet Modal -->
      @if (estimateTarget(); as target) {
        @let flow = target.process_flow;
        @let live = getLiveCostSummary();
        <div class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5">
          <div class="bg-white rounded-2xl max-w-5xl w-full shadow-2xl max-h-[94dvh] flex flex-col overflow-hidden border border-slate-200/80">
            <!-- Modal Header -->
            <div class="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-white">
              <div>
                <span class="text-[10px] font-extrabold uppercase tracking-widest text-indigo-600">Step 3 of 3 • Cost Sheet</span>
                <h2 class="text-lg font-extrabold text-slate-900 leading-snug">
                  {{ estForm.quote_type === 'ASSEMBLY' ? 'Multi-Part Assembly' : '1-Part' }} Costing — {{ target.inquiry_code }}
                </h2>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <div class="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
                  <button
                    type="button"
                    (click)="switchQuoteType('SINGLE_PART')"
                    [ngClass]="estForm.quote_type !== 'ASSEMBLY' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'"
                    class="px-3 py-1 rounded-lg cursor-pointer transition-all"
                  >
                    1-Part
                  </button>
                  <button
                    type="button"
                    (click)="switchQuoteType('ASSEMBLY')"
                    [ngClass]="estForm.quote_type === 'ASSEMBLY' ? 'bg-white text-violet-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'"
                    class="px-3 py-1 rounded-lg cursor-pointer transition-all"
                  >
                    Assembly (BOM)
                  </button>
                </div>
                @if (target.status !== 'Approved' && target.status !== 'Converted') {
                  <button
                    type="button"
                    (click)="editFlowFromCostSheet(target)"
                    class="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Edit Flow
                  </button>
                }
                <button type="button" (click)="closeEstimateModal()" class="w-8 h-8 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 font-bold cursor-pointer">✕</button>
              </div>
            </div>

            <!-- Scrollable Body -->
            <div class="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 bg-slate-50/50">
              <!-- Top Control Strip: Process Route + Qty + Currency -->
              <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                <div class="lg:col-span-7 space-y-1.5">
                  <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                    Process Route ({{ getFlowSteps(flow).length }} Steps)
                  </span>
                  @if (flow) {
                    <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                      @for (st of getFlowSteps(flow); track st.uid; let i = $index; let last = $last) {
                        <span class="px-2 py-0.5 rounded-full font-bold" [ngClass]="flowBadgeClass(st.stage)">{{ i + 1 }}. {{ st.label || processLabel(st.stage) }}</span>
                        @if (!last) { <span class="text-slate-300 font-bold">→</span> }
                      }
                    </div>
                  }
                </div>
                <div class="lg:col-span-2">
                  <label class="block text-[11px] font-bold text-slate-500 mb-1">
                    {{ estForm.quote_type === 'ASSEMBLY' ? 'Assemblies' : 'Qty (Pcs)' }}
                  </label>
                  <input type="number" min="1" [(ngModel)]="estForm.quantity" class="w-full px-3 py-1.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white text-sm font-bold" />
                </div>
                <div class="lg:col-span-3 flex gap-2">
                  <div class="flex-1">
                    <label class="block text-[11px] font-bold text-slate-500 mb-1">Currency</label>
                    <select [(ngModel)]="estForm.currency" (ngModelChange)="onCurrencyChange($event)" class="w-full px-3 py-1.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white text-sm font-bold">
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                    </select>
                  </div>
                  @if (estForm.currency !== 'INR') {
                    <div class="w-24">
                      <label class="block text-[11px] font-bold text-indigo-600 mb-1">Rate (₹)</label>
                      <input type="number" min="1" step="0.01" [(ngModel)]="estForm.exchange_rate" class="w-full px-2.5 py-1.5 border border-indigo-200 rounded-xl bg-white text-sm font-bold" />
                    </div>
                  }
                </div>
              </div>

              <!-- Parts / Assembly Sub-Parts Section -->
              <div class="space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <h3 class="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    {{ estForm.quote_type === 'ASSEMBLY' ? 'Assembly Sub-Parts (BOM Items — ' + estForm.items.length + ')' : 'Part Material & Selected Process Costing (Per Piece)' }}
                  </h3>
                  @if (estForm.quote_type === 'ASSEMBLY') {
                    <button
                      type="button"
                      (click)="addCostItem()"
                      class="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer"
                    >
                      + Add Sub-Part
                    </button>
                  }
                </div>

                @for (item of estForm.items; track $index; let idx = $index) {
                  @let calc = computeItemCost(item, flow);
                  <div class="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                    <!-- Part Header -->
                    <div class="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <div class="flex items-center gap-2">
                        <span class="px-2 py-0.5 rounded-md bg-slate-800 text-white text-[11px] font-extrabold">
                          {{ estForm.quote_type === 'ASSEMBLY' ? 'Part #' + (idx + 1) : 'Part Costing' }}
                        </span>
                        <span class="text-xs font-bold text-slate-700">{{ item.part_name || 'Untitled Part' }}</span>
                      </div>
                      <div class="flex items-center gap-3 text-xs">
                        <span class="font-bold text-slate-600">Net RM: <strong class="text-slate-900">₹{{ calc.netRm | number: '1.0-2' }}</strong></span>
                        <span class="font-bold text-emerald-700">
                          Rate/Pc: <strong>₹{{ calc.unitRate | number: '1.0-2' }}</strong>
                          @if (estForm.quote_type === 'ASSEMBLY' && item.qty_per_assembly > 1) {
                            <span class="text-violet-700 ml-1">× {{ item.qty_per_assembly }} = ₹{{ calc.lineTotal | number: '1.0-2' }}</span>
                          }
                        </span>
                        @if (estForm.quote_type === 'ASSEMBLY' && estForm.items.length > 1) {
                          <button type="button" (click)="removeCostItem(idx)" class="text-rose-600 hover:underline font-bold cursor-pointer">Remove</button>
                        }
                      </div>
                    </div>

                    <div class="p-4 space-y-3.5 text-xs">
                      <!-- Part Identity (compact row; shown in full for Assembly, optional quick edit for Single Part) -->
                      @if (estForm.quote_type === 'ASSEMBLY') {
                        <div class="grid grid-cols-2 sm:grid-cols-6 gap-2.5 pb-3 border-b border-slate-100">
                          <div class="sm:col-span-2">
                            <label class="block font-bold text-slate-600 mb-1">Sub-Part Name *</label>
                            <input [(ngModel)]="item.part_name" placeholder="e.g. Support Plate / Shaft" class="w-full px-2.5 py-1.5 border rounded-lg" />
                          </div>
                          <div>
                            <label class="block font-bold text-slate-600 mb-1">Drg / Part No</label>
                            <input [(ngModel)]="item.drawing_no" placeholder="e.g. DAAF088011" class="w-full px-2.5 py-1.5 border rounded-lg" />
                          </div>
                          <div>
                            <label class="block font-bold text-slate-600 mb-1">Material Grade</label>
                            <input [(ngModel)]="item.material_grade" placeholder="e.g. EN24 / ALMG3" class="w-full px-2.5 py-1.5 border rounded-lg" />
                          </div>
                          <div>
                            <label class="block font-bold text-slate-600 mb-1">Size (mm)</label>
                            <input [(ngModel)]="item.size_text" placeholder="Ø65 × 80L" class="w-full px-2.5 py-1.5 border rounded-lg" />
                          </div>
                          <div>
                            <label class="block font-bold text-violet-700 mb-1">Qty / Assy</label>
                            <input type="number" min="1" [(ngModel)]="item.qty_per_assembly" class="w-full px-2.5 py-1.5 border-2 border-violet-200 rounded-lg font-bold" />
                          </div>
                        </div>
                      }

                      <!-- Raw Material Costing Block (Dual: By Weight + Scrap OR Direct ₹) -->
                      <div class="p-3 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <span class="font-extrabold text-slate-700 uppercase text-[11px]">Raw Material Cost (Per Pc)</span>
                          <div class="inline-flex rounded-lg bg-slate-200/80 p-0.5 text-[11px] font-bold">
                            <button
                              type="button"
                              (click)="item.rm_mode = 'WEIGHT'"
                              [ngClass]="item.rm_mode !== 'DIRECT' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'"
                              class="px-2 py-0.5 rounded-md cursor-pointer"
                            >
                              Weight × Rate (with Scrap)
                            </button>
                            <button
                              type="button"
                              (click)="item.rm_mode = 'DIRECT'"
                              [ngClass]="item.rm_mode === 'DIRECT' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'"
                              class="px-2 py-0.5 rounded-md cursor-pointer"
                            >
                              Direct ₹
                            </button>
                          </div>
                        </div>

                        @if (item.rm_mode !== 'DIRECT') {
                          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                            <div>
                              <label class="block font-bold text-slate-500 mb-1">Raw Weight (kg)</label>
                              <input type="number" min="0" step="any" [(ngModel)]="item.raw_weight_kg" class="w-full px-2.5 py-1.5 border rounded-lg bg-white" />
                            </div>
                            <div>
                              <label class="block font-bold text-slate-500 mb-1">RM Rate (₹/kg)</label>
                              <input type="number" min="0" step="any" [(ngModel)]="item.rm_rate_per_kg" class="w-full px-2.5 py-1.5 border rounded-lg bg-white" />
                            </div>
                            @if (isAdmin()) {
                              <div>
                                <label class="block font-bold text-amber-800 mb-1 flex items-center gap-1">
                                  <span>Scrap Wt (kg)</span>
                                  <span class="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[9px] font-extrabold uppercase">Hidden</span>
                                </label>
                                <input type="number" min="0" step="any" [(ngModel)]="item.scrap_weight_kg" class="w-full px-2.5 py-1.5 border border-amber-300 rounded-lg bg-amber-50/40" />
                              </div>
                              <div>
                                <label class="block font-bold text-amber-800 mb-1 flex items-center gap-1">
                                  <span>Scrap Rate (₹/kg)</span>
                                  <span class="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[9px] font-extrabold uppercase">Hidden</span>
                                </label>
                                <input type="number" min="0" step="any" [(ngModel)]="item.scrap_rate_per_kg" class="w-full px-2.5 py-1.5 border border-amber-300 rounded-lg bg-amber-50/40" />
                              </div>
                            }
                          </div>
                          @if (isAdmin() && (item.scrap_weight_kg > 0 || item.scrap_rate_per_kg > 0)) {
                            <div class="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                              <span class="font-semibold">🔒 Internal Only (Hidden from customer PDF &amp; email):</span>
                              <span class="font-bold">
                                Gross RM ₹{{ ((item.raw_weight_kg || 0) * (item.rm_rate_per_kg || 0)) | number: '1.0-2' }}
                                − Scrap ₹{{ ((item.scrap_weight_kg || 0) * (item.scrap_rate_per_kg || 0)) | number: '1.0-2' }}
                                = Net RM ₹{{ computeItemCost(item, flow).netRm | number: '1.0-2' }}
                              </span>
                            </div>
                          }
                        } @else {
                          <div class="max-w-xs">
                            <label class="block font-bold text-slate-500 mb-1">Direct Raw Material Cost (₹ / Pc)</label>
                            <input type="number" min="0" step="any" [(ngModel)]="item.direct_rm_cost" class="w-full px-2.5 py-1.5 border rounded-lg bg-white font-bold" />
                          </div>
                        }
                      </div>

                      <!-- Ordered Process Step Cost Cards (Matches Every Step in Step 2 Flow — Including Multiple CNC/VMC Passes!) -->
                      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        @for (sc of item.step_costs; track sc.uid; let sIdx = $index) {
                          <div class="p-2.5 rounded-xl border space-y-1.5" [ngClass]="flowCardBorderClass(sc.stage)">
                            <div class="flex items-center justify-between gap-1">
                              <span class="font-extrabold text-slate-800 truncate" [title]="sc.label">
                                <span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-slate-900 text-white mr-1">{{ sIdx + 1 }}</span>
                                {{ sc.label }}
                              </span>
                              @if (sc.stage === 'CNC_QC' || sc.stage === 'VMC_QC') {
                                <button
                                  type="button"
                                  (click)="sc.calc_mode = sc.calc_mode === 'DIRECT' ? 'TIME' : 'DIRECT'"
                                  class="text-[10px] font-bold text-indigo-700 underline cursor-pointer shrink-0"
                                >
                                  {{ sc.calc_mode === 'DIRECT' ? 'Mins × ₹' : 'Direct ₹' }}
                                </button>
                              } @else if (sc.stage === 'HEAT_TREATMENT') {
                                <button
                                  type="button"
                                  (click)="sc.calc_mode = sc.calc_mode === 'WEIGHT' ? 'DIRECT' : 'WEIGHT'"
                                  class="text-[10px] font-bold text-amber-700 underline cursor-pointer shrink-0"
                                >
                                  {{ sc.calc_mode === 'WEIGHT' ? 'Direct ₹' : 'Wt × ₹/kg' }}
                                </button>
                              }
                            </div>

                            @if (sc.stage === 'CNC_QC' || sc.stage === 'VMC_QC') {
                              @if (sc.calc_mode !== 'DIRECT') {
                                <div class="grid grid-cols-2 gap-1.5">
                                  <div>
                                    <label class="block text-[10px] font-bold text-slate-500">Minutes</label>
                                    <input type="number" min="0" step="any" [(ngModel)]="sc.mins" class="w-full px-2 py-1 border rounded-lg bg-white" />
                                  </div>
                                  <div>
                                    <label class="block text-[10px] font-bold text-slate-500">₹ / min</label>
                                    <input type="number" min="0" step="any" [(ngModel)]="sc.rate_per_min" class="w-full px-2 py-1 border rounded-lg bg-white" />
                                  </div>
                                </div>
                              } @else {
                                <div>
                                  <label class="block text-[10px] font-bold text-slate-500">Direct Cost (₹)</label>
                                  <input type="number" min="0" step="any" [(ngModel)]="sc.direct_cost" class="w-full px-2 py-1 border rounded-lg bg-white font-bold" />
                                </div>
                              }
                            } @else if (sc.stage === 'HEAT_TREATMENT') {
                              @if (sc.calc_mode === 'WEIGHT') {
                                <div>
                                  <label class="block text-[10px] font-bold text-slate-500">Rate (₹/kg × {{ item.raw_weight_kg || 0 }} kg)</label>
                                  <input type="number" min="0" step="any" [(ngModel)]="sc.weight_rate_per_kg" class="w-full px-2 py-1 border rounded-lg bg-white" />
                                </div>
                              } @else {
                                <div>
                                  <label class="block text-[10px] font-bold text-slate-500">Direct HT Cost (₹)</label>
                                  <input type="number" min="0" step="any" [(ngModel)]="sc.direct_cost" class="w-full px-2 py-1 border rounded-lg bg-white font-bold" />
                                </div>
                              }
                            } @else if (sc.stage === 'RUSTING' || sc.stage === 'COATING') {
                              <div>
                                <label class="block text-[10px] font-bold text-slate-500">Cost (₹)</label>
                                <input type="number" min="0" step="any" [(ngModel)]="sc.direct_cost" class="w-full px-2 py-1 border rounded-lg bg-white font-bold" />
                              </div>
                            } @else {
                              <div class="space-y-1.5">
                                <select [(ngModel)]="sc.calc_mode" class="w-full px-2 py-1 border rounded-lg bg-white text-[10px] font-bold text-indigo-700">
                                  <option value="HOURLY">Hourly (Hrs × ₹/hr)</option>
                                  <option value="AREA_MM">Area / Length (mm × ₹/mm)</option>
                                  <option value="DIRECT">Direct ₹</option>
                                </select>
                                @if (sc.calc_mode === 'HOURLY') {
                                  <div class="grid grid-cols-2 gap-1.5">
                                    <div>
                                      <label class="block text-[10px] font-bold text-slate-500">Hours</label>
                                      <input type="number" min="0" step="any" [(ngModel)]="sc.hours" class="w-full px-2 py-1 border rounded-lg bg-white" />
                                    </div>
                                    <div>
                                      <label class="block text-[10px] font-bold text-slate-500">₹ / hr</label>
                                      <input type="number" min="0" step="any" [(ngModel)]="sc.rate_per_hour" class="w-full px-2 py-1 border rounded-lg bg-white" />
                                    </div>
                                  </div>
                                } @else if (sc.calc_mode === 'AREA_MM') {
                                  <div class="grid grid-cols-2 gap-1.5">
                                    <div>
                                      <label class="block text-[10px] font-bold text-slate-500">Area / Len (mm)</label>
                                      <input type="number" min="0" step="any" [(ngModel)]="sc.area_mm" class="w-full px-2 py-1 border rounded-lg bg-white" />
                                    </div>
                                    <div>
                                      <label class="block text-[10px] font-bold text-slate-500">₹ / mm</label>
                                      <input type="number" min="0" step="any" [(ngModel)]="sc.rate_per_mm" class="w-full px-2 py-1 border rounded-lg bg-white" />
                                    </div>
                                  </div>
                                } @else {
                                  <div>
                                    <label class="block text-[10px] font-bold text-slate-500">Direct Cost (₹)</label>
                                    <input type="number" min="0" step="any" [(ngModel)]="sc.direct_cost" class="w-full px-2 py-1 border rounded-lg bg-white font-bold" />
                                  </div>
                                }
                              </div>
                            }

                            <div class="text-[10px] font-extrabold text-slate-700 text-right">
                              = ₹{{ computeStepCost(sc, item.raw_weight_kg) | number: '1.0-2' }}
                            </div>
                          </div>
                        }

                        <!-- Optional Extras: Other Ops (Grinding/Milling/Drilling/Welding), Bought-Out & Marking -->
                        <div class="p-2.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
                          <span class="font-extrabold text-slate-700 block">Other Ops / Grinding / Welding (₹)</span>
                          <input type="number" min="0" step="any" [(ngModel)]="item.other_ops_cost" placeholder="0" class="w-full px-2 py-1 border rounded-lg bg-white" />
                        </div>

                        <div class="p-2.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
                          <span class="font-extrabold text-slate-700 block">Bought-Out Parts (₹, Opt)</span>
                          <input type="number" min="0" step="any" [(ngModel)]="item.bought_out_cost" placeholder="Springs, nuts, seals..." class="w-full px-2 py-1 border rounded-lg bg-white" />
                        </div>

                        <div class="p-2.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
                          <span class="font-extrabold text-slate-700 block">Marking Cost (₹)</span>
                          <input type="number" min="0" step="any" [(ngModel)]="item.marking_cost" placeholder="0" class="w-full px-2 py-1 border rounded-lg bg-white" />
                        </div>
                      </div>
                    </div>
                  </div>
                }
              </div>

              <!-- Editable Overheads & Profit Margin (%) Section -->
              <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 class="text-xs font-extrabold uppercase tracking-wider text-slate-700">Editable Overheads &amp; Profit Margin (%)</h3>
                    <p class="text-[11px] text-slate-500">All percentages are flexible — change any value or set to 0% per quotation.</p>
                  </div>
                  <div class="flex gap-1.5 text-[11px]">
                    <button
                      type="button"
                      (click)="applyOverheadPreset('STANDARD')"
                      class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-bold text-slate-700 cursor-pointer"
                    >
                      Standard Defaults
                    </button>
                    <button
                      type="button"
                      (click)="applyOverheadPreset('ZERO')"
                      class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-bold text-slate-700 cursor-pointer"
                    >
                      Clear Overheads (0%)
                    </button>
                  </div>
                </div>

                <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-xs">
                  <div>
                    <label class="block font-bold text-slate-600 mb-1">RM Trans %</label>
                    <input type="number" min="0" step="0.25" [(ngModel)]="estForm.overheads.rm_transport_pct" class="w-full px-2 py-1.5 border rounded-lg bg-white" />
                  </div>
                  <div>
                    <label class="block font-bold text-slate-600 mb-1">RM Test %</label>
                    <input type="number" min="0" step="0.25" [(ngModel)]="estForm.overheads.rm_testing_pct" class="w-full px-2 py-1.5 border rounded-lg bg-white" />
                  </div>
                  <div>
                    <label class="block font-bold text-slate-600 mb-1">Conv %</label>
                    <input type="number" min="0" step="0.25" [(ngModel)]="estForm.overheads.rm_conversion_pct" class="w-full px-2 py-1.5 border rounded-lg bg-white" />
                  </div>
                  <div>
                    <label class="block font-bold text-slate-600 mb-1">Cutting %</label>
                    <input type="number" min="0" step="0.25" [(ngModel)]="estForm.overheads.rm_cutting_pct" class="w-full px-2 py-1.5 border rounded-lg bg-white" />
                  </div>
                  <div>
                    <label class="block font-bold text-rose-700 mb-1">Rejection %</label>
                    <input type="number" min="0" step="0.5" [(ngModel)]="estForm.overheads.rejection_pct" class="w-full px-2 py-1.5 border border-rose-200 rounded-lg bg-white" />
                  </div>
                  <div>
                    <label class="block font-bold text-slate-600 mb-1">FG Trans %</label>
                    <input type="number" min="0" step="0.5" [(ngModel)]="estForm.overheads.fg_transport_pct" class="w-full px-2 py-1.5 border rounded-lg bg-white" />
                  </div>
                  <div>
                    <label class="block font-bold text-slate-600 mb-1">Packing %</label>
                    <input type="number" min="0" step="0.25" [(ngModel)]="estForm.overheads.packing_pct" class="w-full px-2 py-1.5 border rounded-lg bg-white" />
                  </div>
                  <div>
                    <label class="block font-extrabold text-emerald-700 mb-1">Profit %</label>
                    <input type="number" min="0" step="1" [(ngModel)]="estForm.overheads.profit_margin_pct" class="w-full px-2 py-1.5 border-2 border-emerald-300 rounded-lg bg-white font-bold" />
                  </div>
                </div>
              </div>
            </div>

            <!-- Live Commercial Summary Footer (With Manual Final Price Override!) -->
            <div class="px-6 py-4 bg-slate-900 text-white border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div class="flex flex-wrap items-center gap-5 text-xs">
                <div>
                  <span class="text-slate-400 block">Mfg Cost (Total)</span>
                  <span class="text-sm font-bold text-slate-100">₹{{ live.totalCostInr | number: '1.0-2' }}</span>
                </div>
                <div>
                  <span class="text-slate-400 block">{{ estForm.quote_type === 'ASSEMBLY' ? 'Per Assembly' : 'Unit Price' }}</span>
                  <span class="text-base font-extrabold text-emerald-400">₹{{ live.finalUnitInr | number: '1.0-2' }}</span>
                  @if (estForm.currency !== 'INR') {
                    <span class="ml-1.5 text-sky-300 font-bold">
                      ({{ estForm.currency === 'USD' ? '$' : '€' }}{{ live.finalUnitForeign | number: '1.2-2' }})
                    </span>
                  }
                </div>
                <div>
                  <span class="text-slate-400 block">Quoted Total ({{ estForm.quantity || 1 }} {{ estForm.quote_type === 'ASSEMBLY' ? 'Assy' : 'Pcs' }})</span>
                  <span class="text-lg font-extrabold text-white">₹{{ live.finalTotalInr | number: '1.0-2' }}</span>
                  @if (estForm.currency !== 'INR') {
                    <span class="ml-1.5 text-sky-300 font-bold text-sm">
                      ({{ estForm.currency === 'USD' ? '$' : '€' }}{{ live.finalTotalForeign | number: '1.2-2' }})
                    </span>
                  }
                </div>
                <div class="min-w-[175px]">
                  <label class="text-[10px] font-bold text-amber-300 block mb-0.5">Final Price Override (₹, Optional)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    [(ngModel)]="estForm.manual_quoted_price"
                    placeholder="Auto: ₹{{ live.calcTotalInr | number: '1.0-0' }}"
                    class="w-full px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-600 text-white text-xs font-bold placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div class="flex items-center gap-2">
                <button type="button" (click)="closeEstimateModal()" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold cursor-pointer">
                  {{ isQuoteLocked(target) ? 'Close' : 'Cancel' }}
                </button>
                @if (!isQuoteLocked(target)) {
                  <button type="button" (click)="saveEstimation()" class="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-extrabold shadow-lg cursor-pointer">
                    Calculate &amp; Save
                  </button>
                } @else {
                  <span class="px-4 py-2 rounded-xl bg-emerald-900/60 border border-emerald-500/40 text-emerald-300 text-xs font-extrabold">
                    🔒 Locked ({{ target.status }})
                  </span>
                }
              </div>
            </div>
          </div>
        </div>
      }

      <!-- 1-Click Convert to Customer PO & Job Card Modal -->
      @if (convertTarget(); as target) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-2.5 sm:p-4">
          <div class="bg-white rounded-2xl max-w-xl w-full p-4 sm:p-6 space-y-4 shadow-2xl max-h-[92dvh] overflow-y-auto">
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

            <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
              <label class="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input type="checkbox" [(ngModel)]="convertSendEmail" class="rounded border-slate-300" />
                <span>Send Order Confirmed email to customer</span>
              </label>
              <div class="flex gap-2">
                <button (click)="convertTarget.set(null)" class="px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer">Cancel</button>
                <button (click)="confirmConvert()" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer">Generate Job Card</button>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Centered System Popup: Raw Material Stock Not Available -->
      @if (showStockPopup()) {
        <div class="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4">
          <div class="bg-white rounded-2xl max-w-lg w-full p-4 sm:p-6 space-y-4 shadow-2xl border border-rose-200 max-h-[92dvh] overflow-y-auto">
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
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly dialogs = inject(DialogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  inquiries = signal<any[]>([]);
  customers = signal<any[]>([]);
  vendors = signal<any[]>([]);
  search = '';
  statusFilter = '';

  showCreateModal = signal(false);
  detailTarget = signal<any>(null);
  approvingQuote = signal(false);
  savingAmount = signal(false);
  savingDeliveryTerms = signal(false);
  approvePoNo = '';
  approveSendEmail = false;
  convertSendEmail = false;
  adminQuotedPrice = 0;
  adminDeliveryTerms = '';
  flowTarget = signal<any>(null);
  estimateTarget = signal<any>(null);
  convertTarget = signal<any>(null);

  isAdmin(): boolean {
    return this.auth.hasRole(['ADMIN', 'Admin', 'admin']);
  }

  isQuoteLocked(inq: any): boolean {
    if (!inq) return true;
    if (inq.is_invoiced) return true;
    if (inq.status === 'Approved' || inq.status === 'Converted') {
      return !this.isAdmin();
    }
    return false;
  }

  canDeleteQuotation(): boolean {
    return (
      this.isAdmin() ||
      this.auth.hasPermission('inquiries.delete') ||
      this.auth.hasPermission('quotation.delete')
    );
  }

  confirmDeleteQuotation(inq: any): void {
    if (!inq || !this.canDeleteQuotation()) return;
    this.dialogs
      .confirm({
        title: `Delete Quotation ${inq.inquiry_code}?`,
        message:
          inq.status === 'Converted'
            ? 'This quotation is marked Converted. If a Job Card is linked, delete the Job Card first before deleting this quotation.'
            : 'This will permanently delete the quotation along with its drawings and cost estimations. This action cannot be undone.',
        tone: 'danger',
        confirmText: 'Delete Quotation',
      })
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.api.delete<any>(`inquiries/${inq.id}`).subscribe({
          next: (res) => {
            this.notify.success(res?.message || `Quotation ${inq.inquiry_code} deleted`);
            if (this.detailTarget()?.id === inq.id) {
              this.detailTarget.set(null);
            }
            this.loadInquiries();
          },
          error: (err) => this.notify.error(err?.error?.error || 'Failed to delete quotation'),
        });
      });
  }

  openDetailView(inq: any): void {
    if (!this.isAdmin()) return;
    this.approvePoNo = inq?.customer_po_no || '';
    this.adminQuotedPrice = Number(inq?.latest_estimation?.quoted_price || 0);
    this.adminDeliveryTerms = inq?.notes || '';
    this.detailTarget.set(inq);
  }

  saveAdminDeliveryTerms(q: any): void {
    if (!this.isAdmin() || !q) return;
    this.savingDeliveryTerms.set(true);
    this.api.patch<any>(`inquiries/${q.id}/delivery-terms`, { notes: this.adminDeliveryTerms }).subscribe({
      next: (res) => {
        this.savingDeliveryTerms.set(false);
        const updated = res?.inquiry || { ...q, notes: this.adminDeliveryTerms.trim() || null };
        this.detailTarget.set(updated);
        this.inquiries.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
        this.notify.success('Terms of Delivery updated!');
      },
      error: (err) => {
        this.savingDeliveryTerms.set(false);
        this.notify.error(err.error?.error || 'Failed to update Terms of Delivery');
      },
    });
  }

  saveAdminQuotedPrice(q: any): void {
    if (!this.isAdmin() || !q) return;
    const price = Number(this.adminQuotedPrice);
    if (!Number.isFinite(price) || price < 0) {
      this.notify.error('Please enter a valid quotation amount.');
      return;
    }
    this.savingAmount.set(true);
    this.api.patch<any>(`inquiries/${q.id}/estimation-amount`, { quoted_price: price }).subscribe({
      next: (res) => {
        this.savingAmount.set(false);
        const updated = res?.inquiry || {
          ...q,
          latest_estimation: {
            ...q.latest_estimation,
            quoted_price: price,
            unit_price: q.quantity > 0 ? price / q.quantity : price,
          },
        };
        this.detailTarget.set(updated);
        this.inquiries.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
        this.notify.success('Quotation amount updated!');
      },
      error: (err) => {
        this.savingAmount.set(false);
        this.notify.error(err.error?.error || 'Failed to update quotation amount');
      },
    });
  }

  goToJobCards(): void {
    this.detailTarget.set(null);
    this.router.navigate(['/route-cards']);
  }

  approveAndCreateJobCard(inq: any): void {
    if (!this.isAdmin() || !inq) return;
    if (!inq.process_flow) {
      this.notify.error('Please select and save the Process Flow before approving.');
      return;
    }
    this.approvingQuote.set(true);
    const payload: any = {
      customer_po_no: this.approvePoNo.trim() || undefined,
      priority: 'Normal',
      send_customer_email: !!this.approveSendEmail,
      ...this.defaultFlowForm(inq.process_flow, inq.latest_estimation),
    };
    if (!payload.heat_treatment_vendor_id) delete payload.heat_treatment_vendor_id;
    if (!payload.rusting_vendor_id) delete payload.rusting_vendor_id;
    if (!payload.coating_vendor_id) delete payload.coating_vendor_id;

    this.api.post<any>(`inquiries/${inq.id}/convert-to-route-card`, payload).subscribe({
      next: (res) => {
        this.approvingQuote.set(false);
        const rcNo = res?.route_card?.route_card_no || res?.data?.route_card_no || '';
        this.notify.success(`Quotation ${inq.inquiry_code} approved! Job Card ${rcNo} created at initial stage.`);
        const updated = { ...inq, status: 'Converted', route_card: res?.route_card || res?.data || { route_card_no: rcNo } };
        this.detailTarget.set(updated);
        this.loadInquiries();
      },
      error: (err) => {
        this.approvingQuote.set(false);
        this.notify.error(err.error?.error || 'Failed to approve quotation & create job card');
      },
    });
  }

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

  flowSteps = signal<any[]>([]);
  private stepUidCounter = 0;

  createForm: any = { quote_type: 'SINGLE_PART', customer_id: '', company_name: '', mobile: '', email: '', part_name: '', part_number: '', material_grade: '', quantity: 10, notes: '' };
  flowForm: any = this.defaultFlowForm();
  estForm: any = { quote_type: 'SINGLE_PART', quantity: 1, currency: 'INR', exchange_rate: 1, overheads: this.defaultOverheads('STANDARD'), manual_quoted_price: '', items: [] };
  convertForm: any = {
    customer_po_no: '',
    due_date: '',
    priority: 'Normal',
    ...this.defaultFlowForm(),
  };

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

  getFlowSteps(flow: any): any[] {
    if (!flow) return [];
    if (Array.isArray(flow.steps) && flow.steps.length > 0) {
      return flow.steps.map((s: any, idx: number) => ({
        step_no: s.step_no || idx + 1,
        uid: s.uid || `step_${idx + 1}_${String(s.stage || 'proc').toLowerCase()}`,
        stage: s.stage,
        label: s.label || `${this.stageDefaultName(s.stage)} #${idx + 1}`,
        mode: s.mode || (s.stage === 'COATING' ? 'VENDOR' : 'IN_HOUSE'),
        sub_type:
          s.sub_type ||
          (s.stage === 'RUSTING' ? 'Anti-Rust Oil Dip' : s.stage === 'COATING' ? 'Black Oxide' : null),
        vendor_id: s.vendor_id ?? '',
        department: s.department ?? '',
      }));
    }
    return this.orderedSelectedFlowKeys(flow).map((stage, idx) => ({
      step_no: idx + 1,
      uid: `legacy_${idx + 1}_${stage.toLowerCase()}`,
      stage,
      label: `${this.stageDefaultName(stage)} #1`,
      mode:
        stage === 'HEAT_TREATMENT'
          ? flow.heat_treatment_mode || 'IN_HOUSE'
          : stage === 'RUSTING'
            ? flow.rusting_mode || 'IN_HOUSE'
            : stage === 'COATING'
              ? flow.coating_mode || 'VENDOR'
              : 'IN_HOUSE',
      sub_type:
        stage === 'RUSTING'
          ? flow.rusting_type || 'Anti-Rust Oil Dip'
          : stage === 'COATING'
            ? flow.coating_type && flow.coating_type !== 'None'
              ? flow.coating_type
              : 'Black Oxide'
            : null,
      vendor_id:
        stage === 'HEAT_TREATMENT'
          ? flow.heat_treatment_vendor_id ?? ''
          : stage === 'RUSTING'
            ? flow.rusting_vendor_id ?? ''
            : stage === 'COATING'
              ? flow.coating_vendor_id ?? ''
              : '',
      department:
        stage === 'HEAT_TREATMENT'
          ? flow.heat_treatment_department ?? ''
          : stage === 'RUSTING'
            ? flow.rusting_department ?? ''
            : stage === 'COATING'
              ? flow.coating_department ?? ''
              : '',
    }));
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
        stage === 'RUSTING' ? 'Anti-Rust Oil Dip' : stage === 'COATING' ? 'Black Oxide' : null,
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

  private returnToUrl: string | null = null;

  ngOnInit(): void {
    this.loadInquiries();
    this.api.get<any>('customers', { limit: 200 }).subscribe({
      next: (res) => this.customers.set(res.customers || []),
    });
    this.api.get<any>('vendors', { limit: 200 }).subscribe({
      next: (res) => this.vendors.set(res.vendors || res.data || []),
    });
    const openId = parseInt(this.route.snapshot.queryParamMap.get('openCostSheet') || '', 10);
    this.returnToUrl = this.route.snapshot.queryParamMap.get('returnTo');
    if (!Number.isNaN(openId) && openId > 0) {
      this.api.get<any>(`inquiries/${openId}`).subscribe({
        next: (inq) => {
          if (inq?.id) this.openEstimateModal(inq);
        },
      });
    }
  }

  closeEstimateModal(): void {
    this.estimateTarget.set(null);
    if (this.returnToUrl) {
      const targetUrl = this.returnToUrl;
      this.returnToUrl = null;
      this.router.navigateByUrl(targetUrl);
    }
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
    this.createForm = {
      quote_type: 'SINGLE_PART',
      customer_id: '',
      company_name: '',
      mobile: '',
      email: '',
      part_name: '',
      part_number: '',
      material_grade: '',
      quantity: 10,
      notes: '',
    };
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
    const initialSteps = inq.process_flow
      ? this.getFlowSteps(inq.process_flow)
      : this.getFlowSteps(this.flowForm);
    this.flowSteps.set(
      initialSteps.length > 0
        ? initialSteps.map((s) => ({ ...s }))
        : [
            {
              step_no: 1,
              uid: this.nextStepUid('CNC_QC'),
              stage: 'CNC_QC',
              label: 'CNC #1',
              mode: 'IN_HOUSE',
              sub_type: null,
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
              vendor_id: '',
              department: '',
            },
          ]
    );
    this.flowTarget.set(inq);
  }

  saveFlow(openCostSheetAfter: boolean): void {
    const target = this.flowTarget();
    if (!target) return;
    const steps = this.flowSteps();
    if (!steps.length) {
      this.notify.error('Please add at least one manufacturing process step to the Job Card Process Flow.');
      return;
    }

    const payload = {
      steps: steps.map((s, idx) => ({
        step_no: idx + 1,
        uid: s.uid || this.nextStepUid(s.stage),
        stage: s.stage,
        label: String(s.label || '').trim() || `${this.stageDefaultName(s.stage)} #${idx + 1}`,
        mode: s.mode || (s.stage === 'COATING' ? 'VENDOR' : 'IN_HOUSE'),
        sub_type:
          s.stage === 'RUSTING'
            ? s.sub_type || 'Anti-Rust Oil Dip'
            : s.stage === 'COATING'
              ? s.sub_type || 'Black Oxide'
              : null,
        vendor_id: s.mode === 'VENDOR' && s.vendor_id ? Number(s.vendor_id) : null,
        department: s.mode === 'IN_HOUSE' && s.department ? String(s.department).trim() : null,
      })),
    };

    this.api.patch<any>(`inquiries/${target.id}/process-flow`, payload).subscribe({
      next: (res) => {
        const updated = res?.inquiry || { ...target, process_flow: payload };
        this.notify.success(`Process Flow saved (${steps.length} steps) for ${updated.inquiry_code}`);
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

  private defaultOverheads(preset: 'STANDARD' | 'ZERO' = 'STANDARD'): any {
    if (preset === 'ZERO') {
      return {
        rm_transport_pct: 0,
        rm_testing_pct: 0,
        rm_conversion_pct: 0,
        rm_cutting_pct: 0,
        rejection_pct: 0,
        fg_transport_pct: 0,
        packing_pct: 0,
        profit_margin_pct: 20,
      };
    }
    return {
      rm_transport_pct: 2,
      rm_testing_pct: 1,
      rm_conversion_pct: 0.25,
      rm_cutting_pct: 1,
      rejection_pct: 10,
      fg_transport_pct: 3,
      packing_pct: 1.5,
      profit_margin_pct: 20,
    };
  }

  computeStepCost(sc: any, rawWeightKg: any): number {
    if (!sc) return 0;
    const rawWt = Math.max(0, Number(rawWeightKg || 0));
    if (sc.stage === 'CNC_QC' || sc.stage === 'VMC_QC') {
      return sc.calc_mode === 'DIRECT'
        ? this.round2(Math.max(0, Number(sc.direct_cost || 0)))
        : this.round2(Math.max(0, Number(sc.mins || 0)) * Math.max(0, Number(sc.rate_per_min || 0)));
    }
    if (sc.stage === 'HEAT_TREATMENT') {
      return sc.calc_mode === 'WEIGHT'
        ? this.round2(rawWt * Math.max(0, Number(sc.weight_rate_per_kg || 0)))
        : this.round2(Math.max(0, Number(sc.direct_cost || 0)));
    }
    if (sc.calc_mode === 'HOURLY') {
      return this.round2(Math.max(0, Number(sc.hours || 0)) * Math.max(0, Number(sc.rate_per_hour || 0)));
    }
    if (sc.calc_mode === 'AREA_MM') {
      return this.round2(Math.max(0, Number(sc.area_mm || 0)) * Math.max(0, Number(sc.rate_per_mm || 0)));
    }
    return this.round2(Math.max(0, Number(sc.direct_cost || 0)));
  }

  private buildStepCostsForItem(flow: any, existingStepCosts?: any[], legacySeed?: any): any[] {
    const steps = this.getFlowSteps(flow);
    const existingList = Array.isArray(existingStepCosts) ? existingStepCosts : [];
    const byUid = new Map<string, any>();
    const byStageBuckets = new Map<string, any[]>();
    for (const sc of existingList) {
      if (sc?.uid) byUid.set(String(sc.uid), sc);
      const st = String(sc?.stage || '');
      if (!byStageBuckets.has(st)) byStageBuckets.set(st, []);
      byStageBuckets.get(st)!.push(sc);
    }

    const stageSeenCount: Record<string, number> = {};
    return steps.map((step, idx) => {
      const stage = String(step.stage || '');
      const occ = stageSeenCount[stage] || 0;
      stageSeenCount[stage] = occ + 1;

      const matched =
        byUid.get(String(step.uid)) ||
        (byStageBuckets.get(stage) ? byStageBuckets.get(stage)![occ] : null) ||
        null;

      if (matched) {
        return {
          step_no: idx + 1,
          uid: step.uid,
          stage,
          label: step.label || `${this.stageDefaultName(stage)} #${occ + 1}`,
          calc_mode:
            stage === 'CNC_QC' || stage === 'VMC_QC'
              ? matched.calc_mode === 'DIRECT'
                ? 'DIRECT'
                : 'TIME'
              : stage === 'HEAT_TREATMENT'
                ? matched.calc_mode === 'WEIGHT'
                  ? 'WEIGHT'
                  : 'DIRECT'
                : 'DIRECT',
          mins: Number(matched.mins ?? (stage === 'CNC_QC' || stage === 'VMC_QC' ? 30 : 0)),
          rate_per_min: Number(matched.rate_per_min ?? (stage === 'CNC_QC' ? 6 : stage === 'VMC_QC' ? 13.33 : 0)),
          weight_rate_per_kg: Number(matched.weight_rate_per_kg ?? (stage === 'HEAT_TREATMENT' ? 50 : 0)),
          direct_cost: Number(matched.direct_cost ?? 0),
        };
      }

      // First occurrence can inherit legacy flat fields if opening an older quotation
      const useLegacy = occ === 0 && legacySeed;
      if (stage === 'CNC_QC') {
        return {
          step_no: idx + 1,
          uid: step.uid,
          stage,
          label: step.label || `CNC #${occ + 1}`,
          calc_mode: useLegacy && legacySeed.cnc_mode === 'DIRECT' ? 'DIRECT' : 'TIME',
          mins: Number(useLegacy ? legacySeed.cnc_mins ?? 30 : 30),
          rate_per_min: Number(useLegacy ? legacySeed.cnc_rate_per_min ?? 6 : 6),
          weight_rate_per_kg: 0,
          direct_cost: Number(useLegacy ? legacySeed.direct_cnc_cost ?? 0 : 0),
        };
      }
      if (stage === 'VMC_QC') {
        return {
          step_no: idx + 1,
          uid: step.uid,
          stage,
          label: step.label || `VMC #${occ + 1}`,
          calc_mode: useLegacy && legacySeed.vmc_mode === 'DIRECT' ? 'DIRECT' : 'TIME',
          mins: Number(useLegacy ? legacySeed.vmc_mins ?? 30 : 30),
          rate_per_min: Number(useLegacy ? legacySeed.vmc_rate_per_min ?? 13.33 : 13.33),
          weight_rate_per_kg: 0,
          direct_cost: Number(useLegacy ? legacySeed.direct_vmc_cost ?? 0 : 0),
        };
      }
      if (stage === 'HEAT_TREATMENT') {
        return {
          step_no: idx + 1,
          uid: step.uid,
          stage,
          label: step.label || `Heat Treatment #${occ + 1}`,
          calc_mode: useLegacy ? (legacySeed.ht_mode === 'DIRECT' ? 'DIRECT' : 'WEIGHT') : 'WEIGHT',
          mins: 0,
          rate_per_min: 0,
          weight_rate_per_kg: Number(useLegacy ? legacySeed.ht_rate_per_kg ?? 50 : 50),
          direct_cost: Number(useLegacy ? legacySeed.direct_ht_cost ?? 0 : 0),
        };
      }
      if (stage === 'RUSTING') {
        return {
          step_no: idx + 1,
          uid: step.uid,
          stage,
          label: step.label || `Rusting #${occ + 1}`,
          calc_mode: 'DIRECT',
          mins: 0,
          rate_per_min: 0,
          weight_rate_per_kg: 0,
          direct_cost: Number(useLegacy ? legacySeed.rusting_cost ?? 0 : 0),
        };
      }
      return {
        step_no: idx + 1,
        uid: step.uid,
        stage,
        label: step.label || `${this.stageDefaultName(stage)} #${occ + 1}`,
        calc_mode: 'DIRECT',
        mins: 0,
        rate_per_min: 0,
        weight_rate_per_kg: 0,
        direct_cost: Number(useLegacy ? legacySeed.coating_cost ?? 0 : 0),
      };
    });
  }

  private createCostItem(seed?: any, flow?: any): any {
    const activeFlow = flow ?? this.estimateTarget()?.process_flow ?? null;
    return {
      part_name: seed?.part_name || '',
      part_number: seed?.part_number || '',
      drawing_no: seed?.drawing_no || '',
      material_grade: seed?.material_grade || '',
      material_shape: seed?.material_shape || 'Round Bar',
      size_text: seed?.size_text || '',
      qty_per_assembly: Number(seed?.qty_per_assembly || 1),
      rm_mode: seed?.rm_mode === 'DIRECT' ? 'DIRECT' : 'WEIGHT',
      raw_weight_kg: Number(seed?.raw_weight_kg ?? 2),
      rm_rate_per_kg: Number(seed?.rm_rate_per_kg ?? 200),
      scrap_weight_kg: Number(seed?.scrap_weight_kg ?? 0),
      scrap_rate_per_kg: Number(seed?.scrap_rate_per_kg ?? 0),
      direct_rm_cost: Number(seed?.direct_rm_cost ?? 0),
      cnc_mode: seed?.cnc_mode === 'DIRECT' ? 'DIRECT' : 'TIME',
      cnc_mins: Number(seed?.cnc_mins ?? 30),
      cnc_rate_per_min: Number(seed?.cnc_rate_per_min ?? 6),
      direct_cnc_cost: Number(seed?.direct_cnc_cost ?? 0),
      vmc_mode: seed?.vmc_mode === 'DIRECT' ? 'DIRECT' : 'TIME',
      vmc_mins: Number(seed?.vmc_mins ?? 30),
      vmc_rate_per_min: Number(seed?.vmc_rate_per_min ?? 13.33),
      direct_vmc_cost: Number(seed?.direct_vmc_cost ?? 0),
      ht_mode: seed?.ht_mode === 'WEIGHT' ? 'WEIGHT' : 'DIRECT',
      ht_rate_per_kg: Number(seed?.ht_rate_per_kg ?? 50),
      direct_ht_cost: Number(seed?.direct_ht_cost ?? 0),
      rusting_cost: Number(seed?.rusting_cost ?? 0),
      coating_cost: Number(seed?.coating_cost ?? 0),
      step_costs: this.buildStepCostsForItem(activeFlow, seed?.step_costs, seed),
      other_ops_cost: Number(seed?.other_ops_cost ?? 0),
      bought_out_cost: Number(seed?.bought_out_cost ?? 0),
      marking_cost: Number(seed?.marking_cost ?? 0),
    };
  }

  switchQuoteType(mode: 'SINGLE_PART' | 'ASSEMBLY'): void {
    this.estForm.quote_type = mode;
    if (mode === 'SINGLE_PART' && this.estForm.items.length > 1) {
      this.estForm.items = [this.estForm.items[0]];
      this.estForm.items[0].qty_per_assembly = 1;
    } else if (mode === 'ASSEMBLY' && this.estForm.items.length === 0) {
      this.addCostItem();
    }
  }

  addCostItem(): void {
    const target = this.estimateTarget();
    this.estForm.items.push(
      this.createCostItem(
        {
          part_name: `Sub-Part ${this.estForm.items.length + 1}`,
          material_grade: target?.material_grade || '',
          raw_weight_kg: 1,
          rm_rate_per_kg: 200,
          cnc_mins: 20,
          vmc_mins: 20,
        },
        target?.process_flow
      )
    );
  }

  removeCostItem(index: number): void {
    if (this.estForm.items.length <= 1) return;
    this.estForm.items.splice(index, 1);
  }

  onCurrencyChange(curr: string): void {
    if (curr === 'INR') {
      this.estForm.exchange_rate = 1;
    } else if (curr === 'USD' && (!this.estForm.exchange_rate || Number(this.estForm.exchange_rate) <= 1)) {
      this.estForm.exchange_rate = 84;
    } else if (curr === 'EUR' && (!this.estForm.exchange_rate || Number(this.estForm.exchange_rate) <= 1)) {
      this.estForm.exchange_rate = 90;
    }
  }

  applyOverheadPreset(preset: 'STANDARD' | 'ZERO'): void {
    this.estForm.overheads = this.defaultOverheads(preset);
  }

  private round2(v: number): number {
    return Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;
  }

  computeItemCost(item: any, flow: any) {
    const ovh = this.estForm?.overheads || this.defaultOverheads('STANDARD');
    const allowHt = flow ? Boolean(flow.heat_treatment_required) : true;
    const allowRust = flow ? Boolean(flow.rusting_required) : true;
    const allowCnc = flow ? flow.cnc_required !== false : true;
    const allowVmc = flow ? flow.vmc_required !== false : true;
    const allowCoat = flow ? Boolean(flow.coating_required) : true;

    const rawWt = Math.max(0, Number(item.raw_weight_kg || 0));
    const rmRate = Math.max(0, Number(item.rm_rate_per_kg || 0));
    const scrapWt = Math.max(0, Number(item.scrap_weight_kg || 0));
    const scrapRate = Math.max(0, Number(item.scrap_rate_per_kg || 0));

    const netRm =
      item.rm_mode === 'DIRECT'
        ? this.round2(Math.max(0, Number(item.direct_rm_cost || 0)))
        : this.round2(Math.max(0, rawWt * rmRate - scrapWt * scrapRate));

    const rmAddons = this.round2(
      (netRm * Math.max(0, Number(ovh.rm_transport_pct || 0))) / 100 +
        (netRm * Math.max(0, Number(ovh.rm_testing_pct || 0))) / 100 +
        (netRm * Math.max(0, Number(ovh.rm_conversion_pct || 0))) / 100 +
        (netRm * Math.max(0, Number(ovh.rm_cutting_pct || 0))) / 100
    );

    let cncCost = 0;
    let vmcCost = 0;
    let htCost = 0;
    let rustCost = 0;
    let coatCost = 0;
    let extraStepOps = 0;

    if (Array.isArray(item.step_costs) && item.step_costs.length > 0) {
      for (const sc of item.step_costs) {
        const c = this.computeStepCost(sc, rawWt);
        if (sc.stage === 'CNC_QC') cncCost = this.round2(cncCost + c);
        else if (sc.stage === 'VMC_QC') vmcCost = this.round2(vmcCost + c);
        else if (sc.stage === 'HEAT_TREATMENT') htCost = this.round2(htCost + c);
        else if (sc.stage === 'RUSTING') rustCost = this.round2(rustCost + c);
        else if (sc.stage === 'COATING') coatCost = this.round2(coatCost + c);
        else extraStepOps = this.round2(extraStepOps + c);
      }
    } else {
      cncCost = allowCnc
        ? item.cnc_mode === 'DIRECT'
          ? this.round2(Math.max(0, Number(item.direct_cnc_cost || 0)))
          : this.round2(Math.max(0, Number(item.cnc_mins || 0)) * Math.max(0, Number(item.cnc_rate_per_min || 0)))
        : 0;

      vmcCost = allowVmc
        ? item.vmc_mode === 'DIRECT'
          ? this.round2(Math.max(0, Number(item.direct_vmc_cost || 0)))
          : this.round2(Math.max(0, Number(item.vmc_mins || 0)) * Math.max(0, Number(item.vmc_rate_per_min || 0)))
        : 0;

      htCost = allowHt
        ? item.ht_mode === 'WEIGHT'
          ? this.round2(rawWt * Math.max(0, Number(item.ht_rate_per_kg || 0)))
          : this.round2(Math.max(0, Number(item.direct_ht_cost || 0)))
        : 0;

      rustCost = allowRust ? this.round2(Math.max(0, Number(item.rusting_cost || 0))) : 0;
      coatCost = allowCoat ? this.round2(Math.max(0, Number(item.coating_cost || 0))) : 0;
    }

    const otherOps = this.round2(Math.max(0, Number(item.other_ops_cost || 0)));
    const marking = this.round2(Math.max(0, Number(item.marking_cost || 0)));
    const boughtOut = this.round2(Math.max(0, Number(item.bought_out_cost || 0)));

    const baseCost = this.round2(netRm + rmAddons + cncCost + vmcCost + htCost + rustCost + coatCost + extraStepOps + otherOps + marking);
    const rej = this.round2((baseCost * Math.max(0, Number(ovh.rejection_pct || 0))) / 100);
    const fgTrans = this.round2(((baseCost + rej) * Math.max(0, Number(ovh.fg_transport_pct || 0))) / 100);
    const pack = this.round2(((baseCost + rej + fgTrans) * Math.max(0, Number(ovh.packing_pct || 0))) / 100);
    const mfgBeforeProfit = this.round2(baseCost + rej + fgTrans + pack);
    const profit = this.round2((mfgBeforeProfit * Math.max(0, Number(ovh.profit_margin_pct || 0))) / 100);

    const unitRate = this.round2(mfgBeforeProfit + profit + boughtOut);
    const qtyPerAssy = this.estForm.quote_type === 'ASSEMBLY' ? Math.max(1, Number(item.qty_per_assembly || 1)) : 1;
    const lineTotal = this.round2(unitRate * qtyPerAssy);

    return {
      netRm,
      cncCost,
      vmcCost,
      htCost,
      mfgBeforeProfit: this.round2(mfgBeforeProfit + boughtOut),
      unitRate,
      lineTotal,
    };
  }

  getLiveCostSummary() {
    const target = this.estimateTarget();
    const flow = target?.process_flow || null;
    const qty = Math.max(1, Number(this.estForm?.quantity || 1));
    const items: any[] = Array.isArray(this.estForm?.items) ? this.estForm.items : [];

    let perUnitMfgCost = 0;
    let calcUnitInr = 0;
    for (const item of items) {
      const c = this.computeItemCost(item, flow);
      const qpa = this.estForm.quote_type === 'ASSEMBLY' ? Math.max(1, Number(item.qty_per_assembly || 1)) : 1;
      perUnitMfgCost += c.mfgBeforeProfit * qpa;
      calcUnitInr += c.lineTotal;
    }

    const totalCostInr = this.round2(perUnitMfgCost * qty);
    const calcTotalInr = this.round2(calcUnitInr * qty);
    const manualRaw =
      this.estForm?.manual_quoted_price !== '' && this.estForm?.manual_quoted_price != null
        ? Number(this.estForm.manual_quoted_price)
        : null;
    const finalTotalInr = manualRaw != null && !Number.isNaN(manualRaw) && manualRaw > 0 ? this.round2(manualRaw) : calcTotalInr;
    const finalUnitInr = this.round2(finalTotalInr / qty);
    const ex = this.estForm?.currency === 'INR' ? 1 : Math.max(0.0001, Number(this.estForm?.exchange_rate || 1));

    return {
      totalCostInr,
      calcTotalInr,
      finalUnitInr,
      finalTotalInr,
      finalUnitForeign: this.round2(finalUnitInr / ex),
      finalTotalForeign: this.round2(finalTotalInr / ex),
    };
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
    const bd = est?.cost_breakdown;
    const savedItems =
      Array.isArray(bd?.items) && bd.items.length
        ? bd.items.map((it: any) => this.createCostItem(it, flow))
        : null;

    const quoteType =
      bd?.quote_type || (savedItems && savedItems.length > 1 ? 'ASSEMBLY' : inq.quote_type || 'SINGLE_PART');

    const initialItems = savedItems || [
      this.createCostItem(
        {
          part_name: inq.part_name || 'Part 1',
          part_number: inq.part_number || '',
          drawing_no: inq.part_number || '',
          material_grade: inq.material_grade || '',
          qty_per_assembly: 1,
          raw_weight_kg: est ? Number((Number(est.rm_weight_kg || 0) / Math.max(1, Number(est.quantity || 1))).toFixed(3)) : 2,
          rm_rate_per_kg: est?.rm_rate_per_kg || 200,
          cnc_mins: flow.cnc_required !== false ? (est?.cnc_hours ? Math.round((Number(est.cnc_hours) * 60) / Math.max(1, Number(est.quantity || 1))) : 30) : 0,
          cnc_rate_per_min: 6,
          vmc_mins: flow.vmc_required !== false ? (est?.vmc_hours ? Math.round((Number(est.vmc_hours) * 60) / Math.max(1, Number(est.quantity || 1))) : 30) : 0,
          vmc_rate_per_min: 13.33,
          ht_mode: 'WEIGHT',
          ht_rate_per_kg: 50,
          direct_ht_cost: flow.heat_treatment_required ? Number(est?.heat_treatment_cost || 0) : 0,
          rusting_cost: flow.rusting_required ? Number(est?.rusting_cost || 0) : 0,
          coating_cost: flow.coating_required ? Number(est?.coating_cost || 0) : 0,
          marking_cost: est ? Number((Number(est.marking_cost || 0) / Math.max(1, Number(est.quantity || 1))).toFixed(2)) : 0,
        },
        flow
      ),
    ];

    this.estForm = {
      quote_type: quoteType,
      quantity: est?.quantity || inq.quantity || 1,
      currency: bd?.currency || est?.currency || 'INR',
      exchange_rate: bd?.exchange_rate || est?.exchange_rate || 1,
      overheads: bd?.overheads ? { ...this.defaultOverheads('STANDARD'), ...bd.overheads } : this.defaultOverheads('STANDARD'),
      manual_quoted_price: bd?.manual_quoted_price ?? '',
      items: initialItems,
    };
    this.estimateTarget.set(inq);
  }

  saveEstimation(): void {
    const target = this.estimateTarget();
    if (!target) return;
    if (!this.estForm.items?.length) {
      this.notify.error('Please add at least one part to the Cost Sheet.');
      return;
    }

    const payload = {
      inquiry_id: target.id,
      quote_type: this.estForm.quote_type,
      quantity: Math.max(1, Number(this.estForm.quantity || 1)),
      currency: this.estForm.currency || 'INR',
      exchange_rate: this.estForm.currency === 'INR' ? 1 : Number(this.estForm.exchange_rate || 1),
      overheads: { ...this.estForm.overheads },
      manual_quoted_price:
        this.estForm.manual_quoted_price !== '' && this.estForm.manual_quoted_price != null
          ? Number(this.estForm.manual_quoted_price)
          : null,
      items: this.estForm.items.map((it: any) => ({
        ...it,
        step_costs: Array.isArray(it.step_costs) ? it.step_costs.map((sc: any) => ({ ...sc })) : [],
      })),
    };

    this.api.post<any>('inquiries/estimations', payload).subscribe({
      next: () => {
        this.notify.success(
          this.estForm.quote_type === 'ASSEMBLY'
            ? 'Multi-Part Assembly Cost Sheet saved!'
            : '1-Part Cost Sheet saved!'
        );
        if (this.returnToUrl) {
          const targetUrl = this.returnToUrl;
          this.returnToUrl = null;
          this.estimateTarget.set(null);
          this.router.navigateByUrl(targetUrl);
        } else {
          this.estimateTarget.set(null);
          this.loadInquiries();
        }
      },
      error: (err) => this.notify.error(err.error?.error || 'Failed to save cost sheet'),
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
      const payload = { ...this.convertForm, send_customer_email: !!this.convertSendEmail };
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

  selectedQuoteIds = signal<number[]>([]);

  private quoteCustomerKey(inq: any): string {
    if (inq?.customer_id) return `id:${inq.customer_id}`;
    return `name:${String(inq?.customer?.company_name || inq?.company_name || inq?.customer_name || '').trim().toLowerCase()}`;
  }

  private quoteCustomerName(inq: any): string {
    return inq?.customer?.company_name || inq?.company_name || inq?.customer_name || 'Unknown Customer';
  }

  isQuoteSelected(id: number): boolean {
    return this.selectedQuoteIds().includes(id);
  }

  clearSelectedQuotes(): void {
    this.selectedQuoteIds.set([]);
  }

  toggleQuoteSelection(inq: any, event: Event): void {
    const input = event.target as HTMLInputElement;
    const checked = input.checked;
    const currentIds = this.selectedQuoteIds();

    if (!checked) {
      this.selectedQuoteIds.set(currentIds.filter((id) => id !== inq.id));
      return;
    }

    const existing = this.inquiries().filter((q) => currentIds.includes(q.id));
    if (existing.length > 0 && this.quoteCustomerKey(inq) !== this.quoteCustomerKey(existing[0])) {
      input.checked = false;
      this.dialogs.alert({
        title: 'Customers Are Different',
        message: `You selected "${this.quoteCustomerName(inq)}", which is different from "${this.quoteCustomerName(existing[0])}". Please select quotations of the same customer only.`,
        tone: 'warning',
        confirmText: 'OK',
      }).subscribe();
      return;
    }

    if (!currentIds.includes(inq.id)) {
      this.selectedQuoteIds.set([...currentIds, inq.id]);
    }
  }

  printSelectedTogether(): void {
    const ids = this.selectedQuoteIds();
    const selected = this.inquiries().filter((q) => ids.includes(q.id));
    if (selected.length < 2) {
      this.dialogs.alert({
        title: 'Select Quotations',
        message: 'Please tick two or more quotations of the same customer to print them together.',
        tone: 'primary',
        confirmText: 'OK',
      }).subscribe();
      return;
    }

    const firstKey = this.quoteCustomerKey(selected[0]);
    const mismatch = selected.find((q) => this.quoteCustomerKey(q) !== firstKey);
    if (mismatch) {
      this.dialogs.alert({
        title: 'Customers Are Different',
        message: 'Selected customers are different. Please select quotations of the same customer only.',
        tone: 'warning',
        confirmText: 'OK',
      }).subscribe();
      return;
    }

    const custName = this.quoteCustomerName(selected[0]);
    this.api.openPdf(`pdf/quotations-merged?ids=${ids.join(',')}`, `Merged Quotation — ${custName}`);
  }

  getQuotationActivityDate(inq: any): Date | null {
    const candidates: any[] = [
      inq?.updatedAt,
      inq?.updated_at,
      inq?.approved_at,
      inq?.latest_estimation?.updatedAt,
      inq?.latest_estimation?.updated_at,
      inq?.latest_estimation?.createdAt,
      inq?.latest_estimation?.created_at,
      inq?.createdAt,
      inq?.created_at,
    ];
    let latestTs = 0;
    for (const val of candidates) {
      if (!val) continue;
      const t = new Date(val).getTime();
      if (!Number.isNaN(t) && t > latestTs) latestTs = t;
    }
    return latestTs > 0 ? new Date(latestTs) : null;
  }

  openPdf(inquiryId: number): void {
    this.api.openPdf(`pdf/quotation/${inquiryId}`);
  }

  openOrderConfirmationPdf(inquiryId: number): void {
    this.api.openPdf(`pdf/order-confirmation/${inquiryId}`);
  }
}
