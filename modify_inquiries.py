import re

with open('src/app/pages/inquiries/inquiries.ts', 'r') as f:
    content = f.read()

new_template = """template: `
    <div class="space-y-6 max-w-[1600px] mx-auto font-sans text-slate-800 pb-20">
      
      <!-- Top Bar: Search, Filters, Stats & CTA -->
      <div class="flex flex-col xl:flex-row justify-between gap-4 items-start xl:items-center bg-white/80 backdrop-blur-xl p-4 rounded-3xl border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
        
        <div class="flex flex-col sm:flex-row items-center gap-3 w-full xl:w-auto">
          <!-- Search -->
          <div class="relative w-full sm:w-72 group">
            <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <span class="material-symbols-outlined text-slate-400 group-focus-within:text-emerald-500 transition-colors text-[18px]">search</span>
            </div>
            <input type="text"
                   [(ngModel)]="searchQuery"
                   (ngModelChange)="onSearchChange($event)"
                   placeholder="Search inquiry, company, customer..."
                   class="w-full h-11 pl-11 pr-4 rounded-2xl bg-slate-50/50 border border-slate-200 text-sm outline-none focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all duration-300 placeholder:text-slate-400 font-medium" />
          </div>
          
          <!-- Status Filter -->
          <div class="relative w-full sm:w-48">
            <select [(ngModel)]="statusFilter"
                    (ngModelChange)="onFilterChange()"
                    class="w-full h-11 pl-4 pr-10 appearance-none rounded-2xl bg-slate-50/50 border border-slate-200 text-sm outline-none focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all duration-300 font-medium text-slate-700 cursor-pointer">
              <option value="">All Statuses</option>
              <option value="Received">Received</option>
              <option value="Estimated">Estimated</option>
              <option value="Quoted">Quoted</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Closed">Closed</option>
            </select>
            <div class="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
              <span class="material-symbols-outlined text-slate-400 text-[18px]">expand_more</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-5 px-2 overflow-x-auto w-full xl:w-auto pb-2 xl:pb-0">
          <div class="flex flex-col items-center">
            <span class="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Total</span>
            <span class="text-xl font-black text-slate-800">{{ total() | number:'2.0-0' }}</span>
          </div>
          <div class="w-px h-8 bg-slate-200"></div>
          <div class="flex flex-col items-center">
            <span class="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Received</span>
            <span class="text-xl font-black text-blue-600">{{ receivedCount | number:'2.0-0' }}</span>
          </div>
          <div class="w-px h-8 bg-slate-200"></div>
          <div class="flex flex-col items-center">
            <span class="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Approved</span>
            <span class="text-xl font-black text-emerald-500">{{ approvedCount | number:'2.0-0' }}</span>
          </div>
          <div class="w-px h-8 bg-slate-200"></div>
          <div class="flex flex-col items-center">
            <span class="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Drawings</span>
            <span class="text-xl font-black text-slate-800">{{ drawingsCount | number:'2.0-0' }}</span>
          </div>
          
          <div class="w-px h-8 bg-slate-200 hidden sm:block"></div>
          
          <button (click)="showCreateInquiryModal.set(true)" 
                  class="h-11 px-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 font-bold text-sm text-white shadow-lg shadow-emerald-500/30 hover:shadow-emerald-500/50 hover:-translate-y-0.5 transition-all duration-300 flex items-center shrink-0 ml-2">
            <span class="material-symbols-outlined mr-2 text-[18px]">add</span>
            New Inquiry
          </button>
        </div>

      </div>

      <!-- Main Layout -->
      <div class="flex flex-col xl:flex-row gap-6 items-start">
        
        <!-- Left: Inquiries List -->
        <div class="flex-1 w-full space-y-5">
          <div *ngFor="let inq of inquiries(); trackBy: trackInquiry" 
               class="p-6 rounded-[24px] bg-white border border-slate-200/60 shadow-sm hover:shadow-xl hover:shadow-slate-200/50 hover:-translate-y-1 transition-all duration-300 flex flex-col group relative overflow-hidden">
            
            <!-- Subtle gradient accent on top of card -->
            <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                 [ngClass]="{
                   'from-emerald-400 to-teal-400': inq.status === 'Approved',
                   'from-amber-400 to-orange-400': inq.status === 'Estimated' || inq.status === 'Quoted',
                   'from-blue-400 to-indigo-400': inq.status === 'Received',
                   'from-rose-400 to-red-400': inq.status === 'Rejected',
                   'from-slate-300 to-slate-400': inq.status === 'Closed'
                 }"></div>

            <!-- Inquiry Header Row -->
            <div class="flex flex-col sm:flex-row justify-between items-start gap-4">
              <div class="flex-1">
                <div class="flex flex-wrap items-center gap-3 mb-2">
                  <span class="font-extrabold text-slate-800 text-lg cursor-pointer hover:text-emerald-600 transition-colors select-none flex items-center gap-1"
                        (click)="selectInquiryEstimator(inq)"
                        [class.text-emerald-600]="activeEstimatorInquiryId() === inq.id"
                        title="Click to open Cost Estimator">
                    {{ inq.inquiry_code }}
                    <span *ngIf="activeEstimatorInquiryId() === inq.id" class="material-symbols-outlined text-[16px] text-emerald-500">arrow_forward</span>
                  </span>
                  
                  <span class="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider rounded-full border flex items-center gap-1.5"
                        [ngClass]="{
                          'bg-emerald-50 text-emerald-700 border-emerald-200': inq.status === 'Approved',
                          'bg-amber-50 text-amber-700 border-amber-200': inq.status === 'Estimated' || inq.status === 'Quoted',
                          'bg-blue-50 text-blue-700 border-blue-200': inq.status === 'Received',
                          'bg-rose-50 text-rose-700 border-rose-200': inq.status === 'Rejected',
                          'bg-slate-100 text-slate-600 border-slate-200': inq.status === 'Closed'
                        }">
                    <span class="w-1.5 h-1.5 rounded-full"
                          [ngClass]="{
                            'bg-emerald-500': inq.status === 'Approved',
                            'bg-amber-500': inq.status === 'Estimated' || inq.status === 'Quoted',
                            'bg-blue-500': inq.status === 'Received',
                            'bg-rose-500': inq.status === 'Rejected',
                            'bg-slate-400': inq.status === 'Closed'
                          }"></span>
                    {{ inq.status }}
                  </span>
                  
                  <!-- Workflow Indicators -->
                  <div class="hidden md:flex items-center gap-2 ml-4 text-[10px] font-bold uppercase tracking-widest text-slate-300">
                    <div class="flex items-center gap-1 text-emerald-500">
                      <span class="material-symbols-outlined text-[14px]">check_circle</span> Inquiry
                    </div>
                    <span class="w-4 h-px bg-slate-200"></span>
                    <div class="flex items-center gap-1 transition-colors duration-300" [class.text-emerald-500]="inq.drawings?.length">
                      <span class="material-symbols-outlined text-[14px]">{{ inq.drawings?.length ? 'check_circle' : 'radio_button_unchecked' }}</span> Drawing
                    </div>
                    <span class="w-4 h-px bg-slate-200"></span>
                    <div class="flex items-center gap-1 transition-colors duration-300" [class.text-emerald-500]="inq.status === 'Approved'">
                      <span class="material-symbols-outlined text-[14px]">{{ inq.status === 'Approved' ? 'check_circle' : (inq.drawings?.length ? 'radio_button_unchecked' : 'remove') }}</span> Approval
                    </div>
                  </div>
                </div>
                
                <div class="flex items-center gap-3 mt-1">
                  <div class="font-bold text-slate-700 text-[15px]">{{ inq.customer?.company_name || inq.company_name || inq.customer?.name || inq.customer_name || 'Walk-In Customer' }}</div>
                  <span *ngIf="inq.customer?.customer_code" class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                    {{ inq.customer?.customer_code }}
                  </span>
                  <span *ngIf="!inq.customer?.customer_code && !inq.customer_id" class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                    Prospect Lead
                  </span>
                </div>
                
                <div class="text-slate-500 text-[11px] mt-2 flex items-center gap-3 font-medium">
                  <div class="flex items-center gap-1"><span class="material-symbols-outlined text-[14px] text-slate-400">source</span> {{ inq.source }}</div>
                  <div class="flex items-center gap-1"><span class="material-symbols-outlined text-[14px] text-slate-400">calendar_today</span> {{ inq.created_at | date:'dd MMM yyyy, h:mm a' }}</div>
                  <div *ngIf="inq.customer?.mobile || inq.mobile" class="flex items-center gap-1"><span class="material-symbols-outlined text-[14px] text-slate-400">phone_iphone</span> {{ inq.customer?.mobile || inq.mobile }}</div>
                </div>
              </div>
              
              <!-- Action Area -->
              <div class="flex flex-col items-end justify-between h-full gap-3 sm:border-l sm:border-slate-100 sm:pl-6 min-w-[140px]">
                <!-- Needs Action badge -->
                <div class="w-full flex justify-end">
                  <div *ngIf="inq.status === 'Closed'" class="flex items-center gap-1.5 text-slate-500 font-bold text-[10px] uppercase tracking-wider bg-slate-50 px-2 py-1 rounded-md">
                    <span class="material-symbols-outlined text-[14px]">block</span> Closed
                  </div>
                  <div *ngIf="inq.status !== 'Closed' && !inq.drawings?.length" class="flex items-center gap-1.5 text-rose-500 font-bold text-[10px] uppercase tracking-wider bg-rose-50 px-2 py-1 rounded-md">
                    <span class="material-symbols-outlined text-[14px]">warning</span> Needs Drawing
                  </div>
                  <div *ngIf="inq.status !== 'Closed' && inq.drawings?.length && inq.status !== 'Approved'" class="flex items-center gap-1.5 text-amber-500 font-bold text-[10px] uppercase tracking-wider bg-amber-50 px-2 py-1 rounded-md">
                    <span class="material-symbols-outlined text-[14px]">hourglass_empty</span> Pending Approval
                  </div>
                  <div *ngIf="inq.status === 'Approved'" class="flex items-center gap-1.5 text-emerald-500 font-bold text-[10px] uppercase tracking-wider bg-emerald-50 px-2 py-1 rounded-md">
                    <span class="material-symbols-outlined text-[14px]">done_all</span> Registered
                  </div>
                </div>

                <div class="flex items-center justify-end gap-2 w-full mt-auto">
                  <button *ngIf="inq.status !== 'Approved' && inq.status !== 'Closed'"
                          (click)="approveInquiry(inq.id)"
                          class="w-full sm:w-auto px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white font-bold text-xs transition-all duration-300 flex items-center justify-center gap-1.5 group/btn">
                    <span class="material-symbols-outlined text-[16px] group-hover/btn:scale-110 transition-transform">check</span> Approve
                  </button>

                  <button *ngIf="inq.status !== 'Approved' && inq.status !== 'Closed'"
                          (click)="closeInquiry(inq.id)"
                          class="p-2 rounded-xl bg-slate-50 hover:bg-slate-200 text-slate-500 font-bold text-xs transition-all duration-300 flex items-center justify-center"
                          title="Close inquiry">
                    <span class="material-symbols-outlined text-[18px]">lock</span>
                  </button>

                  <button *ngIf="inq.status === 'Closed'"
                          (click)="reopenInquiry(inq.id)"
                          class="w-full sm:w-auto px-4 py-2 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white font-bold text-xs transition-all duration-300 flex items-center justify-center gap-1.5">
                    <span class="material-symbols-outlined text-[16px]">lock_open</span> Re-Open
                  </button>
                </div>
              </div>
            </div>

            <!-- Notes Section -->
            <div class="mt-5 bg-amber-50/50 rounded-xl p-3 border border-amber-100/50" *ngIf="inq.notes && inq.notes.toLowerCase() !== 'none' && inq.notes.trim() !== ''">
              <div class="flex items-center gap-1 mb-1 text-amber-700">
                <span class="material-symbols-outlined text-[14px]">sticky_note_2</span>
                <span class="text-[10px] font-extrabold uppercase tracking-widest">Notes</span>
              </div>
              <p class="text-slate-700 text-xs leading-relaxed font-medium pl-5">{{ inq.notes }}</p>
            </div>

            <!-- Drawings Section -->
            <div class="mt-6 pt-5 border-t border-slate-100">
              <div class="flex justify-between items-center mb-4">
                <h4 class="font-extrabold text-slate-800 text-xs uppercase tracking-widest flex items-center gap-2">
                  <span class="material-symbols-outlined text-[18px] text-slate-400">architecture</span>
                  Drawings & Versions
                  <span class="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md text-[10px]">{{ inq.drawings?.length || 0 }}</span>
                </h4>
                
                <button *ngIf="inq.drawings?.length" (click)="triggerUpload(inq.id)" 
                        class="text-xs font-bold text-emerald-600 hover:text-emerald-700 transition-colors flex items-center gap-1 bg-emerald-50 px-3 py-1.5 rounded-lg hover:bg-emerald-100">
                  <span class="material-symbols-outlined text-[16px]">upload_file</span> New Version
                </button>
              </div>
              
              <div class="space-y-3">
                <!-- Drawing Rows -->
                <div *ngFor="let draw of inq.drawings; trackBy: trackDrawing" 
                     class="p-4 bg-slate-50 rounded-[16px] border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all duration-300 hover:bg-white hover:shadow-lg hover:shadow-slate-200/40"
                     [class.border-emerald-500]="activeEstimatorDrawingId() === draw.id"
                     [class.ring-4]="activeEstimatorDrawingId() === draw.id"
                     [class.ring-emerald-500]="activeEstimatorDrawingId() === draw.id"
                     [class.ring-opacity-10]="activeEstimatorDrawingId() === draw.id"
                     [class.bg-white]="activeEstimatorDrawingId() === draw.id"
                     [class.border-slate-200]="activeEstimatorDrawingId() !== draw.id">
                  
                  <div class="flex items-start gap-4">
                    <div class="w-12 h-12 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center shrink-0"
                         [ngClass]="{'text-blue-500': draw.file_type === 'pdf', 'text-amber-500': draw.file_type === 'dwg', 'text-emerald-500': draw.file_type === 'dxf'}">
                      <span class="text-xs font-extrabold uppercase tracking-wider">{{ draw.file_type }}</span>
                    </div>
                    
                    <div class="pt-0.5">
                      <div class="font-extrabold text-slate-800 text-[13px] flex items-center gap-2 mb-1">
                        {{ draw.drawing_code }} 
                        <span class="text-slate-300 font-normal">|</span> 
                        <span class="truncate max-w-[200px] sm:max-w-xs font-medium" title="{{ draw.filename }}">{{ draw.filename }}</span>
                      </div>
                      <div class="text-[11px] text-slate-500 flex items-center gap-3 flex-wrap font-medium">
                        <span class="bg-slate-200 text-slate-700 px-2 py-0.5 rounded-md text-[10px] font-bold">v{{ draw.version }}</span>
                        
                        <span *ngIf="draw.is_approved" class="text-emerald-600 font-bold flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-md text-[10px]">
                          <span class="material-symbols-outlined text-[14px]">verified</span> Approved
                        </span>
                        
                        <span *ngIf="draw.latest_estimation" class="px-3 py-1 rounded-lg bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-800 font-black text-xs flex items-center gap-1.5 border border-emerald-200/60 shadow-sm">
                          <span class="material-symbols-outlined text-[14px] text-emerald-600">payments</span>
                          <span>₹{{ draw.latest_estimation.quoted_price | number:'1.2-2' }}</span>
                          <span class="text-emerald-600/70 font-bold text-[10px] uppercase ml-1">{{ draw.latest_estimation.estimation_code }}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div class="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
                    <button *ngIf="draw.latest_estimation"
                            (click)="viewQuotationModal(inq, draw)"
                            class="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white font-bold text-xs transition-all duration-300 flex items-center gap-1.5 whitespace-nowrap group/action">
                      <span class="material-symbols-outlined text-[16px] group-hover/action:scale-110 transition-transform">receipt_long</span> View Quote
                    </button>
                    
                    <button *ngIf="draw.latest_estimation && (inq.email || inq.customer?.email)"
                            (click)="sendQuotationEmail(inq, draw)"
                            [disabled]="sendingQuotationEmail()"
                            class="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white font-bold text-xs transition-all duration-300 flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap group/action">
                      <span class="material-symbols-outlined text-[16px] group-hover/action:translate-x-1 transition-transform">send</span>
                      <span *ngIf="!sendingQuotationEmail()">Send Quote</span>
                      <span *ngIf="sendingQuotationEmail()">Sending...</span>
                    </button>
                    
                    <button *ngIf="!draw.is_approved" 
                            (click)="approveDrawing(draw.id)" 
                            class="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-emerald-500 hover:text-emerald-600 font-bold text-xs transition-all duration-300 shadow-sm flex items-center gap-1.5 whitespace-nowrap">
                      <span class="material-symbols-outlined text-[16px]">visibility</span> Review
                    </button>
                    
                    <button (click)="openEstimator(inq.id, draw.id)" 
                            class="px-4 py-2 rounded-xl border-2 font-bold text-xs transition-all duration-300 shadow-sm flex items-center gap-1.5 whitespace-nowrap"
                            [ngClass]="activeEstimatorDrawingId() === draw.id ? 'border-emerald-500 bg-emerald-50 text-emerald-700 shadow-emerald-500/20' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300'">
                      <span class="material-symbols-outlined text-[16px]">{{ draw.latest_estimation ? 'calculate' : 'add_box' }}</span>
                      {{ draw.latest_estimation ? 'Cost Sheet' : 'Estimate Cost' }}
                    </button>
                  </div>
                </div>

                <!-- Empty State -->
                <div *ngIf="!inq.drawings?.length" class="p-8 flex flex-col items-center justify-center bg-slate-50 rounded-[16px] border-2 border-dashed border-slate-200">
                  <div class="w-12 h-12 bg-white rounded-full flex items-center justify-center mb-3 shadow-sm border border-slate-100 text-slate-300">
                    <span class="material-symbols-outlined text-[24px]">draft</span>
                  </div>
                  <span class="text-slate-500 font-medium text-sm mb-4">No drawings uploaded yet</span>
                  <button (click)="triggerUpload(inq.id)" class="px-5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-emerald-500 hover:text-emerald-600 text-slate-700 font-bold shadow-sm transition-all duration-300 flex items-center gap-2">
                    <span class="material-symbols-outlined text-[18px]">cloud_upload</span> Upload Drawing
                  </button>
                </div>
              </div>
            </div>
          </div>
          
          <div *ngIf="!loading() && !inquiries().length" class="flex flex-col items-center justify-center py-20 bg-white rounded-[24px] border border-slate-200 shadow-sm">
            <span class="material-symbols-outlined text-6xl text-slate-200 mb-4">search_off</span>
            <span class="text-slate-500 font-bold text-lg">No inquiries found</span>
            <p class="text-slate-400 text-sm mt-1">Try adjusting your filters or search query.</p>
          </div>
          
          <div *ngIf="loading()" class="flex flex-col items-center justify-center py-20 bg-white rounded-[24px] border border-slate-200 shadow-sm">
            <div class="w-10 h-10 border-4 border-slate-200 border-t-emerald-500 rounded-full animate-spin mb-4"></div>
            <span class="text-slate-500 font-bold">Loading inquiries...</span>
          </div>

          <!-- Pagination -->
          <div *ngIf="total() > 0" class="flex flex-col sm:flex-row items-center justify-between p-4 bg-white rounded-2xl border border-slate-200 shadow-sm text-xs font-bold text-slate-500 mt-6">
            <span>Showing {{ inquiries().length }} of {{ total() }}</span>
            <div class="flex items-center gap-1 mt-4 sm:mt-0 bg-slate-50 p-1 rounded-xl border border-slate-100">
              <button [disabled]="page() <= 1 || loading()" (click)="goToPage(page() - 1)" class="px-4 py-2 rounded-lg hover:bg-white hover:shadow-sm hover:text-slate-800 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:shadow-none transition-all">Prev</button>
              <div class="px-4 py-2 bg-white rounded-lg shadow-sm text-slate-800 border border-slate-100">{{ page() }} / {{ totalPages() }}</div>
              <button [disabled]="page() >= totalPages() || loading()" (click)="goToPage(page() + 1)" class="px-4 py-2 rounded-lg hover:bg-white hover:shadow-sm hover:text-slate-800 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:shadow-none transition-all">Next</button>
            </div>
          </div>
        </div>

        <!-- Right: Cost Estimator Panel -->
        <div class="w-full xl:w-[30%] shrink-0 sticky top-6 z-10" style="max-height: calc(100vh - 3rem);">
          <div class="rounded-[24px] bg-white border border-slate-200/60 shadow-xl shadow-slate-200/40 flex flex-col overflow-hidden" style="max-height: calc(100vh - 3rem);">
            
            <!-- Header -->
            <div class="px-6 py-5 bg-gradient-to-r from-slate-900 to-slate-800 flex items-center justify-between gap-4 relative overflow-hidden shrink-0">
              <div class="absolute -right-6 -top-6 w-24 h-24 bg-white/5 rounded-full blur-2xl"></div>
              <div class="flex items-center gap-3 relative z-10">
                <div class="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white/90 border border-white/10 backdrop-blur-md">
                  <span class="material-symbols-outlined text-[20px]">calculate</span>
                </div>
                <div>
                  <h3 class="font-extrabold text-white uppercase tracking-widest text-xs mb-0.5">Cost Estimator</h3>
                  <p class="text-slate-400 text-[10px] font-medium">Precision calculation engine</p>
                </div>
              </div>
              <span *ngIf="activeEstimatorInquiryId()" class="relative z-10 text-[10px] font-black text-emerald-400 bg-emerald-400/10 border border-emerald-400/20 px-3 py-1 rounded-lg">
                {{ inquiries().find(i => i.id === activeEstimatorInquiryId())?.inquiry_code }}
              </span>
            </div>

            <!-- Empty State -->
            <div *ngIf="!activeEstimatorInquiryId()" class="px-6 py-16 text-center flex flex-col items-center flex-1 bg-slate-50/50">
              <div class="w-20 h-20 rounded-full bg-white shadow-sm border border-slate-100 flex items-center justify-center mb-5 text-slate-300">
                <span class="material-symbols-outlined text-4xl">receipt_long</span>
              </div>
              <h4 class="font-extrabold text-slate-800 text-sm mb-2">Select an Inquiry</h4>
              <p class="text-slate-500 text-xs leading-relaxed max-w-[220px] font-medium">
                Click any <span class="font-bold text-slate-700 bg-slate-200 px-1.5 py-0.5 rounded">INQ-XXXXXX</span> number on the left to open its cost sheet.
              </p>
            </div>

            <!-- Form State -->
            <div *ngIf="activeEstimatorInquiryId()" class="flex-1 overflow-y-auto custom-scrollbar bg-slate-50/30">
              <div class="p-6">
                <!-- Context Info -->
                <div class="mb-6 p-4 bg-white rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-1">
                  <div class="flex items-center justify-between mb-1">
                    <span class="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Client</span>
                    <span class="font-black text-slate-800 text-sm">{{ inquiries().find(i => i.id === activeEstimatorInquiryId())?.inquiry_code }}</span>
                  </div>
                  <div class="font-bold text-emerald-700 text-sm leading-tight">
                    {{ inquiries().find(i => i.id === activeEstimatorInquiryId())?.customer?.company_name || inquiries().find(i => i.id === activeEstimatorInquiryId())?.company_name || 'Walk-In' }}
                  </div>
                  
                  <div *ngIf="activeEstimatorDrawing()" class="mt-3 pt-3 border-t border-slate-100 flex items-start gap-3">
                    <div class="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
                      <span class="material-symbols-outlined text-[16px]">draw</span>
                    </div>
                    <div class="min-w-0">
                      <div class="font-extrabold text-slate-700 text-[11px] truncate">{{ activeEstimatorDrawing()?.drawing_code }}</div>
                      <div class="text-slate-500 text-[10px] truncate">{{ activeEstimatorDrawing()?.filename }}</div>
                    </div>
                  </div>
                  
                  <div *ngIf="!activeEstimatorDrawing()" class="mt-3 bg-rose-50 border border-rose-100 rounded-xl p-3 flex items-start gap-2 text-rose-700">
                    <span class="material-symbols-outlined text-[16px]">warning</span>
                    <span class="text-[11px] font-bold mt-0.5">No drawing uploaded. Upload one first.</span>
                  </div>
                </div>
                
                <form (ngSubmit)="calculateCost()" class="space-y-4">
                  <div class="grid grid-cols-2 gap-4">
                    <div class="space-y-1.5">
                      <label class="block text-slate-500 text-[10px] font-extrabold uppercase tracking-widest ml-1">Plate Wt <span class="text-slate-400 normal-case font-medium">(kg)</span></label>
                      <input type="number" step="0.1" [(ngModel)]="estWeight" name="estWeight" required class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-slate-700 shadow-sm">
                    </div>
                    <div class="space-y-1.5">
                      <label class="block text-slate-500 text-[10px] font-extrabold uppercase tracking-widest ml-1">Mat Rate <span class="text-slate-400 normal-case font-medium">(₹/kg)</span></label>
                      <input type="number" [(ngModel)]="estMaterialRate" name="estMaterialRate" required class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-slate-700 shadow-sm">
                    </div>
                  </div>

                  <div class="grid grid-cols-2 gap-4">
                    <div class="space-y-1.5">
                      <label class="block text-slate-500 text-[10px] font-extrabold uppercase tracking-widest ml-1">Cut Len <span class="text-slate-400 normal-case font-medium">(m)</span></label>
                      <input type="number" step="0.01" [(ngModel)]="estCutLength" name="estCutLength" required class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-slate-700 shadow-sm">
                    </div>
                    <div class="space-y-1.5">
                      <label class="block text-slate-500 text-[10px] font-extrabold uppercase tracking-widest ml-1">Cut Rate <span class="text-slate-400 normal-case font-medium">(₹/m)</span></label>
                      <input type="number" [(ngModel)]="estCuttingRate" name="estCuttingRate" required class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-slate-700 shadow-sm">
                    </div>
                  </div>

                  <div class="grid grid-cols-2 gap-4">
                    <div class="space-y-1.5">
                      <label class="block text-slate-500 text-[10px] font-extrabold uppercase tracking-widest ml-1">Bend Strokes</label>
                      <input type="number" [(ngModel)]="estBends" name="estBends" required class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-slate-700 shadow-sm">
                    </div>
                    <div class="space-y-1.5">
                      <label class="block text-slate-500 text-[10px] font-extrabold uppercase tracking-widest ml-1">Bend Rate <span class="text-slate-400 normal-case font-medium">(₹)</span></label>
                      <input type="number" [(ngModel)]="estBendingRate" name="estBendingRate" required class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-slate-700 shadow-sm">
                    </div>
                  </div>

                  <div class="grid grid-cols-2 gap-4">
                    <div class="space-y-1.5">
                      <label class="block text-slate-500 text-[10px] font-extrabold uppercase tracking-widest ml-1">Labour <span class="text-slate-400 normal-case font-medium">(Hrs)</span></label>
                      <input type="number" step="0.1" [(ngModel)]="estHours" name="estHours" required class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-slate-700 shadow-sm">
                    </div>
                    <div class="space-y-1.5">
                      <label class="block text-slate-500 text-[10px] font-extrabold uppercase tracking-widest ml-1">Margin <span class="text-slate-400 normal-case font-medium">(%)</span></label>
                      <input type="number" [(ngModel)]="estMargin" name="estMargin" required class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-slate-700 shadow-sm">
                    </div>
                  </div>

                  <button type="submit" [disabled]="!activeEstimatorDrawing()" class="w-full py-4 mt-6 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 font-extrabold rounded-xl text-white transition-all shadow-lg shadow-slate-900/20 hover:-translate-y-0.5 flex items-center justify-center gap-2">
                    <span class="material-symbols-outlined text-[20px]">memory</span> Calculate Sheet Cost
                  </button>
                </form>

                <!-- Estimation Results sheet -->
                <div *ngIf="calculations()" class="mt-8 relative">
                  <div class="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-emerald-500 to-teal-400 text-white px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shadow-md z-10">
                    Results Generated
                  </div>
                  
                  <div class="p-6 pt-8 rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-teal-50 border border-emerald-200/60 shadow-lg shadow-emerald-500/10 relative overflow-hidden">
                    <!-- Decor -->
                    <div class="absolute -right-10 -bottom-10 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl"></div>
                    
                    <div class="flex items-center justify-between pb-3 border-b border-emerald-200/60 mb-4 relative z-10">
                      <span class="font-extrabold text-emerald-900 text-xs tracking-wide">
                        Quote {{ calculations()?.estimation_code || 'Ready' }}
                      </span>
                      <span class="material-symbols-outlined text-emerald-400 text-[20px]">verified</span>
                    </div>
                    
                    <div class="space-y-2 text-xs font-medium text-slate-600 relative z-10">
                      <div class="flex justify-between items-center"><span class="flex items-center gap-1.5"><span class="w-1.5 h-1.5 rounded-full bg-slate-300"></span>Material:</span><span class="font-bold text-slate-900">₹{{ calculations()?.material_cost }}</span></div>
                      <div class="flex justify-between items-center"><span class="flex items-center gap-1.5"><span class="w-1.5 h-1.5 rounded-full bg-slate-300"></span>Cutting:</span><span class="font-bold text-slate-900">₹{{ calculations()?.cutting_cost }}</span></div>
                      <div class="flex justify-between items-center"><span class="flex items-center gap-1.5"><span class="w-1.5 h-1.5 rounded-full bg-slate-300"></span>Bending:</span><span class="font-bold text-slate-900">₹{{ calculations()?.bending_cost }}</span></div>
                      <div class="flex justify-between items-center"><span class="flex items-center gap-1.5"><span class="w-1.5 h-1.5 rounded-full bg-slate-300"></span>Machining/Labour:</span><span class="font-bold text-slate-900">₹{{ calculations()?.machine_cost || calculations()?.labour_cost || 0 }}</span></div>
                      <div class="flex justify-between items-center"><span class="flex items-center gap-1.5"><span class="w-1.5 h-1.5 rounded-full bg-slate-300"></span>Overhead:</span><span class="font-bold text-slate-900">₹{{ calculations()?.overhead_cost }}</span></div>
                    </div>

                    <div class="border-t border-emerald-200/60 my-4 pt-3 flex justify-between font-extrabold text-slate-800 text-sm relative z-10">
                      <span>Total Base Cost:</span><span>₹{{ calculations()?.total_estimated_cost?.toFixed(2) }}</span>
                    </div>
                    
                    <div class="flex justify-between items-center bg-white rounded-xl p-3 font-black text-emerald-600 border border-emerald-200 shadow-sm relative z-10">
                      <span class="text-xs uppercase tracking-widest">Final Price</span>
                      <span class="text-lg">₹{{ calculations()?.quoted_price?.toFixed(2) }}</span>
                    </div>

                    <!-- Quotation Actions -->
                    <div class="pt-5 flex flex-col gap-2 relative z-10">
                      <button type="button" (click)="viewActiveQuotationModal()"
                              class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5">
                        <span class="material-symbols-outlined text-[18px]">print</span> View & Print Quote
                      </button>
                      <button type="button" (click)="copyQuotationSummary()"
                              class="w-full py-3 rounded-xl bg-white border-2 border-emerald-200 hover:border-emerald-400 text-emerald-700 font-bold text-xs shadow-sm flex items-center justify-center gap-2 transition-all hover:bg-emerald-50">
                        <span class="material-symbols-outlined text-[18px]">content_copy</span> Copy for WhatsApp
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Hidden file input for drawings upload -->
      <input type="file" id="drawingFileInput" (change)="onFileSelected($event)" class="hidden" accept=".dxf,.dwg,.pdf,.png,.jpg,.jpeg">

      <!-- Create Inquiry Modal -->
      <div *ngIf="showCreateInquiryModal()" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
        <div class="w-full max-w-2xl p-8 rounded-[24px] bg-white shadow-2xl max-h-[90vh] overflow-y-auto transform transition-all">
          <div class="flex justify-between items-center mb-6">
            <h3 class="font-extrabold text-2xl text-slate-800 flex items-center gap-3">
              <span class="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shadow-inner">
                <span class="material-symbols-outlined">add_business</span>
              </span>
              Record New Inquiry
            </h3>
            <button (click)="showCreateInquiryModal.set(false)" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors">
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
          
          <form (ngSubmit)="onCreateInquiry()" class="space-y-5">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div class="space-y-1.5">
                <label class="block text-slate-500 text-xs font-bold uppercase tracking-wider">Company Name</label>
                <input type="text" [(ngModel)]="newInquiryCompany" name="newInquiryCompany" required class="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 outline-none focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-medium text-slate-800">
              </div>
              <div class="space-y-1.5">
                <label class="block text-slate-500 text-xs font-bold uppercase tracking-wider">Contact Person</label>
                <input type="text" [(ngModel)]="newInquiryCustomerName" name="newInquiryCustomerName" required class="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 outline-none focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-medium text-slate-800">
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div class="space-y-1.5">
                <label class="block text-slate-500 text-xs font-bold uppercase tracking-wider">Mobile <span class="text-rose-500">*</span></label>
                <input type="text" [(ngModel)]="newInquiryMobile" name="newInquiryMobile" required pattern="^[6-9][0-9]{9}$" maxlength="10" #inqMobileCtrl="ngModel"
                       (input)="newInquiryMobile = newInquiryMobile.replace(/[^0-9]/g, '').slice(0, 10)"
                       placeholder="10-digit mobile (e.g. 9876543210)"
                       class="w-full px-4 py-3 rounded-xl bg-slate-50 border outline-none font-medium text-slate-800 transition-all"
                       [ngClass]="inqMobileCtrl.invalid && inqMobileCtrl.touched ? 'border-rose-400 focus:ring-4 focus:ring-rose-500/10' : 'border-slate-200 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500'">
                <div *ngIf="inqMobileCtrl.invalid && inqMobileCtrl.touched" class="text-rose-500 mt-1 text-[11px] font-bold">
                  Valid 10-digit mobile required.
                </div>
              </div>
              <div class="space-y-1.5">
                <label class="block text-slate-500 text-xs font-bold uppercase tracking-wider">Email</label>
                <input type="email" [(ngModel)]="newInquiryEmail" name="newInquiryEmail" class="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 outline-none focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-medium text-slate-800">
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div class="space-y-1.5">
                <label class="block text-slate-500 text-xs font-bold uppercase tracking-wider">GST Number</label>
                <input type="text" [(ngModel)]="newInquiryGST" name="newInquiryGST" class="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 outline-none focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-medium text-slate-800 uppercase">
              </div>
              <div class="space-y-1.5">
                <label class="block text-slate-500 text-xs font-bold uppercase tracking-wider">Inquiry Source</label>
                <div class="relative">
                  <select [(ngModel)]="newInquirySource" name="newInquirySource" required class="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 outline-none focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-medium text-slate-800 appearance-none cursor-pointer">
                    <option value="Manual">Manual Entry</option>
                    <option value="Email">Email</option>
                    <option value="WhatsApp">WhatsApp</option>
                  </select>
                  <div class="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none text-slate-400">
                    <span class="material-symbols-outlined">expand_more</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="space-y-1.5">
              <label class="block text-slate-500 text-xs font-bold uppercase tracking-wider">Address</label>
              <textarea [(ngModel)]="newInquiryAddress" name="newInquiryAddress" rows="2" class="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 outline-none focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-medium text-slate-800"></textarea>
            </div>

            <div class="space-y-1.5">
              <label class="block text-slate-500 text-xs font-bold uppercase tracking-wider">Notes / Specifications</label>
              <textarea [(ngModel)]="newInquiryNotes" name="newInquiryNotes" rows="3" class="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 outline-none focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-medium text-slate-800 placeholder:text-slate-400" placeholder="Enter special requirements..."></textarea>
            </div>

            <div class="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button type="button" (click)="showCreateInquiryModal.set(false)" class="px-6 py-3 rounded-xl text-slate-600 font-bold hover:bg-slate-100 transition-colors">Cancel</button>
              <button type="submit" class="px-8 py-3 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 rounded-xl font-bold text-white shadow-lg shadow-emerald-500/20 hover:-translate-y-0.5 transition-all">Record Inquiry</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Quotation Preview Modal -->
      <div *ngIf="showQuotationModal()" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
        <div class="w-full max-w-3xl p-8 rounded-[24px] bg-white shadow-2xl max-h-[92vh] overflow-y-auto transform transition-all">
          
          <!-- Modal Header -->
          <div class="flex items-center justify-between mb-6">
            <div class="flex items-center gap-4">
              <div class="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-inner">
                <span class="material-symbols-outlined text-[24px]">receipt_long</span>
              </div>
              <div>
                <h3 class="font-extrabold text-2xl text-slate-800">Formal Quotation</h3>
                <div class="flex items-center gap-2 mt-1">
                  <span class="text-xs font-bold text-slate-400 uppercase tracking-widest">Ref:</span>
                  <span class="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-[11px] font-bold">{{ selectedQuotationData()?.estimation_code || 'EST-QUOTE' }}</span>
                </div>
              </div>
            </div>
            
            <div class="flex items-center gap-3">
              <button (click)="printQuotation()" class="h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-slate-900/20 transition-all hover:-translate-y-0.5">
                <span class="material-symbols-outlined text-[18px]">print</span> Print / PDF
              </button>
              <button (click)="copyQuotationSummary()" class="h-10 px-4 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold text-sm flex items-center gap-2 transition-all">
                <span class="material-symbols-outlined text-[18px]">content_copy</span> Copy
              </button>
              <button (click)="showQuotationModal.set(false)" class="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors ml-2">
                <span class="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
          </div>

          <!-- Printable Quotation Card -->
          <div id="printableQuotation" class="border border-slate-200 rounded-[20px] p-8 bg-white shadow-sm relative overflow-hidden">
            <!-- Decorative accent line -->
            <div class="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-emerald-500 to-teal-500"></div>
            
            <!-- Company & Header -->
            <div class="flex justify-between items-start border-b-2 border-slate-100 pb-6 mb-6">
              <div>
                <h2 class="font-black text-2xl text-emerald-800 tracking-tight">HINDUSTAN LASER ERP</h2>
                <p class="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">Precision CNC Laser & Fabrication</p>
                <p class="text-[11px] text-slate-400 font-medium mt-1">Industrial Area, Plant 1 | info&#64;hindustanlaser.com</p>
              </div>
              <div class="text-right">
                <span class="inline-block px-3 py-1 rounded bg-emerald-100 text-emerald-800 font-black text-xs uppercase tracking-widest mb-2">QUOTATION</span>
                <div class="text-sm font-extrabold text-slate-800">{{ selectedQuotationData()?.estimation_code || 'EST-PROFORMA' }}</div>
                <div class="text-[11px] text-slate-500 font-medium mt-0.5">Date: <span class="font-bold">{{ today | date:'dd MMM yyyy' }}</span></div>
              </div>
            </div>

            <!-- Customer & Inquiry Details -->
            <div class="grid grid-cols-2 gap-6 bg-slate-50 rounded-xl p-6 border border-slate-100 mb-8">
              <div>
                <span class="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block mb-3 border-b border-slate-200 pb-1">Quotation For</span>
                <div class="font-black text-slate-800 text-lg mb-1">{{ selectedQuotationInquiry()?.customer?.company_name || selectedQuotationInquiry()?.company_name || selectedQuotationInquiry()?.customer_name || 'Client' }}</div>
                
                <div class="space-y-1 mt-2">
                  <div class="text-slate-600 text-[11px] font-medium flex items-center gap-2" *ngIf="selectedQuotationInquiry()?.customer?.contact_person || selectedQuotationInquiry()?.customer_name">
                    <span class="material-symbols-outlined text-[14px] text-slate-400">person</span> {{ selectedQuotationInquiry()?.customer?.contact_person || selectedQuotationInquiry()?.customer_name }}
                  </div>
                  <div class="text-slate-600 text-[11px] font-medium flex items-center gap-2" *ngIf="selectedQuotationInquiry()?.customer?.mobile || selectedQuotationInquiry()?.mobile">
                    <span class="material-symbols-outlined text-[14px] text-slate-400">call</span> {{ selectedQuotationInquiry()?.customer?.mobile || selectedQuotationInquiry()?.mobile }}
                  </div>
                  <div class="text-slate-600 text-[11px] font-medium flex items-center gap-2" *ngIf="selectedQuotationInquiry()?.customer?.email || selectedQuotationInquiry()?.email">
                    <span class="material-symbols-outlined text-[14px] text-slate-400">mail</span> {{ selectedQuotationInquiry()?.customer?.email || selectedQuotationInquiry()?.email }}
                  </div>
                </div>
                
                <div class="mt-3 inline-block bg-white px-2 py-1 rounded border border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider" *ngIf="selectedQuotationInquiry()?.customer?.gst_number || selectedQuotationInquiry()?.gst_number">
                  GSTIN: <span class="text-slate-800">{{ selectedQuotationInquiry()?.customer?.gst_number || selectedQuotationInquiry()?.gst_number }}</span>
                </div>
              </div>
              
              <div>
                <span class="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block mb-3 border-b border-slate-200 pb-1">Project Details</span>
                <div class="space-y-2 text-sm">
                  <div class="flex justify-between border-b border-slate-200 border-dashed pb-1">
                    <span class="font-medium text-slate-500">Inquiry No:</span> 
                    <span class="font-extrabold text-slate-800">{{ selectedQuotationInquiry()?.inquiry_code }}</span>
                  </div>
                  <div class="flex justify-between border-b border-slate-200 border-dashed pb-1" *ngIf="selectedQuotationDrawing()?.drawing_code">
                    <span class="font-medium text-slate-500">Drawing Code:</span> 
                    <span class="font-extrabold text-emerald-700 bg-emerald-50 px-1 rounded">{{ selectedQuotationDrawing()?.drawing_code }}</span>
                  </div>
                  <div class="flex justify-between border-b border-slate-200 border-dashed pb-1" *ngIf="selectedQuotationDrawing()?.filename">
                    <span class="font-medium text-slate-500">File:</span> 
                    <span class="font-bold text-slate-700 truncate max-w-[150px]" title="{{ selectedQuotationDrawing()?.filename }}">{{ selectedQuotationDrawing()?.filename }} (v{{ selectedQuotationDrawing()?.version }})</span>
                  </div>
                  <div class="flex justify-between pt-1">
                    <span class="font-medium text-slate-500">Status:</span> 
                    <span class="font-bold text-xs uppercase tracking-wider px-2 py-0.5 rounded-full" [ngClass]="selectedQuotationDrawing()?.is_approved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'">
                      {{ selectedQuotationDrawing()?.is_approved ? 'Approved for Prod' : 'Pending Approval' }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Cost Breakdown Table -->
            <div class="mb-8">
              <h4 class="font-black text-sm text-slate-800 mb-3 uppercase tracking-widest">Manufacturing Breakdown</h4>
              <table class="w-full text-sm text-left border-2 border-slate-100 rounded-xl overflow-hidden shadow-sm">
                <thead class="bg-slate-100 text-slate-600 font-extrabold text-xs uppercase tracking-widest">
                  <tr>
                    <th class="px-4 py-3">Description of Work</th>
                    <th class="px-4 py-3 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 text-slate-700 font-medium">
                  <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3">Raw Material (Sheet / Plate)</td>
                    <td class="px-4 py-3 text-right font-bold">₹{{ selectedQuotationData()?.material_cost | number:'1.2-2' }}</td>
                  </tr>
                  <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3">CNC Laser Cutting Operations</td>
                    <td class="px-4 py-3 text-right font-bold">₹{{ selectedQuotationData()?.cutting_cost | number:'1.2-2' }}</td>
                  </tr>
                  <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3">CNC Press Brake Bending</td>
                    <td class="px-4 py-3 text-right font-bold">₹{{ selectedQuotationData()?.bending_cost | number:'1.2-2' }}</td>
                  </tr>
                  <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3">Machining, Labour & Handling</td>
                    <td class="px-4 py-3 text-right font-bold">₹{{ (selectedQuotationData()?.machine_cost || selectedQuotationData()?.labour_cost || 0) | number:'1.2-2' }}</td>
                  </tr>
                  <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3">Factory Overhead & Consumables</td>
                    <td class="px-4 py-3 text-right font-bold">₹{{ selectedQuotationData()?.overhead_cost | number:'1.2-2' }}</td>
                  </tr>
                  <tr class="bg-slate-100/50 font-extrabold text-slate-800 border-t-2 border-slate-200">
                    <td class="px-4 py-4 text-right">Total Estimated Production Cost</td>
                    <td class="px-4 py-4 text-right text-base">₹{{ selectedQuotationData()?.total_estimated_cost | number:'1.2-2' }}</td>
                  </tr>
                  <tr class="bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-900 font-black border-t-2 border-emerald-300">
                    <td class="px-4 py-5 text-right text-base tracking-wide">FINAL QUOTED PRICE (Excl. Taxes)</td>
                    <td class="px-4 py-5 text-right text-xl text-emerald-700">₹{{ selectedQuotationData()?.quoted_price | number:'1.2-2' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Terms & Footer -->
            <div class="text-[11px] text-slate-500 space-y-2 border-t border-slate-200 pt-5 mt-auto">
              <div class="font-black text-slate-700 uppercase tracking-widest text-xs">Terms & Conditions:</div>
              <ul class="list-none space-y-1.5 font-medium">
                <li class="flex items-start gap-2"><span class="text-emerald-500 font-bold">•</span> Quotation is valid for 15 days from the date of issue.</li>
                <li class="flex items-start gap-2"><span class="text-emerald-500 font-bold">•</span> GST and Freight charges applicable as per actuals at the time of invoicing.</li>
                <li class="flex items-start gap-2"><span class="text-emerald-500 font-bold">•</span> Production commences upon drawing approval and purchase order confirmation.</li>
              </ul>
            </div>
            
          </div>
        </div>
      </div>
      
    </div>
  `"""

pattern = re.compile(r'template:\s*`[\s\S]*?`', re.MULTILINE)

with open('src/app/pages/inquiries/inquiries.ts', 'w') as f:
    f.write(pattern.sub(new_template, content))

print("Modification complete")
