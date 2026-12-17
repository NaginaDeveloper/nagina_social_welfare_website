import { Component, OnInit, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs/operators';
import { Assistant } from './components/assistant/assistant';
import { FloatingWhatsapp } from './components/floating-whatsapp/floating-whatsapp';
import { DonateInvite } from './components/donate-invite/donate-invite';
import { Footer } from './components/footer/footer';
import { Header } from './components/header/header';
import { withoutUrduPrefix } from './i18n/urdu-routes';
import { SeoService } from './seo/seo.service';

@Component({
  selector: 'app-root',
  imports: [Header, RouterOutlet, DonateInvite, Footer, Assistant, FloatingWhatsapp],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private readonly seo = inject(SeoService);
  private readonly router = inject(Router);

  /** Soft site-wide invite — skipped on donate flow and privacy. */
  protected readonly showDonateInvite = signal(true);
  protected readonly localDonation = signal<{ campus: string } | null>(null);
  protected readonly showFloatingAssistant = signal(true);
  protected readonly showFloatingWhatsapp = signal(true);

  ngOnInit(): void {
    this.seo.start();
    this.syncDonateInvite(this.router.url);
    this.syncAssistantVisibility(this.router.url);

    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.syncDonateInvite(e.urlAfterRedirects);
        this.syncAssistantVisibility(e.urlAfterRedirects);
        this.scrollToFragment(e.urlAfterRedirects);
      });
  }

  /** Lazy pages are not in the DOM when Angular's built-in anchor scroll runs. */
  private scrollToFragment(url: string): void {
    const hash = url.split('#')[1]?.split('?')[0];
    if (!hash) {
      return;
    }
    const id = decodeURIComponent(hash);
    let tries = 0;
    const tick = (): void => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ block: 'start' });
        return;
      }
      if (tries++ < 40) {
        window.setTimeout(tick, 50);
      }
    };
    window.setTimeout(tick, 50);
  }

  private syncDonateInvite(url: string): void {
    const path = withoutUrduPrefix(url).split('?')[0].split('#')[0] || '/';
    // Only the local giving routes set locationId. Clear it on navigation away.
    const campus = this.router.routerState.snapshot.root.firstChild?.data['locationId'];
    this.localDonation.set(campus ? { campus } : null);
    const hide =
      path === '/donate' ||
      path === '/assistant' ||
      path.startsWith('/donate/') ||
      // These pages already invite donations with the local centre selected.
      !!campus ||
      path === '/privacy' ||
      path === '/safeguarding' ||
      path === '/apply' ||
      path.startsWith('/apply/') ||
      path === '/membership' ||
      path.startsWith('/membership/') ||
      path.startsWith('/darul-ifta/ask') ||
      path.startsWith('/darul-ifta/track');
    this.showDonateInvite.set(!hide);
  }

  private syncAssistantVisibility(url: string): void {
    const path = withoutUrduPrefix(url).split('?')[0].split('#')[0] || '/';
    // The AI assistant is not a mufti: keep it off the Darul Ifta pages, where Mufti Sahib answers.
    const ifta = path === '/darul-ifta' || path.startsWith('/darul-ifta/');
    this.showFloatingAssistant.set(path !== '/assistant' && !ifta);
    // The contact page is already full of WhatsApp buttons.
    this.showFloatingWhatsapp.set(path !== '/contact');
  }
}
