import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { imageTitle } from '../../config/image-seo.config';
import { LanguageService } from '../../i18n/language.service';
import { IFTA_MUFTI_PATH, IFTA_MUFTI_PORTRAIT, IFTA_MUFTI_PORTRAIT_TALL } from '../../models/darul-ifta';
import { Icon } from '../ui/icon';

/**
 * Hazrat Mufti Dr Khalil Ahmad Yousafi Sahib, introduced the same way on every Darul Ifta page.
 * - `arch`: his portrait in the gold mihrab frame, for the dark hero bands.
 * - `compact`: a light card with a round portrait that links to his profile (asides, "answered by").
 */
@Component({
  selector: 'app-ifta-mufti-card',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (variant() === 'arch') {
      <figure class="mx-auto flex w-full max-w-[16rem] flex-col items-center sm:max-w-[18rem]">
        <div class="relative w-full">
          <div class="absolute inset-[-14%] rounded-full bg-gold/25 blur-3xl" aria-hidden="true"></div>
          <div class="arch-frame relative w-full">
            <svg class="arch-star" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 0l2.6 5.7L20.5 3.5l-2.2 5.9L24 12l-5.7 2.6 2.2 5.9-5.9-2.2L12 24l-2.6-5.7-5.9 2.2 2.2-5.9L0 12l5.7-2.6L3.5 3.5l5.9 2.2z" />
            </svg>
            <div class="arch-frame-gap">
              <div class="arch-frame-photo">
                <img
                  [src]="tall"
                  [alt]="i18n.t('ifta.mufti.portraitAlt')"
                  [attr.title]="imageTitle(tall)"
                  width="420"
                  height="560"
                  class="aspect-[3/4] w-full object-cover"
                  [attr.fetchpriority]="priority() ? 'high' : null"
                  [attr.loading]="priority() ? null : 'lazy'"
                  decoding="async"
                  data-testid="ifta-mufti-portrait"
                />
              </div>
            </div>
          </div>
        </div>
        @if (caption()) {
        <figcaption class="mt-5 text-center">
          <span class="block font-display text-xl font-semibold leading-snug text-gold-300 sm:text-2xl">{{ i18n.t('ifta.mufti.fullName') }}</span>
          <span class="mt-1.5 block text-sm leading-relaxed text-cream/75">{{ i18n.t('ifta.mufti.sonOf') }}</span>
          @if (link()) {
            <a
              [routerLink]="muftiPath"
              class="mt-4 inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-white/5 px-4 py-2 text-sm font-semibold text-gold-300 transition-colors hover:border-gold/70 hover:bg-white/10"
              data-testid="ifta-mufti-badge"
            >
              {{ i18n.t('ifta.mufti.profileCta') }}
              <app-icon name="arrow" size="h-3.5 w-3.5 rtl:-scale-x-100" />
            </a>
          }
        </figcaption>
        }
      </figure>
    } @else {
      <a
        [routerLink]="muftiPath"
        class="group flex items-center gap-4 rounded-3xl border border-gold/25 bg-white p-4 shadow-soft transition-colors hover:border-gold/55 sm:p-5"
        data-testid="ifta-mufti-card"
      >
        <span class="shrink-0 rounded-full bg-gradient-to-br from-gold-200 via-gold-300 to-gold-600 p-[2px]">
          <img
            [src]="round"
            [alt]="i18n.t('ifta.mufti.portraitAlt')"
            [attr.title]="imageTitle(round)"
            width="400"
            height="400"
            class="h-14 w-14 rounded-full border-2 border-white object-cover sm:h-16 sm:w-16"
            loading="lazy"
            decoding="async"
          />
        </span>
        <span class="min-w-0">
          <span class="block text-xs font-semibold uppercase tracking-[0.16em] text-gold-700">{{ i18n.t(label()) }}</span>
          <span class="mt-1 block font-display text-lg font-bold leading-snug text-forest">{{ i18n.t('ifta.mufti.fullName') }}</span>
          @if (showSonOf()) {
            <span class="mt-0.5 block text-xs leading-relaxed text-slate-warm">{{ i18n.t('ifta.mufti.sonOf') }}</span>
          }
        </span>
        <app-icon name="arrow" size="ms-auto h-4 w-4 shrink-0 text-gold-600 transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" />
      </a>
    }
  `,
})
export class IftaMuftiCard {
  protected readonly i18n = inject(LanguageService);
  protected readonly imageTitle = imageTitle;
  protected readonly muftiPath = IFTA_MUFTI_PATH;
  protected readonly tall = IFTA_MUFTI_PORTRAIT_TALL;
  protected readonly round = IFTA_MUFTI_PORTRAIT;

  readonly variant = input<'arch' | 'compact'>('compact');
  /** Translation key of the small label over the name in the compact card. */
  readonly label = input('ifta.mufti.cardTitle');
  readonly showSonOf = input(true);
  readonly link = input(true);
  /** Name and family line under the arch (off where the page title already names him). */
  readonly caption = input(true);
  /** Above the fold: load the portrait first. */
  readonly priority = input(false);
}
