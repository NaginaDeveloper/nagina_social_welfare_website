import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { LanguageService } from '../../i18n/language.service';
import {
  fatwaHeading,
  formatIftaDate,
  iftaCategoryKey,
  normaliseIftaReference,
  type PublicFatwa,
  IFTA_MUFTI_PATH,
  IFTA_MUFTI_PORTRAIT,
  iftaAnsweredByMufti,
  iftaAnsweredByName,
} from '../../models/darul-ifta';
import { DARUL_IFTA_FATWA_SEO } from '../../seo/seo.config';
import { SeoService } from '../../seo/seo.service';
import { DarulIftaService } from '../../services/darul-ifta.service';
import { IftaDisclaimer } from '../../components/darul-ifta/ifta-disclaimer';
import { IftaText } from '../../components/darul-ifta/ifta-text';
import { iftaCategoryIcon } from '../../components/darul-ifta/ifta-topics';
import { Icon, type UiIconName } from '../../components/ui/icon';
import { WhatsappIcon } from '../../components/whatsapp-icon/whatsapp-icon';
import { PageShell } from '../page-shell';

type LoadState = 'loading' | 'ready' | 'missing' | 'error';

/**
 * One published fatwa. Client-rendered (answers are published from the admin side at any
 * time); title and description are set once it loads, and a missing one is noindex.
 */
@Component({
  selector: 'app-darul-ifta-fatwa-page',
  imports: [PageShell, RouterLink, Icon, IftaText, IftaDisclaimer, WhatsappIcon],
  template: `
    <app-page-shell [title]="crumb()" [parent]="{ path: '/darul-ifta', labelKey: 'nav.darulIfta' }">
      <div [attr.dir]="i18n.isUr() ? 'rtl' : null">
        <!-- Slim band in the Darul Ifta style; the title itself lives in the article so it prints. -->
        <div class="relative isolate overflow-hidden bg-forest print:hidden" aria-hidden="true">
          <div class="absolute inset-0 -z-10 bg-gradient-to-br from-forest via-emerald to-forest-800"></div>
          <div class="geo-pattern-dense absolute inset-0 -z-10 opacity-70"></div>
          <div class="absolute -top-24 end-[-4rem] -z-10 h-72 w-72 rounded-full bg-gold/20 blur-3xl"></div>
          <div class="site-wrap pb-32 pt-10 sm:pt-12">
            <p class="eyebrow-on-dark mx-auto flex max-w-3xl items-center gap-3">
              <span class="h-px w-8 bg-gradient-to-r from-transparent to-gold-300/80 rtl:bg-gradient-to-l"></span>
              {{ i18n.t('ifta.fatwa.eyebrow') }}
            </p>
          </div>
          <div class="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent"></div>
        </div>

        <section class="relative z-10 -mt-24 pb-16 sm:pb-24 print:mt-0 print:pb-0">
          <div class="mx-auto max-w-3xl px-5 sm:px-8 print:max-w-none print:px-0">
            @switch (state()) {
              @case ('loading') {
                <div class="animate-pulse rounded-[2rem] border border-mist bg-white p-6 shadow-portal sm:p-10" aria-busy="true">
                  <p class="sr-only" role="status">{{ i18n.t('ifta.fatwa.loading') }}</p>
                  <div class="h-4 w-40 rounded-full bg-mist"></div>
                  <div class="mt-5 h-8 w-3/4 rounded bg-mist"></div>
                  <div class="mt-8 h-28 rounded-3xl bg-mist/70"></div>
                  <div class="mt-5 space-y-2">
                    <div class="h-3 rounded bg-mist"></div>
                    <div class="h-3 rounded bg-mist"></div>
                    <div class="h-3 w-2/3 rounded bg-mist"></div>
                  </div>
                </div>
              }
              @case ('ready') {
                @if (fatwa(); as f) {
                  <article class="overflow-hidden rounded-[2rem] border border-mist bg-white shadow-portal print:rounded-none print:border-0 print:shadow-none" data-testid="ifta-fatwa">
                    <header class="border-b border-mist px-6 pb-7 pt-8 sm:px-10 sm:pt-10 print:px-0">
                      <p class="flex flex-wrap items-center gap-2 text-xs text-slate-warm">
                        <span class="pill bg-emerald/10 text-emerald-600 print:border print:border-forest/30">
                          <app-icon [name]="categoryIcon(f.category)" size="h-3.5 w-3.5" />
                          {{ i18n.t(categoryKey(f.category)) }}
                        </span>
                        <span>{{ i18n.t('ifta.reference') }}:</span>
                        <span class="font-mono tracking-wide text-forest" dir="ltr">{{ f.reference }}</span>
                      </p>
                      <h1 dir="auto" class="mt-4 text-start font-display text-3xl font-bold leading-tight text-forest sm:text-4xl">{{ heading() }}</h1>
                      <dl class="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-warm">
                        @if (date(f.answeredAt); as answered) {
                          <div class="flex items-center gap-1.5">
                            <app-icon name="calendar" size="h-4 w-4 text-gold-600 print:hidden" />
                            <dt class="font-semibold text-forest">{{ i18n.t('ifta.answeredOn') }}:</dt><dd>{{ answered }}</dd>
                          </div>
                        }
                        @if (date(f.publishedAt); as published) {
                          <div class="flex items-center gap-1.5"><dt class="font-semibold text-forest">{{ i18n.t('ifta.publishedOn') }}:</dt><dd>{{ published }}</dd></div>
                        }
                      </dl>
                    </header>

                    <div class="space-y-6 px-6 py-8 sm:px-10 sm:py-10 print:px-0">
                      <section class="relative rounded-3xl bg-sand/60 px-5 py-5 ps-16 sm:px-6 sm:ps-20 print:bg-transparent print:ps-0">
                        <span class="absolute start-4 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-white font-display text-lg font-bold text-gold-700 shadow-soft sm:start-5 sm:h-10 sm:w-10 print:hidden" aria-hidden="true">{{ i18n.t('ifta.qBadge') }}</span>
                        <h2 class="text-xs font-semibold uppercase tracking-[0.16em] text-slate-warm">{{ i18n.t('ifta.question') }}</h2>
                        <app-ifta-text class="mt-3" [text]="f.question" />
                      </section>

                      <section class="relative overflow-hidden rounded-3xl border border-emerald/25 bg-white px-5 py-6 ps-16 shadow-soft sm:px-7 sm:ps-20 print:border-0 print:ps-0 print:shadow-none">
                        <span class="absolute inset-y-6 start-0 w-1 rounded-e-full bg-gradient-to-b from-gold-300 via-gold to-gold-600 print:hidden" aria-hidden="true"></span>
                        <span class="absolute start-4 top-6 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 font-display text-lg font-bold text-white shadow-soft sm:start-5 sm:h-10 sm:w-10 print:hidden" aria-hidden="true">{{ i18n.t('ifta.aBadge') }}</span>
                        <h2 class="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-600">{{ i18n.t('ifta.answer') }}</h2>
                        <app-ifta-text class="mt-3" [text]="f.answer" />
                        <div class="mt-6 flex items-center gap-3 border-t border-mist pt-5">
                          @if (byMufti(f.answeredBy)) {
                            <a [routerLink]="muftiPath" class="shrink-0 rounded-full bg-gradient-to-br from-gold-200 via-gold-300 to-gold-600 p-[2px] print:hidden">
                              <img [src]="portrait" [alt]="i18n.t('ifta.mufti.portraitAlt')" width="400" height="400" class="h-12 w-12 rounded-full border-2 border-white object-cover" loading="lazy" decoding="async" />
                            </a>
                          }
                          <p class="text-sm text-forest">
                            <span class="block text-xs font-semibold uppercase tracking-[0.14em] text-gold-700">{{ i18n.t('ifta.answeredByPrefix') }}</span>
                            <span class="mt-0.5 block font-display text-lg font-bold">{{ answeredByName(f.answeredBy) }}</span>
                          </p>
                        </div>
                      </section>

                      <app-ifta-disclaimer />
                    </div>

                    <footer class="flex flex-wrap items-center gap-3 border-t border-mist bg-sand/50 px-6 py-5 sm:px-10 print:hidden">
                      <button type="button" class="btn btn-secondary-light" (click)="print()">
                        <app-icon name="print" size="h-4 w-4" />
                        {{ i18n.t('ifta.fatwa.print') }}
                      </button>
                      <button type="button" class="btn btn-secondary-light" (click)="copyLink(f.reference)">
                        <app-icon [name]="copied() ? 'check' : 'link'" size="h-4 w-4" />
                        {{ copied() ? i18n.t('ifta.fatwa.copied') : i18n.t('ifta.fatwa.copyLink') }}
                      </button>
                      <a [href]="shareHref(f)" target="_blank" rel="noopener noreferrer" class="btn btn-secondary-light">
                        <app-whatsapp-icon class="h-4 w-4" />
                        {{ i18n.t('ifta.fatwa.shareWhatsapp') }}
                      </a>
                      <a routerLink="/darul-ifta" class="btn btn-ghost-light ms-auto">
                        <app-icon name="arrow" size="h-4 w-4 rotate-180 rtl:rotate-0" />
                        {{ i18n.t('ifta.fatwa.back') }}
                      </a>
                    </footer>
                    <p class="mt-8 hidden text-xs text-slate-warm print:block" dir="ltr">
                      Nagina Social Welfare UK · Darul Ifta · naginasocialwelfare.co.uk/darul-ifta/{{ f.reference }}/
                    </p>
                  </article>

                  <div class="relative mt-8 overflow-hidden rounded-[2rem] bg-gradient-to-br from-forest via-emerald to-forest-800 p-6 text-cream shadow-portal sm:p-8 print:hidden">
                    <div class="geo-pattern-dense absolute inset-0 opacity-60" aria-hidden="true"></div>
                    <div class="relative flex flex-wrap items-center justify-between gap-5">
                      <div class="max-w-md">
                        <p class="font-display text-2xl font-bold text-white">{{ i18n.t('ifta.fatwa.askTitle') }}</p>
                        <p class="mt-1 text-sm leading-relaxed text-cream/80">{{ i18n.t('ifta.fatwa.askText') }}</p>
                      </div>
                      <a routerLink="/darul-ifta/ask" class="btn btn-primary btn-lg">
                        {{ i18n.t('ifta.fatwa.askOwn') }}
                        <app-icon name="arrow" size="h-4 w-4 rtl:-scale-x-100" />
                      </a>
                    </div>
                  </div>
                }
              }
              @default {
                <div class="mx-auto max-w-lg rounded-[2rem] border border-mist bg-white p-8 text-center shadow-portal" data-testid="ifta-fatwa-missing">
                  <span class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-gold-300 to-gold text-forest shadow-soft" aria-hidden="true">
                    <app-icon name="fatwa" size="h-7 w-7" [strokeWidth]="1.6" />
                  </span>
                  <h1 class="mt-5 font-display text-2xl font-bold text-forest">
                    {{ state() === 'error' ? i18n.t('ifta.fatwa.errorTitle') : i18n.t('ifta.fatwa.notFoundTitle') }}
                  </h1>
                  <p class="mt-2 text-sm leading-relaxed text-slate-warm">
                    {{ state() === 'error' ? i18n.t('ifta.fatwa.errorLead') : i18n.t('ifta.fatwa.notFoundLead') }}
                  </p>
                  <div class="mt-6 flex flex-wrap justify-center gap-3">
                    @if (state() === 'error') {
                      <button type="button" class="btn btn-secondary-light" (click)="retry()">{{ i18n.t('ifta.list.retry') }}</button>
                    }
                    <a routerLink="/darul-ifta" class="btn btn-primary">{{ i18n.t('ifta.fatwa.back') }}</a>
                  </div>
                </div>
              }
            }
          </div>
        </section>
      </div>
    </app-page-shell>
  `,
})
export class DarulIftaFatwaPage {
  protected readonly i18n = inject(LanguageService);
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(DarulIftaService);
  private readonly seo = inject(SeoService);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly muftiPath = IFTA_MUFTI_PATH;
  protected readonly portrait = IFTA_MUFTI_PORTRAIT;
  protected readonly copied = signal(false);

  protected answeredByName(answeredBy: string | null | undefined): string {
    return iftaAnsweredByName(answeredBy, this.i18n.isUr() ? 'ur' : 'en');
  }

  protected byMufti(answeredBy: string | null | undefined): boolean {
    return iftaAnsweredByMufti(answeredBy);
  }

  protected categoryIcon(category: string): UiIconName {
    return iftaCategoryIcon(category);
  }

  /** Answers have no /ur/ twin (only the Darul Ifta landing, ask and profile pages do). */
  private pageUrl(reference: string): string {
    return `https://www.naginasocialwelfare.co.uk/darul-ifta/${encodeURIComponent(reference)}/`;
  }

  /** WhatsApp share sheet with the heading and link (no number: the reader picks the chat). */
  protected shareHref(fatwa: PublicFatwa): string {
    return `https://wa.me/?text=${encodeURIComponent(`${fatwaHeading(fatwa, 100)}\n${this.pageUrl(fatwa.reference)}`)}`;
  }

  protected async copyLink(reference: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.pageUrl(reference));
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2500);
    } catch {
      // Clipboard may be blocked.
    }
  }

  private readonly reference = toSignal(
    this.route.paramMap.pipe(map((p) => normaliseIftaReference(p.get('reference') ?? ''))),
    { initialValue: '' },
  );

  protected readonly fatwa = signal<PublicFatwa | null>(null);
  protected readonly state = signal<LoadState>('loading');

  protected readonly heading = computed(() => {
    const f = this.fatwa();
    return f ? fatwaHeading(f, 140) : '';
  });
  protected readonly crumb = computed(() => this.fatwa()?.reference || this.reference() || this.i18n.t('nav.darulIfta'));

  constructor() {
    effect(() => {
      const reference = this.reference();
      if (!this.browser) return;
      untracked(() => void this.load(reference));
    });
    // Runtime meta, re-applied when the language changes too.
    effect(() => {
      const fatwa = this.fatwa();
      const state = this.state();
      this.i18n.lang();
      untracked(() => this.applySeo(fatwa, state));
    });
  }

  protected retry(): void {
    void this.load(this.reference());
  }

  protected print(): void {
    if (this.browser) window.print();
  }

  protected categoryKey(category: string): string {
    return iftaCategoryKey(category);
  }

  protected date(iso: string | null | undefined): string {
    return formatIftaDate(iso, this.i18n.lang());
  }

  private async load(reference: string): Promise<void> {
    this.state.set('loading');
    this.fatwa.set(null);
    if (!reference) {
      this.state.set('missing');
      return;
    }
    try {
      const fatwa = await this.api.getPublic(reference);
      if (reference !== this.reference()) return;
      this.fatwa.set(fatwa);
      this.state.set(fatwa ? 'ready' : 'missing');
    } catch {
      if (reference !== this.reference()) return;
      this.state.set('error');
    }
  }

  private applySeo(fatwa: PublicFatwa | null, state: LoadState): void {
    if (state === 'loading') return;
    if (!fatwa) {
      const reference = this.reference();
      this.seo.apply({
        ...DARUL_IFTA_FATWA_SEO,
        ...(reference ? { path: `/darul-ifta/${encodeURIComponent(reference)}/` } : {}),
      });
      return;
    }
    const heading = fatwaHeading(fatwa, 70);
    const question = fatwa.question.replace(/\s+/g, ' ').trim();
    const description = question.length > 155 ? `${question.slice(0, 154).trim()}…` : question;
    this.seo.apply({
      ...DARUL_IFTA_FATWA_SEO,
      title: `${heading} | Darul Ifta`,
      description: description || DARUL_IFTA_FATWA_SEO.description,
      path: `/darul-ifta/${encodeURIComponent(fatwa.reference)}/`,
      breadcrumb: fatwa.reference,
      publishedTime: fatwa.publishedAt || undefined,
      modifiedTime: fatwa.answeredAt || undefined,
      authorName: iftaAnsweredByName(fatwa.answeredBy, 'en'),
      robots: 'index, follow, max-image-preview:large',
    });
  }
}
