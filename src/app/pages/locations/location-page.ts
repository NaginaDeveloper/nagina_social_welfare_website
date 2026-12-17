import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageShell } from '../page-shell';
import { centreLogo } from '../../config/centre-pages.config';
import { LOCAL_FUNDS, locationPage } from '../../config/location-pages.config';
import { ORGANIZATION } from '../../config/organization.config';
import { campusDirectionsUrl } from '../../models/campus';

/** `/locations/peterborough/` and `/locations/manchester/` (location id in route data). */
@Component({
  selector: 'app-location-page',
  imports: [PageShell, RouterLink],
  template: `
    <app-page-shell [title]="page()?.town ?? ''">
      @if (page(); as p) {
        <section class="relative overflow-hidden bg-cream py-12 sm:py-20" dir="ltr" lang="en" [attr.data-testid]="'location-' + p.id">
          <div class="geo-pattern absolute inset-0 opacity-20" aria-hidden="true"></div>
          <div class="relative site-wrap">
            <div class="mx-auto max-w-3xl text-base leading-relaxed text-slate-warm">
              <header class="text-center">
                <span class="mb-4 inline-block eyebrow">Nagina Social Welfare UK</span>
                <h1 class="page-title">{{ p.h1 }}</h1>
                <p class="page-lead mx-auto">{{ p.intro }}</p>
                <a routerLink="/donate" [queryParams]="{ campus: p.id }" class="btn btn-primary btn-lg mt-6" data-testid="location-donate-top">
                  Donate in {{ p.town }}
                </a>
                <p class="mt-3 text-sm">
                  <a [href]="org.charityCommissionUrl" class="underline decoration-gold/60 underline-offset-4 hover:text-forest">
                    Registered charity {{ org.charityNumber }}
                  </a>
                </p>
              </header>

              <h2 class="mt-12 font-display text-2xl font-bold text-forest sm:text-3xl">{{ p.centreHeading }}</h2>
              <div class="mt-5 flex flex-wrap items-center gap-4 rounded-2xl border border-gold/30 bg-white p-5 shadow-soft">
                <img [src]="centreLogo(p.id)" alt="" width="80" height="80" class="size-16 object-contain sm:size-20" />
                <address class="flex-1 basis-48 not-italic text-forest">
                  <strong>{{ p.centreName }}</strong>
                  @for (line of p.addressLines; track line) {
                    <br />{{ line }}
                  }
                </address>
                <a [href]="directions()" class="font-semibold text-forest underline decoration-gold/60 underline-offset-4">
                  View on Google Maps
                </a>
              </div>
              <p class="mt-4">{{ p.centreText }}</p>
              <a [routerLink]="p.centrePath" class="mt-3 inline-block font-semibold text-forest underline decoration-gold/60 underline-offset-4">
                {{ p.centreLink }}
              </a>

              <h2 class="mt-12 font-display text-2xl font-bold text-forest sm:text-3xl">Where Does Your Donation Go?</h2>
              <dl class="mt-4 space-y-3">
                @for (item of p.work; track item.label) {
                  <div class="border-l-2 border-gold/60 pl-4">
                    <dt class="font-bold text-forest">{{ item.label }}</dt>
                    <dd>{{ item.text }}</dd>
                  </div>
                }
              </dl>
              <a routerLink="/work" class="mt-3 inline-block font-semibold text-forest underline decoration-gold/60 underline-offset-4">
                Explore our education and welfare work
              </a>

              <h2 class="mt-12 font-display text-2xl font-bold text-forest sm:text-3xl">How Can You Donate Online?</h2>
              <p class="mt-3">
                The donation form opens with {{ p.centreName }} ({{ p.town }}) selected. Choose your fund and amount.
                You can give by debit or credit card, PayPal, NatWest PayIt or bank transfer.
              </p>
              <p class="mt-3">
                For a bank transfer, copy the reference shown on the form. It identifies both the centre and your chosen fund.
              </p>

              <h2 class="mt-12 font-display text-2xl font-bold text-forest sm:text-3xl">Zakat, Sadaqah, Lillah and Fitrana Donations</h2>
              <ul class="mt-5 grid gap-3 sm:grid-cols-2">
                @for (cat of funds; track cat.fund) {
                  <li class="rounded-2xl border border-mist bg-white px-5 py-4 shadow-soft">
                    <a routerLink="/donate" [queryParams]="{ campus: p.id, fund: cat.fund }"
                       class="inline-block py-1 text-lg font-bold text-forest underline decoration-gold/60 underline-offset-4">
                      Give {{ cat.label }}
                    </a>
                    <p class="mt-1 text-sm leading-relaxed">{{ cat.text }}</p>
                  </li>
                }
              </ul>
              <p class="mt-4">
                Unsure how much Zakat to give?
                <a routerLink="/zakat" class="font-semibold text-forest underline decoration-gold/60 underline-offset-4">
                  Use our UK Zakat calculator
                </a>
              </p>

              <div class="mt-12 rounded-2xl bg-forest px-6 py-8 text-center shadow-portal sm:px-10">
                <h2 class="font-display text-2xl font-bold text-gold-300 sm:text-3xl">Why Your Support Matters</h2>
                <p class="mt-3 text-cream">{{ p.whyText }}</p>
                <a routerLink="/donate" [queryParams]="{ campus: p.id }" class="btn btn-primary btn-lg mt-5" data-testid="location-donate-bottom">
                  Support {{ p.centreName }}
                </a>
              </div>

              <h2 class="mt-12 font-display text-2xl font-bold text-forest sm:text-3xl">{{ p.contactHeading }}</h2>
              <p class="mt-3">{{ p.contactText }}</p>
              <dl class="mt-4 grid gap-3 sm:grid-cols-2" data-testid="location-contact">
                <div class="rounded-2xl border border-gold/30 bg-white px-5 py-4 shadow-soft">
                  <dt class="text-xs font-semibold uppercase tracking-[0.16em] text-gold-700">Donation enquiries</dt>
                  <dd class="mt-1 break-words text-sm leading-relaxed text-forest">
                    <a [href]="'mailto:' + org.email" class="underline decoration-gold/60 underline-offset-4">{{ org.email }}</a>
                  </dd>
                </div>
                <div class="rounded-2xl border border-gold/30 bg-white px-5 py-4 shadow-soft">
                  @if (p.phone) {
                    <dt class="text-xs font-semibold uppercase tracking-[0.16em] text-gold-700">Head office</dt>
                    <dd class="mt-1 text-sm leading-relaxed text-forest">
                      <a [href]="'tel:' + org.phoneTel" class="underline decoration-gold/60 underline-offset-4">{{ phoneIntl }}</a>
                    </dd>
                  } @else {
                    <dt class="text-xs font-semibold uppercase tracking-[0.16em] text-gold-700">Class enquiries</dt>
                    <dd class="mt-1 text-sm leading-relaxed text-forest">
                      <a [routerLink]="p.centrePath" class="underline decoration-gold/60 underline-offset-4">Contact {{ p.centreName }}</a>
                    </dd>
                  }
                </div>
              </dl>
            </div>
          </div>
        </section>
      }
    </app-page-shell>
  `,
})
export class LocationPage {
  private readonly route = inject(ActivatedRoute);

  protected readonly org = ORGANIZATION;
  protected readonly funds = LOCAL_FUNDS;
  protected readonly centreLogo = centreLogo;
  /** "+44 7831 684738", as the office writes it. */
  protected readonly phoneIntl = `+44 ${ORGANIZATION.phoneDisplay.replace(/^0/, '')}`;
  protected readonly page = computed(() => locationPage(String(this.route.snapshot.data['locationId'] ?? '')));
  protected readonly directions = computed(() => {
    const p = this.page();
    return p && campusDirectionsUrl({ id: p.id, addressLine: p.addressLines.slice(0, 2).join(', ') });
  });
}
