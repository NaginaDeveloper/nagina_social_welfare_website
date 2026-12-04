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
  iftaAnsweredByName,
} from '../../models/darul-ifta';
import { DARUL_IFTA_FATWA_SEO } from '../../seo/seo.config';
import { SeoService } from '../../seo/seo.service';
import { DarulIftaService } from '../../services/darul-ifta.service';
import { IftaDisclaimer } from '../../components/darul-ifta/ifta-disclaimer';
import { IftaText } from '../../components/darul-ifta/ifta-text';
import { Icon } from '../../components/ui/icon';
import { PageShell } from '../page-shell';

type LoadState = 'loading' | 'ready' | 'missing' | 'error';

/**
 * One published fatwa. Client-rendered (answers are published from the admin side at any
 * time); title and description are set once it loads, and a missing one is noindex.
 */
@Component({
  selector: 'app-darul-ifta-fatwa-page',
  imports: [PageShell, RouterLink, Icon, IftaText, IftaDisclaimer],
  template: `
    <app-page-shell [title]="crumb()" [parent]="{ path: '/darul-ifta', labelKey: 'nav.darulIfta' }">
      <section class="bg-cream py-12 sm:py-16 print:bg-white print:py-0" [attr.dir]="i18n.isUr() ? 'rtl' : null">
        <div class="mx-auto max-w-3xl px-5 sm:px-8 print:max-w-none print:px-0">
          @switch (state()) {
            @case ('loading') {
              <div class="card animate-pulse" aria-busy="true">
                <p class="sr-only" role="status">{{ i18n.t('ifta.fatwa.loading') }}</p>
                <div class="h-4 w-40 rounded bg-mist"></div>
                <div class="mt-5 h-8 w-3/4 rounded bg-mist"></div>
                <div class="mt-6 space-y-2">
                  <div class="h-3 rounded bg-mist"></div>
                  <div class="h-3 rounded bg-mist"></div>
                  <div class="h-3 w-2/3 rounded bg-mist"></div>
                </div>
              </div>
            }
            @case ('ready') {
              @if (fatwa(); as f) {
                <article class="card print:border-0 print:p-0 print:shadow-none" data-testid="ifta-fatwa">
                  <p class="flex flex-wrap items-center gap-2 text-xs text-slate-warm">
                    <span class="pill bg-emerald/10 text-emerald-600 print:border print:border-forest/30">{{ i18n.t(categoryKey(f.category)) }}</span>
                    <span>{{ i18n.t('ifta.reference') }}:</span>
                    <span class="font-mono tracking-wide text-forest" dir="ltr">{{ f.reference }}</span>
                  </p>
                  <h1 dir="auto" class="mt-4 text-start font-display text-3xl font-bold leading-tight text-forest sm:text-4xl">{{ heading() }}</h1>
                  <dl class="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-warm">
                    @if (date(f.answeredAt); as answered) {
                      <div class="flex gap-1.5"><dt class="font-semibold text-forest">{{ i18n.t('ifta.answeredOn') }}:</dt><dd>{{ answered }}</dd></div>
                    }
                    @if (date(f.publishedAt); as published) {
                      <div class="flex gap-1.5"><dt class="font-semibold text-forest">{{ i18n.t('ifta.publishedOn') }}:</dt><dd>{{ published }}</dd></div>
                    }
                  </dl>

                  <div class="mt-8 rounded-2xl border border-mist bg-sand/40 px-5 py-5 print:bg-transparent">
                    <h2 class="text-xs font-semibold uppercase tracking-[0.16em] text-slate-warm">{{ i18n.t('ifta.question') }}</h2>
                    <app-ifta-text class="mt-3" [text]="f.question" />
                  </div>

                  <div class="mt-6 rounded-2xl border-2 border-emerald/25 bg-white px-5 py-5">
                    <h2 class="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-600">{{ i18n.t('ifta.answer') }}</h2>
                    <app-ifta-text class="mt-3" [text]="f.answer" />
                    <p class="mt-5 border-t border-mist pt-4 text-sm font-semibold text-forest">
                      {{ i18n.t('ifta.answeredByPrefix') }} {{ answeredByName(f.answeredBy) }}
                    </p>
                  </div>

                  <div class="mt-6">
                    <app-ifta-disclaimer />
                  </div>

                  <div class="mt-8 flex flex-wrap gap-3 border-t border-mist pt-6 print:hidden">
                    <button type="button" class="btn btn-secondary-light" (click)="print()">
                      <app-icon name="print" size="h-4 w-4" />
                      {{ i18n.t('ifta.fatwa.print') }}
                    </button>
                    <a routerLink="/darul-ifta/ask" class="btn btn-primary">{{ i18n.t('ifta.fatwa.askOwn') }}</a>
                    <a routerLink="/darul-ifta" class="btn btn-ghost-light">
                      <app-icon name="arrow" size="h-4 w-4 rotate-180 rtl:rotate-0" />
                      {{ i18n.t('ifta.fatwa.back') }}
                    </a>
                  </div>
                  <p class="mt-8 hidden text-xs text-slate-warm print:block" dir="ltr">
                    Nagina Social Welfare UK · Darul Ifta · naginasocialwelfare.co.uk/darul-ifta/{{ f.reference }}/
                  </p>
                </article>
              }
            }
            @default {
              <div class="card mx-auto max-w-lg text-center" data-testid="ifta-fatwa-missing">
                <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gold/15 text-gold-600" aria-hidden="true">
                  <app-icon name="fatwa" size="h-7 w-7" [strokeWidth]="1.5" />
                </span>
                <h1 class="mt-4 font-display text-2xl font-bold text-forest">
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
    </app-page-shell>
  `,
})
export class DarulIftaFatwaPage {
  protected readonly i18n = inject(LanguageService);
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(DarulIftaService);
  private readonly seo = inject(SeoService);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected answeredByName(answeredBy: string | null | undefined): string {
    return iftaAnsweredByName(answeredBy, this.i18n.isUr() ? 'ur' : 'en');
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
