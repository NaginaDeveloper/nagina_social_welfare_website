import type { DonationFund } from '../components/donations/donations';
import { ORGANIZATION } from './organization.config';

/** Local giving pages. Keep the office's H1 and H2 headings from NTM-0352. */
export interface LocationPage {
  readonly id: 'peterborough' | 'manchester';
  readonly town: string;
  readonly path: string;
  readonly centrePath: string;
  readonly h1: string;
  readonly intro: string;
  readonly centreHeading: string;
  readonly centreName: string;
  readonly addressLines: readonly string[];
  readonly centreText: string;
  readonly centreLink: string;
  readonly work: readonly { readonly label: string; readonly text: string }[];
  readonly whyText: string;
  readonly contactHeading: string;
  readonly contactText: string;
  /** Phone is only shown where the office supplied one for the centre. */
  readonly phone: boolean;
}

export const LOCAL_FUNDS = [
  { fund: 'zakat', label: 'Zakat', text: 'Give your obligatory charity to help eligible people in financial hardship.' },
  { fund: 'sadaqah', label: 'Sadaqah', text: 'Make a voluntary gift towards education and community care.' },
  { fund: 'lillah', label: 'Lillah', text: 'Choose a general donation for the madrasa, programmes and running costs.' },
  { fund: 'fitrana', label: 'Fitrana', text: 'Give Zakat al-Fitr at the end of Ramadan, before the Eid prayer.' },
] as const satisfies readonly { fund: DonationFund; label: string; text: string }[];

export const LOCATION_PAGES: Readonly<Record<string, LocationPage>> = {
  peterborough: {
    id: 'peterborough',
    town: 'Peterborough',
    path: '/locations/peterborough',
    centrePath: '/peterborough',
    h1: 'Donate to an Islamic Charity in Peterborough',
    intro: 'At Markaz Deen-e-Islam on Burmer Road, families come together for Quran classes and community meals. Give Sadaqah to support this work or Zakat to help people in need.',
    centreHeading: 'Our Peterborough Centre: Markaz Deen-e-Islam',
    centreName: 'Markaz Deen-e-Islam',
    addressLines: [ORGANIZATION.streetAddress, `${ORGANIZATION.addressLocality} ${ORGANIZATION.postalCode}`, ORGANIZATION.addressCountryName],
    centreText: 'The Markaz is our head office and home to our Peterborough madrasa. Children learn Quran and Islamic studies in three evening classes, two for under-10s and one for ages 10 and over.',
    centreLink: 'Quran classes and admissions in Peterborough',
    work: [
      { label: 'Evening madrasa', text: 'General donations help cover the cost of running classes for local children.' },
      { label: 'Community meals', text: 'Langar brings people together over a shared meal at the Markaz.' },
      { label: 'Welfare support', text: 'The charity helps individuals and families facing financial hardship.' },
    ],
    whyText: 'Learning at the Markaz continues beyond the children’s classes. Your general donations also help us run activities for adults, including the weekly Let’s Learn Salah course.',
    contactHeading: 'Contact Nagina Social Welfare UK in Peterborough',
    contactText: 'Thinking of donating clothes or other items? Please ask the Burmer Road office what is needed and whether collection is available before planning a visit.',
    phone: true,
  },
  manchester: {
    id: 'manchester',
    town: 'Manchester',
    path: '/locations/manchester',
    centrePath: '/manchester',
    h1: 'Donate to an Islamic Charity in Manchester',
    intro: 'Our Quran Academy in Partington gives children a place to learn after school. Support their education with Sadaqah or Lillah, or give Zakat to help eligible families.',
    centreHeading: 'Our Manchester Centre: Quran Academy in Partington',
    centreName: 'Quran Academy',
    addressLines: ['Partington Community Centre', 'Manchester M31 4FL', ORGANIZATION.addressCountryName],
    centreText: 'Partington Community Centre hosts our Manchester madrasa. Children of all ages attend one Quran class from 5 to 6 pm, Monday to Friday.',
    centreLink: 'Quran Academy classes and admissions in Partington',
    work: [
      { label: 'Quran Academy', text: 'Lillah helps with the day-to-day costs of running our weekday class in Partington.' },
      { label: 'Education and care', text: 'Sadaqah supports the charity’s teaching and community welfare work.' },
      { label: 'Help for families', text: 'We use Zakat for people who qualify for financial support.' },
    ],
    whyText: 'For families with children of different ages, one class in Partington means siblings can attend together after school. General donations help keep this local option available.',
    contactHeading: 'Contact Nagina Social Welfare UK in Manchester',
    contactText: 'For a question about a Manchester donation, email the charity and mention Quran Academy in Partington. For class enquiries, use the academy’s own contact details.',
    phone: false,
  },
};

export function locationPage(id: string): LocationPage | null {
  return LOCATION_PAGES[id] ?? null;
}
