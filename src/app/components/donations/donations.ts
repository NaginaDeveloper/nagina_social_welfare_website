import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ORGANIZATION, whatsappHref } from '../../config/organization.config';
import { LanguageService } from '../../i18n/language.service';
import {
  donationCampusField,
  donationReference,
} from '../../models/donation-destination';
import { campusTown, campusWhatsappHref, type Campus } from '../../models/campus';
import { CampusService } from '../../services/campus.service';
import { DonationService } from '../../services/donation.service';
import { DonationDestination } from '../donation-destination/donation-destination';
import { WhatsappIcon } from '../whatsapp-icon/whatsapp-icon';
import { RelatedPages, type RelatedPageLink } from '../related-pages/related-pages';

export type DonationFund = 'zakat' | 'sadaqah' | 'lillah' | 'fitrana';

interface BankField {
  readonly labelKey: string;
  readonly value: string;
  readonly mono?: boolean;
}

interface FundOption {
  readonly id: DonationFund;
  readonly titleKey: string;
  readonly hintKey: string;
  readonly reference: string;
}

@Component({
  selector: 'app-donations',
  imports: [FormsModule, WhatsappIcon, RouterLink, RelatedPages, DonationDestination],
  templateUrl: './donations.html',
})
export class Donations implements OnInit {
  private readonly donations = inject(DonationService);
  private readonly route = inject(ActivatedRoute);
  protected readonly campusService = inject(CampusService);
  protected readonly i18n = inject(LanguageService);
  protected readonly org = ORGANIZATION;
  protected readonly givingWhatsApp = whatsappHref(
    'Assalamu alaikum, I have a question about donating to Nagina Social Welfare.',
  );

  protected readonly related: readonly RelatedPageLink[] = [
    {
      path: '/zakat/what-is-zakat',
      label: 'What is Zakat?',
      labelUr: 'زکوٰۃ کیا ہے؟',
      hint: 'Who can receive Zakat',
      hintUr: 'زکوٰۃ کے مستحق افراد',
    },
    {
      path: '/zakat/rules',
      label: 'UK Zakat rules',
      labelUr: 'زکوٰۃ کے مسائل',
      hint: 'Nisab, assets and debts',
      hintUr: 'نصاب، اثاثے اور قرض',
    },
    {
      path: '/work',
      label: 'Our work',
      labelUr: 'ہمارا کام',
      hint: 'Education and welfare',
      hintUr: 'تعلیم اور فلاحی خدمات',
    },
    {
      path: '/impact',
      label: 'Impact',
      labelUr: 'ہمارے کام کے نتائج',
      hint: 'Programme updates',
      hintUr: 'منصوبوں کی پیش رفت',
    },
    {
      path: '/privacy',
      label: 'Privacy',
      labelUr: 'رازداری',
      hint: 'How we handle your details',
      hintUr: 'آپ کی معلومات کا استعمال',
    },
    {
      path: '/contact',
      label: 'Contact',
      labelUr: 'رابطہ',
      hint: 'Ask before you give',
      hintUr: 'عطیہ دینے سے پہلے سوال پوچھیں',
    },
  ];

  protected readonly copiedKey = signal<string | null>(null);
  protected readonly selectedPreset = signal<number | 'custom'>(25);
  protected readonly customAmount = signal('');
  protected readonly checkoutLoading = signal(false);
  protected readonly checkoutError = signal<string | null>(null);
  protected readonly fund = signal<DonationFund>('lillah');
  /** Empty until the donor picks a centre (or a `?campus=` link names one). */
  protected readonly destination = signal<string>('');
  /** Null until a published centre is chosen. */
  protected readonly destinationCampus = computed(() =>
    this.campusService.byId(this.destination()),
  );

  protected readonly presets = [5, 10, 25, 50, 100] as const;
  protected readonly minDonationGbp = 5;
  protected readonly maxDonationGbp = 25_000;

  /** General Donation first; a centre is chosen separately below. */
  protected readonly funds: readonly FundOption[] = [
    { id: 'lillah', titleKey: 'donate.lillah', hintKey: 'donate.lillahHint', reference: 'LILLAH' },
    { id: 'zakat', titleKey: 'donate.zakat', hintKey: 'donate.zakatHint', reference: 'ZAKAT' },
    {
      id: 'sadaqah',
      titleKey: 'donate.sadaqah',
      hintKey: 'donate.sadaqahHint',
      reference: 'SADAQAH',
    },
    {
      id: 'fitrana',
      titleKey: 'donate.fitranaShort',
      hintKey: 'donate.fitranaHint',
      reference: 'FITRANA',
    },
  ];

  protected readonly fields: readonly BankField[] = [
    { labelKey: 'donate.accountName', value: 'NAGINA SOCIAL WELFAR' },
    { labelKey: 'donate.bank', value: 'NatWest' },
    { labelKey: 'donate.sortCode', value: '54-21-38', mono: true },
    { labelKey: 'donate.accountNumber', value: '29135877', mono: true },
    { labelKey: 'donate.bic', value: 'NWBKGB2L', mono: true },
    { labelKey: 'donate.iban', value: 'GB09 NWBK 5421 3829 1358 77', mono: true },
  ];

  protected readonly payItUrl =
    'https://paymentrequest.natwestpayit.com/reusable-links/3fe8950a-0193-440a-b9c4-38deb3144a55';

  protected readonly payPalUrl =
    'https://www.paypal.com/qrcodes/managed/a41a6032-4bec-46fe-b9e9-91f58f35a36b';

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const fund = params.get('fund');
      if (fund === 'zakat' || fund === 'sadaqah' || fund === 'lillah' || fund === 'fitrana') {
        this.fund.set(fund);
      }
      const campus = params.get('campus')?.trim().toLowerCase();
      if (campus) {
        this.destination.set(campus);
      }
      const amountRaw = params.get('amount');
      if (!amountRaw) {
        return;
      }
      const amount = Number(amountRaw);
      if (Number.isFinite(amount) && amount > 0) {
        this.selectedPreset.set('custom');
        this.customAmount.set(amount.toFixed(2));
        this.checkoutError.set(null);
      }
    });
  }

  protected selectedFund(): FundOption {
    return this.funds.find((item) => item.id === this.fund()) ?? this.funds[0];
  }

  protected paymentReference(): string {
    return donationReference(this.selectedFund().reference, this.destinationCampus());
  }

  protected selectFund(id: DonationFund): void {
    this.fund.set(id);
  }

  protected selectDestination(id: string): void {
    this.destination.set(id);
  }

  protected selectPreset(value: number | 'custom'): void {
    this.selectedPreset.set(value);
    this.checkoutError.set(null);
  }

  protected onCustomAmountInput(value: string | number | null): void {
    this.customAmount.set(value == null ? '' : String(value));
    this.selectedPreset.set('custom');
    this.checkoutError.set(null);
  }

  protected resolvedAmount(): number | null {
    if (this.selectedPreset() === 'custom') {
      const n = Number(String(this.customAmount()).trim());
      return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
    }
    return this.selectedPreset() as number;
  }

  /** "Donate £25 by card", or the plain label while the amount is not valid yet. */
  protected cardCtaLabel(): string {
    const amount = this.resolvedAmount();
    if (amount === null || amount < this.minDonationGbp || amount > this.maxDonationGbp) {
      return this.i18n.t('donate.sumupCta');
    }
    const formatted = new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
    return this.i18n.t('donate.payAmount').replace('{amount}', formatted);
  }

  protected town(campus: Campus): string {
    return campusTown(campus);
  }

  protected campusEmail(campus: Campus): string {
    return campus.email || ORGANIZATION.email;
  }

  protected campusWhatsapp(campus: Campus): string {
    return campusWhatsappHref(
      campus,
      `Assalamu alaikum, I have a question about donating to ${campus.displayName}.`,
    );
  }

  /** One line that restates the choice above the button. */
  protected summaryLine(): string {
    const campus = this.destinationCampus();
    const fund = this.i18n.t(this.selectedFund().titleKey);
    return campus ? `${fund} · ${campus.displayName} (${campusTown(campus)})` : fund;
  }

  protected canStartCheckout(): boolean {
    const amount = this.resolvedAmount();
    return (
      this.destinationCampus() !== null &&
      amount !== null &&
      amount >= this.minDonationGbp &&
      amount <= this.maxDonationGbp
    );
  }

  protected async startCardDonation(): Promise<void> {
    if (this.checkoutLoading()) {
      return;
    }

    const amount = this.resolvedAmount();
    if (amount === null || amount < this.minDonationGbp) {
      this.checkoutError.set(
        `Minimum online donation is £${this.minDonationGbp}. Please enter £${this.minDonationGbp} or more.`,
      );
      return;
    }
    if (amount > this.maxDonationGbp) {
      this.checkoutError.set(
        `Maximum online donation is £${this.maxDonationGbp.toLocaleString('en-GB')}.`,
      );
      return;
    }

    this.checkoutLoading.set(true);
    this.checkoutError.set(null);

    try {
      const { hostedCheckoutUrl } = await this.donations.createHostedCheckout(
        amount,
        this.fund(),
        donationCampusField(this.destinationCampus()),
      );
      window.location.href = hostedCheckoutUrl;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not start payment. Please try again or use bank transfer.';
      this.checkoutError.set(message);
      this.checkoutLoading.set(false);
    }
  }

  protected async copyValue(label: string, value: string): Promise<void> {
    let text = value;
    if (label === 'donate.sortCode' || label === 'Sort code') {
      text = value.replace(/-/g, '');
    } else if (label === 'donate.iban' || label === 'IBAN') {
      text = value.replace(/\s/g, '');
    }
    try {
      await navigator.clipboard.writeText(text);
      this.copiedKey.set(label);
      window.setTimeout(() => {
        if (this.copiedKey() === label) {
          this.copiedKey.set(null);
        }
      }, 2000);
    } catch {
      // Clipboard may be blocked; leave UI unchanged.
    }
  }
}
