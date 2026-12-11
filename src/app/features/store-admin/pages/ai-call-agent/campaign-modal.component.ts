import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  AiCallAgentProfile,
  AiCallCampaignStatus,
  AiCallCampaignTargetType,
} from '../../../../core/models/saas.models';
import { AdminI18nService } from '../../../../core/services/admin-i18n.service';

@Component({
  selector: 'app-campaign-modal',
  imports: [ReactiveFormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div class="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-900 shadow-xl">
        <div class="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 px-6 py-4">
          <div>
            <h3 class="text-base font-bold text-slate-950 dark:text-white">
              {{ i18n.bi('Create AI Call Campaign', 'নতুন AI কল ক্যাম্পেইন তৈরি করুন') }}
            </h3>
            <p class="text-xs text-slate-500 dark:text-neutral-400">
              {{ i18n.bi('Queue pending orders, abandoned carts, or custom numbers for automated voice calling.', 'পেন্ডিং অর্ডার, ইনকমপ্লিট কার্ট বা কাস্টম নাম্বারে বাল্ক AI কল পরিচালনা করুন।') }}
            </p>
          </div>
          <button
            type="button"
            (click)="closed.emit()"
            class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-white/10"
          >
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
          </button>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="p-6 space-y-4 text-xs">
          <label class="block space-y-1">
            <span class="font-semibold text-slate-700 dark:text-neutral-300">
              {{ i18n.bi('Campaign Name', 'ক্যাম্পেইনের নাম') }}
            </span>
            <input
              type="text"
              formControlName="name"
              placeholder="e.g. Today's Pending COD Confirmation"
              class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 text-slate-950 dark:text-white focus:border-[#032679] focus:outline-none"
            />
          </label>

          <label class="block space-y-1">
            <span class="font-semibold text-slate-700 dark:text-neutral-300">
              {{ i18n.bi('Assign AI Voice Agent', 'AI ভয়েস এজেন্ট নির্বাচন করুন') }}
            </span>
            <select
              formControlName="agentId"
              class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 text-slate-950 dark:text-white"
            >
              @for (ag of agents(); track ag.id) {
                <option [value]="ag.id">{{ ag.name }} ({{ ag.personaName }} · {{ ag.voiceName }})</option>
              }
            </select>
          </label>

          <label class="block space-y-1">
            <span class="font-semibold text-slate-700 dark:text-neutral-300">
              {{ i18n.bi('Target Audience Segment', 'টার্গেট কাস্টমার লিস্ট') }}
            </span>
            <select
              formControlName="targetType"
              (change)="targetTypeSig.set($any($event.target).value)"
              class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 text-slate-950 dark:text-white"
            >
              <option value="PENDING_ORDERS">
                {{ i18n.bi('Pending COD Orders', 'পেন্ডিং COD অর্ডার') }} ({{ pendingOrdersCount() }})
              </option>
              <option value="INCOMPLETE_CARTS">
                {{ i18n.bi('Abandoned Checkout Carts', 'অসম্পূর্ণ চেকআউট কার্ট') }} ({{ incompleteCartsCount() }})
              </option>
              <option value="REORDER_CUSTOMERS">
                {{ i18n.bi('Delivered Orders · Re-order Promo', 'ডেলিভারড কাস্টমার · রি-অর্ডার') }} ({{ deliveredOrdersCount() }})
              </option>
              <option value="CUSTOM_NUMBERS">
                {{ i18n.bi('Custom Phone Numbers List', 'কাস্টম মোবাইল নাম্বার লিস্ট') }}
              </option>
            </select>
          </label>

          @if (targetTypeSig() === 'CUSTOM_NUMBERS') {
            <label class="block space-y-1">
              <span class="font-semibold text-slate-700 dark:text-neutral-300">
                {{ i18n.bi('Phone Numbers (one per line or comma separated)', 'মোবাইল নাম্বার (প্রতি লাইনে একটি করে)') }}
              </span>
              <textarea
                rows="3"
                formControlName="customPhonesRaw"
                (input)="customPhonesSig.set($any($event.target).value)"
                placeholder="01711223344&#10;01899887766"
                class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 font-mono text-slate-950 dark:text-white focus:border-[#032679] focus:outline-none"
              ></textarea>
            </label>
          }

          <div class="grid grid-cols-2 gap-3">
            <label class="block space-y-1">
              <span class="font-semibold text-slate-700 dark:text-neutral-300">
                {{ i18n.bi('Dispatch Schedule', 'সিডিউল') }}
              </span>
              <select
                formControlName="scheduledLabel"
                class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 text-slate-950 dark:text-white"
              >
                <option value="Immediate Dispatch">{{ i18n.bi('Immediate Dispatch', 'তাৎক্ষণিক শুরু') }}</option>
                <option value="Morning Window (10:00 AM)">{{ i18n.bi('Morning Window (10:00 AM)', 'সকালের স্লট (১০:০০ AM)') }}</option>
                <option value="Afternoon Window (03:30 PM)">{{ i18n.bi('Afternoon Window (03:30 PM)', 'বিকেলের স্লট (৩:৩০ PM)') }}</option>
              </select>
            </label>

            <label class="block space-y-1">
              <span class="font-semibold text-slate-700 dark:text-neutral-300">
                {{ i18n.bi('Initial Status', 'শুরুর স্ট্যাটাস') }}
              </span>
              <select
                formControlName="status"
                class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 text-slate-950 dark:text-white"
              >
                <option value="ACTIVE">{{ i18n.bi('Active (Ready to Call)', 'সক্রিয় (কল শুরু করুন)') }}</option>
                <option value="DRAFT">{{ i18n.bi('Save as Draft', 'ড্রাফট হিসেবে রাখুন') }}</option>
              </select>
            </label>
          </div>

          <div class="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] px-4 py-3 flex items-center justify-between">
            <span class="text-slate-600 dark:text-neutral-300">
              {{ i18n.bi('Detected Call Targets', 'মোট কল টার্গেট') }}
            </span>
            <span class="font-mono text-sm font-bold text-slate-950 dark:text-white tabular-nums">
              {{ resolvedTargetCount() }}
            </span>
          </div>

          <div class="flex items-center justify-end gap-2.5 border-t border-slate-200 dark:border-white/10 pt-4">
            <button
              type="button"
              (click)="closed.emit()"
              class="rounded-xl border border-slate-200 dark:border-white/15 px-4 py-2 font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-white/10"
            >
              {{ i18n.bi('Cancel', 'বাতিল') }}
            </button>
            <button
              type="submit"
              [disabled]="form.invalid"
              class="rounded-xl bg-[#f37700] px-5 py-2 font-semibold text-white hover:bg-[#dc6b00] disabled:opacity-50"
            >
              {{ i18n.bi('Launch Campaign', 'ক্যাম্পেইন চালু করুন') }}
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
})
export class CampaignModalComponent {
  readonly i18n = inject(AdminI18nService);
  private readonly fb = inject(FormBuilder);

  readonly agents = input<AiCallAgentProfile[]>([]);
  readonly pendingOrdersCount = input<number>(0);
  readonly incompleteCartsCount = input<number>(0);
  readonly deliveredOrdersCount = input<number>(0);

  readonly targetTypeSig = signal<AiCallCampaignTargetType>('PENDING_ORDERS');
  readonly customPhonesSig = signal<string>('');

  readonly created = output<{
    name: string;
    agentId: string;
    targetType: AiCallCampaignTargetType;
    totalTargets: number;
    customPhones?: string[];
    scheduledLabel?: string;
    status?: AiCallCampaignStatus;
  }>();
  readonly closed = output<void>();

  readonly form = this.fb.nonNullable.group({
    name: ['Pending Order Confirmation Batch', [Validators.required, Validators.maxLength(80)]],
    agentId: [''],
    targetType: ['PENDING_ORDERS' as AiCallCampaignTargetType],
    customPhonesRaw: [''],
    scheduledLabel: ['Immediate Dispatch'],
    status: ['ACTIVE' as AiCallCampaignStatus],
  });

  readonly resolvedTargetCount = computed(() => {
    const t = this.targetTypeSig();
    if (t === 'PENDING_ORDERS') return this.pendingOrdersCount();
    if (t === 'INCOMPLETE_CARTS') return this.incompleteCartsCount();
    if (t === 'REORDER_CUSTOMERS') return this.deliveredOrdersCount();
    return this.parseCustomPhones(this.customPhonesSig()).length;
  });

  private parseCustomPhones(raw: string): string[] {
    return raw
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 6);
  }

  onSubmit(): void {
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    const chosenAgentId = raw.agentId || this.agents()[0]?.id || '';
    const customPhones =
      raw.targetType === 'CUSTOM_NUMBERS' ? this.parseCustomPhones(raw.customPhonesRaw) : undefined;
    const totalTargets =
      raw.targetType === 'PENDING_ORDERS'
        ? this.pendingOrdersCount()
        : raw.targetType === 'INCOMPLETE_CARTS'
          ? this.incompleteCartsCount()
          : raw.targetType === 'REORDER_CUSTOMERS'
            ? this.deliveredOrdersCount()
            : customPhones?.length ?? 0;

    this.created.emit({
      name: raw.name.trim(),
      agentId: chosenAgentId,
      targetType: raw.targetType,
      totalTargets,
      customPhones,
      scheduledLabel: raw.scheduledLabel,
      status: raw.status,
    });
  }
}
