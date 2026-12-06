import { describe, expect, it } from 'vitest';
import { TRANSLATIONS_EN } from '../i18n/translations';
import { TRANSLATIONS_UR } from '../i18n/translations.ur';
import { imageTitle } from '../config/image-seo.config';
import { IFTA_CATEGORY_ICONS } from '../components/darul-ifta/ifta-topics';
import { IFTA_VERSE_ARABIC } from '../components/darul-ifta/ifta-verse';
import {
  IFTA_CATEGORIES,
  IFTA_MUFTI_NAME_EN,
  IFTA_MUFTI_NAME_UR,
  IFTA_MUFTI_PORTRAIT,
  fatwaHeading,
  fatwaMatches,
  formatIftaDate,
  iftaAnsweredByName,
  iftaCategoryKey,
  iftaParagraphs,
  iftaStepIndex,
  isValidIftaEmail,
  isValidIftaWhatsapp,
  looksLikeIftaReference,
  normaliseIftaReference,
  IFTA_LIST_PAGE_SIZE,
  iftaPageNumbers,
} from './darul-ifta';

describe('Darul Ifta model', () => {
  it('uses the categories from the API contract, each with an English and Urdu label', () => {
    expect([...IFTA_CATEGORIES]).toEqual([
      'aqeedah', 'taharah', 'salah', 'sawm', 'zakat', 'hajj', 'nikah', 'business', 'food', 'other',
    ]);
    expect(TRANSLATIONS_EN[iftaCategoryKey('nikah')]).toBe('Marriage & family');
    expect(TRANSLATIONS_UR[iftaCategoryKey('food')]).toBe('حلال و حرام (خوراک)');
    expect(iftaCategoryKey('unknown')).toBe('ifta.category.other');
  });

  it('has every Darul Ifta string in both English and Urdu', () => {
    const iftaKeys = (table: Record<string, string>) =>
      Object.keys(table).filter((k) => k.startsWith('ifta.') || k.startsWith('nav.darulIfta')).sort();
    expect(iftaKeys(TRANSLATIONS_UR)).toEqual(iftaKeys(TRANSLATIONS_EN));
    for (const key of iftaKeys(TRANSLATIONS_UR)) {
      expect(TRANSLATIONS_UR[key].trim(), key).not.toBe('');
    }
  });

  it('never promises an answer within 24 hours', () => {
    for (const [key, text] of Object.entries(TRANSLATIONS_EN)) {
      if (!key.startsWith('ifta.') || !text.includes('24 hours')) continue;
      expect(text.toLowerCase(), key).toContain('at least 24 hours');
    }
  });

  it('always speaks of Mufti Sahib respectfully', () => {
    const iftaEntries = (table: Record<string, string>) =>
      Object.entries(table).filter(([k]) => k.startsWith('ifta.') || k.startsWith('nav.darulIfta'));
    for (const [key, text] of iftaEntries(TRANSLATIONS_EN)) {
      expect(text, key).not.toMatch(/\bthe mufti\b/i);
      // "Mufti" is always "Mufti Sahib" or his full name; "a mufti" only describes what the assistant is not.
      for (const m of text.matchAll(/\bMufti\b(?! Sahib| Dr Khalil)/g)) {
        expect(text.slice(Math.max(0, (m.index ?? 0) - 6), (m.index ?? 0) + 5), key).toMatch(/not a mufti/i);
      }
    }
    for (const [key, text] of iftaEntries(TRANSLATIONS_UR)) {
      for (const m of text.matchAll(/مفتی(?! صاحب| ڈاکٹر)/g)) {
        expect(text.slice(m.index ?? 0, (m.index ?? 0) + 9), key).toBe('مفتی نہیں');
      }
    }
  });

  it('gives every topic its own icon on the redesigned pages', () => {
    for (const id of IFTA_CATEGORIES) expect(IFTA_CATEGORY_ICONS[id], id).toBeTruthy();
    expect(new Set(Object.values(IFTA_CATEGORY_ICONS)).size).toBe(IFTA_CATEGORIES.length);
  });

  it('quotes Surah An-Nahl 16:43 with the Kanzul Iman translation in both languages', () => {
    expect(IFTA_VERSE_ARABIC).toContain('أَهْلَ ٱلذِّكْرِ');
    expect(TRANSLATIONS_EN['ifta.verse.text']).toBe('So O people, ask the people of knowledge if you do not know.');
    expect(TRANSLATIONS_UR['ifta.verse.text']).toContain('علم والوں سے پوچھو');
    for (const key of ['ifta.verse.ref', 'ifta.tagline', 'ifta.mufti.sonOf', 'ifta.mufti.fatherAlt']) {
      expect(TRANSLATIONS_EN[key], key).toBeTruthy();
      expect(TRANSLATIONS_UR[key], key).toBeTruthy();
    }
  });

  it('describes Mufti Sahib\'s portrait with his full respectful name, with a hover title', () => {
    expect(TRANSLATIONS_EN['ifta.mufti.portraitAlt']).toContain(IFTA_MUFTI_NAME_EN);
    expect(TRANSLATIONS_UR['ifta.mufti.portraitAlt']).toContain(IFTA_MUFTI_NAME_UR);
    expect(TRANSLATIONS_EN['ifta.mufti.portraitAlt'].length).toBeLessThanOrEqual(125);
    expect(imageTitle(IFTA_MUFTI_PORTRAIT)).toBe(IFTA_MUFTI_NAME_EN);
    expect(IFTA_MUFTI_PORTRAIT.split('/').pop()).toBe('mufti-khalil-ahmad-yousafi-portrait.webp');
  });

  it('shows Mufti Sahib\'s full respectful name as "answered by", in the page language', () => {
    expect(iftaAnsweredByName(null)).toBe(IFTA_MUFTI_NAME_EN);
    expect(iftaAnsweredByName('Mufti Dr Khalil Ahmad Yousafi', 'ur')).toBe(IFTA_MUFTI_NAME_UR);
    expect(iftaAnsweredByName('Hazrat Mufti Dr Khalil Ahmad Yousafi Sahib')).toBe(IFTA_MUFTI_NAME_EN);
    expect(iftaAnsweredByName('Mufti Abdul Rahman Sahib', 'ur')).toBe('Mufti Abdul Rahman Sahib');
    expect(IFTA_MUFTI_NAME_EN).toBe(TRANSLATIONS_EN['ifta.mufti.fullName']);
    expect(IFTA_MUFTI_NAME_UR).toBe(TRANSLATIONS_UR['ifta.mufti.fullName']);
  });

  it('normalises and recognises references', () => {
    expect(normaliseIftaReference(' nsw-ifta-0001 ')).toBe('NSW-IFTA-0001');
    expect(looksLikeIftaReference('nsw-ifta-0042')).toBe(true);
    expect(looksLikeIftaReference('NSW-APP-0001')).toBe(false);
    expect(looksLikeIftaReference('')).toBe(false);
  });

  it('checks email and WhatsApp numbers', () => {
    expect(isValidIftaEmail('name@example.com')).toBe(true);
    expect(isValidIftaEmail('name@example')).toBe(false);
    expect(isValidIftaWhatsapp('07123 456789')).toBe(true);
    expect(isValidIftaWhatsapp('+92 300 1234567')).toBe(true);
    expect(isValidIftaWhatsapp('0044 (0)7123-456789')).toBe(true);
    expect(isValidIftaWhatsapp('12345')).toBe(false);
    expect(isValidIftaWhatsapp('07123+456789')).toBe(false);
    expect(isValidIftaWhatsapp('call me')).toBe(false);
  });

  it('splits text into paragraphs', () => {
    expect(iftaParagraphs('First line\r\n\r\nSecond\nThird  ')).toEqual(['First line', 'Second', 'Third']);
    expect(iftaParagraphs(null)).toEqual([]);
  });

  it('uses the office title, else a short start of the question', () => {
    expect(fatwaHeading({ title: ' Wudu with nail polish ', question: 'x' })).toBe('Wudu with nail polish');
    const long = 'Is it permissible to combine prayers while travelling for work within the United Kingdom when the journey is long and tiring';
    const heading = fatwaHeading({ title: '', question: long }, 60);
    expect(heading.endsWith('…')).toBe(true);
    expect(heading.length).toBeLessThanOrEqual(61);
  });

  it('searches the title and question, every word', () => {
    const fatwa = { title: 'Zakat on gold', question: 'How much zakat is due on jewellery?' };
    expect(fatwaMatches(fatwa, '')).toBe(true);
    expect(fatwaMatches(fatwa, 'ZAKAT jewellery')).toBe(true);
    expect(fatwaMatches(fatwa, 'zakat silver')).toBe(false);
  });

  it('orders the status steps and formats dates', () => {
    expect(iftaStepIndex('received')).toBe(0);
    expect(iftaStepIndex('with_mufti')).toBe(1);
    expect(iftaStepIndex('answered')).toBe(2);
    expect(iftaStepIndex('closed')).toBe(-1);
    expect(formatIftaDate('2026-12-04T10:00:00Z')).toBe('4 December 2026');
    expect(formatIftaDate('not a date')).toBe('');
    expect(formatIftaDate(null)).toBe('');
  });

  it('pages the published answers with first, last and nearby page buttons', () => {
    expect(IFTA_LIST_PAGE_SIZE).toBe(12);
    expect(iftaPageNumbers(1, 1)).toEqual([1]);
    expect(iftaPageNumbers(1, 3)).toEqual([1, 2, 3]);
    expect(iftaPageNumbers(1, 20)).toEqual([1, 2, 3, null, 20]);
    expect(iftaPageNumbers(5, 20)).toEqual([1, 2, 3, 4, 5, 6, 7, null, 20]);
    expect(iftaPageNumbers(10, 20)).toEqual([1, null, 8, 9, 10, 11, 12, null, 20]);
    expect(iftaPageNumbers(20, 20)).toEqual([1, null, 18, 19, 20]);
  });
});
