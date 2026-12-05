import { describe, expect, it } from 'vitest';
import { TRANSLATIONS_EN } from '../../i18n/translations';
import { TRANSLATIONS_UR } from '../../i18n/translations.ur';
import { IFTA_MUFTI_THESIS_TITLE } from '../../models/darul-ifta';
import { muftiPersonNode } from './darul-ifta-mufti-page';

const profileEntries = (table: Record<string, string>) =>
  Object.entries(table).filter(([k]) => k.startsWith('ifta.mufti.'));

describe('Mufti Sahib’s introduction page', () => {
  it('has every profile line in English and Urdu', () => {
    const en = profileEntries(TRANSLATIONS_EN).map(([k]) => k).sort();
    const ur = profileEntries(TRANSLATIONS_UR).map(([k]) => k).sort();
    expect(ur).toEqual(en);
    for (const step of ['hifz', 'school', 'dars', 'ifta', 'mphil', 'phd']) {
      for (const part of ['title', 'place', 'text']) {
        expect(TRANSLATIONS_UR[`ifta.mufti.journey.${step}.${part}`], `${step}.${part}`).toBeTruthy();
      }
    }
  });

  it('names his studies as in his profile', () => {
    const journey = profileEntries(TRANSLATIONS_EN)
      .filter(([k]) => k.startsWith('ifta.mufti.journey.'))
      .map(([, v]) => v)
      .join(' ');
    for (const place of ['Jamia Masjid Firdaus', 'Jamia Nizamia Rizvia', 'Jamia Naeemia', 'University of Management and Technology', 'Imperial College of Business Studies']) {
      expect(journey).toContain(place);
    }
    expect(IFTA_MUFTI_THESIS_TITLE).toContain('سلسلہ نقشبندیہ');
    // Saeed confirmed (5 Dec 2026): the PhD is from Imperial, not "Superior", and it is completed.
    expect(journey).not.toMatch(/Superior/);
    expect(TRANSLATIONS_UR['ifta.mufti.journey.phd.place']).toContain('امپیریل');
    expect(TRANSLATIONS_EN['ifta.mufti.journey.phd.text']).toMatch(/completed/);
  });

  it('keeps his date of birth and registration number off the site', () => {
    const all = [...profileEntries(TRANSLATIONS_EN), ...profileEntries(TRANSLATIONS_UR)].map(([, v]) => v).join(' ');
    expect(all).not.toMatch(/1981|S240161S|Reg\.? ?No/i);
    const node = muftiPersonNode(false);
    expect(node).not.toHaveProperty('birthDate');
    expect(JSON.stringify(node)).not.toMatch(/1981|S240161S/);
  });

  it('describes him to search engines with his alternate spelling and studies', () => {
    const node = muftiPersonNode(true);
    expect(node['@type']).toBe('Person');
    expect(node['alternateName']).toContain('Mufti Dr Khalil Ahmad Yousufi');
    expect(node['url']).toBe('https://www.naginasocialwelfare.co.uk/ur/darul-ifta/mufti-khalil-ahmad-yousafi/');
    expect((node['alumniOf'] as unknown[]).length).toBe(4);
  });
});
