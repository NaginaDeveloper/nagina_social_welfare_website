/**
 * Darul Ifta (online fatwa questions). Field names, statuses and categories follow the
 * Admin API contract (submitIftaQuestion, getIftaStatus, iftaPublic).
 */

/** Category ids, in the order the form and the filter chips show them. Labels: `ifta.category.<id>`. */
export const IFTA_CATEGORIES = [
  'aqeedah',
  'taharah',
  'salah',
  'sawm',
  'zakat',
  'hajj',
  'nikah',
  'business',
  'food',
  'other',
] as const;

export type IftaCategory = (typeof IFTA_CATEGORIES)[number];

/** Language the asker wants the answer in. */
export type IftaLanguage = 'ur' | 'en';

export type IftaStatus = 'received' | 'with_mufti' | 'answered' | 'closed';

/** Mufti Sahib's profile page. */
export const IFTA_MUFTI_PATH = '/darul-ifta/mufti-khalil-ahmad-yousafi';
export const IFTA_MUFTI_NAME_EN = 'Hazrat Mufti Dr Khalil Ahmad Yousafi Sahib';
export const IFTA_MUFTI_NAME_UR = 'حضرت مفتی ڈاکٹر خلیل احمد یوسفی صاحب مدظلہ العالی';
/** Mufti Sahib's portrait on his profile page, cropped from /gallery/mashayikh-at-a-gathering.jpg (he is on the left). */
export const IFTA_MUFTI_PORTRAIT = '/brand/mufti-khalil-ahmad-yousafi-portrait.webp';
/** The same photo, upright (3:4), for the gold arch frame in the Darul Ifta heroes. */
export const IFTA_MUFTI_PORTRAIT_TALL = '/brand/mufti-khalil-ahmad-yousafi-portrait-tall.webp';
/** Title of Mufti Sahib's PhD thesis (Islamic Studies), as written on its title page. */
export const IFTA_MUFTI_THESIS_TITLE = 'سلسلہ نقشبندیہ میں تعمیرِ شخصیت کے اسالیب کا تحقیقی جائزہ';

/**
 * "Answered by" name: Mufti Sahib's full respectful name in the page language,
 * unless the office recorded someone else.
 */
/** True when the answer was written by Hazrat Mufti Dr Khalil Ahmad Yousafi Sahib (his portrait may be shown). */
export function iftaAnsweredByMufti(answeredBy: string | null | undefined): boolean {
  return iftaAnsweredByName(answeredBy, 'en') === IFTA_MUFTI_NAME_EN;
}

export function iftaAnsweredByName(answeredBy: string | null | undefined, lang: 'en' | 'ur' = 'en'): string {
  const name = (answeredBy ?? '').trim();
  if (!name || /khalil\s+ahmad\s+yous[au]fi/i.test(name)) {
    return lang === 'ur' ? IFTA_MUFTI_NAME_UR : IFTA_MUFTI_NAME_EN;
  }
  return name;
}

export const IFTA_QUESTION_MIN = 30;
export const IFTA_QUESTION_MAX = 3000;
export const IFTA_NAME_MIN = 2;
export const IFTA_NAME_MAX = 80;
export const IFTA_CITY_MAX = 60;

export interface IftaSubmitPayload {
  readonly name: string;
  readonly email: string;
  readonly whatsapp: string;
  readonly city: string;
  readonly language: IftaLanguage;
  readonly category: IftaCategory;
  readonly question: string;
  readonly publishConsent: boolean;
  readonly privacyConsent: boolean;
  /** Honeypot: always empty from a real visitor. */
  readonly website: string;
}

export interface IftaSubmitResponse {
  readonly ok: boolean;
  readonly reference: string;
}

/** What the asker sees on the track page. */
export interface IftaQuestionStatus {
  readonly reference: string;
  readonly status: IftaStatus;
  readonly category: IftaCategory | string;
  readonly language: IftaLanguage | string;
  readonly question: string;
  readonly submittedAt: string;
  readonly answeredAt: string | null;
  readonly answer: string | null;
  readonly answeredBy: string | null;
  readonly closedNote: string | null;
  readonly published: boolean;
  readonly publicUrl: string | null;
}

export interface IftaStatusResponse {
  readonly ok: boolean;
  readonly question: IftaQuestionStatus;
}

/** A published question and answer, without any name or contact details. */
export interface PublicFatwa {
  readonly reference: string;
  readonly category: IftaCategory | string;
  readonly language: IftaLanguage | string;
  readonly title: string;
  readonly question: string;
  readonly answer: string;
  readonly answeredBy: string;
  readonly answeredAt: string;
  readonly publishedAt: string;
}

export interface PublicFatwaListResponse {
  readonly ok: boolean;
  readonly fatwas: readonly PublicFatwa[];
}

export interface PublicFatwaResponse {
  readonly ok: boolean;
  readonly fatwa: PublicFatwa;
}

export function isIftaCategory(value: unknown): value is IftaCategory {
  return typeof value === 'string' && (IFTA_CATEGORIES as readonly string[]).includes(value);
}

/** Translation key of a category label; unknown ids fall back to "Other". */
export function iftaCategoryKey(category: string): string {
  return `ifta.category.${isIftaCategory(category) ? category : 'other'}`;
}

/** " nsw-ifta-0001 " → "NSW-IFTA-0001". */
export function normaliseIftaReference(raw: string): string {
  return String(raw ?? '').trim().toUpperCase().replace(/\s+/g, '');
}

/** A reference as the office issues it (NSW-IFTA- and digits). */
export function looksLikeIftaReference(raw: string): boolean {
  return /^NSW-IFTA-\d{1,8}$/.test(normaliseIftaReference(raw));
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidIftaEmail(raw: string): boolean {
  return EMAIL_RE.test(String(raw ?? '').trim());
}

/**
 * UK or international WhatsApp number: digits with an optional leading + (or 00),
 * spaces, dashes, dots and brackets allowed. 9 to 15 digits in all.
 */
export function isValidIftaWhatsapp(raw: string): boolean {
  const trimmed = String(raw ?? '').trim();
  if (!/^[+\d\s().-]+$/.test(trimmed)) return false;
  if (trimmed.indexOf('+') > 0) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15;
}

/** Splits answer or question text into paragraphs (blank lines and single line breaks both start one). */
export function iftaParagraphs(text: string | null | undefined): string[] {
  return String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/** The heading of a published fatwa: the office's title, else the start of the question. */
export function fatwaHeading(fatwa: Pick<PublicFatwa, 'title' | 'question'>, max = 110): string {
  const title = fatwa.title?.trim();
  if (title) return title;
  const question = String(fatwa.question ?? '').replace(/\s+/g, ' ').trim();
  if (question.length <= max) return question;
  const cut = question.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/** Client-side search over the title and question (case-insensitive; every word must appear). */
export function fatwaMatches(fatwa: Pick<PublicFatwa, 'title' | 'question'>, query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = `${fatwa.title ?? ''} ${fatwa.question ?? ''}`.toLowerCase();
  return words.every((word) => haystack.includes(word));
}

/** "4 December 2026" (Gregorian, London time); empty for a missing or bad date. */
export function formatIftaDate(iso: string | null | undefined, lang: 'en' | 'ur' = 'en'): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(lang === 'ur' ? 'ur-PK' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/London',
  });
}

/** The status steps shown to the asker; a closed question shows its own single step. */
export const IFTA_STATUS_STEPS: readonly IftaStatus[] = ['received', 'with_mufti', 'answered'];

/** 0-based position of a status in the stepper (closed → -1). */
export function iftaStepIndex(status: IftaStatus | string): number {
  return IFTA_STATUS_STEPS.indexOf(status as IftaStatus);
}

/** Published answers per page on the Darul Ifta page (a 3 × 4 grid on wide screens). */
export const IFTA_LIST_PAGE_SIZE = 12;

/**
 * Page buttons for a pager: always the first and last page, two either side of
 * the current one, and `null` where pages are skipped ("…").
 * (5, 20) → [1, null, 3, 4, 5, 6, 7, null, 20].
 */
export function iftaPageNumbers(current: number, count: number): readonly (number | null)[] {
  if (count <= 1) return [1];
  const pages = new Set<number>([1, count]);
  for (let n = current - 2; n <= current + 2; n += 1) {
    if (n >= 1 && n <= count) pages.add(n);
  }
  const sorted = [...pages].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((n, i) => {
    const prev = sorted[i - 1];
    if (prev !== undefined && n - prev > 1) out.push(n - prev === 2 ? n - 1 : null);
    out.push(n);
  });
  return out;
}

