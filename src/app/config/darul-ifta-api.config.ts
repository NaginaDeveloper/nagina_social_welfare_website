/**
 * Darul Ifta (online fatwa questions) API on the Admin Cloud Functions, europe-west2.
 * Questions go to the Nagina office first; the office forwards them, without the
 * asker's name or contact details, to Mufti Sahib. No answer here is written by AI.
 */
const IFTA_API_BASE = 'https://europe-west2-nagina-social-welfare-uk.cloudfunctions.net';

/** POST: send a new question. Returns `{ ok, reference }`. */
export const SUBMIT_IFTA_QUESTION_URL = `${IFTA_API_BASE}/submitIftaQuestion`;

/** POST `{ reference, contact }`: status (and answer) of one question for the person who asked it. */
export const IFTA_STATUS_URL = `${IFTA_API_BASE}/getIftaStatus`;

/** GET: published fatwas (`?category=` filters); `?reference=` returns one. */
export const IFTA_PUBLIC_URL = `${IFTA_API_BASE}/iftaPublic`;

/** The last question asked from this browser, so the track page can fill itself in. */
export const LAST_IFTA_REFERENCE_KEY = 'nagina-ifta-reference';
export const LAST_IFTA_CONTACT_KEY = 'nagina-ifta-contact';
