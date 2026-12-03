import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { ROUTE_CARD_STAGES } from '../../core/constants/role.constants';

@Component({
  selector: 'app-route-cards',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">11-Stage Route Cards</h1>
          <p class="text-sm text-slate-500 mt-1">Track every job from Customer PO &amp; RM QC through Heat Treat, Roughing, CNC, VMC, Coating, Final QC, Marking &amp; Dispatch</p>
        </div>
        <button (click)="showCreate.set(true)" class="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 shadow-sm">
          + New Route Card
        </button>
      </div>

      <!-- Stage Filter Pills -->
      <div class="flex flex-wrap gap-2">
        <button (click)="selectStage('')" [class.bg-slate-900]="!selectedStage" [class.text-white]="!selectedStage" class="px-3 py-1.5 rounded-full text-xs font-bold border border-slate-200 bg-white text-slate-700">
          All Stages
        </button>
        @for (st of stages; track st.key) {
          <button
            (click)="selectStage(st.key)"
            [class.bg-emerald-600]="selectedStage === st.key"
            [class.text-white]="selectedStage === st.key"
            class="px-3 py-1.5 rounded-full text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:border-emerald-400"
          >
            {{ st.order }}. {{ st.shortLabel }}
          </button>
        }
      </div>

      <!-- Search Bar -->
      <div class="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3">
        <input [(ngModel)]="search" (ngModelChange)="load()" placeholder="Search Route Card No, Part, Customer PO, Heat No..." class="flex-1 min-w-[240px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm" />
        <select [(ngModel)]="statusFilter" (ngModelChange)="load()" class="px-3.5 py-2 border border-slate-200 rounded-xl text-sm">
          <option value="">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="REWORK">REWORK</option>
          <option value="HOLD">HOLD</option>
          <option value="RM_HOLD_RETURN">RM HOLD / RETURN</option>
          <option value="SCRAPPED">SCRAPPED</option>
          <option value="COMPLETED">COMPLETED</option>
        </select>
      </div>

      <!-- Route Cards Table -->
      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3">Route Card</th>
                <th class="px-4 py-3">Customer / PO</th>
                <th class="px-4 py-3">Part / Material</th>
                <th class="px-4 py-3">RM Heat No.</th>
                <th class="px-4 py-3">Current Stage</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3">Good / Rej</th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (rc of routeCards(); track rc.id) {
                <tr class="hover:bg-slate-50/70">
                  <td class="px-4 py-3 font-bold text-slate-900">
                    <a [routerLink]="['/route-cards', rc.id]" class="hover:text-emerald-700">{{ rc.route_card_no }}</a>
                  </td>
                  <td class="px-4 py-3">
                    <div class="font-semibold text-slate-800">{{ rc.customer?.company_name || rc.customer_name || '—' }}</div>
                    <div class="text-xs text-slate-500">PO: {{ rc.customer_po_no || 'Pending' }}</div>
                  </td>
                  <td class="px-4 py-3">
                    <div class="font-semibold text-slate-800">{{ rc.part_name }}</div>
                    <div class="text-xs text-slate-500">{{ rc.material_grade || '—' }}</div>
                  </td>
                  <td class="px-4 py-3 font-mono text-xs text-slate-700">{{ rc.rm_heat_number || '—' }}</td>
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
                  <td class="px-4 py-3 font-semibold text-slate-700">{{ rc.good_qty }} / {{ rc.rejected_qty }}</td>
                  <td class="px-4 py-3 text-right space-x-2">
                    <a [routerLink]="['/route-cards', rc.id]" class="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700">Open Console</a>
                    <button (click)="api.openPdf('pdf/route-card/' + rc.id)" class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200">PDF</button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="8" class="px-4 py-10 text-center text-slate-400">No route cards match your filter.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Create Route Card Modal -->
      @if (showCreate()) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <h2 class="text-lg font-bold text-slate-900">Create New 11-Stage Route Card</h2>
            <div class="grid grid-cols-2 gap-3 text-sm">
              <div class="col-span-2">
                <label class="block text-xs font-bold text-slate-600 mb-1">Customer</label>
                <select [(ngModel)]="form.customer_id" class="w-full px-3 py-2 border rounded-xl">
                  <option value="">Select Customer</option>
                  @for (c of customers(); track c.id) {
                    <option [value]="c.id">{{ c.company_name }}</option>
                  }
                </select>
              </div>
              <input [(ngModel)]="form.part_name" placeholder="Part Name *" class="px-3 py-2 border rounded-xl" />
              <input [(ngModel)]="form.part_number" placeholder="Part Number" class="px-3 py-2 border rounded-xl" />
              <input [(ngModel)]="form.customer_po_no" placeholder="Customer PO No." class="px-3 py-2 border rounded-xl" />
              <input [(ngModel)]="form.material_grade" placeholder="Material Grade (EN24)" class="px-3 py-2 border rounded-xl" />
              <input type="number" [(ngModel)]="form.quantity" placeholder="Quantity" class="px-3 py-2 border rounded-xl" />
              <input type="date" [(ngModel)]="form.due_date" class="px-3 py-2 border rounded-xl" />
              <select [(ngModel)]="form.coating_type" class="px-3 py-2 border rounded-xl">
                <option value="Black Oxide">Black Oxide</option>
                <option value="Zinc Plating">Zinc Plating</option>
                <option value="Hard Chrome">Hard Chrome</option>
                <option value="Anodizing">Anodizing</option>
                <option value="None">None</option>
              </select>
              <select [(ngModel)]="form.priority" class="px-3 py-2 border rounded-xl">
                <option value="Normal">Normal</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
              <label class="col-span-2 flex items-center gap-2 font-semibold text-slate-700">
                <input type="checkbox" [(ngModel)]="form.heat_treatment_required" />
                5-Stage Heat Treatment Required
              </label>
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button (click)="showCreate.set(false)" class="px-4 py-2 rounded-xl border text-sm font-semibold">Cancel</button>
              <button (click)="create()" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold">Create Route Card</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class RouteCardsComponent implements OnInit {
  readonly api = inject(ApiService);
  private readonly notify = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly stages = ROUTE_CARD_STAGES;
  routeCards = signal<any[]>([]);
  customers = signal<any[]>([]);
  selectedStage = '';
  statusFilter = '';
  search = '';
  showCreate = signal(false);

  form: any = {
    customer_id: '',
    part_name: '',
    part_number: '',
    customer_po_no: '',
    material_grade: 'EN24',
    quantity: 10,
    due_date: '',
    coating_type: 'Black Oxide',
    priority: 'Normal',
    heat_treatment_required: true,
    release_immediately: true,
  };

  ngOnInit(): void {
    this.route.queryParams.subscribe((p) => {
      this.selectedStage = p['stage'] || '';
      this.load();
    });
    this.api.get<any>('customers', { limit: 200 }).subscribe({
      next: (res) => this.customers.set(res.customers || []),
    });
  }

  selectStage(stage: string): void {
    this.selectedStage = stage;
    this.load();
  }

  load(): void {
    const params: any = {};
    if (this.selectedStage) params.stage = this.selectedStage;
    if (this.statusFilter) params.status = this.statusFilter;
    if (this.search.trim()) params.search = this.search.trim();
    this.api.get<any>('route-cards', params).subscribe({
      next: (res) => this.routeCards.set(res.data || []),
    });
  }

  create(): void {
    if (!this.form.part_name?.trim()) {
      this.notify.error('Part name is required');
      return;
    }
    this.api.post<any>('route-cards', this.form).subscribe({
      next: (res) => {
        this.notify.success('Route Card created');
        this.showCreate.set(false);
        this.router.navigate(['/route-cards', res.data.id]);
      },
      error: (err) => this.notify.error(err.error?.error || 'Failed to create Route Card'),
    });
  }
}
