import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LAST_IFTA_CONTACT_KEY, LAST_IFTA_REFERENCE_KEY } from '../../config/darul-ifta-api.config';
import { LanguageService } from '../../i18n/language.service';
import {
  IFTA_STATUS_STEPS,
  formatIftaDate,
  iftaCategoryKey,
  iftaStepIndex,
  isValidIftaEmail,
  isValidIftaWhatsapp,
  looksLikeIftaReference,
  normaliseIftaReference,
  type IftaQuestionStatus,
  IFTA_MUFTI_PORTRAIT,
  iftaAnsweredByMufti,
  iftaAnsweredByName,
} from '../../models/darul-ifta';
import { DarulIftaService, iftaErrorMessage } from '../../services/darul-ifta.service';
import { IftaDisclaimer } from '../../components/darul-ifta/ifta-disclaimer';
import { IftaText } from '../../components/darul-ifta/ifta-text';
import { IftaHero } from '../../components/darul-ifta/ifta-hero';
import { iftaCategoryIcon } from '../../components/darul-ifta/ifta-topics';
import { Icon, type UiIconName } from '../../components/ui/icon';
import { WhatsappIcon } from '../../components/whatsapp-icon/whatsapp-icon';
import { whatsappHref } from '../../config/organization.config';
import { PageShell } from '../page-shell';

/**
 * The asker checks on a question with the reference and the email or WhatsApp number they
 * gave (getIftaStatus). Client-rendered: it reads ?ref= and this device's last question.
 */
@Component({
  selector: 'app-darul-ifta-track-page',
  imports: [PageShell, RouterLink, FormsModule, Icon, IftaText, IftaDisclaimer, IftaHero, WhatsappIcon],
  template: `
    <app-page-shell [title]="i18n.t('ifta.track.crumb')" [parent]="{ path: '/darul-ifta', labelKey: 'nav.darulIfta' }">
      <div [attr.dir]="i18n.isUr() ? 'rtl' : null">
        <app-ifta-hero [eyebrow]="i18n.t('ifta.track.eyebrow')" [title]="i18n.t('ifta.track.title')" [lead]="i18n.t('ifta.track.lead')" [overlap]="true" />

        <section class="relative z-10 -mt-24 pb-16 sm:pb-24">
          <div class="site-wrap">
            <div class="mx-auto max-w-5xl">
              <div class="grid overflow-hidden rounded-[2rem] border border-mist bg-white shadow-portal lg:grid-cols-[1.35fr_1fr]">
                <form class="space-y-5 p-6 sm:p-8" (submit)="$event.preventDefault(); lookup()" novalidate data-testid="ifta-track-form">
                  <label class="field-label">
                    {{ i18n.t('ifta.track.reference') }}
                    <span class="relative block">
                      <app-icon name="fatwa" size="pointer-events-none absolute start-4 top-1/2 mt-[3px] h-5 w-5 -translate-y-1/2 text-gold-600" />
                      <input
                        type="text"
                        name="reference"
                        autocomplete="off"
                        spellcheck="false"
                        placeholder="NSW-IFTA-0001"
                        dir="ltr"
                        class="field ps-12 font-mono uppercase tracking-wide"
                        [ngModel]="reference()"
                        (ngModelChange)="reference.set($event)"
                      />
                    </span>
                  </label>
                  <label class="field-label">
                    {{ i18n.t('ifta.track.contact') }}
                    <span class="relative block">
                      <app-icon name="mail" size="pointer-events-none absolute start-4 top-1/2 mt-[3px] h-5 w-5 -translate-y-1/2 text-gold-600" />
                      <input
                        type="text"
                        name="contact"
                        autocomplete="email"
                        spellcheck="false"
                        dir="ltr"
                        class="field ps-12"
                        [ngModel]="contact()"
                        (ngModelChange)="contact.set($event)"
                      />
                    </span>
                  </label>
                  <button type="submit" [disabled]="loading()" class="btn btn-primary btn-lg w-full">
                    <app-icon name="search" size="h-4 w-4" />
                    {{ loading() ? i18n.t('ifta.track.checking') : i18n.t('ifta.track.check') }}
                  </button>
                  @if (error()) {
                    <p class="banner-error" role="alert" data-testid="ifta-track-error">{{ error() }}</p>
                  }
                </form>
                <aside class="border-t border-mist bg-sand/60 p-6 sm:p-8 lg:border-s lg:border-t-0">
                  <span class="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold/15 text-gold-700" aria-hidden="true">
                    <app-icon name="search" size="h-5 w-5" />
                  </span>
                  <p class="mt-4 font-display text-xl font-bold text-forest">{{ i18n.t('ifta.track.helpTitle') }}</p>
                  <p class="mt-2 text-sm leading-relaxed text-slate-warm" [class.leading-loose]="i18n.isUr()">{{ i18n.t('ifta.track.helpText') }}</p>
                  <a [href]="whatsapp()" target="_blank" rel="noopener noreferrer" class="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-600 hover:underline">
                    <app-whatsapp-icon class="h-4 w-4" />
                    {{ i18n.t('ifta.track.helpLost') }}
                  </a>
                  <p class="mt-6 flex items-start gap-2.5 border-t border-mist pt-5 text-xs leading-relaxed text-slate-warm">
                    <app-icon name="lock" size="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    {{ i18n.t('ifta.track.privacyNote') }}
                  </p>
                </aside>
              </div>

              @if (result(); as q) {
                <article class="mt-8 overflow-hidden rounded-[2rem] border border-mist bg-white shadow-portal" data-testid="ifta-track-result">
                  <header class="flex flex-wrap items-center justify-between gap-4 border-b border-mist px-6 py-5 sm:px-8">
                    <div>
                      <p class="text-xs font-semibold uppercase tracking-[0.18em] text-slate-warm">{{ i18n.t('ifta.track.resultEyebrow') }}</p>
                      <p class="mt-1 font-display text-2xl font-bold text-forest sm:text-3xl">{{ i18n.t('ifta.track.status.' + q.status) }}</p>
                    </div>
                    <span class="pill bg-forest px-4 py-1.5 font-mono text-sm tracking-wide text-gold-300" dir="ltr">{{ q.reference }}</span>
                  </header>

                  <div class="px-6 py-7 sm:px-8 sm:py-8">
                    @if (q.status === 'closed') {
                      <div class="rounded-2xl border-2 border-mist bg-sand/60 px-5 py-4">
                        <p class="text-sm leading-relaxed text-slate-warm">{{ i18n.t('ifta.track.hint.closed') }}</p>
                        @if (q.closedNote) {
                          <div class="mt-4 rounded-xl bg-white px-4 py-3">
                            <p class="text-xs font-semibold uppercase tracking-[0.14em] text-slate-warm">{{ i18n.t('ifta.track.closedNote') }}</p>
                            <app-ifta-text class="mt-1" [text]="q.closedNote" />
                          </div>
                        }
                      </div>
                    } @else {
                      <ol class="relative grid grid-cols-3 gap-2" [attr.aria-label]="i18n.t('ifta.track.stepsLabel')">
                        <span class="absolute inset-x-[16.6%] top-6 h-1 rounded-full bg-mist" aria-hidden="true"></span>
                        <span class="absolute start-[16.6%] top-6 h-1 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600 transition-all duration-700 rtl:bg-gradient-to-l" [style.width.%]="trackFill()" aria-hidden="true"></span>
                        @for (step of steps; track step; let i = $index) {
                          <li class="relative flex flex-col items-center text-center" [attr.aria-current]="i === stepIndex() ? 'step' : null">
                            <span class="flex h-12 w-12 items-center justify-center rounded-full border-2 text-base font-bold shadow-soft" [class]="stepTone(i)">
                              @if (i < stepIndex() || q.status === 'answered') {
                                <app-icon name="check" size="h-5 w-5" [strokeWidth]="2.4" />
                              } @else {
                                {{ i + 1 }}
                              }
                            </span>
                            <span class="mt-2.5 text-xs font-semibold sm:text-sm" [class.text-forest]="i <= stepIndex()" [class.text-slate-warm]="i > stepIndex()">
                              {{ i18n.t('ifta.track.status.' + step) }}
                            </span>
                          </li>
                        }
                      </ol>
                      <p class="banner-info mt-6">{{ i18n.t('ifta.track.hint.' + q.status) }}</p>
                    }

                    <dl class="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div class="rounded-2xl border border-mist bg-cream px-4 py-3">
                        <dt class="text-xs font-semibold uppercase tracking-[0.12em] text-slate-warm">{{ i18n.t('ifta.reference') }}</dt>
                        <dd class="mt-1 font-mono text-sm font-semibold text-forest" dir="ltr">{{ q.reference }}</dd>
                      </div>
                      <div class="rounded-2xl border border-mist bg-cream px-4 py-3">
                        <dt class="text-xs font-semibold uppercase tracking-[0.12em] text-slate-warm">{{ i18n.t('ifta.category') }}</dt>
                        <dd class="mt-1 flex items-center gap-1.5 text-sm font-semibold text-forest">
                          <app-icon [name]="categoryIcon(q.category)" size="h-4 w-4 text-gold-600" />
                          {{ i18n.t(categoryKey(q.category)) }}
                        </dd>
                      </div>
                      @if (date(q.submittedAt); as sent) {
                        <div class="rounded-2xl border border-mist bg-cream px-4 py-3">
                          <dt class="text-xs font-semibold uppercase tracking-[0.12em] text-slate-warm">{{ i18n.t('ifta.track.submitted') }}</dt>
                          <dd class="mt-1 text-sm font-semibold text-forest">{{ sent }}</dd>
                        </div>
                      }
                      @if (date(q.answeredAt); as answered) {
                        <div class="rounded-2xl border border-mist bg-cream px-4 py-3">
                          <dt class="text-xs font-semibold uppercase tracking-[0.12em] text-slate-warm">{{ i18n.t('ifta.answeredOn') }}</dt>
                          <dd class="mt-1 text-sm font-semibold text-forest">{{ answered }}</dd>
                        </div>
                      }
                    </dl>

                    <section class="relative mt-6 rounded-3xl bg-sand/60 px-5 py-5 ps-16 sm:px-6 sm:ps-20">
                      <span class="absolute start-4 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-white font-display text-lg font-bold text-gold-700 shadow-soft sm:start-5 sm:h-10 sm:w-10" aria-hidden="true">{{ i18n.t('ifta.qBadge') }}</span>
                      <p class="text-xs font-semibold uppercase tracking-[0.14em] text-slate-warm">{{ i18n.t('ifta.track.yourQuestion') }}</p>
                      <app-ifta-text class="mt-2" [text]="q.question" />
                    </section>

                    @if (q.status === 'answered' && q.answer) {
                      <section class="relative mt-5 overflow-hidden rounded-3xl border border-emerald/25 bg-white px-5 py-6 ps-16 shadow-soft sm:px-6 sm:ps-20" data-testid="ifta-track-answer">
                        <span class="absolute inset-y-6 start-0 w-1 rounded-e-full bg-gradient-to-b from-gold-300 via-gold to-gold-600" aria-hidden="true"></span>
                        <span class="absolute start-4 top-6 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 font-display text-lg font-bold text-white shadow-soft sm:start-5 sm:h-10 sm:w-10" aria-hidden="true">{{ i18n.t('ifta.aBadge') }}</span>
                        <p class="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-600">{{ i18n.t('ifta.answer') }}</p>
                        <app-ifta-text class="mt-2" [text]="q.answer" />
                        <p class="mt-5 flex items-center gap-3 border-t border-mist pt-4 text-sm font-semibold text-forest">
                          @if (byMufti(q.answeredBy)) {
                            <img [src]="portrait" [alt]="i18n.t('ifta.mufti.portraitAlt')" width="400" height="400" class="h-10 w-10 rounded-full object-cover ring-2 ring-gold/40" loading="lazy" decoding="async" />
                          }
                          <span>{{ i18n.t('ifta.answeredByPrefix') }} {{ answeredByName(q.answeredBy) }}</span>
                        </p>
                      </section>
                      @if (q.published) {
                        <div class="banner-ok mt-4">
                          <p>{{ i18n.t('ifta.track.published') }}</p>
                          <a [routerLink]="['/darul-ifta', q.reference]" class="mt-2 inline-flex items-center gap-1.5 font-semibold text-gold-700 hover:underline">
                            {{ i18n.t('ifta.track.viewPublished') }}
                            <app-icon name="arrow" size="h-3.5 w-3.5 rtl:-scale-x-100" />
                          </a>
                        </div>
                      }
                      <div class="mt-5">
                        <app-ifta-disclaimer />
                      </div>
                    }
                  </div>
                </article>
              }

              <div class="mt-8 flex flex-wrap items-center justify-center gap-3 text-sm text-slate-warm">
                <span>{{ i18n.t('ifta.track.askPrompt') }}</span>
                <a routerLink="/darul-ifta/ask" class="btn btn-sm btn-secondary-light">
                  {{ i18n.t('ifta.askCta') }}
                  <app-icon name="arrow" size="h-3.5 w-3.5 rtl:-scale-x-100" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>
    </app-page-shell>
  `,
})
export class DarulIftaTrackPage implements OnInit {
  protected readonly i18n = inject(LanguageService);
  private readonly api = inject(DarulIftaService);
  private readonly route = inject(ActivatedRoute);

  protected readonly steps = IFTA_STATUS_STEPS;
  protected readonly portrait = IFTA_MUFTI_PORTRAIT;
  protected readonly whatsapp = computed(() => whatsappHref(this.i18n.t('ifta.whatsappPrefill')));

  protected byMufti(answeredBy: string | null | undefined): boolean {
    return iftaAnsweredByMufti(answeredBy);
  }

  protected categoryIcon(category: string): UiIconName {
    return iftaCategoryIcon(category);
  }

  /** Width of the green line between the step circles (0, half, or all of it). */
  protected readonly trackFill = computed(() => {
    const result = this.result();
    if (!result) return 0;
    const index = result.status === 'answered' ? this.steps.length - 1 : Math.max(0, this.stepIndex());
    return (index / (this.steps.length - 1)) * 66.8;
  });
  protected answeredByName(answeredBy: string | null | undefined): string {
    return iftaAnsweredByName(answeredBy, this.i18n.isUr() ? 'ur' : 'en');
  }

  protected readonly reference = signal('');
  protected readonly contact = signal('');
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly result = signal<IftaQuestionStatus | null>(null);

  protected readonly stepIndex = computed(() => {
    const status = this.result()?.status;
    return status ? iftaStepIndex(status) : -1;
  });

  ngOnInit(): void {
    const fromQuery = normaliseIftaReference(this.route.snapshot.queryParamMap.get('ref') ?? '');
    const storedRef = this.read(LAST_IFTA_REFERENCE_KEY);
    const storedContact = this.read(LAST_IFTA_CONTACT_KEY);
    const reference = fromQuery || storedRef;
    if (reference) this.reference.set(reference);
    // The saved contact belongs to the saved question only.
    if (storedContact && (!fromQuery || fromQuery === storedRef)) this.contact.set(storedContact);
    if (this.reference() && this.contact()) void this.lookup();
  }

  protected async lookup(): Promise<void> {
    const reference = normaliseIftaReference(this.reference());
    const contact = this.contact().trim();
    this.error.set(null);
    this.result.set(null);
    if (!looksLikeIftaReference(reference)) {
      this.error.set(this.i18n.t('ifta.track.err.reference'));
      return;
    }
    if (!isValidIftaEmail(contact) && !isValidIftaWhatsapp(contact)) {
      this.error.set(this.i18n.t('ifta.track.err.contact'));
      return;
    }
    this.reference.set(reference);
    this.loading.set(true);
    try {
      const res = await this.api.status(reference, contact);
      this.result.set(res.question);
      this.write(LAST_IFTA_REFERENCE_KEY, res.question.reference || reference);
      this.write(LAST_IFTA_CONTACT_KEY, contact);
    } catch (err) {
      this.error.set(iftaErrorMessage(err, (key) => this.i18n.t(key)));
    } finally {
      this.loading.set(false);
    }
  }

  protected stepTone(index: number): string {
    const current = this.stepIndex();
    const answered = this.result()?.status === 'answered';
    if (index < current || answered) return 'border-emerald-600 bg-emerald-600 text-white';
    if (index === current) return 'border-gold bg-gold/15 text-forest';
    return 'border-mist bg-white text-slate-warm';
  }

  protected categoryKey(category: string): string {
    return iftaCategoryKey(category);
  }

  protected date(iso: string | null | undefined): string {
    return formatIftaDate(iso, this.i18n.lang());
  }

  private read(key: string): string {
    try {
      return localStorage.getItem(key)?.trim() ?? '';
    } catch {
      return '';
    }
  }

  private write(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage may be blocked.
    }
  }
}
