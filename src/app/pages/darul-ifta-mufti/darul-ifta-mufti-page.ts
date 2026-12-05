import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../i18n/language.service';
import { IFTA_MUFTI_NAME_UR, IFTA_MUFTI_PORTRAIT } from '../../models/darul-ifta';
import { imageTitle } from '../../config/image-seo.config';
import { NextSteps } from '../../components/next-steps/next-steps';
import { Icon } from '../../components/ui/icon';
import { PageShell } from '../page-shell';

/**
 * Profile of Hazrat Mufti Dr Khalil Ahmad Yousafi Sahib, who answers Darul Ifta questions.
 * Only facts confirmed by Nagina appear here; add more (education, services, works)
 * to the `ifta.mufti.*` strings once they are confirmed.
 */
@Component({
  selector: 'app-darul-ifta-mufti-page',
  imports: [PageShell, RouterLink, NextSteps, Icon],
  template: `
    <app-page-shell [title]="i18n.t('ifta.mufti.crumb')" [parent]="{ path: '/darul-ifta', labelKey: 'nav.darulIfta' }">
      <div [attr.dir]="i18n.isUr() ? 'rtl' : null">
        <!-- Name and introduction -->
        <section class="relative overflow-hidden bg-cream py-16 sm:py-24">
          <div class="geo-pattern absolute inset-0 opacity-15" aria-hidden="true"></div>
          <div class="relative site-wrap">
            <div class="mx-auto max-w-3xl text-center">
              <div class="mx-auto w-40 overflow-hidden rounded-full bg-white p-1.5 shadow-portal ring-2 ring-gold/40 sm:w-48">
                <img
                  [src]="portraitSrc"
                  [attr.title]="imageTitle(portraitSrc)"
                  [alt]="i18n.t('ifta.mufti.portraitAlt')"
                  width="400"
                  height="400"
                  class="aspect-square w-full rounded-full object-cover"
                  fetchpriority="high"
                  decoding="async"
                  data-testid="ifta-mufti-portrait"
                />
              </div>
              <p class="eyebrow mt-6">{{ i18n.t('ifta.mufti.eyebrow') }}</p>
              <h1 class="page-title mt-4" data-testid="ifta-mufti-name">
                {{ i18n.t('ifta.mufti.fullName') }}
                @if (!i18n.isUr()) {
                  <span class="mt-3 block font-urdu text-2xl font-normal leading-[1.9] text-gold-600 sm:text-3xl" lang="ur" dir="rtl">{{ nameUr }}</span>
                }
              </h1>
              <p class="mt-4 text-sm text-gold-700" [class.italic]="!i18n.isUr()">{{ i18n.t('ifta.mufti.prayer') }}</p>
              <p class="page-lead mx-auto">{{ i18n.t('ifta.mufti.intro') }}</p>
              <div class="mt-8 flex flex-wrap justify-center gap-3">
                <a routerLink="/darul-ifta/ask" class="btn btn-primary btn-lg" data-testid="ifta-mufti-ask">
                  {{ i18n.t('ifta.mufti.askCta') }}
                  <app-icon name="arrow" size="h-4 w-4 rtl:-scale-x-100" />
                </a>
                <a routerLink="/darul-ifta" class="btn btn-secondary btn-lg">{{ i18n.t('ifta.fatwa.back') }}</a>
              </div>
            </div>
          </div>
        </section>

        <!-- Family and service -->
        <section class="border-y border-mist bg-white py-14 sm:py-20">
          <div class="site-wrap grid items-start gap-6 lg:grid-cols-2">
            <article class="card" aria-labelledby="ifta-mufti-family">
              <h2 id="ifta-mufti-family" class="font-display text-2xl font-bold text-forest sm:text-3xl">{{ i18n.t('ifta.mufti.familyTitle') }}</h2>
              <p class="mt-4 text-base leading-relaxed text-slate-warm">{{ i18n.t('ifta.mufti.familyText') }}</p>
              <a routerLink="/spiritual-guide" class="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-gold-700 hover:underline">
                {{ i18n.t('ifta.mufti.familyLink') }}
                <app-icon name="arrow" size="h-3.5 w-3.5 rtl:-scale-x-100" />
              </a>
            </article>
            <article class="card-dark" aria-labelledby="ifta-mufti-service">
              <div class="geo-pattern-dense absolute inset-0 opacity-50" aria-hidden="true"></div>
              <div class="relative">
                <h2 id="ifta-mufti-service" class="eyebrow-on-dark">{{ i18n.t('ifta.mufti.serviceTitle') }}</h2>
                <ul class="mt-5 space-y-3.5">
                  @for (item of service; track item) {
                    <li class="flex items-start gap-3 text-sm leading-relaxed text-cream/95">
                      <span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold/20 text-gold-300" aria-hidden="true">
                        <app-icon name="check" size="h-3 w-3" [strokeWidth]="2.6" />
                      </span>
                      <span>{{ i18n.t('ifta.mufti.' + item) }}</span>
                    </li>
                  }
                </ul>
              </div>
            </article>
          </div>
        </section>

        <app-next-steps page="/darul-ifta/mufti-khalil-ahmad-yousafi" />
      </div>
    </app-page-shell>
  `,
})
export class DarulIftaMuftiPage {
  protected readonly i18n = inject(LanguageService);
  protected readonly nameUr = IFTA_MUFTI_NAME_UR;
  protected readonly portraitSrc = IFTA_MUFTI_PORTRAIT;
  protected readonly imageTitle = imageTitle;
  protected readonly service = ['service1', 'service2', 'service3'] as const;
}
