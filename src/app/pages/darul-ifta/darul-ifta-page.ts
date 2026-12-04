import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { whatsappHref } from '../../config/organization.config';
import { LanguageService } from '../../i18n/language.service';
import {
  IFTA_CATEGORIES,
  IFTA_MUFTI_PATH,
  fatwaHeading,
  fatwaMatches,
  formatIftaDate,
  iftaCategoryKey,
  type IftaCategory,
  type PublicFatwa,
} from '../../models/darul-ifta';
import { DarulIftaService } from '../../services/darul-ifta.service';
import { IftaDisclaimer } from '../../components/darul-ifta/ifta-disclaimer';
import { NextSteps } from '../../components/next-steps/next-steps';
import { Icon } from '../../components/ui/icon';
import { WhatsappIcon } from '../../components/whatsapp-icon/whatsapp-icon';
import { PageShell } from '../page-shell';

/**
 * Darul Ifta landing: what it is, how a question travels (office first, then Mufti Sahib),
 * the rules, and the published answers. The list is fetched in the browser only, so the
 * prerendered page never bakes in a stale list or an API error.
 */
@Component({
  selector: 'app-darul-ifta-page',
  imports: [PageShell, RouterLink, NextSteps, Icon, WhatsappIcon, IftaDisclaimer],
  template: `
    <app-page-shell [title]="i18n.t('nav.darulIfta')">
      <div [attr.dir]="i18n.isUr() ? 'rtl' : null">
        <!-- Hero -->
        <section class="relative overflow-hidden bg-cream py-16 sm:py-24">
          <div class="geo-pattern absolute inset-0 opacity-15" aria-hidden="true"></div>
          <div class="relative site-wrap">
            <div class="mx-auto max-w-3xl text-center">
              <p class="eyebrow">{{ i18n.t('ifta.eyebrow') }}</p>
              <h1 class="page-title mt-4">
                {{ i18n.t('ifta.title') }}
                @if (!i18n.isUr()) {
                  <span class="mt-3 block font-urdu text-3xl font-normal leading-[1.9] text-gold-600 sm:text-4xl" lang="ur" dir="rtl">دارالافتاء</span>
                }
              </h1>
              <p class="page-lead mx-auto">{{ i18n.t('ifta.lead') }}</p>
              <a
                [routerLink]="muftiPath"
                class="mt-6 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-white px-4 py-2 text-sm font-semibold text-forest shadow-soft transition-colors hover:border-gold/60 hover:text-gold-700"
                data-testid="ifta-mufti-badge"
              >
                <app-icon name="fatwa" size="h-4 w-4 text-gold-600" />
                {{ i18n.t('ifta.answeredBy') }}
                <app-icon name="arrow" size="h-3.5 w-3.5 text-gold-600 rtl:-scale-x-100" />
              </a>
              <div class="mt-8 flex flex-wrap justify-center gap-3">
                <a routerLink="/darul-ifta/ask" class="btn btn-primary btn-lg" data-testid="ifta-ask-cta">
                  {{ i18n.t('ifta.askCta') }}
                  <app-icon name="arrow" size="h-4 w-4 rtl:-scale-x-100" />
                </a>
                <a [href]="whatsapp()" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-lg">
                  <app-whatsapp-icon class="h-5 w-5" [inverse]="true" />
                  {{ i18n.t('ifta.whatsappCta') }}
                </a>
              </div>
              <p class="mx-auto mt-4 max-w-xl text-xs leading-relaxed text-slate-warm">{{ i18n.t('ifta.whatsappNote') }}</p>
              <a routerLink="/darul-ifta/track" class="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-gold-700 hover:underline">
                {{ i18n.t('ifta.trackCta') }}
                <app-icon name="arrow" size="h-3.5 w-3.5 rtl:-scale-x-100" />
              </a>
            </div>
          </div>
        </section>

        <!-- How it works + rules -->
        <section class="border-y border-mist bg-white py-14 sm:py-20" aria-labelledby="ifta-how">
          <div class="site-wrap grid items-start gap-10 lg:grid-cols-[1.5fr_1fr]">
            <div>
              <h2 id="ifta-how" class="font-display text-3xl font-bold text-forest sm:text-4xl">{{ i18n.t('ifta.how.title') }}</h2>
              <p class="mt-3 max-w-2xl text-base leading-relaxed text-slate-warm">{{ i18n.t('ifta.how.lead') }}</p>
              <ol class="mt-8 grid gap-4 sm:grid-cols-2">
                @for (step of steps; track step; let i = $index) {
                  <li class="rounded-3xl border border-mist bg-sand/40 p-5">
                    <span class="section-number">{{ i + 1 }}</span>
                    <p class="mt-3 font-semibold text-forest">{{ i18n.t('ifta.how.step' + step + 'Title') }}</p>
                    <p class="mt-1 text-sm leading-relaxed text-slate-warm">{{ i18n.t('ifta.how.step' + step + 'Text') }}</p>
                  </li>
                }
              </ol>
              <a
                [routerLink]="muftiPath"
                class="mt-6 flex items-center gap-4 rounded-3xl border border-gold/30 bg-cream p-5 transition-colors hover:border-gold/60"
                data-testid="ifta-mufti-card"
              >
                <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-white text-gold-600" aria-hidden="true">
                  <app-icon name="fatwa" size="h-6 w-6" [strokeWidth]="1.5" />
                </span>
                <span class="min-w-0">
                  <span class="block text-xs font-semibold uppercase tracking-wide text-gold-700">{{ i18n.t('ifta.mufti.cardTitle') }}</span>
                  <span class="mt-0.5 block font-semibold text-forest">{{ i18n.t('ifta.mufti.fullName') }}</span>
                </span>
                <app-icon name="arrow" size="ms-auto h-4 w-4 shrink-0 text-gold-600 rtl:-scale-x-100" />
              </a>
            </div>
            <div class="card-dark">
              <div class="geo-pattern-dense absolute inset-0 opacity-50" aria-hidden="true"></div>
              <div class="relative">
                <h2 class="eyebrow-on-dark">{{ i18n.t('ifta.rules.title') }}</h2>
                <ul class="mt-5 space-y-3.5">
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
          </div>
        </section>

        <!-- Published answers -->
        <section id="published" class="bg-cream py-14 sm:py-20" aria-labelledby="ifta-published">
          <div class="site-wrap">
            <h2 id="ifta-published" class="font-display text-3xl font-bold text-forest sm:text-4xl">{{ i18n.t('ifta.list.title') }}</h2>
            <p class="mt-3 max-w-2xl text-base leading-relaxed text-slate-warm">{{ i18n.t('ifta.list.lead') }}</p>

            @if (state() === 'loading') {
              <p class="mt-8 text-sm text-slate-warm" role="status" aria-live="polite">{{ i18n.t('ifta.list.loading') }}</p>
            } @else if (state() === 'error') {
              <div class="banner-info mt-8 flex flex-wrap items-center justify-between gap-3" role="status" data-testid="ifta-list-error">
                <span>{{ i18n.t('ifta.list.error') }}</span>
                <button type="button" class="btn btn-sm btn-secondary-light" (click)="load()">{{ i18n.t('ifta.list.retry') }}</button>
              </div>
            } @else if (fatwas().length === 0) {
              <div class="card mt-8 text-center" data-testid="ifta-list-empty">
                <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gold/15 text-gold-600" aria-hidden="true">
                  <app-icon name="fatwa" size="h-6 w-6" [strokeWidth]="1.5" />
                </span>
                <p class="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-warm">{{ i18n.t('ifta.list.empty') }}</p>
                <a routerLink="/darul-ifta/ask" class="btn btn-primary mt-5">{{ i18n.t('ifta.askCta') }}</a>
              </div>
            } @else {
              <div class="mt-8 space-y-4">
                <label class="relative block max-w-xl">
                  <span class="sr-only">{{ i18n.t('ifta.list.searchLabel') }}</span>
                  <app-icon name="search" size="pointer-events-none absolute start-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-warm/70" />
                  <input
                    type="search"
                    autocomplete="off"
                    enterkeyhint="search"
                    class="w-full rounded-full border border-mist bg-white py-3 pe-4 ps-12 text-base text-forest shadow-soft outline-none placeholder:text-slate-warm/60 focus:border-gold/50 focus:ring-2 focus:ring-gold/30 sm:text-sm"
                    [placeholder]="i18n.t('ifta.list.searchPlaceholder')"
                    [value]="query()"
                    (input)="query.set($any($event.target).value)"
                  />
                </label>
                <div class="flex flex-wrap gap-2" role="group" [attr.aria-label]="i18n.t('ifta.list.filterLabel')">
                  <button
                    type="button"
                    class="pill border transition-colors"
                    [class]="category() === '' ? 'border-forest bg-forest text-cream' : 'border-mist bg-white text-forest hover:border-gold/50'"
                    [attr.aria-pressed]="category() === ''"
                    (click)="category.set('')"
                  >
                    {{ i18n.t('ifta.list.all') }}
                  </button>
                  @for (id of categories(); track id) {
                    <button
                      type="button"
                      class="pill border transition-colors"
                      [class]="category() === id ? 'border-forest bg-forest text-cream' : 'border-mist bg-white text-forest hover:border-gold/50'"
                      [attr.aria-pressed]="category() === id"
                      (click)="category.set(id)"
                    >
                      {{ i18n.t(categoryKey(id)) }}
                    </button>
                  }
                </div>
              </div>

              @if (visible().length === 0) {
                <div class="card mt-6 text-center">
                  <p class="text-sm text-slate-warm">{{ i18n.t('ifta.list.noMatch') }}</p>
                  <button type="button" class="btn btn-sm btn-secondary-light mt-4" (click)="clearFilters()">{{ i18n.t('ifta.list.clear') }}</button>
                </div>
              } @else {
                <ul class="mt-6 grid gap-4 md:grid-cols-2" data-testid="ifta-list">
                  @for (fatwa of visible(); track fatwa.reference) {
                    <li class="flex">
                      <a
                        [routerLink]="['/darul-ifta', fatwa.reference]"
                        class="group flex w-full flex-col rounded-3xl border border-mist bg-white p-5 shadow-soft transition-colors hover:border-gold/50 sm:p-6"
                      >
                        <span class="flex flex-wrap items-center gap-2 text-xs text-slate-warm">
                          <span class="pill bg-emerald/10 text-emerald-600">{{ i18n.t(categoryKey(fatwa.category)) }}</span>
                          <span class="font-mono tracking-wide" dir="ltr">{{ fatwa.reference }}</span>
                          @if (date(fatwa.publishedAt || fatwa.answeredAt); as when) {
                            <span aria-hidden="true">·</span>
                            <span>{{ when }}</span>
                          }
                        </span>
                        <span dir="auto" class="mt-3 text-start font-display text-xl font-bold leading-snug text-forest">{{ heading(fatwa) }}</span>
                        @if (fatwa.title) {
                          <span dir="auto" class="mt-2 line-clamp-2 text-start text-sm leading-relaxed text-slate-warm">{{ fatwa.question }}</span>
                        }
                        <span class="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-gold-700 group-hover:underline">
                          {{ i18n.t('ifta.list.read') }}
                          <app-icon name="arrow" size="h-3.5 w-3.5 rtl:-scale-x-100" />
                        </span>
                      </a>
                    </li>
                  }
                </ul>
              }
            }

            <div class="mt-10">
              <app-ifta-disclaimer />
            </div>
          </div>
        </section>
      </div>
      <app-next-steps page="/darul-ifta" />
    </app-page-shell>
  `,
})
export class DarulIftaPage {
  protected readonly muftiPath = IFTA_MUFTI_PATH;
  protected readonly i18n = inject(LanguageService);
  private readonly api = inject(DarulIftaService);

  protected readonly steps = [1, 2, 3, 4] as const;
  protected readonly rules = ['one', 'details', 'time', 'duplicate', 'privacy', 'publish', 'family'] as const;

  protected readonly whatsapp = computed(() => whatsappHref(this.i18n.t('ifta.whatsappPrefill')));

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly fatwas = signal<readonly PublicFatwa[]>([]);
  protected readonly query = signal('');
  protected readonly category = signal<IftaCategory | ''>('');

  /** Only the categories that have at least one published answer get a chip. */
  protected readonly categories = computed(() => {
    const used = new Set(this.fatwas().map((f) => f.category));
    return IFTA_CATEGORIES.filter((id) => used.has(id));
  });

  protected readonly visible = computed(() => {
    const category = this.category();
    const query = this.query();
    return this.fatwas().filter((f) => (!category || f.category === category) && fatwaMatches(f, query));
  });

  constructor() {
    afterNextRender(() => void this.load());
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      this.fatwas.set(await this.api.listPublic());
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }

  protected clearFilters(): void {
    this.query.set('');
    this.category.set('');
  }

  protected categoryKey(category: string): string {
    return iftaCategoryKey(category);
  }

  protected heading(fatwa: PublicFatwa): string {
    return fatwaHeading(fatwa);
  }

  protected date(iso: string | null | undefined): string {
    return formatIftaDate(iso, this.i18n.lang());
  }
}
