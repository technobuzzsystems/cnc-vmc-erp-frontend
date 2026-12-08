import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';

@Component({
  selector: 'app-machines',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Machines Master (CNC / VMC / Rusting / HT)</h1>
          <p class="text-sm text-slate-500 mt-1">Manage shop-floor machines, hourly machining rates, running hours &amp; active route cards</p>
        </div>
        <button (click)="openForm()" class="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700">+ Add Machine</button>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3">Code</th>
                <th class="px-4 py-3">Machine Name</th>
                <th class="px-4 py-3">Type</th>
                <th class="px-4 py-3">Capacity</th>
                <th class="px-4 py-3">Hourly Rate</th>
                <th class="px-4 py-3">Running Hours</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (m of machines(); track m.id) {
                <tr class="hover:bg-slate-50/70">
                  <td class="px-4 py-3 font-mono text-xs font-bold">{{ m.machine_code }}</td>
                  <td class="px-4 py-3 font-bold text-slate-900">{{ m.name }}</td>
                  <td class="px-4 py-3"><span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">{{ m.type }}</span></td>
                  <td class="px-4 py-3 text-slate-600">{{ m.capacity || '—' }}</td>
                  <td class="px-4 py-3 font-semibold">₹{{ m.hourly_rate | number: '1.0-2' }}/hr</td>
                  <td class="px-4 py-3">{{ m.running_hours | number: '1.0-2' }} hrs</td>
                  <td class="px-4 py-3"><span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">{{ m.status }}</span></td>
                  <td class="px-4 py-3 text-right space-x-2">
                    <button (click)="openForm(m)" class="text-xs font-bold text-indigo-700 hover:underline">Edit</button>
                    <button (click)="remove(m.id)" class="text-xs font-bold text-rose-600 hover:underline">Delete</button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="8" class="px-4 py-10 text-center text-slate-400">No machines configured yet.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (showModal()) {
        <div class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div class="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h2 class="text-lg font-bold text-slate-900">{{ editingId ? 'Edit Machine' : 'Add Machine' }}</h2>
            <div class="space-y-3 text-sm">
              <input [(ngModel)]="form.name" placeholder="Machine Name *" class="w-full px-3 py-2 border rounded-xl" />
              <select [(ngModel)]="form.type" class="w-full px-3 py-2 border rounded-xl">
                <option value="CNC">CNC</option>
                <option value="VMC">VMC</option>
                <option value="Rusting">Rusting</option>
                <option value="Heat Treatment">Heat Treatment</option>
                <option value="Coating">Coating</option>
                <option value="Marking">Marking</option>
                <option value="Other">Other</option>
              </select>
              <input [(ngModel)]="form.capacity" placeholder="Capacity / Spec" class="w-full px-3 py-2 border rounded-xl" />
              <input type="number" [(ngModel)]="form.hourly_rate" placeholder="Hourly Rate (₹/hr)" class="w-full px-3 py-2 border rounded-xl" />
              <select [(ngModel)]="form.status" class="w-full px-3 py-2 border rounded-xl">
                <option value="Active">Active</option>
                <option value="Idle">Idle</option>
                <option value="Under Maintenance">Under Maintenance</option>
              </select>
            </div>
            <div class="flex justify-end gap-2">
              <button (click)="showModal.set(false)" class="px-4 py-2 rounded-xl border text-sm font-semibold">Cancel</button>
              <button (click)="save()" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold">Save</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class MachinesComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotificationService);
  private readonly dialogs = inject(DialogService);

  machines = signal<any[]>([]);
  showModal = signal(false);
  editingId: number | null = null;
  form: any = { name: '', type: 'CNC', capacity: '', hourly_rate: 850, status: 'Active' };

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.get<any>('machines', { limit: 100 }).subscribe({
      next: (res) => this.machines.set(res.machines || []),
    });
  }

  openForm(m?: any): void {
    this.editingId = m?.id || null;
    this.form = m
      ? { name: m.name, type: m.type, capacity: m.capacity || '', hourly_rate: m.hourly_rate || 0, status: m.status }
      : { name: '', type: 'CNC', capacity: '', hourly_rate: 850, status: 'Active' };
    this.showModal.set(true);
  }

  save(): void {
    const req = this.editingId
      ? this.api.put(`machines/${this.editingId}`, this.form)
      : this.api.post('machines', this.form);
    req.subscribe({
      next: () => {
        this.notify.success(this.editingId ? 'Machine updated' : 'Machine added');
        this.showModal.set(false);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.error || 'Failed to save machine'),
    });
  }

  remove(id: number): void {
    this.dialogs
      .confirm({
        title: 'Delete Machine?',
        message: 'Are you sure you want to permanently remove this machine from the Machines Master?',
        tone: 'danger',
        confirmText: 'Delete',
      })
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.api.delete(`machines/${id}`).subscribe({
          next: () => {
            this.notify.success('Machine deleted');
            this.load();
          },
          error: (err) => this.notify.error(err.error?.error || 'Failed to delete'),
        });
      });
  }
}
