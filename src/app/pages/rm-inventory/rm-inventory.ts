import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';

@Component({
  selector: 'app-rm-inventory',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-5">
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-extrabold text-slate-900">Raw Material Stock Management</h1>
          <p class="text-sm text-slate-500 mt-0.5">
            Heat-number traceable stock lots, Stock IN / OUT adjustments, low-stock alerts &amp; full audit ledger
          </p>
        </div>
        <button
          (click)="openAddModal()"
          class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm cursor-pointer"
        >
          + Add R.M. Stock Lot
        </button>
      </div>

      <!-- KPI Summary Cards -->
      <div class="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p class="text-[11px] font-bold uppercase text-slate-400">Total Stock Lots</p>
          <p class="text-2xl font-black text-slate-900 mt-1">{{ stocks().length }}</p>
          <p class="text-[11px] text-slate-500">Heat-traceable lots</p>
        </div>
        <div class="bg-white rounded-2xl border border-emerald-200 p-4 shadow-sm">
          <p class="text-[11px] font-bold uppercase text-emerald-600">Available Lots</p>
          <p class="text-2xl font-black text-emerald-700 mt-1">{{ availableCount() }}</p>
          <p class="text-[11px] text-slate-500">Above min level</p>
        </div>
        <div class="bg-white rounded-2xl border border-amber-200 p-4 shadow-sm">
          <p class="text-[11px] font-bold uppercase text-amber-600">Low Stock Alerts</p>
          <p class="text-2xl font-black text-amber-700 mt-1">{{ lowStockCount() }}</p>
          <p class="text-[11px] text-slate-500">Need reorder soon</p>
        </div>
        <div class="bg-white rounded-2xl border border-rose-200 p-4 shadow-sm">
          <p class="text-[11px] font-bold uppercase text-rose-600">Out of Stock</p>
          <p class="text-2xl font-black text-rose-700 mt-1">{{ depletedCount() }}</p>
          <p class="text-[11px] text-slate-500">Zero balance lots</p>
        </div>
        <div class="bg-white rounded-2xl border border-indigo-200 p-4 shadow-sm col-span-2 md:col-span-1">
          <p class="text-[11px] font-bold uppercase text-indigo-600">Total Stock Value</p>
          <p class="text-xl font-black text-indigo-800 mt-1">₹{{ totalStockValue() | number: '1.0-0' }}</p>
          <p class="text-[11px] text-slate-500">At unit cost</p>
        </div>
      </div>

      <!-- Search & Status Filter -->
      <div class="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <input
          [(ngModel)]="search"
          (ngModelChange)="onSearchChange()"
          placeholder="Search material name, grade (EN24, SS304), heat number, MTC..."
          class="flex-1 min-w-[240px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
        />
        <select
          [(ngModel)]="statusFilter"
          (ngModelChange)="load()"
          class="px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white font-semibold"
        >
          <option value="">All Stock Statuses</option>
          <option value="AVAILABLE">AVAILABLE</option>
          <option value="LOW_STOCK">LOW STOCK</option>
          <option value="DEPLETED">OUT OF STOCK (DEPLETED)</option>
        </select>
      </div>

      <!-- Stock Table -->
      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3">Material / Grade</th>
                <th class="px-4 py-3">Shape &amp; Size</th>
                <th class="px-4 py-3">Heat No. / MTC</th>
                <th class="px-4 py-3">Available / Min</th>
                <th class="px-4 py-3">Unit Cost / Value</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3 text-right">Stock Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (item of stocks(); track item.id) {
                <tr class="hover:bg-slate-50/70">
                  <td class="px-4 py-3">
                    <div class="font-bold text-slate-900">{{ item.material_name }}</div>
                    <div class="text-xs text-slate-500">
                      Grade: <strong class="text-slate-700">{{ item.grade }}</strong>
                      @if (item.location) { • Rack: {{ item.location }} }
                    </div>
                  </td>
                  <td class="px-4 py-3 text-xs text-slate-700">
                    <div class="font-semibold">{{ item.shape }}</div>
                    <div class="text-slate-500">{{ item.dimensions || '—' }}</div>
                  </td>
                  <td class="px-4 py-3">
                    <div class="font-mono text-xs font-bold text-slate-800">{{ item.heat_number }}</div>
                    <div class="text-[11px] text-slate-500">MTC: {{ item.test_cert_no || '—' }}</div>
                  </td>
                  <td class="px-4 py-3">
                    <div
                      class="font-black text-sm"
                      [ngClass]="
                        item.status === 'DEPLETED'
                          ? 'text-rose-700'
                          : item.status === 'LOW_STOCK'
                          ? 'text-amber-700'
                          : 'text-emerald-800'
                      "
                    >
                      {{ item.quantity_available }} {{ item.unit }}
                    </div>
                    <div class="text-[11px] text-slate-400">Min Alert: {{ item.min_stock_level || 0 }} {{ item.unit }}</div>
                  </td>
                  <td class="px-4 py-3 text-xs">
                    <div class="font-semibold text-slate-800">₹{{ item.unit_cost | number: '1.0-2' }} / {{ item.unit }}</div>
                    <div class="text-slate-500">Val: ₹{{ (item.quantity_available || 0) * (item.unit_cost || 0) | number: '1.0-0' }}</div>
                  </td>
                  <td class="px-4 py-3">
                    <span
                      class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold"
                      [ngClass]="
                        item.status === 'DEPLETED'
                          ? 'bg-rose-100 text-rose-800'
                          : item.status === 'LOW_STOCK'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      "
                    >
                      {{ item.status === 'DEPLETED' ? 'OUT OF STOCK' : item.status }}
                    </span>
                  </td>
                  <td class="px-4 py-3 text-right whitespace-nowrap space-x-1">
                    <button
                      (click)="openAdjustModal(item, 'IN')"
                      class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      title="Add Stock IN to this lot"
                    >
                      + IN
                    </button>
                    <button
                      (click)="openAdjustModal(item, 'OUT')"
                      class="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                      title="Deduct / Adjust Stock"
                    >
                      − OUT
                    </button>
                    <button
                      (click)="openEditModal(item)"
                      class="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      (click)="viewLedger(item.id)"
                      class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Ledger
                    </button>
                    <button
                      (click)="deleteLot(item)"
                      class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                      title="Delete lot"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="px-4 py-10 text-center text-slate-400">
                    No raw material stock lots found. Click <strong>+ Add R.M. Stock Lot</strong> to add stock.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- MODAL 1: ADD / EDIT R.M. STOCK LOT -->
      @if (showAdd()) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div class="flex items-center justify-between">
              <h2 class="text-lg font-extrabold text-slate-900">
                {{ editingId() ? 'Edit Raw Material Stock Lot' : 'Add New Raw Material Stock Lot (Stock IN)' }}
              </h2>
              <button (click)="showAdd.set(false)" class="text-slate-400 hover:text-slate-700 font-bold cursor-pointer">✕</button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Material Grade *</label>
                <input
                  list="rm-grade-suggestions"
                  [(ngModel)]="form.grade"
                  (ngModelChange)="onGradePick($event)"
                  placeholder="e.g. EN24, SS304, AL6061-T6"
                  class="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                />
                <datalist id="rm-grade-suggestions">
                  @for (m of materialGrades(); track m.id) {
                    <option [value]="m.material_code || m.material_name">{{ m.material_name }}</option>
                  }
                </datalist>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Material Name *</label>
                <input
                  [(ngModel)]="form.material_name"
                  placeholder="e.g. Alloy Steel EN24"
                  class="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Shape</label>
                <select [(ngModel)]="form.shape" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                  <option value="Round Bar">Round Bar</option>
                  <option value="Block">Block</option>
                  <option value="Flat Bar">Flat Bar</option>
                  <option value="Hex Bar">Hex Bar</option>
                  <option value="Pipe / Tube">Pipe / Tube</option>
                  <option value="Sheet / Plate">Sheet / Plate</option>
                  <option value="Forging">Forging</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Dimensions / Size</label>
                <input
                  [(ngModel)]="form.dimensions"
                  placeholder="e.g. Ø60mm x 3000mm"
                  class="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Heat Number *</label>
                <input
                  [(ngModel)]="form.heat_number"
                  placeholder="e.g. HT-EN24-2026-099"
                  class="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Mill Test Cert (MTC) No.</label>
                <input
                  [(ngModel)]="form.test_cert_no"
                  placeholder="e.g. MTC-BA-9921"
                  class="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              @if (!editingId()) {
                <div>
                  <label class="block font-bold text-emerald-800 mb-1">Opening / Added Qty *</label>
                  <input
                    type="number"
                    min="0.001"
                    step="any"
                    [(ngModel)]="form.quantity_available"
                    class="w-full px-3 py-2 border-2 border-emerald-300 rounded-xl font-bold"
                  />
                </div>
              }
              <div>
                <label class="block font-bold text-slate-700 mb-1">Unit</label>
                <select [(ngModel)]="form.unit" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                  <option value="KG">KG (Per KG)</option>
                  <option value="PCS">PCS (Per Piece)</option>
                  <option value="NOS">NOS</option>
                  <option value="BAR">BAR</option>
                  <option value="METER">METER</option>
                  <option value="SHEET">SHEET</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Rate (₹ / {{ form.unit || 'KG' }})</label>
                <input type="number" min="0" step="any" [(ngModel)]="form.unit_cost" class="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Cutting Cost (₹, Opt)</label>
                <input type="number" min="0" step="any" [(ngModel)]="form.cutting_cost" placeholder="0" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Transport Cost (₹, Opt)</label>
                <input type="number" min="0" step="any" [(ngModel)]="form.transport_cost" placeholder="0" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
              </div>
              <div>
                <label class="block font-bold text-amber-800 mb-1">Min Stock Alert Level</label>
                <input type="number" min="0" [(ngModel)]="form.min_stock_level" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Supplier Vendor</label>
                <select [(ngModel)]="form.supplier_vendor_id" class="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                  <option value="">— Optional Vendor —</option>
                  @for (v of vendors(); track v.id) {
                    <option [value]="v.id">{{ v.vendor_name }}</option>
                  }
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Rack / Store Location</label>
                <input [(ngModel)]="form.location" placeholder="e.g. Rack A-04" class="w-full px-3 py-2 border border-slate-300 rounded-xl" />
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button (click)="showAdd.set(false)" class="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button (click)="save()" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer">
                {{ editingId() ? 'Save Changes' : 'Add Raw Material Stock' }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- MODAL 2: QUICK STOCK IN (+) OR STOCK OUT / ADJUST (-) -->
      @if (adjustTarget(); as target) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-extrabold text-slate-900">
                {{ adjustMode() === 'IN' ? '+ Add Stock IN (Top-Up)' : '− Stock OUT / Manual Deduction' }}
              </h2>
              <button (click)="adjustTarget.set(null)" class="text-slate-400 hover:text-slate-700 font-bold cursor-pointer">✕</button>
            </div>

            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div class="font-bold text-slate-900">{{ target.material_name }} ({{ target.grade }})</div>
              <div class="text-slate-600">Heat No: <strong class="font-mono">{{ target.heat_number }}</strong></div>
              <div class="text-emerald-700 font-extrabold">Current Available: {{ target.quantity_available }} {{ target.unit }}</div>
            </div>

            <div class="space-y-3 text-xs">
              <div>
                <label class="block font-bold text-slate-700 mb-1">
                  {{ adjustMode() === 'IN' ? 'Quantity to ADD (' + target.unit + ') *' : 'Quantity to DEDUCT (' + target.unit + ') *' }}
                </label>
                <input
                  type="number"
                  min="0.001"
                  step="any"
                  [(ngModel)]="adjustForm.qty"
                  class="w-full px-3 py-2 border-2 rounded-xl font-bold"
                  [ngClass]="adjustMode() === 'IN' ? 'border-emerald-300' : 'border-amber-300'"
                />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Reason / Challan / Invoice Ref</label>
                <input
                  [(ngModel)]="adjustForm.remarks"
                  [placeholder]="adjustMode() === 'IN' ? 'e.g. Received from supplier Invoice #INV-401' : 'e.g. Cutting wastage / manual shop issue'"
                  class="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button (click)="adjustTarget.set(null)" class="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button
                (click)="submitAdjust()"
                class="px-4 py-2 rounded-xl text-white text-xs font-extrabold cursor-pointer"
                [ngClass]="adjustMode() === 'IN' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-amber-600 hover:bg-amber-700'"
              >
                {{ adjustMode() === 'IN' ? 'Confirm Stock IN (+)' : 'Confirm Stock OUT (−)' }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- MODAL 3: STOCK LEDGER AUDIT TRAIL -->
      @if (ledgerData(); as ld) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div class="flex justify-between items-center border-b pb-3">
              <div>
                <h2 class="text-lg font-extrabold text-slate-900">Stock Ledger — {{ ld.stock.material_name }} ({{ ld.stock.grade }})</h2>
                <p class="text-xs text-slate-500">
                  Heat No: <strong class="font-mono">{{ ld.stock.heat_number }}</strong> • Current Balance:
                  <strong class="text-emerald-700">{{ ld.stock.quantity_available }} {{ ld.stock.unit }}</strong>
                </p>
              </div>
              <button (click)="ledgerData.set(null)" class="text-sm font-bold text-slate-500 hover:text-slate-900 cursor-pointer">Close ✕</button>
            </div>
            <div class="space-y-2 text-xs">
              @for (e of ld.entries; track e.id) {
                <div class="flex justify-between items-start gap-3 border-b border-slate-100 pb-2.5">
                  <div>
                    <span
                      class="px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                      [ngClass]="
                        e.transaction_type === 'IN'
                          ? 'bg-emerald-100 text-emerald-800'
                          : e.transaction_type === 'OUT'
                          ? 'bg-rose-100 text-rose-800'
                          : e.transaction_type === 'RETURN'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-amber-100 text-amber-800'
                      "
                    >
                      {{ e.transaction_type }}
                    </span>
                    <span class="ml-2 font-bold text-slate-900">Qty: {{ e.quantity }} {{ ld.stock.unit }}</span>
                    <span class="ml-2 text-slate-600">• Balance After: <strong>{{ e.balance_after }} {{ ld.stock.unit }}</strong></span>
                    <div class="text-slate-500 mt-0.5">{{ e.remarks }}</div>
                  </div>
                  <div class="text-right text-slate-400 shrink-0">
                    <div>{{ e.createdByUser?.full_name || e.createdByUser?.username || 'System' }}</div>
                    <div>{{ e.created_at | date: 'dd MMM yyyy, hh:mm a' }}</div>
                  </div>
                </div>
              } @empty {
                <p class="text-center text-slate-400 py-6">No ledger movements recorded yet.</p>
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
  private readonly dialogs = inject(DialogService);
  private readonly route = inject(ActivatedRoute);

  stocks = signal<any[]>([]);
  materialGrades = signal<any[]>([]);
  vendors = signal<any[]>([]);
  ledgerData = signal<any>(null);

  showAdd = signal(false);
  editingId = signal<number | null>(null);
  adjustTarget = signal<any>(null);
  adjustMode = signal<'IN' | 'OUT'>('IN');

  search = '';
  statusFilter = '';

  availableCount = computed(() => this.stocks().filter((s) => s.status === 'AVAILABLE').length);
  lowStockCount = computed(() => this.stocks().filter((s) => s.status === 'LOW_STOCK').length);
  depletedCount = computed(() => this.stocks().filter((s) => s.status === 'DEPLETED').length);
  totalStockValue = computed(() =>
    this.stocks().reduce((sum, s) => sum + Number(s.quantity_available || 0) * Number(s.unit_cost || 0), 0)
  );

  form: any = this.emptyForm();
  adjustForm = { qty: 10, remarks: '' };

  private emptyForm(prefillGrade = ''): any {
    return {
      material_name: prefillGrade || '',
      grade: prefillGrade || '',
      shape: 'Round Bar',
      dimensions: '',
      heat_number: '',
      test_cert_no: '',
      quantity_available: 100,
      unit_cost: 150,
      min_stock_level: 25,
      unit: 'KG',
      supplier_vendor_id: '',
      location: '',
    };
  }

  ngOnInit(): void {
    this.load();
    this.api.get<any>('materials', { limit: 200 }).subscribe({
      next: (res) => this.materialGrades.set(res.materials || res.data || []),
      error: () => {},
    });
    this.api.get<any>('vendors', { limit: 200 }).subscribe({
      next: (res) => this.vendors.set(res.vendors || res.data || []),
      error: () => {},
    });
    this.route.queryParams.subscribe((q) => {
      if (q['add'] === '1') {
        this.openAddModal(q['grade'] || '');
      }
    });
  }

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  onSearchChange(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.load(), 300);
  }

  load(): void {
    const params: any = {};
    if (this.search.trim()) params.search = this.search.trim();
    if (this.statusFilter) params.status = this.statusFilter;
    this.api.get<any>('rm-inventory', params).subscribe({
      next: (res) => this.stocks.set(res.data || []),
      error: (err) => this.notify.error(err?.error?.error || 'Failed to load Raw Material stock'),
    });
  }

  openAddModal(prefillGrade = ''): void {
    this.editingId.set(null);
    this.form = this.emptyForm(prefillGrade);
    this.showAdd.set(true);
  }

  openEditModal(item: any): void {
    this.editingId.set(item.id);
    this.form = {
      material_name: item.material_name || '',
      grade: item.grade || '',
      shape: item.shape || 'Round Bar',
      dimensions: item.dimensions || '',
      heat_number: item.heat_number || '',
      test_cert_no: item.test_cert_no || '',
      quantity_available: Number(item.quantity_available || 0),
      unit_cost: Number(item.unit_cost || 0),
      min_stock_level: Number(item.min_stock_level || 0),
      unit: item.unit || 'KG',
      supplier_vendor_id: item.supplier_vendor_id || '',
      location: item.location || '',
    };
    this.showAdd.set(true);
  }

  onGradePick(val: string): void {
    if (!this.form.material_name && val) {
      const found = this.materialGrades().find(
        (m) => m.material_code === val || m.material_name === val
      );
      this.form.material_name = found?.material_name || val;
    }
  }

  save(): void {
    if (!this.form.grade?.trim() || !this.form.heat_number?.trim()) {
      this.notify.error('Material Grade and Heat Number are required.');
      return;
    }
    const payload = { ...this.form };
    if (!payload.supplier_vendor_id) delete payload.supplier_vendor_id;

    const editId = this.editingId();
    const req$ = editId
      ? this.api.put<any>(`rm-inventory/${editId}`, payload)
      : this.api.post<any>('rm-inventory', payload);

    req$.subscribe({
      next: () => {
        this.notify.success(editId ? 'Raw material lot updated' : 'Raw material stock added');
        this.showAdd.set(false);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.error || 'Failed to save raw material stock'),
    });
  }

  openAdjustModal(item: any, mode: 'IN' | 'OUT'): void {
    this.adjustTarget.set(item);
    this.adjustMode.set(mode);
    this.adjustForm = { qty: 10, remarks: '' };
  }

  submitAdjust(): void {
    const target = this.adjustTarget();
    const qty = Number(this.adjustForm.qty || 0);
    if (!target || qty <= 0) {
      this.notify.error('Enter a quantity greater than 0');
      return;
    }
    const delta = this.adjustMode() === 'IN' ? qty : -qty;
    this.api
      .post<any>(`rm-inventory/${target.id}/adjust`, {
        delta,
        remarks:
          this.adjustForm.remarks?.trim() ||
          (this.adjustMode() === 'IN' ? `Stock IN (+${qty} ${target.unit})` : `Manual Stock OUT (-${qty} ${target.unit})`),
      })
      .subscribe({
        next: () => {
          this.notify.success(
            this.adjustMode() === 'IN'
              ? `Added +${qty} ${target.unit} to ${target.grade} (${target.heat_number})`
              : `Deducted -${qty} ${target.unit} from ${target.grade} (${target.heat_number})`
          );
          this.adjustTarget.set(null);
          this.load();
        },
        error: (err) => this.notify.error(err.error?.error || 'Stock adjustment failed'),
      });
  }

  deleteLot(item: any): void {
    this.dialogs
      .confirm({
        title: 'Delete Raw Material Lot?',
        message: `Are you sure you want to delete Raw Material lot ${item.grade} (${item.heat_number})?`,
        tone: 'danger',
        confirmText: 'Delete Lot',
      })
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.api.delete<any>(`rm-inventory/${item.id}`).subscribe({
          next: () => {
            this.notify.success('Raw material stock lot removed');
            this.load();
          },
          error: (err) => this.notify.error(err.error?.error || 'Failed to delete stock lot'),
        });
      });
  }

  viewLedger(id: number): void {
    this.api.get<any>(`rm-inventory/${id}/ledger`).subscribe({
      next: (res) => this.ledgerData.set(res.data),
    });
  }
}
