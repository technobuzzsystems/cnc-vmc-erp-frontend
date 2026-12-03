import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnChanges,
  SimpleChanges,
  HostListener,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

export interface InvoiceItemRow {
  id?: number;
  description: string;
  hsn_code?: string;
  quantity: number;
  unit?: string;
  rate: number;
  tax_rate?: number;
  tax_amount?: number;
  amount: number;
}

export interface InvoiceRouteCardSummary {
  id: number;
  route_card_no?: string;
  part_name?: string;
  part_no?: string;
  customer_po_no?: string;
  subtotal?: number;
  tax_amount?: number;
  total_amount?: number;
}

export interface InvoiceDetail {
  id: number;
  invoice_number: string;
  invoice_type: string;
  customer_id?: number;
  route_card_id?: number | null;
  packing_list_no?: string | null;
  challan_no?: string | null;
  gate_pass_no?: string | null;
  transporter_name?: string | null;
  vehicle_no?: string | null;
  subtotal: number;
  discount?: number;
  taxable_amount?: number;
  tax_rate_pct?: number;
  tax_amount: number;
  cgst: number;
  sgst: number;
  igst: number;
  other_charges?: number;
  round_off?: number;
  total_amount: number;
  paid_amount?: number;
  balance_due?: number;
  status: string;
  invoice_date?: string;
  due_date?: string | null;
  customer?: {
    id: number;
    company_name: string;
    name?: string;
    mobile?: string;
    email?: string;
    gst_number?: string;
    address?: string;
  } | null;
  routeCard?: InvoiceRouteCardSummary | null;
  routeCards?: InvoiceRouteCardSummary[];
  items?: InvoiceItemRow[];
}

@Component({
  selector: 'app-invoice-details-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './invoice-details-modal.component.html',
  styleUrl: './invoice-details-modal.component.scss',
})
export class InvoiceDetailsModalComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);

  @Input() invoiceId: number | null = null;
  @Input() customerId: number | null = null;

  @Output() close = new EventEmitter<void>();
  @Output() paymentRecorded = new EventEmitter<void>();

  loading = signal<boolean>(true);
  invoice = signal<InvoiceDetail | null>(null);
  paymentSubmitting = signal<boolean>(false);

  paymentAmount: number | '' = '';
  paymentMode: 'Cash' | 'Bank Transfer' | 'UPI' | 'Cheque' = 'Bank Transfer';
  paymentReference = '';

  @HostListener('window:keydown.escape')
  handleEscape(): void {
    this.onClose();
  }

  ngOnInit(): void {
    if (this.invoiceId) {
      this.loadInvoice(this.invoiceId);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['invoiceId'] && this.invoiceId) {
      this.loadInvoice(this.invoiceId);
    }
  }

  loadInvoice(id: number): void {
    this.loading.set(true);
    this.api.get<InvoiceDetail>(`invoices/${id}`).subscribe({
      next: (inv) => {
        this.invoice.set(inv);
        this.loading.set(false);
        const remaining = inv.balance_due != null ? Number(inv.balance_due) : Number(inv.total_amount);
        this.paymentAmount = inv.status === 'Paid' ? '' : remaining;
      },
      error: () => {
        this.notification.error('Error fetching invoice details.');
        this.loading.set(false);
        this.onClose();
      },
    });
  }

  linkedRouteCards(): InvoiceRouteCardSummary[] {
    const inv = this.invoice();
    if (!inv) return [];
    if (inv.routeCards && inv.routeCards.length > 0) {
      return inv.routeCards;
    }
    if (inv.routeCard) {
      return [inv.routeCard];
    }
    return [];
  }

  submitPayment(): void {
    const inv = this.invoice();
    if (!inv || !inv.id) return;

    const amount = Number(this.paymentAmount);
    if (!amount || amount <= 0) {
      this.notification.warning('Please enter a valid payment amount.');
      return;
    }

    const cId = this.customerId || inv.customer_id || inv.customer?.id;
    if (!cId) {
      this.notification.error('Customer ID missing for payment.');
      return;
    }

    this.paymentSubmitting.set(true);

    const payload = {
      invoice_id: inv.id,
      customer_id: cId,
      amount,
      payment_mode: this.paymentMode,
      reference_no: this.paymentReference ? this.paymentReference.trim() : undefined,
      payment_date: new Date().toISOString().split('T')[0],
    };

    this.api.post('payments', payload).subscribe({
      next: () => {
        this.notification.success('Payment recorded successfully.');
        this.paymentSubmitting.set(false);
        this.paymentRecorded.emit();
        this.onClose();
      },
      error: (err) => {
        this.notification.error(err?.error?.error || 'Failed to record payment.');
        this.paymentSubmitting.set(false);
      },
    });
  }

  printInvoice(): void {
    const inv = this.invoice();
    if (!inv?.id) return;
    this.api.openPdf(`pdf/invoice/${inv.id}`);
  }

  onClose(): void {
    this.close.emit();
  }
}
