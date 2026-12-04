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
  iftaAnsweredByName,
} from '../../models/darul-ifta';
import { DarulIftaService, iftaErrorMessage } from '../../services/darul-ifta.service';
import { IftaDisclaimer } from '../../components/darul-ifta/ifta-disclaimer';
import { IftaText } from '../../components/darul-ifta/ifta-text';
import { Icon } from '../../components/ui/icon';
import { PageShell } from '../page-shell';

/**
 * The asker checks on a question with the reference and the email or WhatsApp number they
 * gave (getIftaStatus). Client-rendered: it reads ?ref= and this device's last question.
 */
@Component({
  selector: 'app-darul-ifta-track-page',
  imports: [PageShell, RouterLink, FormsModule, Icon, IftaText, IftaDisclaimer],
  template: `
    <app-page-shell [title]="i18n.t('ifta.track.crumb')" [parent]="{ path: '/darul-ifta', labelKey: 'nav.darulIfta' }">
      <section class="bg-cream py-16 sm:py-24">
        <div class="mx-auto max-w-2xl px-5 sm:px-8" [attr.dir]="i18n.isUr() ? 'rtl' : null">
          <p class="eyebrow">{{ i18n.t('ifta.track.eyebrow') }}</p>
          <h1 class="page-title mt-4">{{ i18n.t('ifta.track.title') }}</h1>
          <p class="page-lead">{{ i18n.t('ifta.track.lead') }}</p>

          <div class="mt-8 rounded-[1.5rem] border border-mist bg-white px-5 py-8 shadow-soft sm:px-8">
            <form class="space-y-4" (submit)="$event.preventDefault(); lookup()" novalidate data-testid="ifta-track-form">
              <label class="field-label">
                {{ i18n.t('ifta.track.reference') }}
                <input
                  type="text"
                  name="reference"
                  autocomplete="off"
                  spellcheck="false"
                  placeholder="NSW-IFTA-0001"
                  dir="ltr"
                  class="field font-mono uppercase tracking-wide"
                  [ngModel]="reference()"
                  (ngModelChange)="reference.set($event)"
                />
              </label>
              <label class="field-label">
                {{ i18n.t('ifta.track.contact') }}
                <input
                  type="text"
                  name="contact"
                  autocomplete="email"
                  spellcheck="false"
                  dir="ltr"
                  class="field"
                  [ngModel]="contact()"
                  (ngModelChange)="contact.set($event)"
                />
              </label>
              <button type="submit" [disabled]="loading()" class="btn btn-primary btn-lg w-full sm:w-auto">
                {{ loading() ? i18n.t('ifta.track.checking') : i18n.t('ifta.track.check') }}
              </button>
            </form>

            @if (error()) {
              <p class="banner-error mt-4" role="alert" data-testid="ifta-track-error">{{ error() }}</p>
            }

            @if (result(); as q) {
              <div class="mt-8 border-t border-mist pt-6" data-testid="ifta-track-result">
                <p class="text-xs font-semibold uppercase tracking-[0.18em] text-slate-warm">{{ i18n.t('ifta.track.resultEyebrow') }}</p>

                @if (q.status === 'closed') {
                  <div class="mt-3 rounded-2xl border-2 border-mist bg-sand/60 px-5 py-4">
                    <p class="font-display text-2xl font-bold text-forest">{{ i18n.t('ifta.track.status.closed') }}</p>
                    <p class="mt-1 text-sm leading-relaxed text-slate-warm">{{ i18n.t('ifta.track.hint.closed') }}</p>
                    @if (q.closedNote) {
                      <div class="mt-4 rounded-xl bg-white px-4 py-3">
                        <p class="text-xs font-semibold uppercase tracking-[0.14em] text-slate-warm">{{ i18n.t('ifta.track.closedNote') }}</p>
                        <app-ifta-text class="mt-1" [text]="q.closedNote" />
                      </div>
                    }
                  </div>
                } @else {
                  <ol class="mt-4 grid grid-cols-3 gap-2" [attr.aria-label]="i18n.t('ifta.track.stepsLabel')">
                    @for (step of steps; track step; let i = $index) {
                      <li class="flex flex-col items-center text-center" [attr.aria-current]="i === stepIndex() ? 'step' : null">
                        <span
                          class="flex h-10 w-10 items-center justify-center rounded-full border-2 font-display text-base font-bold"
                          [class]="stepTone(i)"
                        >
                          @if (i < stepIndex() || q.status === 'answered') {
                            <app-icon name="check" size="h-5 w-5" [strokeWidth]="2.4" />
                          } @else {
                            {{ i + 1 }}
                          }
                        </span>
                        <span class="mt-2 text-xs font-semibold sm:text-sm" [class.text-forest]="i <= stepIndex()" [class.text-slate-warm]="i > stepIndex()">
                          {{ i18n.t('ifta.track.status.' + step) }}
                        </span>
                      </li>
                    }
                  </ol>
                  <p class="banner-info mt-5">{{ i18n.t('ifta.track.hint.' + q.status) }}</p>
                }

                <dl class="mt-6 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  <div class="flex gap-2">
                    <dt class="font-semibold text-forest">{{ i18n.t('ifta.reference') }}:</dt>
                    <dd class="font-mono text-slate-warm" dir="ltr">{{ q.reference }}</dd>
                  </div>
                  <div class="flex gap-2">
                    <dt class="font-semibold text-forest">{{ i18n.t('ifta.category') }}:</dt>
                    <dd class="text-slate-warm">{{ i18n.t(categoryKey(q.category)) }}</dd>
                  </div>
                  @if (date(q.submittedAt); as sent) {
                    <div class="flex gap-2">
                      <dt class="font-semibold text-forest">{{ i18n.t('ifta.track.submitted') }}:</dt>
                      <dd class="text-slate-warm">{{ sent }}</dd>
                    </div>
                  }
                  @if (date(q.answeredAt); as answered) {
                    <div class="flex gap-2">
                      <dt class="font-semibold text-forest">{{ i18n.t('ifta.answeredOn') }}:</dt>
                      <dd class="text-slate-warm">{{ answered }}</dd>
                    </div>
                  }
                </dl>

                <div class="mt-6 rounded-2xl border border-mist bg-sand/40 px-5 py-4">
                  <p class="text-xs font-semibold uppercase tracking-[0.14em] text-slate-warm">{{ i18n.t('ifta.track.yourQuestion') }}</p>
                  <app-ifta-text class="mt-2" [text]="q.question" />
                </div>

                @if (q.status === 'answered' && q.answer) {
                  <div class="mt-5 rounded-2xl border-2 border-emerald/30 bg-white px-5 py-5" data-testid="ifta-track-answer">
                    <p class="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-600">{{ i18n.t('ifta.answer') }}</p>
                    <app-ifta-text class="mt-2" [text]="q.answer" />
                    <p class="mt-4 border-t border-mist pt-3 text-sm font-semibold text-forest">
                      {{ i18n.t('ifta.answeredByPrefix') }} {{ answeredByName(q.answeredBy) }}
                    </p>
                  </div>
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
            }
          </div>

          <p class="mt-8 text-center text-sm text-slate-warm">
            {{ i18n.t('ifta.track.askPrompt') }}
            <a routerLink="/darul-ifta/ask" class="font-semibold text-gold-700 hover:underline">{{ i18n.t('ifta.askCta') }}</a>
          </p>
        </div>
      </section>
    </app-page-shell>
  `,
})
export class DarulIftaTrackPage implements OnInit {
  protected readonly i18n = inject(LanguageService);
  private readonly api = inject(DarulIftaService);
  private readonly route = inject(ActivatedRoute);

  protected readonly steps = IFTA_STATUS_STEPS;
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
