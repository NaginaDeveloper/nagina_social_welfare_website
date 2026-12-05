import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { LanguageService } from '../../i18n/language.service';
import { Icon, type UiIconName } from '../ui/icon';

/** The four stages of a question, in the order the asker meets them. */
const STEPS: readonly { n: 1 | 2 | 3 | 4; icon: UiIconName }[] = [
  { n: 1, icon: 'chat' },
  { n: 2, icon: 'lock' },
  { n: 3, icon: 'fatwa' },
  { n: 4, icon: 'check' },
];

/**
 * How a question travels: you ask, the office removes your details, Mufti Sahib writes,
 * you receive the answer. `row` lays the steps out on one gold line from lg up (stacked
 * below that); `column` always stacks them, for narrow asides. `done` ticks the first n steps.
 */
@Component({
  selector: 'app-ifta-steps',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol [class]="row() ? 'relative grid gap-6 lg:grid-cols-4 lg:gap-8' : 'relative grid gap-6'" data-testid="ifta-steps">
      @if (row()) {
        <span class="absolute inset-x-[12.5%] top-8 hidden h-px bg-gradient-to-r from-gold/10 via-gold/60 to-gold/10 lg:block" aria-hidden="true"></span>
      }
      @for (step of steps; track step.n; let last = $last) {
        <li [class]="row() ? 'relative flex gap-4 lg:flex-col lg:items-center lg:text-center' : 'relative flex gap-4'">
          @if (!last) {
            <span
              [class]="row() ? 'absolute start-8 top-16 -bottom-6 w-px bg-gradient-to-b from-gold/50 to-gold/10 lg:hidden' : 'absolute start-8 top-16 -bottom-6 w-px bg-gradient-to-b from-gold/50 to-gold/10'"
              aria-hidden="true"
            ></span>
          }
          <span class="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full border shadow-soft" [class]="tone(step.n)">
            <app-icon [name]="step.icon" size="h-7 w-7" [strokeWidth]="1.5" />
            <span class="absolute -end-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-forest text-[0.7rem] font-bold text-gold-300 ring-2 ring-white">
              {{ step.n }}
            </span>
          </span>
          <span [class]="row() ? 'min-w-0 pt-1 lg:pt-0' : 'min-w-0 pt-1'">
            <span class="block font-display text-lg font-bold leading-snug text-forest sm:text-xl">{{ i18n.t('ifta.how.step' + step.n + 'Title') }}</span>
            <span class="mt-1.5 block text-sm leading-relaxed text-slate-warm" [class.leading-loose]="i18n.isUr()">{{ i18n.t('ifta.how.step' + step.n + 'Text') }}</span>
          </span>
        </li>
      }
    </ol>
  `,
})
export class IftaSteps {
  protected readonly i18n = inject(LanguageService);
  protected readonly steps = STEPS;

  readonly layout = input<'row' | 'column'>('row');
  readonly done = input(0);
  protected readonly row = computed(() => this.layout() === 'row');

  protected tone(n: number): string {
    return n <= this.done()
      ? 'border-emerald-600 bg-emerald-600 text-white'
      : 'border-gold/30 bg-white text-gold-600';
  }
}
