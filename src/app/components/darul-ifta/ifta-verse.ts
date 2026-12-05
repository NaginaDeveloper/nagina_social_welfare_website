import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { LanguageService } from '../../i18n/language.service';

/**
 * Surah An-Nahl 16:43, "ask the people of knowledge if you do not know": the verse behind
 * every fatwa service. Arabic as in the site's Quran reader (quran-uthmani), with the
 * Kanzul Iman translation in English or Urdu.
 */
export const IFTA_VERSE_ARABIC = 'فَسْـَٔلُوٓا۟ أَهْلَ ٱلذِّكْرِ إِن كُنتُمْ لَا تَعْلَمُونَ';

@Component({
  selector: 'app-ifta-verse',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure [class]="frame()" data-testid="ifta-verse">
      @if (tone() === 'dark') {
        <div class="geo-pattern-dense absolute inset-0 opacity-60" aria-hidden="true"></div>
        <div class="absolute -top-16 start-1/2 h-40 w-64 -translate-x-1/2 rounded-full bg-gold/25 blur-3xl rtl:translate-x-1/2" aria-hidden="true"></div>
      }
      <div class="relative">
        <p class="text-center font-arabic text-3xl leading-[2.1] sm:text-4xl" [class]="arabicTone()" lang="ar" dir="rtl">{{ arabic }}</p>
        <span class="mx-auto mt-3 block h-px w-24 bg-gradient-to-r from-transparent via-gold/70 to-transparent" aria-hidden="true"></span>
        <blockquote
          class="mt-4 text-center font-display text-xl leading-relaxed sm:text-2xl"
          [class]="textTone()"
          [class.italic]="!i18n.isUr()"
          [attr.lang]="i18n.isUr() ? 'ur' : 'en'"
        >
          {{ i18n.t('ifta.verse.text') }}
        </blockquote>
        <figcaption class="mt-3 text-center text-xs font-semibold uppercase tracking-[0.2em]" [class]="refTone()">
          {{ i18n.t('ifta.verse.ref') }}
        </figcaption>
      </div>
    </figure>
  `,
})
export class IftaVerse {
  protected readonly i18n = inject(LanguageService);
  protected readonly arabic = IFTA_VERSE_ARABIC;

  readonly tone = input<'dark' | 'light'>('dark');

  protected readonly frame = computed(() =>
    this.tone() === 'dark'
      ? 'relative overflow-hidden rounded-3xl border border-emerald/40 bg-gradient-to-br from-forest via-emerald to-forest-800 px-6 py-9 shadow-portal sm:px-10 sm:py-12'
      : 'relative overflow-hidden rounded-3xl border border-gold/25 bg-white px-6 py-8 shadow-soft sm:px-10',
  );
  protected readonly arabicTone = computed(() => (this.tone() === 'dark' ? 'text-gold-300' : 'text-gold-700'));
  protected readonly textTone = computed(() => (this.tone() === 'dark' ? 'text-cream' : 'text-forest'));
  protected readonly refTone = computed(() => (this.tone() === 'dark' ? 'text-gold-300/80' : 'text-gold-700'));
}
