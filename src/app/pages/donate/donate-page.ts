import { Component, inject } from '@angular/core';
import { PageShell } from '../page-shell';
import { Donations } from '../../components/donations/donations';
import { LanguageService } from '../../i18n/language.service';

@Component({
  selector: 'app-donate-page',
  imports: [PageShell, Donations],
  template: `
    <app-page-shell [title]="i18n.t('nav.donate')">
      <app-donations />
    </app-page-shell>
  `,
})
export class DonatePage {
  protected readonly i18n = inject(LanguageService);
}
