import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  AiCallAgentProfile,
  AiCallMode,
  AiVoiceEngineTier,
  AiVoiceName,
} from '../../../../core/models/saas.models';
import { AdminI18nService } from '../../../../core/services/admin-i18n.service';
import { AiCallAgentService } from '../../services/ai-call-agent.service';

@Component({
  selector: 'app-agent-editor-modal',
  imports: [ReactiveFormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div class="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-900 shadow-xl">
        <div class="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 px-6 py-4">
          <div>
            <h3 class="text-base font-bold text-slate-950 dark:text-white">
              {{
                editingAgent()
                  ? i18n.bi('Edit AI Call Agent', 'AI কল এজেন্ট এডিট করুন')
                  : i18n.bi('Create New AI Call Agent', 'নতুন AI কল এজেন্ট তৈরি করুন')
              }}
            </h3>
            <p class="text-xs text-slate-500 dark:text-neutral-400">
              {{ i18n.bi('Configure persona, Bangla voice, calling goal, and script rules.', 'ভয়েস পারসোনা, কল করার উদ্দেশ্য ও বাংলা স্ক্রিপ্ট সেট করুন।') }}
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
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label class="block space-y-1">
              <span class="font-semibold text-slate-700 dark:text-neutral-300">
                {{ i18n.bi('Agent Title', 'এজেন্টের নাম') }}
              </span>
              <input
                type="text"
                formControlName="name"
                placeholder="e.g. Order Confirmation Agent"
                class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 text-slate-950 dark:text-white focus:border-[#032679] focus:outline-none"
              />
            </label>

            <label class="block space-y-1">
              <span class="font-semibold text-slate-700 dark:text-neutral-300">
                {{ i18n.bi('Voice Persona Name', 'ভয়েস পারসোনা নাম') }}
              </span>
              <input
                type="text"
                formControlName="personaName"
                placeholder="e.g. Raisa, Nadia, Tanvir"
                class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 text-slate-950 dark:text-white focus:border-[#032679] focus:outline-none"
              />
            </label>
          </div>

          <label class="block space-y-1">
            <span class="font-semibold text-slate-700 dark:text-neutral-300">
              {{ i18n.bi('Short Role Description', 'সংক্ষিপ্ত বিবরণ') }}
            </span>
            <input
              type="text"
              formControlName="description"
              placeholder="Calls customers to confirm new COD orders and verify address."
              class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 text-slate-950 dark:text-white focus:border-[#032679] focus:outline-none"
            />
          </label>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label class="block space-y-1">
              <span class="font-semibold text-slate-700 dark:text-neutral-300">
                {{ i18n.bi('Call Purpose / Mode', 'কলের ধরন') }}
              </span>
              <select
                formControlName="mode"
                class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 text-slate-950 dark:text-white"
              >
                <option value="ORDER_CONFIRM">{{ i18n.bi('Order Confirmation', 'অর্ডার কনফার্মেশন') }}</option>
                <option value="INCOMPLETE_RECOVERY">{{ i18n.bi('Order Follow-up & Cart Recovery', 'ফলোআপ ও কার্ট রিকভারি') }}</option>
                <option value="MARKETING_REORDER">{{ i18n.bi('Re-order & Promo Offer', 'রি-অর্ডার ও প্রোমো অফার') }}</option>
                <option value="SUPPORT_COMPLAINT">{{ i18n.bi('Customer Support & Tracking', 'কাস্টমার সাপোর্ট') }}</option>
              </select>
            </label>

            <label class="block space-y-1">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-slate-700 dark:text-neutral-300">
                  {{ i18n.bi('Human Voice Profile', 'হিউম্যান ভয়েস') }}
                </span>
                <button
                  type="button"
                  (click)="previewSelectedVoice()"
                  [disabled]="aiCall.previewingVoice() !== null"
                  class="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline disabled:opacity-45"
                >
                  <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">
                    {{ aiCall.previewingVoice() === form.controls.voiceName.value ? 'hourglass_top' : 'play_arrow' }}
                  </mat-icon>
                  <span>{{ i18n.bi('Listen Sample', 'স্যাম্পল শুনুন') }}</span>
                </button>
              </div>
              <select
                formControlName="voiceName"
                class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 text-slate-950 dark:text-white"
              >
                <optgroup label="Female Voices (ফিমেল)">
                  <option value="Kore">Kore · Raisa — Warm & Natural (নরম ও আন্তরিক)</option>
                  <option value="Zephyr">Zephyr · Nadia — Soft & Bright (চিকন ও মিষ্টি)</option>
                  <option value="Aoede">Aoede · Tasnim — Expressive Friendly (প্রাণবন্ত)</option>
                  <option value="Leda">Leda · Farzana — Mature & Calm (ভারী ও মার্জিত)</option>
                </optgroup>
                <optgroup label="Male Voices (মেইল)">
                  <option value="Puck">Puck · Tanvir — Energetic Young (তরুণ ও চটপটে)</option>
                  <option value="Charon">Charon · Arafat — Calm Executive (শান্ত ও প্রফেশনাল)</option>
                  <option value="Orus">Orus · Rafi — Clear Confident (স্পষ্ট ও ফর্মাল)</option>
                  <option value="Fenrir">Fenrir · Imran — Deep Heavy Bass (মোটা ও গম্ভীর)</option>
                </optgroup>
              </select>
            </label>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label class="block space-y-1">
              <span class="font-semibold text-slate-700 dark:text-neutral-300">
                {{ i18n.bi('Speaking Language', 'ভাষা') }}
              </span>
              <select
                formControlName="language"
                class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 text-slate-950 dark:text-white"
              >
                <option value="BN_EN_MIX">Bangla + English (Dhaka Mix)</option>
                <option value="BN">Natural Conversational Bangla</option>
                <option value="EN">Conversational English</option>
              </select>
            </label>

            <label class="block space-y-1">
              <span class="font-semibold text-slate-700 dark:text-neutral-300">
                {{ i18n.bi('Max Offer Discount (%)', 'সর্বোচ্চ ডিসকাউন্ট (%)') }}
              </span>
              <input
                type="number"
                min="0"
                max="40"
                formControlName="allowedDiscountPercent"
                class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 font-mono text-slate-950 dark:text-white tabular-nums"
              />
            </label>
          </div>

          <label class="block space-y-1">
            <span class="font-semibold text-slate-700 dark:text-neutral-300">
              {{ i18n.bi('Custom Call Script / Brand Instructions (Optional)', 'কাস্টম স্ক্রিপ্ট / ব্র্যান্ড নির্দেশনা (ঐচ্ছিক)') }}
            </span>
            <textarea
              rows="3"
              formControlName="systemPromptOverride"
              placeholder="e.g. Always mention free Dhaka exchange within 7 days and ask preferred delivery time."
              class="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-neutral-950 px-3 py-2.5 text-slate-950 dark:text-white focus:border-[#032679] focus:outline-none"
            ></textarea>
          </label>

          <div class="flex flex-wrap items-center gap-6 pt-1">
            <label class="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" formControlName="active" class="h-4 w-4 accent-emerald-600" />
              <span class="font-medium text-slate-700 dark:text-neutral-300">
                {{ i18n.bi('Agent Active', 'এজেন্ট সক্রিয় রাখুন') }}
              </span>
            </label>

            <label class="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" formControlName="isPrimary" class="h-4 w-4 accent-[#f37700]" />
              <span class="font-medium text-slate-700 dark:text-neutral-300">
                {{ i18n.bi('Set as Primary Agent', 'প্রাইমারি এজেন্ট হিসেবে সেট করুন') }}
              </span>
            </label>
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
              [disabled]="form.invalid || saving()"
              class="rounded-xl bg-[#f37700] px-5 py-2 font-semibold text-white hover:bg-[#dc6b00] disabled:opacity-50"
            >
              {{
                saving()
                  ? i18n.bi('Saving...', 'সেভ হচ্ছে...')
                  : editingAgent()
                    ? i18n.bi('Save Changes', 'পরিবর্তন সেভ করুন')
                    : i18n.bi('Create Agent', 'এজেন্ট তৈরি করুন')
              }}
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
})
export class AgentEditorModalComponent {
  readonly i18n = inject(AdminI18nService);
  readonly aiCall = inject(AiCallAgentService);
  private readonly fb = inject(FormBuilder);

  readonly editingAgent = input<AiCallAgentProfile | null>(null);
  readonly saving = signal<boolean>(false);

  readonly saved = output<Partial<AiCallAgentProfile> & { id?: string }>();
  readonly closed = output<void>();

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(64)]],
    personaName: ['Raisa', [Validators.required, Validators.maxLength(48)]],
    description: ['Calls customers politely in natural Dhaka Bangla to confirm orders.'],
    mode: ['ORDER_CONFIRM' as AiCallMode],
    voiceName: ['Kore' as AiVoiceName],
    voiceTier: ['ULTRA_HUMAN_LIVE' as AiVoiceEngineTier],
    language: ['BN_EN_MIX' as 'BN' | 'EN' | 'BN_EN_MIX'],
    allowedDiscountPercent: [5],
    systemPromptOverride: [''],
    active: [true],
    isPrimary: [false],
  });

  constructor() {
    effect(() => {
      const ag = this.editingAgent();
      if (ag) {
        this.form.patchValue({
          name: ag.name,
          personaName: ag.personaName,
          description: ag.description,
          mode: ag.mode,
          voiceName: ag.voiceName,
          voiceTier: ag.voiceTier,
          language: ag.language,
          allowedDiscountPercent: ag.allowedDiscountPercent,
          systemPromptOverride: ag.systemPromptOverride || '',
          active: ag.active,
          isPrimary: ag.isPrimary,
        });
      } else {
        this.form.reset({
          name: '',
          personaName: 'Raisa',
          description: 'Calls customers politely in natural Dhaka Bangla to confirm orders.',
          mode: 'ORDER_CONFIRM',
          voiceName: 'Kore',
          voiceTier: 'ULTRA_HUMAN_LIVE',
          language: 'BN_EN_MIX',
          allowedDiscountPercent: 5,
          systemPromptOverride: '',
          active: true,
          isPrimary: false,
        });
      }
    });
  }

  previewSelectedVoice(): void {
    const voice = this.form.controls.voiceName.value;
    void this.aiCall.previewVoiceSample(voice);
  }

  onSubmit(): void {
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    const editing = this.editingAgent();
    this.saved.emit({
      ...(editing ? { id: editing.id } : {}),
      ...raw,
      allowedDiscountPercent: Number(raw.allowedDiscountPercent) || 0,
    });
  }
}
