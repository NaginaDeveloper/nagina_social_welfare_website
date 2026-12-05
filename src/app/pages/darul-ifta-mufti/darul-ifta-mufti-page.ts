import { Component, DestroyRef, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { imageTitle } from '../../config/image-seo.config';
import { LanguageService } from '../../i18n/language.service';
import {
  IFTA_MUFTI_NAME_EN,
  IFTA_MUFTI_NAME_UR,
  IFTA_MUFTI_PATH,
  IFTA_MUFTI_PORTRAIT_TALL,
  IFTA_MUFTI_THESIS_TITLE,
} from '../../models/darul-ifta';
import { IftaHero } from '../../components/darul-ifta/ifta-hero';
import { IftaMuftiCard } from '../../components/darul-ifta/ifta-mufti-card';
import { IftaVerse } from '../../components/darul-ifta/ifta-verse';
import { NextSteps } from '../../components/next-steps/next-steps';
import { Icon, type UiIconName } from '../../components/ui/icon';
import { SITE_ORIGIN } from '../../seo/seo.config';
import { SeoService } from '../../seo/seo.service';
import { PageShell } from '../page-shell';

type JourneyKind = 'islamic' | 'school' | 'university';

/** His path of learning, in order (from the profile Nagina received on 5 Dec 2026). */
const JOURNEY: readonly { id: string; kind: JourneyKind; icon: UiIconName }[] = [
  { id: 'hifz', kind: 'islamic', icon: 'quran' },
  { id: 'school', kind: 'school', icon: 'school' },
  { id: 'dars', kind: 'islamic', icon: 'mosque' },
  { id: 'ifta', kind: 'islamic', icon: 'fatwa' },
  { id: 'mphil', kind: 'university', icon: 'certificate' },
  { id: 'phd', kind: 'university', icon: 'graduation' },
];

/** His fields of scholarship, each with its classical Arabic name. */
const EXPERTISE: readonly { id: string; ar: string; icon: UiIconName }[] = [
  { id: 'fiqh', ar: 'الفقه', icon: 'scale' },
  { id: 'usul', ar: 'أصول الفقه', icon: 'seal' },
  { id: 'hadith', ar: 'علوم الحديث', icon: 'hadith' },
  { id: 'tafsir', ar: 'التفسير', icon: 'quran' },
  { id: 'quran', ar: 'علوم القرآن', icon: 'sparkle' },
  { id: 'shariah', ar: 'الشريعة', icon: 'fatwa' },
  { id: 'aqli', ar: 'العلوم العقلية والنقلية', icon: 'search' },
  { id: 'ruhani', ar: 'العلوم الروحانية', icon: 'heart' },
  { id: 'falsafa', ar: 'الفلسفة الإسلامية', icon: 'eye' },
];

const NODE_TONE: Record<JourneyKind, string> = {
  islamic: 'bg-forest text-gold-300',
  school: 'bg-white text-slate-warm border border-mist',
  university: 'bg-gold text-forest',
};
const TAG_TONE: Record<JourneyKind, string> = {
  islamic: 'bg-emerald-600/10 text-emerald-600',
  school: 'bg-mist text-slate-warm',
  university: 'bg-gold-100 text-gold-700',
};
const TAG_KEY: Record<JourneyKind, string> = {
  islamic: 'ifta.mufti.journey.tagIslamic',
  school: 'ifta.mufti.journey.tagSchool',
  university: 'ifta.mufti.journey.tagUniversity',
};

/**
 * Introduction to Hazrat Mufti Dr Khalil Ahmad Yousafi Sahib, who answers Darul Ifta questions:
 * family, service, journey of knowledge, fields of scholarship and doctoral research.
 * Every fact comes from the profile and thesis Nagina received; his date of birth and
 * university registration number are left out on purpose.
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
            <ul class="mt-6 flex flex-wrap gap-2" [attr.aria-label]="i18n.t('ifta.mufti.badgesLabel')" data-testid="ifta-mufti-badges">
              @for (badge of badges; track badge.key) {
                <li class="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-white/[0.07] px-3.5 py-1.5 text-sm font-semibold text-cream backdrop-blur-sm">
                  <app-icon [name]="badge.icon" size="h-4 w-4 shrink-0 text-gold-300" [strokeWidth]="1.8" />
                  {{ i18n.t('ifta.mufti.badge.' + badge.key) }}
                </li>
              }
            </ul>
            <p class="mt-5 inline-flex items-start gap-2.5 rounded-2xl border border-gold/30 bg-white/5 px-4 py-2.5 text-sm leading-relaxed text-gold-200" [class.italic]="!i18n.isUr()">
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
          </div>
        </section>

        <!-- Journey of knowledge: madrasa and university, in order -->
        <section class="pb-16 sm:pb-24" aria-labelledby="ifta-mufti-journey">
          <div class="site-wrap grid items-start gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16">
            <div class="lg:sticky lg:top-28">
              <p class="eyebrow">{{ i18n.t('ifta.mufti.journey.eyebrow') }}</p>
              <h2 id="ifta-mufti-journey" class="mt-3 font-display text-3xl font-bold leading-tight text-forest sm:text-4xl">{{ i18n.t('ifta.mufti.journey.title') }}</h2>
              <p class="mt-4 text-base leading-relaxed text-slate-warm" [class.leading-loose]="i18n.isUr()">{{ i18n.t('ifta.mufti.journey.lead') }}</p>
              <ul class="mt-6 flex flex-wrap gap-2" aria-hidden="true">
                @for (kind of kinds; track kind) {
                  <li class="pill" [class]="tagTone(kind)">
                    <span class="h-2 w-2 rounded-full" [class]="dotTone(kind)"></span>
                    {{ i18n.t(tagKey(kind)) }}
                  </li>
                }
              </ul>
            </div>
            <ol class="relative" data-testid="ifta-mufti-journey">
              <span class="absolute start-7 top-7 bottom-7 w-px bg-gradient-to-b from-gold/60 via-gold/35 to-gold/70" aria-hidden="true"></span>
              @for (step of journey; track step.id; let i = $index) {
                <li class="relative flex gap-4 pb-5 last:pb-0 sm:gap-6">
                  <span class="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-soft ring-4 ring-cream" [class]="nodeTone(step.kind)" aria-hidden="true">
                    <app-icon [name]="step.icon" size="h-6 w-6" [strokeWidth]="1.6" />
                  </span>
                  <div class="card min-w-0 flex-1 !p-5 transition-colors duration-200 hover:border-gold/40 sm:!p-6">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="pill" [class]="tagTone(step.kind)">{{ i18n.t(tagKey(step.kind)) }}</span>
                      <span class="text-xs font-bold tabular-nums tracking-[0.2em] text-gold-600/70" aria-hidden="true">{{ stepNumber(i) }}</span>
                    </div>
                    <h3 class="mt-3 font-display text-xl font-bold leading-snug text-forest sm:text-2xl">{{ i18n.t('ifta.mufti.journey.' + step.id + '.title') }}</h3>
                    <p class="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-emerald-600" [class.leading-loose]="i18n.isUr()">
                      <app-icon name="pin" size="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
                      {{ i18n.t('ifta.mufti.journey.' + step.id + '.place') }}
                    </p>
                    <p class="mt-2 text-sm leading-relaxed text-slate-warm" [class.leading-loose]="i18n.isUr()">{{ i18n.t('ifta.mufti.journey.' + step.id + '.text') }}</p>
                  </div>
                </li>
              }
            </ol>
          </div>
        </section>

        <!-- Fields of scholarship -->
        <section class="border-y border-mist bg-white py-16 sm:py-24" aria-labelledby="ifta-mufti-expertise">
          <div class="site-wrap">
            <div class="mx-auto max-w-3xl text-center">
              <p class="eyebrow">{{ i18n.t('ifta.mufti.expertise.eyebrow') }}</p>
              <h2 id="ifta-mufti-expertise" class="mt-3 font-display text-3xl font-bold leading-tight text-forest sm:text-4xl">{{ i18n.t('ifta.mufti.expertise.title') }}</h2>
              <p class="mt-4 text-base leading-relaxed text-slate-warm" [class.leading-loose]="i18n.isUr()">{{ i18n.t('ifta.mufti.expertise.lead') }}</p>
            </div>
            <ul class="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="ifta-mufti-expertise">
              @for (field of expertise; track field.id) {
                <li class="group flex flex-col rounded-3xl border border-mist bg-cream p-5 transition duration-200 hover:-translate-y-0.5 hover:border-gold/50 hover:bg-white hover:shadow-soft sm:p-6">
                  <div class="flex items-start justify-between gap-4">
                    <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-forest text-gold-300 shadow-soft transition-colors duration-200 group-hover:bg-gold group-hover:text-forest" aria-hidden="true">
                      <app-icon [name]="field.icon" size="h-6 w-6" [strokeWidth]="1.6" />
                    </span>
                    <span class="pt-1 text-end font-arabic text-xl leading-[1.7] text-gold-600" lang="ar" dir="rtl">{{ field.ar }}</span>
                  </div>
                  <h3 class="mt-5 font-display text-lg font-bold leading-snug text-forest sm:text-xl">{{ i18n.t('ifta.mufti.expertise.' + field.id) }}</h3>
                </li>
              }
            </ul>
          </div>
        </section>

        <!-- Doctoral research -->
        <section class="relative isolate overflow-hidden bg-forest py-16 text-cream sm:py-24" aria-labelledby="ifta-mufti-research" data-testid="ifta-mufti-research">
          <div class="absolute inset-0 -z-10 bg-gradient-to-br from-forest via-emerald to-forest-800" aria-hidden="true"></div>
          <div class="geo-pattern-dense absolute inset-0 -z-10 opacity-60" aria-hidden="true"></div>
          <div class="absolute -top-32 start-[-6rem] -z-10 h-[24rem] w-[24rem] rounded-full bg-gold/20 blur-3xl" aria-hidden="true"></div>
          <div class="site-wrap grid items-start gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
            <div>
              <p class="eyebrow-on-dark flex items-center gap-2.5">
                <app-icon name="graduation" size="h-5 w-5 text-gold-300" [strokeWidth]="1.6" />
                {{ i18n.t('ifta.mufti.research.eyebrow') }}
              </p>
              <h2
                id="ifta-mufti-research"
                class="text-gold-gradient mt-6 font-urdu text-3xl leading-[2] sm:text-4xl sm:leading-[2]"
                [class.text-left]="!i18n.isUr()"
                lang="ur"
                dir="rtl"
              >
                {{ thesisTitle }}
              </h2>
              @if (!i18n.isUr()) {
                <p class="mt-3 font-display text-xl italic leading-snug text-cream/90 sm:text-2xl">“{{ i18n.t('ifta.mufti.research.translation') }}”</p>
              }
              <p class="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-gold-300/90">{{ i18n.t('ifta.mufti.research.degree') }}</p>
              <p class="mt-6 text-base leading-relaxed text-cream/85 sm:text-lg" [class.leading-loose]="i18n.isUr()">{{ i18n.t('ifta.mufti.research.lead') }}</p>
              <p class="mt-8 flex items-start gap-3 rounded-2xl border border-gold/25 bg-white/5 p-4 text-sm leading-relaxed text-gold-100" [class.leading-loose]="i18n.isUr()">
                <app-icon name="heart" size="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
                {{ i18n.t('ifta.mufti.research.dedication') }}
              </p>
            </div>
            <div>
              <h3 class="eyebrow-on-dark">{{ i18n.t('ifta.mufti.research.themesLabel') }}</h3>
              <ol class="mt-5 grid gap-4 sm:grid-cols-2">
                @for (n of themes; track n) {
                  <li class="rounded-3xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm sm:p-6">
                    <span class="flex h-9 w-9 items-center justify-center rounded-full bg-gold/20 text-sm font-bold text-gold-300 ring-1 ring-gold/40" aria-hidden="true">{{ n }}</span>
                    <h4 class="mt-4 font-display text-lg font-bold leading-snug text-white sm:text-xl">{{ i18n.t('ifta.mufti.research.theme' + n + '.title') }}</h4>
                    <p class="mt-1.5 text-sm leading-relaxed text-cream/75" [class.leading-loose]="i18n.isUr()">{{ i18n.t('ifta.mufti.research.theme' + n + '.text') }}</p>
                  </li>
                }
              </ol>
            </div>
          </div>
        </section>

        <!-- The verse and an invitation to ask -->
        <section class="py-16 sm:py-24">
          <div class="site-wrap grid items-stretch gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <app-ifta-verse tone="light" />
            <div class="card flex flex-col justify-center !p-6 sm:!p-8">
              <h2 class="font-display text-2xl font-bold leading-snug text-forest sm:text-3xl">{{ i18n.t('ifta.mufti.closingTitle') }}</h2>
              <p class="mt-3 text-base leading-relaxed text-slate-warm" [class.leading-loose]="i18n.isUr()">{{ i18n.t('ifta.mufti.closingText') }}</p>
              <a routerLink="/darul-ifta/ask" class="btn btn-primary mt-6 self-start">
                {{ i18n.t('ifta.mufti.askCta') }}
                <app-icon name="arrow" size="h-4 w-4 rtl:-scale-x-100" />
              </a>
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
  protected readonly thesisTitle = IFTA_MUFTI_THESIS_TITLE;
  protected readonly fatherPortrait = '/brand/allama-munir-ahmed-yusufi-portrait.jpg';
  protected readonly badges: readonly { key: string; icon: UiIconName }[] = [
    { key: 'hafiz', icon: 'quran' },
    { key: 'ifta', icon: 'fatwa' },
    { key: 'phd', icon: 'graduation' },
  ];
  protected readonly service = ['serviceAuth', 'service1', 'service2', 'service3'] as const;
  protected readonly journey = JOURNEY;
  protected readonly kinds: readonly JourneyKind[] = ['islamic', 'school', 'university'];
  protected readonly expertise = EXPERTISE;
  protected readonly themes = [1, 2, 3, 4] as const;

  constructor() {
    const seo = inject(SeoService);
    effect(() => seo.setExtraJsonLd('person', [muftiPersonNode(this.i18n.isUr())]));
    inject(DestroyRef).onDestroy(() => seo.setExtraJsonLd('person', null));
  }

  protected nodeTone(kind: JourneyKind): string {
    return NODE_TONE[kind];
  }
  protected tagTone(kind: JourneyKind): string {
    return TAG_TONE[kind];
  }
  protected dotTone(kind: JourneyKind): string {
    return kind === 'islamic' ? 'bg-emerald-600' : kind === 'school' ? 'bg-slate-warm' : 'bg-gold';
  }
  protected tagKey(kind: JourneyKind): string {
    return TAG_KEY[kind];
  }
  protected stepNumber(i: number): string {
    return String(i + 1).padStart(2, '0');
  }
}

/** schema.org Person for search engines: name, portrait, studies and fields (no date of birth). */
export function muftiPersonNode(urdu: boolean): Record<string, unknown> {
  const page = `${SITE_ORIGIN}${urdu ? '/ur' : ''}${IFTA_MUFTI_PATH}/`;
  return {
    '@type': 'Person',
    '@id': `${SITE_ORIGIN}${IFTA_MUFTI_PATH}/#person`,
    name: 'Mufti Dr Khalil Ahmad Yousafi',
    honorificPrefix: 'Hazrat',
    alternateName: [IFTA_MUFTI_NAME_EN, 'Mufti Dr Khalil Ahmad Yousufi', IFTA_MUFTI_NAME_UR, 'خلیل احمد یوسفی'],
    url: page,
    mainEntityOfPage: { '@id': `${page}#webpage` },
    image: `${SITE_ORIGIN}${IFTA_MUFTI_PORTRAIT_TALL}`,
    jobTitle: 'Mufti',
    description:
      'Islamic scholar, researcher, jurist and academic; Hafiz-ul-Quran, Hanafi mufti and PhD in Islamic Studies. He answers the questions sent to the Darul Ifta of Nagina Social Welfare.',
    knowsAbout: [
      'Islamic jurisprudence (Fiqh)',
      'Usul al-Fiqh',
      'Hadith sciences',
      'Tafsir',
      'Ulum al-Quran',
      'Islamic law and Shariah',
      'Rational and transmitted sciences',
      'Ruhaniyat',
      'Islamic philosophy',
      'Naqshbandi tasawwuf',
    ],
    alumniOf: [
      { '@type': 'EducationalOrganization', name: 'Jamia Nizamia Rizvia' },
      { '@type': 'EducationalOrganization', name: 'Jamia Naeemia' },
      { '@type': 'CollegeOrUniversity', name: 'University of Management and Technology' },
      { '@type': 'CollegeOrUniversity', name: 'Imperial College of Business Studies, Lahore' },
    ],
    parent: { '@type': 'Person', name: 'Allama Munir Ahmed Yusufi', url: `${SITE_ORIGIN}/spiritual-guide/` },
    affiliation: { '@id': `${SITE_ORIGIN}/#organization` },
  };
}
