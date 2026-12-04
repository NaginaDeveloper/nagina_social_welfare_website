import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LAST_IFTA_CONTACT_KEY, LAST_IFTA_REFERENCE_KEY } from '../../config/darul-ifta-api.config';
import { whatsappHref } from '../../config/organization.config';
import { LanguageService } from '../../i18n/language.service';
import {
  IFTA_CATEGORIES,
  IFTA_CITY_MAX,
  IFTA_NAME_MAX,
  IFTA_NAME_MIN,
  IFTA_QUESTION_MAX,
  IFTA_QUESTION_MIN,
  iftaCategoryKey,
  isValidIftaEmail,
  isValidIftaWhatsapp,
  type IftaCategory,
  type IftaLanguage,
  type IftaSubmitPayload,
} from '../../models/darul-ifta';
import { DarulIftaService, iftaErrorMessage } from '../../services/darul-ifta.service';
import { Icon } from '../../components/ui/icon';
import { WhatsappIcon } from '../../components/whatsapp-icon/whatsapp-icon';
import { PageShell } from '../page-shell';

/** Required, with the trimmed length between min and max. */
function trimmedLength(min: number, max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const length = String(control.value ?? '').trim().length;
    if (length === 0) return { required: true };
    if (length < min) return { tooShort: true };
    if (length > max) return { tooLong: true };
    return null;
  };
}

function optional(test: (raw: string) => boolean, key: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = String(control.value ?? '').trim();
    return !raw || test(raw) ? null : { [key]: true };
  };
}

type IftaFormField = 'name' | 'email' | 'whatsapp' | 'city' | 'category' | 'question' | 'privacyConsent';

/** At least one of email / WhatsApp, so the answer can reach the asker. */
const contactRequired: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const email = String(group.get('email')?.value ?? '').trim();
  const whatsapp = String(group.get('whatsapp')?.value ?? '').trim();
  return email || whatsapp ? null : { contact: true };
};

/**
 * Ask Mufti Sahib a question. The form goes to the Nagina office (submitIftaQuestion);
 * the office removes the name and contact details before forwarding the question.
 */
@Component({
  selector: 'app-darul-ifta-ask-page',
  imports: [PageShell, RouterLink, ReactiveFormsModule, Icon, WhatsappIcon],
  template: `
    <app-page-shell [title]="i18n.t('ifta.ask.crumb')" [parent]="{ path: '/darul-ifta', labelKey: 'nav.darulIfta' }">
      <section class="bg-cream py-10 sm:py-14" [attr.dir]="i18n.isUr() ? 'rtl' : null">
        <div class="site-wrap">
          <header class="max-w-3xl">
            <p class="eyebrow">{{ i18n.t('ifta.ask.eyebrow') }}</p>
            <h1 class="page-title mt-4">{{ i18n.t('ifta.ask.title') }}</h1>
            <p class="page-lead">{{ i18n.t('ifta.ask.lead') }}</p>
          </header>

          <div class="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_20rem] lg:gap-10">
            <div class="min-w-0" #top>
              @if (reference(); as ref) {
                <!-- Sent: the reference number, the timing and the way to track it. -->
                <div class="card text-center" role="status" data-testid="ifta-success">
                  <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald/10 text-emerald-600" aria-hidden="true">
                    <app-icon name="check" size="h-7 w-7" [strokeWidth]="2.2" />
                  </span>
                  <p class="eyebrow mt-4">{{ i18n.t('ifta.ask.successEyebrow') }}</p>
                  <h2 class="mt-3 font-display text-2xl font-bold text-forest sm:text-3xl">{{ i18n.t('ifta.ask.successTitle') }}</h2>
                  <p class="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-slate-warm">{{ i18n.t('ifta.ask.successRef') }}</p>
                  <p class="mx-auto mt-2 inline-block rounded-2xl border-2 border-gold/50 bg-gold/5 px-6 py-3 font-mono text-2xl font-bold tracking-wider text-forest sm:text-3xl" dir="ltr" data-testid="ifta-reference">
                    {{ ref }}
                  </p>
                  <p class="mx-auto mt-4 max-w-md text-sm leading-relaxed text-slate-warm">{{ i18n.t('ifta.ask.successKeep') }}</p>
                  <p class="banner-info mx-auto mt-5 max-w-md font-semibold">{{ i18n.t('ifta.ask.successTime') }}</p>
                  <p class="mt-3 text-sm text-slate-warm">{{ i18n.t('ifta.ask.successDuplicate') }}</p>
                  <div class="mt-7 flex flex-wrap justify-center gap-3">
                    <a routerLink="/darul-ifta/track" [queryParams]="{ ref: ref }" class="btn btn-primary btn-lg">
                      {{ i18n.t('ifta.ask.successTrack') }}
                      <app-icon name="arrow" size="h-4 w-4 rtl:-scale-x-100" />
                    </a>
                    <button type="button" class="btn btn-secondary-light btn-lg" (click)="askAnother()">{{ i18n.t('ifta.ask.another') }}</button>
                  </div>
                </div>
              } @else {
                <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate data-testid="ifta-form">
                  <!-- About you: seen only by the office. -->
                  <h2 class="flex items-center gap-3">
                    <span class="section-number">1</span>
                    <span class="font-display text-xl font-bold text-forest">{{ i18n.t('ifta.ask.aboutYou') }}</span>
                  </h2>
                  <p class="mt-2 text-sm leading-relaxed text-slate-warm">{{ i18n.t('ifta.ask.aboutYouHint') }}</p>
                  <div class="mt-5 grid gap-5 sm:grid-cols-2">
                    <label class="field-label sm:col-span-2">
                      {{ i18n.t('ifta.ask.name') }} *
                      <input
                        type="text"
                        formControlName="name"
                        autocomplete="name"
                        [attr.maxlength]="nameMax"
                        class="field"
                        [class.field-invalid]="invalid('name')"
                        [attr.aria-invalid]="invalid('name') || null"
                      />
                      @if (invalid('name')) {
                        <span class="field-error">{{ i18n.t('ifta.ask.err.name') }}</span>
                      }
                    </label>
                    <label class="field-label">
                      {{ i18n.t('ifta.ask.email') }}
                      <input
                        type="email"
                        formControlName="email"
                        autocomplete="email"
                        inputmode="email"
                        dir="ltr"
                        class="field"
                        [class.field-invalid]="invalid('email') || contactMissing()"
                        [attr.aria-invalid]="invalid('email') || contactMissing() || null"
                      />
                      @if (invalid('email')) {
                        <span class="field-error">{{ i18n.t('ifta.ask.err.email') }}</span>
                      }
                    </label>
                    <label class="field-label">
                      {{ i18n.t('ifta.ask.whatsapp') }}
                      <input
                        type="tel"
                        formControlName="whatsapp"
                        autocomplete="tel"
                        inputmode="tel"
                        dir="ltr"
                        class="field"
                        [class.field-invalid]="invalid('whatsapp') || contactMissing()"
                        [attr.aria-invalid]="invalid('whatsapp') || contactMissing() || null"
                      />
                      <span class="field-hint">{{ i18n.t('ifta.ask.whatsappHint') }}</span>
                      @if (invalid('whatsapp')) {
                        <span class="field-error">{{ i18n.t('ifta.ask.err.whatsapp') }}</span>
                      }
                    </label>
                    <p class="text-sm sm:col-span-2" [class.field-error]="contactMissing()" [class.text-slate-warm]="!contactMissing()">
                      {{ contactMissing() ? i18n.t('ifta.ask.err.contact') : i18n.t('ifta.ask.contactHint') }}
                    </p>
                    <label class="field-label sm:col-span-2">
                      {{ i18n.t('ifta.ask.city') }}
                      <input
                        type="text"
                        formControlName="city"
                        autocomplete="address-level2"
                        [attr.maxlength]="cityMax"
                        class="field"
                        [class.field-invalid]="invalid('city')"
                      />
                      @if (invalid('city')) {
                        <span class="field-error">{{ i18n.t('ifta.ask.err.city') }}</span>
                      }
                    </label>
                  </div>

                  <!-- The question: what Mufti Sahib reads (without the details above). -->
                  <div class="mt-10 border-t border-mist pt-8">
                    <h2 class="flex items-center gap-3">
                      <span class="section-number">2</span>
                      <span class="font-display text-xl font-bold text-forest">{{ i18n.t('ifta.ask.yourQuestion') }}</span>
                    </h2>
                    <div class="mt-5 grid gap-5 sm:grid-cols-2">
                      <fieldset>
                        <legend class="field-label">{{ i18n.t('ifta.ask.language') }} *</legend>
                        <div class="mt-1.5 grid grid-cols-2 gap-2">
                          @for (lang of languages; track lang.value) {
                            <label class="choice min-h-12 justify-center !py-2.5" [class.choice-active]="form.controls.language.value === lang.value">
                              <input type="radio" class="sr-only" formControlName="language" [value]="lang.value" />
                              <span [class.font-urdu]="lang.value === 'ur'" [attr.lang]="lang.value">{{ i18n.t(lang.labelKey) }}</span>
                            </label>
                          }
                        </div>
                      </fieldset>
                      <label class="field-label">
                        {{ i18n.t('ifta.ask.category') }} *
                        <select
                          formControlName="category"
                          class="field"
                          [class.field-invalid]="invalid('category')"
                          [attr.aria-invalid]="invalid('category') || null"
                        >
                          <option value="" disabled>{{ i18n.t('ifta.ask.categoryPlaceholder') }}</option>
                          @for (id of categories; track id) {
                            <option [value]="id">{{ i18n.t(categoryKey(id)) }}</option>
                          }
                        </select>
                        @if (invalid('category')) {
                          <span class="field-error">{{ i18n.t('ifta.ask.err.category') }}</span>
                        }
                      </label>
                      <label class="field-label sm:col-span-2">
                        {{ i18n.t('ifta.ask.question') }} *
                        <span class="field-hint !mt-0.5">{{ i18n.t('ifta.ask.questionHint') }}</span>
                        <textarea
                          rows="9"
                          formControlName="question"
                          dir="auto"
                          class="field min-h-48 leading-relaxed"
                          [class.field-invalid]="invalid('question') || tooLong()"
                          [attr.aria-invalid]="invalid('question') || tooLong() || null"
                          aria-describedby="ifta-question-count"
                        ></textarea>
                        <span
                          id="ifta-question-count"
                          class="mt-1.5 block text-end text-xs tabular-nums"
                          [class.text-red-700]="tooLong()"
                          [class.text-slate-warm]="!tooLong()"
                          aria-live="polite"
                        >
                          {{ countLabel() }}
                        </span>
                        @if (questionError(); as msg) {
                          <span class="field-error">{{ msg }}</span>
                        }
                      </label>
                    </div>
                  </div>

                  <!-- Consents -->
                  <div class="mt-10 space-y-3 border-t border-mist pt-8">
                    <h2 class="flex items-center gap-3">
                      <span class="section-number">3</span>
                      <span class="font-display text-xl font-bold text-forest">{{ i18n.t('ifta.ask.consents') }}</span>
                    </h2>
                    <label class="mt-2 flex cursor-pointer items-start gap-3 rounded-2xl border border-mist px-4 py-3.5 transition-colors hover:border-gold/40">
                      <input type="checkbox" formControlName="publishConsent" class="mt-0.5 h-4 w-4 shrink-0 accent-[#022c22]" data-testid="ifta-publish-consent" />
                      <span class="text-sm text-forest">
                        {{ i18n.t('ifta.ask.publishConsent') }}
                        <span class="mt-1 block text-xs text-slate-warm">{{ i18n.t('ifta.ask.publishHint') }}</span>
                      </span>
                    </label>
                    <label
                      class="flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3.5 transition-colors hover:border-gold/40"
                      [class.border-red-400]="invalid('privacyConsent')"
                      [class.border-mist]="!invalid('privacyConsent')"
                    >
                      <input type="checkbox" formControlName="privacyConsent" class="mt-0.5 h-4 w-4 shrink-0 accent-[#022c22]" data-testid="ifta-privacy-consent" />
                      <span class="text-sm text-forest">
                        {{ i18n.t('ifta.ask.privacyConsent') }}
                        <a routerLink="/privacy" target="_blank" class="font-semibold text-gold-700 underline">{{ i18n.t('ifta.ask.privacyLink') }}</a>
                        *
                        @if (invalid('privacyConsent')) {
                          <span class="field-error">{{ i18n.t('ifta.ask.err.privacy') }}</span>
                        }
                      </span>
                    </label>
                  </div>

                  <!-- Honeypot: hidden from people and screen readers; bots that fill it are refused by the server. -->
                  <div class="pointer-events-none absolute -start-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
                    <label>
                      {{ i18n.t('ifta.ask.honeypot') }}
                      <input type="text" formControlName="website" name="website" tabindex="-1" autocomplete="off" />
                    </label>
                  </div>

                  @if (error()) {
                    <p class="banner-error mt-6" role="alert" data-testid="ifta-error">{{ error() }}</p>
                  }

                  <div class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-mist pt-6">
                    <span class="text-xs text-slate-warm">{{ i18n.t('ifta.ask.required') }}</span>
                    <button type="submit" [disabled]="submitting()" class="btn btn-primary btn-lg">
                      {{ submitting() ? i18n.t('ifta.ask.submitting') : i18n.t('ifta.ask.submit') }}
                      @if (!submitting()) {
                        <app-icon name="arrow" size="h-4 w-4 rtl:-scale-x-100" />
                      }
                    </button>
                  </div>
                </form>
              }
            </div>

            <!-- Aside: the rules and the WhatsApp alternative -->
            <aside class="space-y-5 lg:sticky lg:top-28">
              <div class="card-dark">
                <div class="geo-pattern-dense absolute inset-0 opacity-50" aria-hidden="true"></div>
                <div class="relative">
                  <p class="eyebrow-on-dark">{{ i18n.t('ifta.rules.title') }}</p>
                  <ul class="mt-4 space-y-3">
                    @for (rule of rules; track rule) {
                      <li class="flex items-start gap-3 text-sm leading-relaxed text-cream/95">
                        <span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold/20 text-gold-300" aria-hidden="true">
                          <app-icon name="check" size="h-3 w-3" [strokeWidth]="2.6" />
                        </span>
                        <span>{{ i18n.t('ifta.rules.' + rule) }}</span>
                      </li>
                    }
                  </ul>
                </div>
              </div>
              <div class="card !p-5">
                <p class="font-semibold text-forest">{{ i18n.t('ifta.ask.whatsappTitle') }}</p>
                <p class="mt-1 text-sm leading-relaxed text-slate-warm">{{ i18n.t('ifta.ask.whatsappText') }}</p>
                <a [href]="whatsapp()" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm mt-4">
                  <app-whatsapp-icon class="h-4 w-4" [inverse]="true" />
                  {{ i18n.t('ifta.whatsappCta') }}
                </a>
              </div>
              <p class="px-1 text-sm text-slate-warm">
                <a routerLink="/darul-ifta/track" class="font-semibold text-gold-700 hover:underline">{{ i18n.t('ifta.trackCta') }}</a>
              </p>
            </aside>
          </div>
        </div>
      </section>
    </app-page-shell>
  `,
})
export class DarulIftaAskPage {
  protected readonly i18n = inject(LanguageService);
  private readonly api = inject(DarulIftaService);
  private readonly fb = inject(FormBuilder);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly top = viewChild<ElementRef<HTMLElement>>('top');

  protected readonly nameMax = IFTA_NAME_MAX;
  protected readonly cityMax = IFTA_CITY_MAX;
  protected readonly categories = IFTA_CATEGORIES;
  protected readonly rules = ['one', 'details', 'time', 'duplicate', 'privacy', 'publish', 'family'] as const;
  protected readonly languages: readonly { value: IftaLanguage; labelKey: string }[] = [
    { value: 'ur', labelKey: 'ifta.ask.languageUr' },
    { value: 'en', labelKey: 'ifta.ask.languageEn' },
  ];

  protected readonly form = this.fb.nonNullable.group(
    {
      name: ['', trimmedLength(IFTA_NAME_MIN, IFTA_NAME_MAX)],
      email: ['', optional(isValidIftaEmail, 'email')],
      whatsapp: ['', optional(isValidIftaWhatsapp, 'whatsapp')],
      city: ['', Validators.maxLength(IFTA_CITY_MAX)],
      language: [(this.i18n.isUr() ? 'ur' : 'en') as IftaLanguage, Validators.required],
      category: ['' as IftaCategory | '', Validators.required],
      question: ['', trimmedLength(IFTA_QUESTION_MIN, IFTA_QUESTION_MAX)],
      publishConsent: [false],
      privacyConsent: [false, Validators.requiredTrue],
      website: [''],
    },
    { validators: contactRequired },
  );

  protected readonly submitted = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly reference = signal<string | null>(null);

  /** Re-evaluated on every keystroke or blur, so error states follow the form. */
  private readonly formTick = toSignal(this.form.events, { initialValue: null });
  private readonly questionText = toSignal(this.form.controls.question.valueChanges, { initialValue: '' });

  protected readonly questionLength = computed(() => this.questionText().trim().length);
  protected readonly tooLong = computed(() => this.questionLength() > IFTA_QUESTION_MAX);
  protected readonly countLabel = computed(() =>
    this.i18n
      .t('ifta.ask.count')
      .replace('{n}', String(this.questionLength()))
      .replace('{max}', String(IFTA_QUESTION_MAX)),
  );

  protected readonly contactMissing = computed(() => {
    this.formTick();
    const { email, whatsapp } = this.form.controls;
    const touched = this.submitted() || (email.touched && whatsapp.touched);
    return touched && !!this.form.errors?.['contact'];
  });

  protected readonly questionError = computed(() => {
    this.formTick();
    if (!this.invalid('question')) return '';
    const errors = this.form.controls.question.errors ?? {};
    return errors['tooLong'] ? this.i18n.t('ifta.ask.err.questionLong') : this.i18n.t('ifta.ask.err.questionShort');
  });

  protected readonly whatsapp = computed(() => whatsappHref(this.i18n.t('ifta.whatsappPrefill')));

  protected invalid(name: IftaFormField): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || this.submitted());
  }

  protected categoryKey(id: string): string {
    return iftaCategoryKey(id);
  }

  protected async submit(): Promise<void> {
    this.submitted.set(true);
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set(this.i18n.t('ifta.ask.err.form'));
      this.focusFirstInvalid();
      return;
    }
    const value = this.form.getRawValue();
    const payload: IftaSubmitPayload = {
      name: value.name.trim(),
      email: value.email.trim(),
      whatsapp: value.whatsapp.trim(),
      city: value.city.trim(),
      language: value.language,
      category: value.category as IftaCategory,
      question: value.question.trim(),
      publishConsent: value.publishConsent,
      privacyConsent: value.privacyConsent,
      website: value.website,
    };
    this.submitting.set(true);
    try {
      const res = await this.api.submit(payload);
      this.remember(res.reference, payload.email || payload.whatsapp);
      this.reference.set(res.reference);
      this.scrollToTop();
    } catch (err) {
      this.error.set(iftaErrorMessage(err, (key) => this.i18n.t(key)));
    } finally {
      this.submitting.set(false);
    }
  }

  /** Keeps the contact details for the next question; the question and consents start again. */
  protected askAnother(): void {
    this.form.patchValue({ category: '', question: '', publishConsent: false, privacyConsent: false });
    this.form.controls.category.markAsUntouched();
    this.form.controls.question.markAsUntouched();
    this.form.controls.privacyConsent.markAsUntouched();
    this.submitted.set(false);
    this.error.set(null);
    this.reference.set(null);
    this.scrollToTop();
  }

  /** So the track page can fill in the reference and contact on this device. */
  private remember(reference: string, contact: string): void {
    try {
      localStorage.setItem(LAST_IFTA_REFERENCE_KEY, reference);
      localStorage.setItem(LAST_IFTA_CONTACT_KEY, contact);
    } catch {
      // Storage may be blocked; the reference is on screen.
    }
  }

  private scrollToTop(): void {
    setTimeout(() => this.top()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  private focusFirstInvalid(): void {
    setTimeout(() => {
      const el = (this.host.nativeElement as HTMLElement).querySelector<HTMLElement>(
        'form [aria-invalid="true"], form input.ng-invalid:not([type="hidden"])',
      );
      el?.focus();
    });
  }
}
