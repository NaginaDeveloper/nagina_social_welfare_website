import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideRouter(routes)],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the brand wordmark', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Nagina');
  });

  it('should render the tile-based homepage with Assistant and the about/contact teasers', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('#top')).toBeTruthy();
    expect(compiled.querySelector('#home-hub-search')).toBeTruthy();
    expect(compiled.querySelector('a[href="/assistant"]')).toBeTruthy();
    expect(compiled.querySelector('[data-testid="hero-centres"] a[href="/peterborough"]')).toBeTruthy();
    expect(compiled.querySelector('[data-testid="hero-centres"] a[href="/manchester"]')).toBeTruthy();
    // The centre cards live on /about now; the hero chips still link to both centres.
    expect(compiled.querySelector('[data-testid="home-centres"]')).toBeNull();
    // About and Contact are short teasers on the home page; the map and form live on /contact.
    expect(compiled.querySelector('[data-testid="home-closing"] a[href="/about"]')).toBeTruthy();
    expect(compiled.querySelector('[data-testid="home-closing"] a[href="/contact"]')).toBeTruthy();
    expect(compiled.querySelector('iframe[title^="Map of"]')).toBeNull();
    expect(compiled.querySelector('#photographs')).toBeNull();
    expect(compiled.querySelector('#sayings')).toBeNull();
    expect(compiled.querySelector('#shajra')).toBeNull();
    expect(compiled.querySelector('#privacy')).toBeNull();
    expect(compiled.querySelector('#safeguarding')).toBeNull();
  });

  it('carries the local centre through navigation donation links only on the location pages', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const root = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    for (const campus of ['manchester', 'peterborough', null]) {
      await router.navigateByUrl(campus ? '/locations/' + campus : '/work');
      fixture.detectChanges();
      await fixture.whenStable();
      const links = root.querySelectorAll<HTMLAnchorElement>('app-header a[href^="/donate"], app-footer a[href^="/donate"]');
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) {
        expect(new URL(link.href).searchParams.get('campus')).toBe(campus);
      }
      expect(!!root.querySelector('app-donate-invite')).toBe(!campus);
    }
  });

  it('should navigate to dedicated content routes', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const compiled = fixture.nativeElement as HTMLElement;

    const checks: ReadonlyArray<[string, string]> = [
      ['/about', '#about'],
      ['/work', '#work'],
      ['/madrasa', '#madrasa'],
      ['/spiritual-guide', '#spiritual-guide'],
      ['/spiritual-guide', '#shajra'],
      ['/spiritual-guide', '#photographs'],
      ['/spiritual-guide', '#sayings'],
      ['/khatme-nabuwwat', '#khatme-nabuwwat'],
      ['/ahle-bait', '#ahle-bait'],
      ['/sahaba-ikram', '#sahaba-ikram'],
      ['/aulia-karam', '#aulia-karam'],
      ['/basic-beliefs', '#basic-beliefs'],
      ['/guidance', '#guidance'],
      ['/namaz', '#prayer-times'],
      ['/zakat', '#zakat'],
      ['/quran', '#quran'],
      ['/hadith', '#hadith'],
      ['/seedha-rastah', '#seedha-rastah'],
      ['/books', '#books'],
      ['/sermons', '#sermons'],
      ['/apps', '#apps'],
      ['/events', '#events'],
      ['/donate', '#donate'],
      ['/contact', '#contact'],
      ['/privacy', '#privacy'],
      ['/safeguarding', '#safeguarding'],
    ];

    for (const [path, selector] of checks) {
      await router.navigateByUrl(path);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(compiled.querySelector(selector), `expected ${selector} on ${path}`).toBeTruthy();
    }
  }, 20_000);

  it('should show at least 20 photographs of Munir-e-Islam on the spiritual guide page', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/spiritual-guide');
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelectorAll('#photographs img').length).toBeGreaterThanOrEqual(20);
    expect(compiled.querySelector('#sayings')).toBeTruthy();
    expect(compiled.querySelectorAll('#sayings img').length).toBe(12);
    expect(compiled.querySelector('#shajra-hero')).toBeTruthy();
    expect(compiled.querySelector('#shajra-source')).toBeTruthy();
    expect(compiled.querySelectorAll('#shajra img').length).toBe(29);
  }, 20_000);
});
