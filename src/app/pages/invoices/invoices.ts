import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-invoices',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-5">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Stage 11: GST Tax Invoices &amp; Payments</h1>
        <p class="text-sm text-slate-500 mt-1">Manage GST Tax Invoices, Delivery Challans, customer payments &amp; server-side Invoice PDFs</p>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200 p-4">
        <input [(ngModel)]="search" (ngModelChange)="load()" placeholder="Search invoice number, challan, customer..." class="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm" />
      </div>

      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3">Invoice No</th>
                <th class="px-4 py-3">Customer</th>
                <th class="px-4 py-3">Route Card / Challan</th>
                <th class="px-4 py-3">Total (Incl. GST)</th>
                <th class="px-4 py-3">Paid / Balance</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (inv of invoices(); track inv.id) {
                <tr class="hover:bg-slate-50/70">
                  <td class="px-4 py-3 font-bold text-slate-900">{{ inv.invoice_number }}</td>
                  <td class="px-4 py-3 font-semibold text-slate-800">{{ inv.customer?.company_name || '—' }}</td>
                  <td class="px-4 py-3 text-xs text-slate-600">{{ inv.routeCard?.route_card_no || '—' }} • {{ inv.challan_no || '—' }}</td>
                  <td class="px-4 py-3 font-bold text-slate-900">₹{{ inv.total_amount | number: '1.0-2' }}</td>
                  <td class="px-4 py-3 text-xs">
                    <span class="text-emerald-700 font-bold">₹{{ inv.paid_amount | number: '1.0-2' }}</span> /
                    <span class="text-amber-700 font-bold">₹{{ inv.balance_due | number: '1.0-2' }}</span>
                  </td>
                  <td class="px-4 py-3"><span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100">{{ inv.status }}</span></td>
                  <td class="px-4 py-3 text-right space-x-2">
                    @if (inv.balance_due > 0) {
                      <button (click)="openPayModal(inv)" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold">Record Payment</button>
                    }
                    <button (click)="api.openPdf('pdf/invoice/' + inv.id)" class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200">PDF</button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="px-4 py-10 text-center text-slate-400">No invoices generated yet.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (payTarget(); as inv) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h2 class="text-lg font-bold text-slate-900">Record Payment — {{ inv.invoice_number }}</h2>
            <div class="space-y-3 text-sm">
              <input type="number" [(ngModel)]="payForm.amount" placeholder="Amount (₹)" class="w-full px-3 py-2 border rounded-xl" />
              <select [(ngModel)]="payForm.payment_mode" class="w-full px-3 py-2 border rounded-xl">
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="Cheque">Cheque</option>
                <option value="Cash">Cash</option>
              </select>
              <input [(ngModel)]="payForm.reference_no" placeholder="UTR / Cheque / Ref No." class="w-full px-3 py-2 border rounded-xl" />
            </div>
            <div class="flex justify-end gap-2">
              <button (click)="payTarget.set(null)" class="px-4 py-2 rounded-xl border text-sm font-semibold">Cancel</button>
              <button (click)="savePayment()" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold">Save Payment</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class InvoicesComponent implements OnInit {
  readonly api = inject(ApiService);
  private readonly notify = inject(NotificationService);

  invoices = signal<any[]>([]);
  payTarget = signal<any>(null);
  search = '';
  payForm: any = { amount: 0, payment_mode: 'Bank Transfer', reference_no: '' };

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const params: any = { limit: 50 };
    if (this.search.trim()) params.search = this.search.trim();
    this.api.get<any>('invoices', params).subscribe({
      next: (res) => this.invoices.set(res.invoices || []),
    });
  }

  openPayModal(inv: any): void {
    this.payForm = { amount: inv.balance_due, payment_mode: 'Bank Transfer', reference_no: '' };
    this.payTarget.set(inv);
  }

  savePayment(): void {
    const inv = this.payTarget();
    if (!inv) return;
    this.api
      .post<any>('payments', {
        invoice_id: inv.id,
        customer_id: inv.customer_id,
        ...this.payForm,
      })
      .subscribe({
        next: () => {
          this.notify.success('Payment recorded');
          this.payTarget.set(null);
          this.load();
        },
        error: (err) => this.notify.error(err.error?.error || 'Payment failed'),
      });
  }
}
