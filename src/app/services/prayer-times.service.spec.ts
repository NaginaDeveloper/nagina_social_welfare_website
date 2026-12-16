import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrayerPlaceService } from './prayer-place.service';
import {
  PrayerTimesService,
  formatDuration,
  parseHm,
  stripTimezoneSuffix,
} from './prayer-times.service';

describe('prayer time helpers', () => {
  it('strips timezone suffixes from AlAdhan times', () => {
    expect(stripTimezoneSuffix('03:48 (BST)')).toBe('03:48');
    expect(stripTimezoneSuffix('22:55 (GMT)')).toBe('22:55');
    expect(stripTimezoneSuffix('13:07')).toBe('13:07');
  });

  it('parses HH:mm into minutes', () => {
    expect(parseHm('00:00')).toBe(0);
    expect(parseHm('13:07')).toBe(13 * 60 + 7);
    expect(parseHm('23:13 (BST)')).toBe(23 * 60 + 13);
  });

  it('formats countdown durations', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(60)).toBe('1h');
    expect(formatDuration(72)).toBe('1h 12m');
  });
});

describe('London prayer calendar', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T23:59:59Z'));
    const campus = signal({ id: 'peterborough' });
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: PrayerPlaceService,
          useValue: {
            campus,
            select: (id: string) => campus.set({ id }),
            resolve: async () => ({
              campusId: campus().id,
              latitude: campus().id === 'peterborough' ? 52 : 53,
              longitude: -1,
            }),
          },
        },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  function start() {
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(PrayerTimesService);
  }

  function day(date: string, fajr = '05:44 (GMT)') {
    const [day, month, year] = date.split('-');
    return {
      timings: {
        Fajr: fajr,
        Sunrise: '07:58',
        Dhuhr: '12:00',
        Asr: '13:51',
        Maghrib: '15:52',
        Isha: '18:04',
      },
      date: {
        gregorian: { date, day, month: { en: month }, year, weekday: { en: 'Day' } },
        hijri: { day: '1', month: { en: 'Muharram' }, year: '1448' },
      },
    };
  }

  function request(date: string, latitude = 52) {
    return http.expectOne((req) => req.url.includes(`/timings/${date}?latitude=${latitude}&`));
  }

  it('never freezes a live date, prayer or countdown into the static page', async () => {
    TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
    const service = start();
    await service.load();
    expect(service.todayKey()).toBeNull();
    expect(service.headerStatus()).toBeNull();
    expect(service.londonMonth()).toBe('2026-12');
  });

  it('replaces yesterday at London midnight and moves the calendar into the new year', async () => {
    const service = start();
    const loading = service.load();
    await Promise.resolve();
    request('31-12-2026').flush({ data: day('31-12-2026') });
    request('01-01-2027').flush({ data: day('01-01-2027') });
    await loading;
    expect(service.todayKey()).toBe('2026-12-31');
    await service.load(); // Same date and centre use the cached times.
    await vi.advanceTimersByTimeAsync(1000);
    expect(service.today()).toBeNull();
    expect(service.todayKey()).toBe('2027-01-01');
    expect(service.londonMonth()).toBe('2027-01');
    request('01-01-2027').flush({ data: day('01-01-2027', '05:48') });
    request('02-01-2027').flush({ data: day('02-01-2027', '05:49') });
    await service.load();
    expect(service.today()?.begins.Fajr).toBe('05:48');
    expect(service.today()?.nextFajr).toBe('05:49');
    expect(service.headerStatus()).toMatchObject({
      name: 'Isha',
      ends: '05:48',
      remaining: '5h 48m',
    });
  });

  it.each([
    ['2026-03-28T23:30:00Z', '28-03-2026', '29-03-2026'],
    ['2026-10-24T23:30:00Z', '25-10-2026', '26-10-2026'],
  ])('uses consecutive UK dates across the clock change at %s', async (now, today, tomorrow) => {
    vi.setSystemTime(new Date(now));
    const service = start();
    const loading = service.load();
    await Promise.resolve();
    request(today).flush({ data: day(today) });
    request(tomorrow).flush({ data: day(tomorrow) });
    await loading;
    expect(service.todayKey()).toBe(today.split('-').reverse().join('-'));
  });

  it('ignores a late response from the previous centre', async () => {
    const service = start();
    const first = service.load();
    await Promise.resolve();
    const second = service.selectPlace('manchester');
    await Promise.resolve();
    request('31-12-2026', 53).flush({ data: day('31-12-2026', '05:59') });
    request('01-01-2027', 53).flush({ data: day('01-01-2027') });
    await second;
    request('31-12-2026').flush({ data: day('31-12-2026') });
    request('01-01-2027').flush({ data: day('01-01-2027') });
    await first;
    expect(service.today()?.begins.Fajr).toBe('05:59');
  });

  it('refreshes a suspended tab when it wakes on another UK day', async () => {
    const service = start();
    const first = service.load();
    await Promise.resolve();
    request('31-12-2026').flush({ data: day('31-12-2026') });
    request('01-01-2027').flush({ data: day('01-01-2027') });
    await first;
    vi.setSystemTime(new Date('2027-06-30T23:01:00Z'));
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    expect(service.todayKey()).toBe('2027-07-01');
    request('01-07-2027').flush({ data: day('01-07-2027') });
    request('02-07-2027').flush({ data: day('02-07-2027') });
    await service.load();
    expect(service.londonMonth()).toBe('2027-07');
  });

  it('includes leap day and rejects calendars for the wrong month', async () => {
    const service = start();
    const february = Array.from({ length: 29 }, (_, i) =>
      day(`${String(i + 1).padStart(2, '0')}-02-2028`),
    );
    const result = service.fetchMonth('2028-02');
    await Promise.resolve();
    const calendar = http.expectOne((req) => req.url.includes('/calendar/2028/02?'));
    expect(calendar.request.url).toContain('method=3&school=1&timezonestring=Europe%2FLondon');
    calendar.flush({ data: february });
    expect((await result).at(-1)).toMatchObject({
      date: '2028-02-29',
      times: ['05:44', '07:58', '12:00', '13:51', '15:52', '18:04'],
    });
    const invalid = service.fetchMonth('2028-02');
    await Promise.resolve();
    http
      .expectOne((req) => req.url.includes('/calendar/'))
      .flush({ data: [day('01-03-2028'), ...february.slice(1)] });
    await expect(invalid).rejects.toThrow('Unexpected prayer calendar date');
  });
});
