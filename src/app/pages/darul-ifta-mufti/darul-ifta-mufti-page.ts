import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { imageTitle } from '../../config/image-seo.config';
import { LanguageService } from '../../i18n/language.service';
import { IFTA_MUFTI_NAME_UR } from '../../models/darul-ifta';
import { IftaHero } from '../../components/darul-ifta/ifta-hero';
import { IftaMuftiCard } from '../../components/darul-ifta/ifta-mufti-card';
import { IftaVerse } from '../../components/darul-ifta/ifta-verse';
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
  imports: [PageShell, RouterLink, NextSteps, Icon, IftaHero, IftaMuftiCard, IftaVerse],
  template: `
    <app-page-shell [title]="i18n.t('ifta.mufti.crumb')" [parent]="{ path: '/darul-ifta', labelKey: 'nav.darulIfta' }">
      <div [attr.dir]="i18n.isUr() ? 'rtl' : null">
        <app-ifta-hero
          [eyebrow]="i18n.t('ifta.mufti.eyebrow')"
          [title]="i18n.t('ifta.mufti.fullName')"
          [urduTitle]="i18n.isUr() ? null : nameUr"
          [lead]="i18n.t('ifta.mufti.intro')"
          [split]="true"
          [overlap]="true"
        >
          <div iftaHeroActions>
            <p class="mt-6 inline-flex items-start gap-2.5 rounded-2xl border border-gold/30 bg-white/5 px-4 py-2.5 text-sm leading-relaxed text-gold-200" [class.italic]="!i18n.isUr()">
              <app-icon name="sparkle" size="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
              {{ i18n.t('ifta.mufti.prayer') }}
            </p>
            <div class="mt-8 flex flex-wrap gap-3">
              <a routerLink="/darul-ifta/ask" class="btn btn-primary btn-lg" data-testid="ifta-mufti-ask">
                {{ i18n.t('ifta.mufti.askCta') }}
                <app-icon name="arrow" size="h-4 w-4 rtl:-scale-x-100" />
              </a>
              <a routerLink="/darul-ifta" class="btn btn-secondary btn-lg">{{ i18n.t('ifta.fatwa.back') }}</a>
            </div>
          </div>
          <div iftaHeroAside>
            <app-ifta-mufti-card variant="arch" [priority]="true" [caption]="false" [link]="false" />
          </div>
        </app-ifta-hero>

        <!-- Family and service, pulled up over the hero -->
        <section class="relative z-10 -mt-20 pb-16 sm:-mt-24 sm:pb-24">
          <div class="site-wrap grid items-stretch gap-6 lg:grid-cols-2">
            <article class="card !p-6 sm:!p-8" aria-labelledby="ifta-mufti-family">
              <div class="flex items-center gap-4">
                <span class="shrink-0 rounded-full bg-gradient-to-br from-gold-200 via-gold-300 to-gold-600 p-[2px]">
                  <img
                    [src]="fatherPortrait"
                    [alt]="i18n.t('ifta.mufti.fatherAlt')"
                    [attr.title]="imageTitle(fatherPortrait)"
                    width="446"
                    height="448"
                    class="h-16 w-16 rounded-full border-2 border-white object-cover object-top sm:h-20 sm:w-20"
                    loading="lazy"
                    decoding="async"
                  />
                </span>
                <h2 id="ifta-mufti-family" class="font-display text-2xl font-bold text-forest sm:text-3xl">{{ i18n.t('ifta.mufti.familyTitle') }}</h2>
              </div>
              <p class="mt-5 text-base leading-relaxed text-slate-warm" [class.leading-loose]="i18n.isUr()">{{ i18n.t('ifta.mufti.familyText') }}</p>
              <a routerLink="/spiritual-guide" class="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-gold-700 hover:underline">
                {{ i18n.t('ifta.mufti.familyLink') }}
                <app-icon name="arrow" size="h-3.5 w-3.5 rtl:-scale-x-100" />
              </a>
            </article>
            <article class="card-dark !p-6 sm:!p-8" aria-labelledby="ifta-mufti-service">
              <div class="geo-pattern-dense absolute inset-0 opacity-50" aria-hidden="true"></div>
              <div class="relative">
                <h2 id="ifta-mufti-service" class="eyebrow-on-dark">{{ i18n.t('ifta.mufti.serviceTitle') }}</h2>
                <ul class="mt-6 space-y-4">
                  @for (item of service; track item) {
                    <li class="flex items-start gap-3 text-sm leading-relaxed text-cream/95 sm:text-base">
                      <span class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold/20 text-gold-300" aria-hidden="true">
                        <app-icon name="check" size="h-3.5 w-3.5" [strokeWidth]="2.6" />
                      </span>
                      <span>{{ i18n.t('ifta.mufti.' + item) }}</span>
                    </li>
                  }
                </ul>
              </div>
            </article>
            <div class="lg:col-span-2">
              <app-ifta-verse tone="light" />
            </div>
          </div>
        </section>

        <app-next-steps page="/darul-ifta/mufti-khalil-ahmad-yousafi" />
      </div>
    </app-page-shell>
  `,
})
export class DarulIftaMuftiPage {
  protected readonly i18n = inject(LanguageService);
  protected readonly imageTitle = imageTitle;
  protected readonly nameUr = IFTA_MUFTI_NAME_UR;
  protected readonly fatherPortrait = '/brand/allama-munir-ahmed-yusufi-portrait.jpg';
  protected readonly service = ['service1', 'service2', 'service3'] as const;
}
