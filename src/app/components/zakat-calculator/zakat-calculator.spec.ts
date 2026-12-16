import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FALLBACK_METAL_PRICES } from '../../models/zakat';
import { MetalPricesService } from '../../services/metal-prices.service';
import { ZakatCalculator } from './zakat-calculator';

describe('UK Zakat calculator', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ZakatCalculator],
      providers: [
        provideRouter([]),
        {
          provide: MetalPricesService,
          useValue: {
            prices: signal(FALLBACK_METAL_PRICES),
            isLive: () => false,
            loading: () => false,
            load: vi.fn(),
          },
        },
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(ZakatCalculator);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it('explains the gold-only and mixed cases before the form and labels reference prices', async () => {
    const { page } = await render();
    expect(page.querySelectorAll('h1')).toHaveLength(1);
    expect(page.querySelector('h1')?.textContent).toContain('Zakat Calculator UK');
    const answer = page.querySelector('[aria-labelledby="one-tola-gold"]')!;
    expect(answer.textContent).toContain('1 tola');
    expect(answer.textContent).toContain('only zakatable asset');
    expect(answer.textContent).toContain('silver nisab');
    expect(answer.compareDocumentPosition(page.querySelector('#zakat-form')!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    const date = page.querySelector('time')!;
    expect(date.dateTime).toBe(FALLBACK_METAL_PRICES.updatedAt);
    expect(date.closest('[data-nosnippet]')?.textContent).toContain('Reference prices');
    expect(page.querySelector('a[href*="donate?fund=zakat"]')).toBeTruthy();
  });

  it('shows consistent examples without adding example assets to the visitor’s estimate', async () => {
    const { page } = await render();
    const table = page.querySelector('#gold-zakat-example')!;
    expect(table.textContent).toContain('£80.00');
    expect(table.textContent).toContain('£1.00');
    const rows = Array.from(table.querySelectorAll('tbody tr'), (row) =>
      Array.from(row.querySelectorAll('td'), (cell) => cell.textContent.trim()),
    );
    expect(rows).toEqual([
      ['£0.00', '£933.12', '£0.00'],
      ['£1,000.00', '£1,933.12', '£48.33'],
      ['£0.00', '£9,331.20', '£233.28'],
      ['£0.00', '£8,553.60', '£213.84'],
    ]);
    expect(page.querySelector<HTMLButtonElement>('aside button')?.disabled).toBe(true);
  });

  it('transfers only the visitor’s calculated amount to the Zakat fund', async () => {
    const { fixture, page } = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const cash = page.querySelector<HTMLInputElement>('input[type="number"]')!;
    cash.value = '2000';
    cash.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    page.querySelector<HTMLButtonElement>('aside button')!.click();
    expect(navigate).toHaveBeenCalledWith(['/donate'], {
      queryParams: { fund: 'zakat', amount: '50.00' },
    });
  });
});
