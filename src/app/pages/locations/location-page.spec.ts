import { TestBed } from '@angular/core/testing';
import { provideRouter, UrlSerializer } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it } from 'vitest';
import { LOCATION_PAGES } from '../../config/location-pages.config';
import { ORGANIZATION } from '../../config/organization.config';
import { TrailingSlashUrlSerializer } from '../../utils/trailing-slash-url-serializer';
import { LocationPage } from './location-page';

describe.each(Object.values(LOCATION_PAGES))('Local giving in $town', (page) => {
  async function render() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: page.path.slice(1), component: LocationPage, data: { locationId: page.id } }]),
        { provide: UrlSerializer, useClass: TrailingSlashUrlSerializer },
      ],
    });
    const harness = await RouterTestingHarness.create(page.path);
    return harness.routeNativeElement!;
  }

  it('keeps the centre selected on every donation link and matches each fund to its label', async () => {
    const root = await render();
    const links = [...root.querySelectorAll<HTMLAnchorElement>('a[href^="/donate/"]')];
    expect(links).toHaveLength(6);
    for (const link of links) {
      expect(new URL(link.href).searchParams.get('campus')).toBe(page.id);
    }
    for (const label of ['Zakat', 'Sadaqah', 'Lillah', 'Fitrana']) {
      const link = links.find((a) => a.textContent.trim() === 'Give ' + label);
      expect(new URL(link!.href).searchParams.get('fund')).toBe(label.toLowerCase());
    }
  });

  it('connects visitors to the correct venue, charity register and local contact options', async () => {
    const root = await render();
    expect(root.querySelector('h1')?.textContent).toBe(page.h1);
    expect(root.querySelector('address')?.textContent).toContain(page.centreName);
    const links = [...root.querySelectorAll('a')].map((link) => link.getAttribute('href'));
    expect(links).toContain(ORGANIZATION.charityCommissionUrl);
    expect(links).toContain(page.centrePath + '/');
    expect(links).toContain('/zakat/');
    expect(links).toContain('/work/');
    expect(links).toContain('mailto:' + ORGANIZATION.email);
    expect(links.some((url) => url?.startsWith('tel:'))).toBe(page.phone);
    const maps = links.find((url) => url?.startsWith('https://www.google.com/maps/'));
    expect(new URL(maps!).searchParams.get('query')).toBe(
      page.id === 'manchester' ? '53.4167984,-2.4251937' : ORGANIZATION.mapsQuery,
    );
  });
});
