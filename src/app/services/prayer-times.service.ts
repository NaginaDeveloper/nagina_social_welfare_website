import {
  DOCUMENT,
  Injectable,
  OnDestroy,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { londonDateString } from '../config/upcoming-events.config';
import type {
  AlAdhanDayData,
  AlAdhanTimingsResponse,
  DayTimings,
  PrayerName,
  PrayerSlot,
} from '../models/prayer-time';
import { PrayerPlaceService, type PrayerPlace } from './prayer-place.service';

export const PRAYER_TIMEZONE = 'Europe/London';

/** Muslim World League + Hanafi Asr. */
const METHOD = 3;
const SCHOOL = 1;

const PRAYER_ORDER: readonly PrayerName[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

@Injectable({ providedIn: 'root' })
export class PrayerTimesService implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly place = inject(PrayerPlaceService);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly document = inject(DOCUMENT);
  private readonly todaySignal = signal<DayTimings | null>(null);
  private loadedFor: string | null = null;
  private inflight: { date: string; promise: Promise<void> } | null = null;
  private requestId = 0;
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);
  private readonly nowSignal = signal(Date.now());
  private readonly loadedSignal = signal(false);

  private clockId: ReturnType<typeof setTimeout> | null = null;

  readonly today = this.todaySignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();
  readonly loaded = this.loadedSignal.asReadonly();

  /** Madrasa towns visitors can pick, and the one the times are for. */
  readonly placeOptions = this.place.options;
  readonly placeCampusId = computed(() => this.place.campus()?.id ?? null);
  readonly placeTown = this.place.town;

  /** Five salah slots for today with Begins / Ends. */
  readonly slots = computed(() => this.todaySignal()?.slots ?? []);

  readonly sunrise = computed(() => this.todaySignal()?.sunrise ?? '');

  private readonly londonDate = computed(() => londonDateString(new Date(this.nowSignal())));
  readonly londonMonth = computed(() => this.londonDate().slice(0, 7));
  // Static HTML can publish a dated calendar, but must never mark the build day as today.
  readonly todayKey = computed(() => (this.browser ? this.londonDate() : null));

  async fetchMonth(monthKey: string) {
    const place = await this.place.resolve();
    const [year, month] = monthKey.split('-');
    const url = this.timingsUrl(`calendar/${year}/${month}`, place);
    const response = await firstValueFrom(
      this.http.get<{ data: AlAdhanDayData[] }>(url, { timeout: 10000 }),
    );
    const daysInMonth = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
    if (response.data.length !== daysInMonth) throw new Error('Incomplete prayer calendar.');
    return response.data.map(({ timings, date }, index) => {
      const iso = `${monthKey}-${String(index + 1).padStart(2, '0')}`;
      if (date.gregorian.date !== apiDate(iso)) throw new Error('Unexpected prayer calendar date.');
      return {
        date: iso,
        timestamp: Date.parse(iso),
        day: index + 1,
        times: [
          timings.Fajr,
          timings.Sunrise,
          timings.Dhuhr,
          timings.Asr,
          timings.Maghrib,
          timings.Isha,
        ].map(stripTimezoneSuffix),
      };
    });
  }

  /** Prayer whose window contains "now" (begins inclusive, ends exclusive). */
  readonly currentPrayer = computed<PrayerName | null>(() => {
    const day = this.todaySignal();
    if (!day) return null;
    const minutes = this.londonMinutes(this.nowSignal());
    // After midnight the preceding Isha ends at today's Fajr, not tomorrow's.
    if (minutes < parseHm(day.begins.Fajr)) return 'Isha';
    for (const slot of day.slots) {
      const start = parseHm(slot.begins);
      if (minutes >= start && (slot.name === 'Isha' || minutes < parseHm(slot.ends)))
        return slot.name;
    }
    return null;
  });

  /** Next prayer whose begins is still ahead today, else tomorrow's Fajr. */
  readonly nextPrayer = computed<{ name: PrayerName; begins: string; isTomorrow: boolean } | null>(
    () => {
      const day = this.todaySignal();
      if (!day) return null;
      const minutes = this.londonMinutes(this.nowSignal());
      for (const name of PRAYER_ORDER) {
        const begins = day.begins[name];
        if (parseHm(begins) > minutes) {
          return { name, begins, isTomorrow: false };
        }
      }
      return { name: 'Fajr', begins: day.nextFajr, isTomorrow: true };
    },
  );

  /** Human countdown to the next prayer begins (e.g. "1h 12m"). */
  readonly countdown = computed(() => {
    const next = this.nextPrayer();
    const day = this.todaySignal();
    if (!next || !day) return '';
    const nowMin = this.londonMinutes(this.nowSignal());
    let target = parseHm(next.begins);
    if (next.isTomorrow || target <= nowMin) {
      target += 24 * 60;
    }
    const diff = Math.max(0, target - nowMin);
    return formatDuration(diff);
  });

  /** Current prayer slot, if one is in progress. */
  readonly currentSlot = computed(() => {
    const name = this.currentPrayer();
    const day = this.todaySignal();
    if (!name || !day) return null;
    const slot = day.slots.find((s) => s.name === name);
    if (slot?.name === 'Isha' && this.nextPrayer()?.isTomorrow === false) {
      return { ...slot, ends: day.begins.Fajr };
    }
    return slot ?? null;
  });

  /** Countdown until the current prayer window ends (empty if none). */
  readonly endsCountdown = computed(() => {
    const slot = this.currentSlot();
    if (!slot) return '';
    const nowMin = this.londonMinutes(this.nowSignal());
    let end = parseHm(slot.ends);
    if (end <= nowMin) end += 24 * 60;
    return formatDuration(Math.max(0, end - nowMin));
  });

  /**
   * Compact header status: current namaz + time left, or next namaz if between.
   */
  readonly headerStatus = computed(() => {
    const current = this.currentSlot();
    if (current) {
      return {
        kind: 'current' as const,
        name: current.name,
        ends: current.ends,
        remaining: this.endsCountdown(),
      };
    }
    const next = this.nextPrayer();
    if (!next) return null;
    return {
      kind: 'next' as const,
      name: next.name,
      begins: next.begins,
      remaining: this.countdown(),
      isTomorrow: next.isTomorrow,
    };
  });

  load(): Promise<void> {
    if (!this.browser) return Promise.resolve();
    if (this.clockId === null) {
      this.document.addEventListener('visibilitychange', this.onVisibilityChange);
      this.scheduleTick();
    }
    this.nowSignal.set(Date.now());
    const today = this.londonDate();
    if (this.inflight?.date === today) return this.inflight.promise;
    if (this.loadedFor === `${this.placeCampusId()}/${today}`) return Promise.resolve();
    const promise = this.fetchToday(today, ++this.requestId);
    this.inflight = { date: today, promise };
    return promise;
  }

  /** Switch to another madrasa's town and reload today's times. */
  async selectPlace(campusId: string): Promise<void> {
    if (campusId === this.placeCampusId()) return;
    this.place.select(campusId);
    this.inflight = null;
    await this.load();
  }

  private async fetchToday(today: string, requestId: number): Promise<void> {
    this.loadedFor = null;
    this.todaySignal.set(null);
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    try {
      const place = await this.place.resolve();
      if (requestId !== this.requestId) return;
      // Advance the London calendar day even on 23- and 25-hour clock-change days.
      const tomorrow = new Date(`${today}T00:00:00Z`);
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      const [todayRes, tomorrowRes] = await Promise.all([
        this.fetchDay(today, place),
        this.fetchDay(tomorrow.toISOString().slice(0, 10), place),
      ]);

      if (requestId !== this.requestId) return;
      const nextFajr = stripTimezoneSuffix(tomorrowRes.data.timings.Fajr);
      this.todaySignal.set(this.normalize(todayRes, nextFajr));
      this.loadedFor = `${place.campusId}/${today}`;
    } catch (err) {
      if (requestId !== this.requestId) return;
      this.errorSignal.set('Unable to load prayer times right now.');
      console.error(err);
    } finally {
      if (requestId === this.requestId) {
        this.inflight = null;
        this.loadingSignal.set(false);
        this.loadedSignal.set(true);
      }
    }
  }

  // The header also uses this clock after the prayer page is closed.
  ngOnDestroy(): void {
    if (this.clockId !== null) clearTimeout(this.clockId);
    this.document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  private readonly onVisibilityChange = () => {
    if (!this.document.hidden) this.tick();
  };

  private scheduleTick(): void {
    this.clockId = setTimeout(
      () => {
        this.tick();
        this.scheduleTick();
      },
      60000 - (Date.now() % 60000),
    );
  }

  private tick(): void {
    const previous = this.londonDate();
    this.nowSignal.set(Date.now());
    if (previous !== this.londonDate()) void this.load();
  }

  private async fetchDay(iso: string, place: PrayerPlace) {
    const date = apiDate(iso);
    const url = this.timingsUrl(`timings/${date}`, place);
    const response = await firstValueFrom(
      this.http.get<AlAdhanTimingsResponse>(url, { timeout: 10000 }),
    );
    if (response.data.date.gregorian.date !== date) throw new Error('Unexpected prayer date.');
    return response;
  }

  private timingsUrl(path: string, place: PrayerPlace): string {
    return (
      `https://api.aladhan.com/v1/${path}` +
      `?latitude=${place.latitude}` +
      `&longitude=${place.longitude}` +
      `&method=${METHOD}` +
      `&school=${SCHOOL}` +
      `&timezonestring=${encodeURIComponent(PRAYER_TIMEZONE)}`
    );
  }

  private normalize(res: AlAdhanTimingsResponse, nextFajr: string): DayTimings {
    const t = res.data.timings;
    const fajr = stripTimezoneSuffix(t.Fajr);
    const sunrise = stripTimezoneSuffix(t.Sunrise);
    const dhuhr = stripTimezoneSuffix(t.Dhuhr);
    const asr = stripTimezoneSuffix(t.Asr);
    const maghrib = stripTimezoneSuffix(t.Maghrib);
    const isha = stripTimezoneSuffix(t.Isha);

    const begins = {
      Fajr: fajr,
      Sunrise: sunrise,
      Dhuhr: dhuhr,
      Asr: asr,
      Maghrib: maghrib,
      Isha: isha,
    } as const;

    const slots: PrayerSlot[] = [
      { name: 'Fajr', begins: fajr, ends: sunrise },
      { name: 'Dhuhr', begins: dhuhr, ends: asr },
      { name: 'Asr', begins: asr, ends: maghrib },
      { name: 'Maghrib', begins: maghrib, ends: isha },
      { name: 'Isha', begins: isha, ends: nextFajr },
    ];

    const g = res.data.date.gregorian;
    const h = res.data.date.hijri;

    return {
      date: {
        gregorian: `${g.weekday.en}, ${Number(g.day)} ${g.month.en} ${g.year}`,
        hijri: `${Number(h.day)} ${h.month.en} ${h.year} AH`,
        weekday: g.weekday.en,
      },
      sunrise,
      slots,
      begins,
      nextFajr,
    };
  }

  /** Minutes since local midnight in Europe/London. */
  private londonMinutes(epochMs: number): number {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: PRAYER_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(epochMs));
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    return hour * 60 + minute;
  }
}

function apiDate(iso: string): string {
  return iso.split('-').reverse().join('-');
}

/** Strip " (BST)" / " (GMT)" suffixes from AlAdhan time strings. */
export function stripTimezoneSuffix(value: string): string {
  return value.replace(/\s*\([^)]*\)\s*$/, '').trim();
}

/** Parse "HH:mm" into minutes since midnight. */
export function parseHm(value: string): number {
  const [h, m] = stripTimezoneSuffix(value).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}
