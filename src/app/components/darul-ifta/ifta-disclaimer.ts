import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LanguageService } from '../../i18n/language.service';
import { Icon } from '../ui/icon';

/** The standing note under every Darul Ifta answer (English or Urdu with the page). */
@Component({
  selector: 'app-ifta-disclaimer',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside
      class="flex items-start gap-3 rounded-2xl border border-gold/30 bg-gold/5 px-5 py-4 text-forest print:border-forest/30 print:bg-transparent"
      [attr.dir]="i18n.isUr() ? 'rtl' : null"
      [attr.lang]="i18n.isUr() ? 'ur' : null"
    >
      <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold-600 print:hidden" aria-hidden="true">
        <app-icon name="shield" size="h-4 w-4" />
      </span>
      <div>
        <p class="text-sm font-semibold">{{ i18n.t('ifta.disclaimer.title') }}</p>
        <p class="mt-1 text-sm leading-relaxed text-slate-warm" [class.leading-loose]="i18n.isUr()">
          {{ i18n.t('ifta.disclaimer.text') }}
        </p>
      </div>
    </aside>
  `,
})
export class IftaDisclaimer {
  protected readonly i18n = inject(LanguageService);
}
