import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ORGANIZATION, whatsappHref } from '../../config/organization.config';
import { LanguageService } from '../../i18n/language.service';
import {
  IFTA_CATEGORIES,
  fatwaHeading,
  IFTA_LIST_PAGE_SIZE,
  fatwaMatches,
  iftaPageNumbers,
  formatIftaDate,
  iftaCategoryKey,
  type IftaCategory,
  type PublicFatwa,
} from '../../models/darul-ifta';
import { DarulIftaService } from '../../services/darul-ifta.service';
import { IftaDisclaimer } from '../../components/darul-ifta/ifta-disclaimer';
import { IftaHero } from '../../components/darul-ifta/ifta-hero';
import { IftaMuftiCard } from '../../components/darul-ifta/ifta-mufti-card';
import { IftaSteps } from '../../components/darul-ifta/ifta-steps';
import { iftaCategoryIcon } from '../../components/darul-ifta/ifta-topics';
import { IftaVerse } from '../../components/darul-ifta/ifta-verse';
import { NextSteps } from '../../components/next-steps/next-steps';
import { Icon, type UiIconName } from '../../components/ui/icon';
import { WhatsappIcon } from '../../components/whatsapp-icon/whatsapp-icon';
import { PageShell } from '../page-shell';

type Rule = 'one' | 'details' | 'time' | 'duplicate' | 'privacy' | 'publish' | 'family';

/**
 * Darul Ifta landing: who answers, why it is safe to ask, how a question travels (office
 * first, then Mufti Sahib), the topics, the rules and the published answers. The list is
 * fetched in the browser only, so the prerendered page never bakes in a stale list.
 */
@Component({
  selector: 'app-darul-ifta-page',
  imports: [PageShell, RouterLink, NextSteps, Icon, WhatsappIcon, IftaDisclaimer, IftaHero, IftaMuftiCard, IftaSteps, IftaVerse],
  template: `
    <app-page-shell [title]="i18n.t('nav.darulIfta')">
      <div [attr.dir]="i18n.isUr() ? 'rtl' : null">
        <app-ifta-hero
          [eyebrow]="i18n.t('ifta.tagline')"
          [title]="i18n.t('ifta.title')"
          [urduTitle]="i18n.isUr() ? null : 'دارالافتاء'"
          [lead]="i18n.t('ifta.lead')"
          [split]="true"
          [overlap]="true"
        >
          <div iftaHeroActions>
            <div class="mt-8 flex flex-wrap gap-3">
              <a routerLink="/darul-ifta/ask" class="btn btn-primary btn-lg" data-testid="ifta-ask-cta">
                {{ i18n.t('ifta.askCta') }}
                <app-icon name="arrow" size="h-4 w-4 rtl:-scale-x-100" />
              </a>
              <a [href]="whatsapp()" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-lg">
                <app-whatsapp-icon class="h-5 w-5" [inverse]="true" />
                {{ i18n.t('ifta.whatsappCta') }}
              </a>
            </div>
            <p class="mt-4 max-w-xl text-xs leading-relaxed text-cream/65">{{ i18n.t('ifta.whatsappNote') }}</p>
            <div class="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/10 pt-6 text-sm">
              <a routerLink="/darul-ifta/track" class="inline-flex items-center gap-2 font-semibold text-gold-300 hover:text-gold-200">
                <app-icon name="clock" size="h-4 w-4" />
                {{ i18n.t('ifta.trackCta') }}
              </a>
              <a href="#published" class="inline-flex items-center gap-2 font-semibold text-cream/80 hover:text-white">
                <app-icon name="search" size="h-4 w-4" />
                {{ i18n.t('ifta.list.title') }}
              </a>
            </div>
          </div>
          <div iftaHeroAside>
            <app-ifta-mufti-card variant="arch" [priority]="true" />
          </div>
        </app-ifta-hero>

        <!-- Why ask here: pulled up over the hero -->
        <section class="relative z-10 -mt-20 sm:-mt-24" [attr.aria-label]="i18n.t('ifta.pillarsLabel')">
          <div class="site-wrap">
            <ul class="grid gap-px overflow-hidden rounded-[2rem] border border-mist bg-mist shadow-portal sm:grid-cols-2 lg:grid-cols-4" data-testid="ifta-pillars">
              @for (pillar of pillars; track pillar.key) {
                <li class="flex items-start gap-4 bg-white p-5 sm:p-6">
                  <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-100 to-gold-200/70 text-gold-700 ring-1 ring-gold/25" aria-hidden="true">
                    <app-icon [name]="pillar.icon" size="h-6 w-6" [strokeWidth]="1.6" />
                  </span>
                  <span class="min-w-0">
                    <span class="block font-display text-lg font-bold leading-snug text-forest">{{ i18n.t('ifta.pillar.' + pillar.key + 'Title') }}</span>
                    <span class="mt-1 block text-sm leading-relaxed text-slate-warm">{{ i18n.t('ifta.pillar.' + pillar.key + 'Text') }}</span>
                  </span>
                </li>
              }
            </ul>
          </div>
        </section>

        <!-- How it works -->
        <section class="py-16 sm:py-24" aria-labelledby="ifta-how">
          <div class="site-wrap">
            <div class="mx-auto max-w-2xl text-center">
              <p class="eyebrow">{{ i18n.t('ifta.how.eyebrow') }}</p>
              <h2 id="ifta-how" class="mt-3 font-display text-3xl font-bold text-forest sm:text-4xl">{{ i18n.t('ifta.how.title') }}</h2>
              <p class="mt-3 text-base leading-relaxed text-slate-warm">{{ i18n.t('ifta.how.lead') }}</p>
            </div>
            <div class="mx-auto mt-12 max-w-5xl">
              <app-ifta-steps layout="row" />
            </div>
          </div>
        </section>

        <!-- Topics: each one starts a question with that topic chosen -->
        <section class="border-y border-mist bg-white py-16 sm:py-24" aria-labelledby="ifta-topics">
          <div class="site-wrap">
            <div class="flex flex-wrap items-end justify-between gap-6">
              <div class="max-w-2xl">
                <p class="eyebrow">{{ i18n.t('ifta.topics.eyebrow') }}</p>
                <h2 id="ifta-topics" class="mt-3 font-display text-3xl font-bold text-forest sm:text-4xl">{{ i18n.t('ifta.topics.title') }}</h2>
                <p class="mt-3 text-base leading-relaxed text-slate-warm">{{ i18n.t('ifta.topics.lead') }}</p>
              </div>
              <a routerLink="/darul-ifta/ask" class="btn btn-secondary-light">
                {{ i18n.t('ifta.askCta') }}
                <app-icon name="arrow" size="h-4 w-4 rtl:-scale-x-100" />
              </a>
            </div>
            <ul class="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5" data-testid="ifta-topics">
              @for (id of allCategories; track id) {
                <li class="flex">
                  <a
                    routerLink="/darul-ifta/ask"
                    [queryParams]="{ topic: id }"
                    class="group flex w-full flex-col rounded-3xl border border-mist bg-cream p-4 transition duration-200 hover:-translate-y-0.5 hover:border-gold/50 hover:bg-white hover:shadow-soft sm:p-5"
                  >
                    <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-forest text-gold-300 shadow-soft transition-colors duration-200 group-hover:bg-gold group-hover:text-forest" aria-hidden="true">
                      <app-icon [name]="categoryIcon(id)" size="h-6 w-6" [strokeWidth]="1.6" />
                    </span>
                    <span class="mt-4 font-display text-lg font-bold leading-snug text-forest">{{ i18n.t(categoryKey(id)) }}</span>
                    <span class="mt-auto inline-flex items-center gap-1 pt-3 text-xs font-semibold text-gold-700">
                      {{ i18n.t('ifta.topics.ask') }}
                      <app-icon name="arrow" size="h-3 w-3 transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" />
                    </span>
                  </a>
                </li>
              }
            </ul>
          </div>
        </section>

        <!-- The verse, Mufti Sahib, and the rules -->
        <section class="py-16 sm:py-24" aria-labelledby="ifta-rules">
          <div class="site-wrap grid items-start gap-10 lg:grid-cols-[1fr_1.35fr] lg:gap-14">
            <div class="space-y-5 lg:sticky lg:top-28">
              <app-ifta-verse tone="dark" />
              <app-ifta-mufti-card variant="compact" />
            </div>
            <div>
              <p class="eyebrow">{{ i18n.t('ifta.rules.eyebrow') }}</p>
              <h2 id="ifta-rules" class="mt-3 font-display text-3xl font-bold text-forest sm:text-4xl">{{ i18n.t('ifta.rules.title') }}</h2>
              <ul class="mt-8 grid gap-3 sm:grid-cols-2" data-testid="ifta-rules">
                @for (rule of rules; track rule.key; let last = $last) {
                  <li [class]="last ? 'flex items-start gap-3.5 rounded-2xl border border-mist bg-white p-4 shadow-soft sm:col-span-2 sm:p-5' : 'flex items-start gap-3.5 rounded-2xl border border-mist bg-white p-4 shadow-soft sm:p-5'">
                    <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald/10 text-emerald-600" aria-hidden="true">
                      <app-icon [name]="rule.icon" size="h-5 w-5" [strokeWidth]="1.7" />
                    </span>
                    <span class="pt-0.5 text-sm leading-relaxed text-forest" [class.leading-loose]="i18n.isUr()">{{ i18n.t('ifta.rules.' + rule.key) }}</span>
                  </li>
                }
              </ul>
            </div>
          </div>
        </section>

        <!-- Published answers -->
        <section id="published" class="scroll-mt-24 border-t border-mist bg-white py-16 sm:py-24" aria-labelledby="ifta-published">
          <div class="site-wrap">
            <div class="max-w-2xl">
              <p class="eyebrow">{{ i18n.t('ifta.list.eyebrow') }}</p>
              <h2 id="ifta-published" class="mt-3 flex flex-wrap items-center gap-3 font-display text-3xl font-bold text-forest sm:text-4xl">
                {{ i18n.t('ifta.list.title') }}
                @if (fatwas().length) {
                  <span class="pill bg-forest font-body text-gold-300">{{ fatwas().length }}</span>
                }
              </h2>
              <p class="mt-3 text-base leading-relaxed text-slate-warm">{{ i18n.t('ifta.list.lead') }}</p>
            </div>

            @if (state() === 'loading') {
              <ul class="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
                @for (n of [1, 2, 3]; track n) {
                  <li class="animate-pulse rounded-3xl border border-mist bg-cream p-6">
                    <div class="h-4 w-28 rounded-full bg-mist"></div>
                    <div class="mt-5 h-6 w-4/5 rounded bg-mist"></div>
                    <div class="mt-3 h-3 rounded bg-mist"></div>
                    <div class="mt-2 h-3 w-2/3 rounded bg-mist"></div>
                  </li>
                }
              </ul>
              <p class="sr-only" role="status" aria-live="polite">{{ i18n.t('ifta.list.loading') }}</p>
            } @else if (state() === 'error') {
              <div class="banner-info mt-10 flex flex-wrap items-center justify-between gap-3" role="status" data-testid="ifta-list-error">
                <span>{{ i18n.t('ifta.list.error') }}</span>
                <button type="button" class="btn btn-sm btn-secondary-light" (click)="load()">{{ i18n.t('ifta.list.retry') }}</button>
              </div>
            } @else if (fatwas().length === 0) {
              <div class="relative mt-10 overflow-hidden rounded-[2rem] border-2 border-dashed border-gold/30 bg-cream px-6 py-12 text-center sm:py-16" data-testid="ifta-list-empty">
                <div class="geo-pattern absolute inset-0 opacity-40" aria-hidden="true"></div>
                <div class="relative">
                  <span class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-gold-300 to-gold text-forest shadow-soft" aria-hidden="true">
                    <app-icon name="fatwa" size="h-7 w-7" [strokeWidth]="1.6" />
                  </span>
                  <p class="mx-auto mt-5 max-w-md text-base leading-relaxed text-forest">{{ i18n.t('ifta.list.empty') }}</p>
                  <div class="mt-6 flex flex-wrap justify-center gap-3">
                    <a routerLink="/darul-ifta/ask" class="btn btn-primary">{{ i18n.t('ifta.askCta') }}</a>
                    <a [href]="whatsapp()" target="_blank" rel="noopener noreferrer" class="btn btn-secondary-light">
                      <app-whatsapp-icon class="h-4 w-4" />
                      {{ i18n.t('ifta.whatsappCta') }}
                    </a>
                  </div>
                </div>
              </div>
            } @else {
              <div class="mt-10 rounded-3xl border border-mist bg-cream p-4 sm:p-5">
                <label class="relative block">
                  <span class="sr-only">{{ i18n.t('ifta.list.searchLabel') }}</span>
                  <app-icon name="search" size="pointer-events-none absolute start-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-warm/70" />
                  <input
                    type="search"
                    autocomplete="off"
                    enterkeyhint="search"
                    class="w-full rounded-full border border-mist bg-white py-3.5 pe-4 ps-12 text-base text-forest shadow-soft outline-none placeholder:text-slate-warm/60 focus:border-gold/50 focus:ring-2 focus:ring-gold/30 sm:text-sm"
                    [placeholder]="i18n.t('ifta.list.searchPlaceholder')"
                    [value]="query()"
                    (input)="setQuery($any($event.target).value)"
                  />
                </label>
                <div class="mt-4 flex flex-wrap gap-2" role="group" [attr.aria-label]="i18n.t('ifta.list.filterLabel')">
                  <button
                    type="button"
                    class="pill min-h-9 border transition-colors"
                    [class]="category() === '' ? 'border-forest bg-forest text-cream' : 'border-mist bg-white text-forest hover:border-gold/50'"
                    [attr.aria-pressed]="category() === ''"
                    (click)="setCategory('')"
                  >
                    {{ i18n.t('ifta.list.all') }}
                  </button>
                  @for (id of categories(); track id) {
                    <button
                      type="button"
                      class="pill min-h-9 border transition-colors"
                      [class]="category() === id ? 'border-forest bg-forest text-cream' : 'border-mist bg-white text-forest hover:border-gold/50'"
                      [attr.aria-pressed]="category() === id"
                      (click)="setCategory(id)"
                    >
                      <app-icon [name]="categoryIcon(id)" size="h-3.5 w-3.5" />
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
                <ul class="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="ifta-list">
                  @for (fatwa of pageItems(); track fatwa.reference) {
                    <li class="flex">
                      <a
                        [routerLink]="['/darul-ifta', fatwa.reference]"
                        class="group relative flex w-full flex-col overflow-hidden rounded-3xl border border-mist bg-white p-5 shadow-soft transition duration-200 hover:-translate-y-0.5 hover:border-gold/50 sm:p-6"
                      >
                        <span class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold-300 via-gold to-gold-600 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true"></span>
                        <span class="flex flex-wrap items-center gap-2 text-xs text-slate-warm">
                          <span class="pill bg-emerald/10 text-emerald-600">
                            <app-icon [name]="categoryIcon(fatwa.category)" size="h-3.5 w-3.5" />
                            {{ i18n.t(categoryKey(fatwa.category)) }}
                          </span>
                          <span class="font-mono tracking-wide" dir="ltr">{{ fatwa.reference }}</span>
                        </span>
                        <span dir="auto" class="mt-4 text-start font-display text-xl font-bold leading-snug text-forest">{{ heading(fatwa) }}</span>
                        @if (fatwa.title) {
                          <span dir="auto" class="mt-2 line-clamp-3 text-start text-sm leading-relaxed text-slate-warm">{{ fatwa.question }}</span>
                        }
                        <span class="mt-auto flex items-center justify-between gap-3 border-t border-mist pt-4 text-xs text-slate-warm">
                          <span>{{ date(fatwa.publishedAt || fatwa.answeredAt) }}</span>
                          <span class="inline-flex items-center gap-1.5 text-sm font-semibold text-gold-700">
                            {{ i18n.t('ifta.list.read') }}
                            <app-icon name="arrow" size="h-3.5 w-3.5 rtl:-scale-x-100" />
                          </span>
                        </span>
                      </a>
                    </li>
                  }
                </ul>
                @if (pageCount() > 1) {
                  <nav class="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-between" [attr.aria-label]="i18n.t('ifta.list.pages')" data-testid="ifta-pager">
                    <p class="text-sm text-slate-warm" aria-live="polite">{{ showing() }}</p>
                    <div class="flex flex-wrap items-center justify-center gap-1.5">
                      <button
                        type="button"
                        class="btn btn-sm btn-secondary-light disabled:cursor-not-allowed disabled:opacity-40"
                        [disabled]="currentPage() === 1"
                        (click)="goTo(currentPage() - 1)"
                      >
                        <app-icon name="arrow" size="h-3.5 w-3.5 rotate-180 rtl:rotate-0" />
                        {{ i18n.t('ifta.list.prev') }}
                      </button>
                      @for (n of pageNumbers(); track $index) {
                        @if (n === null) {
                          <span class="px-1 text-slate-warm" aria-hidden="true">…</span>
                        } @else {
                          <button
                            type="button"
                            class="h-9 min-w-9 rounded-full border px-3 text-sm font-semibold transition-colors"
                            [class]="n === currentPage() ? 'border-forest bg-forest text-cream' : 'border-mist bg-white text-forest hover:border-gold/50'"
                            [attr.aria-current]="n === currentPage() ? 'page' : null"
                            [attr.aria-label]="i18n.t('ifta.list.page') + ' ' + n"
                            (click)="goTo(n)"
                          >
                            {{ n }}
                          </button>
                        }
                      }
                      <button
                        type="button"
                        class="btn btn-sm btn-secondary-light disabled:cursor-not-allowed disabled:opacity-40"
                        [disabled]="currentPage() === pageCount()"
                        (click)="goTo(currentPage() + 1)"
                      >
                        {{ i18n.t('ifta.list.next') }}
                        <app-icon name="arrow" size="h-3.5 w-3.5 rtl:-scale-x-100" />
                      </button>
                    </div>
                  </nav>
                }
              }
            }

            <!-- WhatsApp and tracking -->
            <div class="relative mt-16 overflow-hidden rounded-[2rem] bg-gradient-to-br from-forest via-emerald to-forest-800 p-6 text-cream shadow-portal sm:p-10">
              <div class="geo-pattern-dense absolute inset-0 opacity-60" aria-hidden="true"></div>
              <div class="absolute -top-24 end-[-4rem] h-72 w-72 rounded-full bg-gold/20 blur-3xl" aria-hidden="true"></div>
              <div class="relative grid items-center gap-6 lg:grid-cols-[1.3fr_1fr] lg:gap-10">
                <div>
                  <h2 class="font-display text-2xl font-bold text-white sm:text-3xl">{{ i18n.t('ifta.ask.whatsappTitle') }}</h2>
                  <p class="mt-2 max-w-xl text-sm leading-relaxed text-cream/80 sm:text-base">{{ i18n.t('ifta.ask.whatsappText') }}</p>
                  <div class="mt-5 flex flex-wrap items-center gap-4">
                    <a [href]="whatsapp()" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-lg">
                      <app-whatsapp-icon class="h-5 w-5" [inverse]="true" />
                      {{ i18n.t('ifta.whatsappCta') }}
                    </a>
                    <span class="text-sm text-cream/75">
                      {{ i18n.t('ifta.cta.office') }}:
                      <a [href]="'tel:' + phoneTel" class="font-semibold text-gold-300 hover:underline" dir="ltr">{{ phoneDisplay }}</a>
                    </span>
                  </div>
                </div>
                <div class="rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm sm:p-6">
                  <span class="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold/15 text-gold-300" aria-hidden="true">
                    <app-icon name="clock" size="h-5 w-5" />
                  </span>
                  <p class="mt-4 font-display text-xl font-bold text-white">{{ i18n.t('ifta.cta.trackTitle') }}</p>
                  <p class="mt-1 text-sm leading-relaxed text-cream/75">{{ i18n.t('ifta.cta.trackText') }}</p>
                  <a routerLink="/darul-ifta/track" class="btn btn-secondary mt-4">
                    {{ i18n.t('ifta.trackCta') }}
                    <app-icon name="arrow" size="h-4 w-4 rtl:-scale-x-100" />
                  </a>
                </div>
              </div>
            </div>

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
  protected readonly i18n = inject(LanguageService);
  private readonly api = inject(DarulIftaService);

  protected readonly allCategories = IFTA_CATEGORIES;
  protected readonly phoneDisplay = ORGANIZATION.phoneDisplay;
  protected readonly phoneTel = ORGANIZATION.phoneTel;
  protected readonly pillars: readonly { key: string; icon: UiIconName }[] = [
    { key: 'quran', icon: 'quran' },
    { key: 'hanafi', icon: 'seal' },
    { key: 'private', icon: 'lock' },
    { key: 'language', icon: 'language' },
  ];
  protected readonly rules: readonly { key: Rule; icon: UiIconName }[] = [
    { key: 'one', icon: 'fatwa' },
    { key: 'details', icon: 'book' },
    { key: 'time', icon: 'clock' },
    { key: 'duplicate', icon: 'search' },
    { key: 'privacy', icon: 'lock' },
    { key: 'publish', icon: 'eye' },
    { key: 'family', icon: 'shield' },
  ];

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

  /** 12 answers a page; search and category apply first, then paging. */
  private readonly page = signal(1);
  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.visible().length / IFTA_LIST_PAGE_SIZE)));
  protected readonly currentPage = computed(() => Math.min(this.page(), this.pageCount()));
  protected readonly pageItems = computed(() => {
    const start = (this.currentPage() - 1) * IFTA_LIST_PAGE_SIZE;
    return this.visible().slice(start, start + IFTA_LIST_PAGE_SIZE);
  });
  protected readonly pageNumbers = computed(() => iftaPageNumbers(this.currentPage(), this.pageCount()));
  protected readonly showing = computed(() => {
    const total = this.visible().length;
    const from = (this.currentPage() - 1) * IFTA_LIST_PAGE_SIZE + 1;
    const to = Math.min(total, from + IFTA_LIST_PAGE_SIZE - 1);
    return this.i18n
      .t('ifta.list.showing')
      .replace('{from}', String(from))
      .replace('{to}', String(to))
      .replace('{total}', String(total));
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
    this.page.set(1);
  }

  protected setQuery(value: string): void {
    this.query.set(value);
    this.page.set(1);
  }

  protected setCategory(value: IftaCategory | ''): void {
    this.category.set(value);
    this.page.set(1);
  }

  protected goTo(page: number): void {
    this.page.set(Math.min(Math.max(1, page), this.pageCount()));
    document.getElementById('published')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected categoryKey(category: string): string {
    return iftaCategoryKey(category);
  }

  protected categoryIcon(category: string): UiIconName {
    return iftaCategoryIcon(category);
  }

  protected heading(fatwa: PublicFatwa): string {
    return fatwaHeading(fatwa);
  }

  protected date(iso: string | null | undefined): string {
    return formatIftaDate(iso, this.i18n.lang());
  }
}
