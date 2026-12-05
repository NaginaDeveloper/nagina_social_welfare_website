import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { LanguageService } from '../../i18n/language.service';

/**
 * The hero band every Darul Ifta page opens with, so the section reads as one product:
 * deep green, a fine geometric lattice, soft gold light and a gold rule at the foot.
 *
 * Project buttons with `[iftaHeroActions]`. With `split`, a right-hand column takes
 * `[iftaHeroAside]` (Mufti Sahib's portrait, for example). With `overlap`, the band keeps
 * room at the bottom for a card that the page pulls up over it (`-mt-20 relative z-10`).
 */
@Component({
  selector: 'app-ifta-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="relative isolate overflow-hidden bg-forest text-cream print:hidden" data-testid="ifta-hero">
      <div class="absolute inset-0 -z-10 bg-gradient-to-br from-forest via-emerald to-forest-800" aria-hidden="true"></div>
      <div class="geo-pattern-dense absolute inset-0 -z-10 opacity-70" aria-hidden="true"></div>
      <div class="absolute -top-28 end-[-6rem] -z-10 h-[26rem] w-[26rem] rounded-full bg-gold/20 blur-3xl" aria-hidden="true"></div>
      <div class="absolute -bottom-40 start-[-8rem] -z-10 h-[28rem] w-[28rem] rounded-full bg-emerald-500/20 blur-3xl" aria-hidden="true"></div>

      <div class="site-wrap" [class]="padding()">
        <div [class]="grid()">
          <div [class]="textBlock()">
            <p class="eyebrow-on-dark flex items-center gap-3" [class.justify-center]="centered()">
              <span class="hidden h-px w-8 bg-gradient-to-r from-transparent to-gold-300/80 sm:block rtl:bg-gradient-to-l" aria-hidden="true"></span>
              {{ eyebrow() }}
              <span class="hidden h-px w-8 bg-gradient-to-l from-transparent to-gold-300/80 sm:block rtl:bg-gradient-to-r" aria-hidden="true"></span>
            </p>
            <h1 class="page-title-on-dark mt-5">
              {{ title() }}
              @if (urduTitle(); as ur) {
                <span class="text-gold-gradient mt-2 block font-urdu font-normal leading-[1.9]" [class]="urduClass()" lang="ur" dir="rtl">{{ ur }}</span>
              }
            </h1>
            @if (lead()) {
              <p class="page-lead-on-dark" [class.mx-auto]="centered()" [class.!leading-loose]="i18n.isUr()">{{ lead() }}</p>
            }
            <ng-content select="[iftaHeroActions]" />
          </div>
          @if (split()) {
            <div class="relative">
              <ng-content select="[iftaHeroAside]" />
            </div>
          }
        </div>
      </div>

      <div class="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" aria-hidden="true"></div>
    </section>
  `,
})
export class IftaHero {
  protected readonly i18n = inject(LanguageService);
  readonly eyebrow = input.required<string>();
  readonly title = input.required<string>();
  readonly lead = input('');
  /** Shown under an English title only (the Urdu page already reads in Urdu). */
  readonly urduTitle = input<string | null>(null);
  readonly split = input(false);
  readonly centered = input(false);
  readonly overlap = input(false);

  protected readonly padding = computed(() =>
    this.overlap() ? 'relative pt-14 pb-32 sm:pt-20 sm:pb-36' : 'relative py-14 sm:py-20 lg:py-24',
  );
  protected readonly grid = computed(() =>
    this.split() ? 'grid items-center gap-12 lg:grid-cols-[1.2fr_1fr] lg:gap-16' : '',
  );
  /** Short words (دارالافتاء) large; a full name smaller, so it stays on one or two calm lines. */
  protected readonly urduClass = computed(() => {
    const size = (this.urduTitle() ?? '').length > 14 ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl';
    return `${size} ${this.centered() ? 'text-center' : 'text-left'}`;
  });
  protected readonly textBlock = computed(() => (this.centered() ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl'));
}
