import { TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { provideRouter, UrlSerializer } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ORGANIZATION } from '../../config/organization.config';
import { LanguageService } from '../../i18n/language.service';
import { DonatePage } from '../../pages/donate/donate-page';
import { CampusService } from '../../services/campus.service';
import { DonationService } from '../../services/donation.service';
import { TrailingSlashUrlSerializer } from '../../utils/trailing-slash-url-serializer';

describe('Public donation page', () => {
  const centres = [
    {
      id: 'peterborough',
      displayName: 'Markaz Deen-e-Islam',
      postcode: ORGANIZATION.postalCode,
      addressLine: 'Peterborough',
    },
    {
      id: 'manchester',
      displayName: 'Quran Academy',
      postcode: 'M31 4FL',
      addressLine: 'Partington, Manchester',
    },
  ];
  const checkout = vi.fn().mockRejectedValue(new Error('Test checkout'));

  beforeEach(() => {
    checkout.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'donate', component: DonatePage }]),
        { provide: UrlSerializer, useClass: TrailingSlashUrlSerializer },
        { provide: DonationService, useValue: { createHostedCheckout: checkout } },
        {
          provide: CampusService,
          useValue: {
            campuses: () => centres,
            contactCampuses: () => [],
            byId: (id: string) => centres.find((c) => c.id === id) ?? null,
            load: vi.fn(),
          },
        },
      ],
    });
  });

  async function render(url: string) {
    const lang = TestBed.inject(LanguageService);
    await lang.initFromPath(url.split('?')[0]);
    // RouterTestingHarness skips the browser Location step that strips the trailing slash.
    const harness = await RouterTestingHarness.create(Location.stripTrailingSlash(url));
    await harness.fixture.whenStable();
    const page = harness.routeNativeElement!;
    const click = async (selector: string) => {
      page.querySelector<HTMLElement>(selector)!.click();
      await harness.fixture.whenStable();
      harness.detectChanges();
    };
    return { page, click };
  }

  it('explains every fund before any interaction and keeps payment details out of snippets', async () => {
    const { page } = await render('/donate/');
    expect(page.querySelectorAll('h1')).toHaveLength(1);
    expect(page.querySelector('h1')?.textContent).toContain('Donate Zakat or Sadaqah online');
    const guide = page.querySelector('#giving-guide')!;
    expect(guide.querySelectorAll('h3')).toHaveLength(4);
    for (const phrase of [
      'pay Sadaqah online',
      '£5',
      'donate Zakat in the UK',
      'Lillah',
      'Fitrana',
    ]) {
      expect(guide.textContent).toContain(phrase);
    }
    expect(guide.querySelector('a[href="/zakat/"]')).toBeTruthy();
    expect(
      page.querySelector(`a[href="${ORGANIZATION.charityCommissionUrl}"]`)?.textContent,
    ).toContain(ORGANIZATION.charityNumber);
    expect(page.querySelector('[data-testid="donate-reference"][data-nosnippet]')).toBeTruthy();
    expect(
      page.querySelector('[data-testid="donate-card-cta"] [data-nosnippet]')?.textContent,
    ).toContain('£25');
    for (const row of page.querySelectorAll('[data-testid="donate-bank"] dd')) {
      expect(row.closest('[data-nosnippet]')).toBeTruthy();
    }
    expect(checkout).not.toHaveBeenCalled();
  });

  it('preserves a calculator gift and subsequent edits across both guide links', async () => {
    const { page, click } = await render('/donate/?fund=zakat&amount=50.00');
    expect(page.querySelector('[data-fund="zakat"][aria-pressed="true"]')).toBeTruthy();
    expect(page.querySelector('[data-testid="donate-card-cta"]')?.textContent).toContain('£50');
    await click('[data-fund="sadaqah"]');
    await click('[data-destination="manchester"]');
    const amount = page.querySelector<HTMLInputElement>('input[name="customAmount"]')!;
    amount.value = '12.45';
    amount.dispatchEvent(new Event('input'));
    await click('a[href$="#giving-guide"]');
    await click('a[href$="#donation-form"]');
    expect(page.querySelector('[data-testid="donate-reference"]')?.textContent).toBe(
      'SADAQAH-MANCHESTER',
    );
    expect(checkout).not.toHaveBeenCalled();
    await click('[data-testid="donate-card-cta"]');
    expect(checkout).toHaveBeenCalledExactlyOnceWith(12.45, 'sadaqah', 'manchester');
  });

  it('shows the Urdu guide, calculator and return link on the Urdu route', async () => {
    const { page, click } = await render('/ur/donate/');
    expect(page.querySelector('h1')?.textContent).toContain('زکوٰۃ');
    const guide = page.querySelector('#giving-guide[dir="rtl"]')!;
    expect(guide.textContent).toContain('آن لائن صدقہ');
    expect(guide.querySelector('a[href="/ur/zakat/"]')).toBeTruthy();
    expect(guide.querySelector('a[href="/ur/donate/#donation-form"]')).toBeTruthy();
    await click('[data-fund="fitrana"]');
    expect(page.querySelector('[data-testid="donate-summary"]')?.textContent).toContain('فطرانہ');
    expect(page.querySelector('[data-testid="donate-reference"]')?.textContent).toMatch(
      /^FITRANA-/,
    );
    expect(checkout).not.toHaveBeenCalled();
  });
});
