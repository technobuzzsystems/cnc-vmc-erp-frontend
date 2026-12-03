import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-rm-inventory',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Raw Material Inventory (Heat-Number Traceable)</h1>
          <p class="text-sm text-slate-500 mt-1">Manage round bars, blocks, forgings, mill test certificates &amp; stock ledger</p>
        </div>
        <button (click)="showAdd.set(true)" class="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700">+ Add R.M. Lot</button>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200 p-4">
        <input [(ngModel)]="search" (ngModelChange)="load()" placeholder="Search material, grade, heat number, test cert..." class="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm" />
      </div>

      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3">Material / Grade</th>
                <th class="px-4 py-3">Shape &amp; Size</th>
                <th class="px-4 py-3">Heat / Batch No.</th>
                <th class="px-4 py-3">MTC No.</th>
                <th class="px-4 py-3">Available Qty</th>
                <th class="px-4 py-3">Unit Cost</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3 text-right">Ledger</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (item of stocks(); track item.id) {
                <tr class="hover:bg-slate-50/70">
                  <td class="px-4 py-3">
                    <div class="font-bold text-slate-900">{{ item.material_name }}</div>
                    <div class="text-xs text-slate-500">Grade: {{ item.grade }}</div>
                  </td>
                  <td class="px-4 py-3 text-slate-700">{{ item.shape }} • {{ item.dimensions || '—' }}</td>
                  <td class="px-4 py-3 font-mono text-xs font-bold text-slate-800">{{ item.heat_number }}</td>
                  <td class="px-4 py-3 text-xs text-slate-600">{{ item.test_cert_no || '—' }}</td>
                  <td class="px-4 py-3 font-bold text-slate-900">{{ item.quantity_available }} {{ item.unit }}</td>
                  <td class="px-4 py-3 text-slate-700">₹{{ item.unit_cost | number: '1.0-2' }}</td>
                  <td class="px-4 py-3">
                    <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">{{ item.status }}</span>
                  </td>
                  <td class="px-4 py-3 text-right">
                    <button (click)="viewLedger(item.id)" class="px-3 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200">Ledger</button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="8" class="px-4 py-10 text-center text-slate-400">No raw material stock lots found.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (showAdd()) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <h2 class="text-lg font-bold text-slate-900">Add Raw Material Stock Lot</h2>
            <div class="grid grid-cols-2 gap-3 text-sm">
              <input [(ngModel)]="form.material_name" placeholder="Material Name *" class="px-3 py-2 border rounded-xl" />
              <input [(ngModel)]="form.grade" placeholder="Grade (e.g. EN24) *" class="px-3 py-2 border rounded-xl" />
              <input [(ngModel)]="form.shape" placeholder="Shape (Round Bar / Block)" class="px-3 py-2 border rounded-xl" />
              <input [(ngModel)]="form.dimensions" placeholder="Dimensions (Ø60x3000mm)" class="px-3 py-2 border rounded-xl" />
              <input [(ngModel)]="form.heat_number" placeholder="Heat Number *" class="px-3 py-2 border rounded-xl" />
              <input [(ngModel)]="form.test_cert_no" placeholder="Mill Test Cert No." class="px-3 py-2 border rounded-xl" />
              <input type="number" [(ngModel)]="form.quantity_available" placeholder="Qty Available *" class="px-3 py-2 border rounded-xl" />
              <input type="number" [(ngModel)]="form.unit_cost" placeholder="Unit Cost (₹)" class="px-3 py-2 border rounded-xl" />
              <input type="number" [(ngModel)]="form.min_stock_level" placeholder="Min Stock Alert Level" class="px-3 py-2 border rounded-xl" />
              <input [(ngModel)]="form.location" placeholder="Rack / Location" class="px-3 py-2 border rounded-xl" />
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button (click)="showAdd.set(false)" class="px-4 py-2 rounded-xl border text-sm font-semibold">Cancel</button>
              <button (click)="save()" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold">Add Stock</button>
            </div>
          </div>
        </div>
      }

      @if (ledgerData(); as ld) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div class="flex justify-between items-center">
              <h2 class="text-lg font-bold text-slate-900">Stock Ledger — {{ ld.stock.grade }} ({{ ld.stock.heat_number }})</h2>
              <button (click)="ledgerData.set(null)" class="text-sm font-bold text-slate-500">Close ✕</button>
            </div>
            <div class="space-y-2 text-xs">
              @for (e of ld.entries; track e.id) {
                <div class="flex justify-between border-b pb-2">
                  <div>
                    <span class="font-bold">{{ e.transaction_type }}</span> • Qty: <strong>{{ e.quantity }}</strong> • Balance: <strong>{{ e.balance_after }}</strong>
                    <div class="text-slate-500">{{ e.remarks }}</div>
                  </div>
                  <div class="text-slate-400">{{ e.created_at | date: 'short' }}</div>
                </div>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class RmInventoryComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotificationService);

  stocks = signal<any[]>([]);
  ledgerData = signal<any>(null);
  showAdd = signal(false);
  search = '';

  form: any = {
    material_name: '',
    grade: '',
    shape: 'Round Bar',
    dimensions: '',
    heat_number: '',
    test_cert_no: '',
    quantity_available: 100,
    unit_cost: 150,
    min_stock_level: 25,
    unit: 'KG',
    location: '',
  };

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const params: any = {};
    if (this.search.trim()) params.search = this.search.trim();
    this.api.get<any>('rm-inventory', params).subscribe({
      next: (res) => this.stocks.set(res.data || []),
    });
  }

  save(): void {
    this.api.post<any>('rm-inventory', this.form).subscribe({
      next: () => {
        this.notify.success('Raw material lot added');
        this.showAdd.set(false);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.error || 'Failed to add stock'),
    });
  }

  viewLedger(id: number): void {
    this.api.get<any>(`rm-inventory/${id}/ledger`).subscribe({
      next: (res) => this.ledgerData.set(res.data),
    });
  }
}
