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
import { ActivatedRoute, RouterLink } from '@angular/router';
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
import { IftaHero } from '../../components/darul-ifta/ifta-hero';
import { IftaMuftiCard } from '../../components/darul-ifta/ifta-mufti-card';
import { IftaSteps } from '../../components/darul-ifta/ifta-steps';
import { iftaCategoryIcon } from '../../components/darul-ifta/ifta-topics';
import { Icon, type UiIconName } from '../../components/ui/icon';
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
  imports: [PageShell, RouterLink, ReactiveFormsModule, Icon, WhatsappIcon, IftaHero, IftaMuftiCard, IftaSteps],
  template: `
    <app-page-shell [title]="i18n.t('ifta.ask.crumb')" [parent]="{ path: '/darul-ifta', labelKey: 'nav.darulIfta' }">
      <div [attr.dir]="i18n.isUr() ? 'rtl' : null">
        <app-ifta-hero [eyebrow]="i18n.t('ifta.ask.eyebrow')" [title]="i18n.t('ifta.ask.title')" [lead]="i18n.t('ifta.ask.lead')" [overlap]="true">
          <ul iftaHeroActions class="mt-7 flex flex-wrap gap-2">
            @for (chip of chips; track chip.key) {
              <li class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-cream/90 backdrop-blur-sm">
                <app-icon [name]="chip.icon" size="h-3.5 w-3.5 text-gold-300" />
                {{ i18n.t(chip.key) }}
              </li>
            }
          </ul>
        </app-ifta-hero>

        <section class="relative z-10 -mt-24 pb-16 sm:pb-24">
          <div class="site-wrap grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-10">
            <div class="min-w-0 scroll-mt-28" #top>
              @if (reference(); as ref) {
                <!-- Sent: the reference number, the timing and the way to track it. -->
                <div class="overflow-hidden rounded-[2rem] border border-mist bg-white shadow-portal" role="status" data-testid="ifta-success">
                  <div class="relative overflow-hidden bg-gradient-to-br from-emerald-600 via-emerald to-forest px-6 py-10 text-center text-white sm:py-12">
                    <div class="geo-pattern-dense absolute inset-0 opacity-60" aria-hidden="true"></div>
                    <div class="relative">
                      <span class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white text-emerald-600 shadow-soft ring-8 ring-white/15" aria-hidden="true">
                        <app-icon name="check" size="h-8 w-8" [strokeWidth]="2.4" />
                      </span>
                      <p class="eyebrow-on-dark mt-5">{{ i18n.t('ifta.ask.successEyebrow') }}</p>
                      <h2 class="mx-auto mt-3 max-w-xl font-display text-2xl font-bold text-white sm:text-3xl">{{ i18n.t('ifta.ask.successTitle') }}</h2>
                    </div>
                  </div>
                  <div class="px-6 py-8 text-center sm:px-10 sm:py-10">
                    <p class="text-xs font-semibold uppercase tracking-[0.18em] text-slate-warm">{{ i18n.t('ifta.ask.successRef') }}</p>
                    <div class="mt-3 inline-flex items-center gap-2 rounded-2xl border-2 border-gold/50 bg-gold/5 p-1.5 ps-5" dir="ltr">
                      <span class="font-mono text-2xl font-bold tracking-wider text-forest sm:text-3xl" data-testid="ifta-reference">{{ ref }}</span>
                      <button type="button" class="btn btn-sm btn-secondary-light" (click)="copyReference(ref)">
                        <app-icon [name]="copied() ? 'check' : 'link'" size="h-3.5 w-3.5" />
                        {{ copied() ? i18n.t('ifta.ask.copied') : i18n.t('ifta.ask.copy') }}
                      </button>
                    </div>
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
                  <div class="border-t border-mist bg-cream px-6 py-8 sm:px-10">
                    <p class="eyebrow">{{ i18n.t('ifta.ask.nextTitle') }}</p>
                    <div class="mt-6">
                      <app-ifta-steps layout="row" [done]="1" />
                    </div>
                  </div>
                </div>
              } @else {
                <form class="overflow-hidden rounded-[2rem] border border-mist bg-white shadow-portal" [formGroup]="form" (ngSubmit)="submit()" novalidate data-testid="ifta-form">
                  <!-- Progress through the three parts -->
                  <div class="border-b border-mist bg-sand/60 px-5 py-4 sm:px-8">
                    <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                      <ol class="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold sm:text-sm">
                        @for (part of parts; track part.key; let i = $index) {
                          <li class="flex items-center gap-2" [class.text-forest]="partDone()[i]" [class.text-slate-warm]="!partDone()[i]">
                            <span
                              class="flex h-6 w-6 items-center justify-center rounded-full text-[0.7rem] font-bold"
                              [class]="partDone()[i] ? 'bg-emerald-600 text-white' : 'bg-white text-slate-warm ring-1 ring-mist'"
                            >
                              @if (partDone()[i]) {
                                <app-icon name="check" size="h-3.5 w-3.5" [strokeWidth]="2.6" />
                              } @else {
                                {{ i + 1 }}
                              }
                            </span>
                            {{ i18n.t(part.key) }}
                          </li>
                        }
                      </ol>
                      <span class="text-xs font-semibold text-slate-warm" aria-live="polite">{{ progressLabel() }}</span>
                    </div>
                    <div class="progress-track mt-3" aria-hidden="true">
                      <span class="progress-fill" [style.width.%]="progressPercent()"></span>
                    </div>
                  </div>

                  <div class="px-5 py-7 sm:px-8 sm:py-9">
                    <!-- About you: seen only by the office. -->
                    <h2 class="flex items-center gap-3">
                      <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest text-sm font-bold text-gold-300 shadow-soft">1</span>
                      <span class="font-display text-2xl font-bold text-forest">{{ i18n.t('ifta.ask.aboutYou') }}</span>
                    </h2>
                    <p class="mt-3 flex items-start gap-2.5 rounded-2xl bg-emerald/5 px-4 py-3 text-sm leading-relaxed text-forest ring-1 ring-emerald/15">
                      <app-icon name="lock" size="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      {{ i18n.t('ifta.ask.aboutYouHint') }}
                    </p>
                    <div class="mt-6 grid gap-5 sm:grid-cols-2">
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
                    <div class="mt-10 border-t border-mist pt-9">
                      <h2 class="flex items-center gap-3">
                        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest text-sm font-bold text-gold-300 shadow-soft">2</span>
                        <span class="font-display text-2xl font-bold text-forest">{{ i18n.t('ifta.ask.yourQuestion') }}</span>
                      </h2>

                      <fieldset class="mt-6">
                        <legend class="field-label">{{ i18n.t('ifta.ask.category') }} *</legend>
                        <span class="field-hint !mt-0.5">{{ i18n.t('ifta.ask.topicHint') }}</span>
                        <div class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5" data-testid="ifta-topic-choices">
                          @for (id of categories; track id) {
                            <label
                              class="flex min-h-[5.5rem] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 px-2 py-3 text-center text-xs font-semibold transition-colors focus-within:ring-2 focus-within:ring-gold/40"
                              [class]="form.controls.category.value === id ? 'border-forest bg-forest text-cream shadow-soft' : invalid('category') ? 'border-red-300 bg-white text-forest hover:border-gold/55' : 'border-mist bg-white text-forest hover:border-gold/55'"
                            >
                              <input type="radio" class="sr-only" formControlName="category" [value]="id" [attr.aria-invalid]="invalid('category') || null" />
                              <app-icon [name]="categoryIcon(id)" [size]="form.controls.category.value === id ? 'h-6 w-6 text-gold-300' : 'h-6 w-6 text-gold-600'" [strokeWidth]="1.6" />
                              <span class="leading-snug">{{ i18n.t(categoryKey(id)) }}</span>
                            </label>
                          }
                        </div>
                        @if (invalid('category')) {
                          <span class="field-error">{{ i18n.t('ifta.ask.err.category') }}</span>
                        }
                      </fieldset>

                      <div class="mt-6 grid gap-5">
                        <fieldset>
                          <legend class="field-label">{{ i18n.t('ifta.ask.language') }} *</legend>
                          <div class="mt-1.5 grid max-w-sm grid-cols-2 gap-2">
                            @for (lang of languages; track lang.value) {
                              <label class="choice min-h-12 justify-center !py-2.5" [class.choice-active]="form.controls.language.value === lang.value">
                                <input type="radio" class="sr-only" formControlName="language" [value]="lang.value" />
                                <span [class.font-urdu]="lang.value === 'ur'" [attr.lang]="lang.value">{{ i18n.t(lang.labelKey) }}</span>
                              </label>
                            }
                          </div>
                        </fieldset>
                        <label class="field-label">
                          {{ i18n.t('ifta.ask.question') }} *
                          <span class="field-hint !mt-0.5">{{ i18n.t('ifta.ask.questionHint') }}</span>
                          <textarea
                            rows="9"
                            formControlName="question"
                            dir="auto"
                            class="field min-h-56 leading-relaxed"
                            [class.field-invalid]="invalid('question') || tooLong()"
                            [attr.aria-invalid]="invalid('question') || tooLong() || null"
                            aria-describedby="ifta-question-count"
                          ></textarea>
                          <span class="mt-2 flex items-center gap-3" aria-hidden="true">
                            <span class="progress-track !h-1.5 flex-1">
                              <span class="progress-fill" [class]="tooLong() ? '!bg-red-500 !bg-none' : ''" [style.width.%]="countPercent()"></span>
                            </span>
                          </span>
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
                    <div class="mt-10 space-y-3 border-t border-mist pt-9">
                      <h2 class="flex items-center gap-3">
                        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest text-sm font-bold text-gold-300 shadow-soft">3</span>
                        <span class="font-display text-2xl font-bold text-forest">{{ i18n.t('ifta.ask.consents') }}</span>
                      </h2>
                      <label
                        class="mt-3 flex cursor-pointer items-start gap-3.5 rounded-2xl border-2 px-4 py-4 transition-colors hover:border-gold/40"
                        [class]="form.controls.publishConsent.value ? 'border-emerald/40 bg-emerald/5' : 'border-mist bg-white'"
                      >
                        <input type="checkbox" formControlName="publishConsent" class="mt-0.5 h-5 w-5 shrink-0 accent-[#022c22]" data-testid="ifta-publish-consent" />
                        <span class="text-sm text-forest">
                          <span class="flex items-center gap-2 font-semibold">
                            <app-icon name="eye" size="h-4 w-4 text-emerald-600" />
                            {{ i18n.t('ifta.ask.publishConsent') }}
                          </span>
                          <span class="mt-1 block text-xs leading-relaxed text-slate-warm">{{ i18n.t('ifta.ask.publishHint') }}</span>
                        </span>
                      </label>
                      <label
                        class="flex cursor-pointer items-start gap-3.5 rounded-2xl border-2 px-4 py-4 transition-colors hover:border-gold/40"
                        [class]="invalid('privacyConsent') ? 'border-red-400 bg-red-50/40' : form.controls.privacyConsent.value ? 'border-emerald/40 bg-emerald/5' : 'border-mist bg-white'"
                      >
                        <input type="checkbox" formControlName="privacyConsent" class="mt-0.5 h-5 w-5 shrink-0 accent-[#022c22]" data-testid="ifta-privacy-consent" />
                        <span class="text-sm text-forest">
                          <span class="flex items-start gap-2 font-semibold">
                            <app-icon name="lock" size="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            <span>
                              {{ i18n.t('ifta.ask.privacyConsent') }}
                              <a routerLink="/privacy" target="_blank" class="font-semibold text-gold-700 underline">{{ i18n.t('ifta.ask.privacyLink') }}</a>
                              *
                            </span>
                          </span>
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
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-3 border-t border-mist bg-sand/50 px-5 py-5 sm:px-8">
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

            <!-- Aside: who answers, what happens next, the rules and the WhatsApp alternative -->
            <aside class="space-y-5 lg:sticky lg:top-28">
              <app-ifta-mufti-card variant="compact" label="ifta.answeredByPrefix" />
              <div class="card !p-5 sm:!p-6">
                <p class="eyebrow">{{ i18n.t('ifta.ask.nextTitle') }}</p>
                <div class="mt-5">
                  <app-ifta-steps layout="column" />
                </div>
              </div>
              <details class="group card-dark !p-0" open>
                <div class="geo-pattern-dense pointer-events-none absolute inset-0 opacity-50" aria-hidden="true"></div>
                <summary class="relative flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 sm:px-6 [&::-webkit-details-marker]:hidden">
                  <span class="eyebrow-on-dark">{{ i18n.t('ifta.rules.title') }}</span>
                  <app-icon name="arrow" size="h-4 w-4 rotate-90 text-gold-300 transition-transform group-open:-rotate-90" />
                </summary>
                <ul class="relative space-y-3 px-5 pb-5 sm:px-6 sm:pb-6">
                  @for (rule of rules; track rule) {
                    <li class="flex items-start gap-3 text-sm leading-relaxed text-cream/95">
                      <span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold/20 text-gold-300" aria-hidden="true">
                        <app-icon name="check" size="h-3 w-3" [strokeWidth]="2.6" />
                      </span>
                      <span>{{ i18n.t('ifta.rules.' + rule) }}</span>
                    </li>
                  }
                </ul>
              </details>
              <div class="card !p-5">
                <p class="font-semibold text-forest">{{ i18n.t('ifta.ask.whatsappTitle') }}</p>
                <p class="mt-1 text-sm leading-relaxed text-slate-warm">{{ i18n.t('ifta.ask.whatsappText') }}</p>
                <a [href]="whatsapp()" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm mt-4">
                  <app-whatsapp-icon class="h-4 w-4" [inverse]="true" />
                  {{ i18n.t('ifta.whatsappCta') }}
                </a>
              </div>
              <a routerLink="/darul-ifta/track" class="flex items-center gap-2 px-1 text-sm font-semibold text-gold-700 hover:underline">
                <app-icon name="clock" size="h-4 w-4" />
                {{ i18n.t('ifta.trackCta') }}
              </a>
            </aside>
          </div>
        </section>
      </div>
    </app-page-shell>
  `,
})
export class DarulIftaAskPage {
  protected readonly i18n = inject(LanguageService);
  private readonly api = inject(DarulIftaService);
  private readonly fb = inject(FormBuilder);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly top = viewChild<ElementRef<HTMLElement>>('top');
  private readonly route = inject(ActivatedRoute);

  protected readonly nameMax = IFTA_NAME_MAX;
  protected readonly cityMax = IFTA_CITY_MAX;
  protected readonly categories = IFTA_CATEGORIES;
  protected readonly rules = ['one', 'details', 'time', 'duplicate', 'privacy', 'publish', 'family'] as const;
  protected readonly chips: readonly { key: string; icon: UiIconName }[] = [
    { key: 'ifta.pillar.privateTitle', icon: 'lock' },
    { key: 'ifta.pillar.languageTitle', icon: 'language' },
    { key: 'ifta.pillar.timeTitle', icon: 'clock' },
    { key: 'ifta.pillar.hanafiTitle', icon: 'seal' },
  ];
  protected readonly parts = [{ key: 'ifta.ask.aboutYou' }, { key: 'ifta.ask.yourQuestion' }, { key: 'ifta.ask.consents' }] as const;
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

  protected readonly countPercent = computed(() => Math.min(100, (this.questionLength() / IFTA_QUESTION_MAX) * 100));

  /** Which of the three parts are complete: about you, the question, the privacy agreement. */
  protected readonly partDone = computed(() => {
    this.formTick();
    const c = this.form.controls;
    const about = c.name.valid && c.email.valid && c.whatsapp.valid && c.city.valid && !this.form.errors?.['contact'];
    const question = c.category.valid && c.language.valid && c.question.valid;
    return [about, question, c.privacyConsent.valid] as const;
  });
  protected readonly partsDone = computed(() => this.partDone().filter(Boolean).length);
  protected readonly progressPercent = computed(() => (this.partsDone() / 3) * 100);
  protected readonly progressLabel = computed(() => this.i18n.t('ifta.ask.progress').replace('{n}', String(this.partsDone())));

  protected readonly copied = signal(false);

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

  protected categoryIcon(id: string): UiIconName {
    return iftaCategoryIcon(id);
  }

  /** A topic chosen on the Darul Ifta page arrives as ?topic=salah. */
  constructor() {
    const topic = this.route.snapshot.queryParamMap.get('topic') ?? '';
    if ((IFTA_CATEGORIES as readonly string[]).includes(topic)) {
      this.form.controls.category.setValue(topic as IftaCategory);
    }
  }

  protected async copyReference(reference: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(reference);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2500);
    } catch {
      // Clipboard may be blocked; the reference stays on screen.
    }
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
    this.copied.set(false);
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
