import {
  detectQuestionLanguage,
  type RawAssistantChunk,
  type StoredAssistantChunk,
} from './assistantShared';

export type QuestionScope = 'islamic' | 'site_help' | 'personal_fatwa' | 'darul_ifta' | 'off_topic';

/** Where personal fatwa questions go: Mufti Sahib answers them there (the assistant is not a mufti). */
export const DARUL_IFTA_URL = 'https://www.naginasocialwelfare.co.uk/darul-ifta';

const SITE_HELP =
  /\b(donate|donation|contact|namaz|prayer|qibla|books?|library|sermon|event|app|assistant|portal|login|member|sumup|paypal|natwest|payit|email|phone|address|privacy|website|site|apply|admission|madrasa|enrol|enroll|about|zakat|calculator|nisab|funeral|janaz[ae]h?|centre|center|branch|peterborough|manchester|partington)\b/i;
const SITE_HELP_UR =
  /رابط|عط|عطی|نماز|قبل|کتاب|لائب|بیان|ایونٹ|ایپ|مدد|رابطہ|پتہ|فون|ای میل|ویب|سائٹ|عطیہ|داخلہ|درخواست|مدرسہ|فارم|تعارف|ڈیتھ کمیٹی|جنازہ|جنازے|کفن|مانچسٹر|پیٹربرو/;

/** Questions about the Darul Ifta itself or Mufti Sahib (who answers, how to ask), not a personal case. */
const DARUL_IFTA_INFO = /\b(dar[\s-]?ul[\s-]?ifta|mufti\s+sahib|mufti\s+(?:dr\.?\s+)?khalil|khalil\s+ahmad)\b/i;
const DARUL_IFTA_INFO_UR = /دار\s?الافتاء|مفتی\s?صاحب|خلیل\s?احمد/;
const PERSONAL_CASE =
  /\b(in my case|my wife|my husband|my marriage|should i divorce|can i skip|is it halal for me|ruling for me|personal ruling)\b/i;
const PERSONAL_CASE_UR = /میرا نکاح|میری بیوی|میرے شوہر|طلاق|میرے معامل|میرے کیس|میرے لیے|میرے لئے/;
const DARUL_IFTA_URL_UR = 'https://www.naginasocialwelfare.co.uk/ur/darul-ifta';
const OFFICE_WHATSAPP = 'https://wa.me/447831684738';
const PERSONAL_FATWA =
  /\b(fatwa|mufti|ruling for me|in my case|my wife|my husband|my marriage|should i divorce|can i skip|is it halal for me|personal ruling|legal advice|medical advice)\b/i;
const PERSONAL_FATWA_UR =
  /فتوی|میرے لیے|میرے لئے|میرا نکاح|میری بیوی|میرے شوہر|طلاق|کیا مجھے|کیا میں|ذاتی|میرے معامل|میرے کیس/;

const OFF_TOPIC =
  /\b(python|javascript|typescript|code|programming|recipe|weather|football|cricket|movie|netflix|bitcoin|stock|crypto|homework|essay|write me a letter unrelated)\b/i;
const OFF_TOPIC_UR =
  /کوڈ|پروگرام|کھانا بن|موسم|فٹبال|کرکٹ|فلم|بٹ کوئ|شئیر|اسائنمنٹ|انگریزی مضمون/;

const ISLAMIC =
  /\b(islam|muslim|quran|hadith|prophet|nabi|nabuwwat|khatme|ahle|bait|sahaba|guidance|namaz|salah|dua|mawlid|milad|urs|naat|hanafi|barelvi|sunni|sunnah|markaz|baba ji|spiritual|creed|iman|faith|worship|fasting|ramadan|zakat|hajj|umrah)\b/i;
const ISLAMIC_UR =
  /اسلام|مسلم|قرآ|حدیث|نبی|نبوت|ختم|اہل|بیت|صحاب|رہنم|نماز|دعا|میلاد|milad|نعت|حنفی|بریل|سنی|سنت|مرکز|بابا|عقید|ایمان|روز|زکو|حج|عمر/;

const BOOKS_QUERY =
  /\b(books?|library|seedha\s*rasta|pdfs?|download|catalog|which books?|available books?|book list)\b/i;
const BOOKS_QUERY_UR =
  /سیدھا\s*راست|لائبری|کتابیں|کون\s*سی\s*کتاب|کتاب\s*نام|پی\s*ڈی\s*اف|ڈاؤنلوڈ|لائب/;

export function isBooksRelatedQuery(query: string): boolean {
  return BOOKS_QUERY.test(query) || BOOKS_QUERY_UR.test(query);
}

export function classifyQuestion(query: string): QuestionScope {
  const text = query.trim();
  if (!text) {
    return 'off_topic';
  }

  const personalCase = PERSONAL_CASE.test(text) || PERSONAL_CASE_UR.test(text);
  if (!personalCase && (DARUL_IFTA_INFO.test(text) || DARUL_IFTA_INFO_UR.test(text))) {
    return 'darul_ifta';
  }
  if (PERSONAL_FATWA.test(text) || PERSONAL_FATWA_UR.test(text)) {
    return 'personal_fatwa';
  }

  const site = SITE_HELP.test(text) || SITE_HELP_UR.test(text);
  const islamic = ISLAMIC.test(text) || ISLAMIC_UR.test(text);
  const offTopic = OFF_TOPIC.test(text) || OFF_TOPIC_UR.test(text);

  if (offTopic && !site && !islamic) {
    return 'off_topic';
  }

  if (site && !islamic) {
    return 'site_help';
  }

  if (islamic || site) {
    return 'islamic';
  }

  // Short greetings or unclear questions: treat as Islamic/site welcome, not harsh refusal.
  if (/^(hi|hello|salam|assalam|السلام|سلام|aoa|asalamu)\b/i.test(text)) {
    return 'islamic';
  }

  return 'islamic';
}

export function isApprovedChunk(chunk: RawAssistantChunk): boolean {
  if (chunk.approved === false) {
    return false;
  }
  if (!chunk.maslak || chunk.maslak === 'hanafi_barelvi' || chunk.maslak === 'site') {
    return true;
  }
  return false;
}

export function filterChunksForScope(
  chunks: readonly StoredAssistantChunk[],
  scope: QuestionScope,
  query = '',
): StoredAssistantChunk[] {
  const approved = chunks.filter(isApprovedChunk);
  const booksQuery = isBooksRelatedQuery(query);

  if (scope === 'site_help') {
    const siteChunks = approved.filter((chunk) => {
      if (!booksQuery && (chunk.sourceType === 'book' || /books library|seedha rasta/i.test(chunk.text))) {
        return false;
      }
      return (
        chunk.maslak === 'site' ||
        chunk.sourceType === 'faq' ||
        /donate|contact|namaz|assistant|event|app|privacy|sermon|apply|about|admission|zakat/i.test(
          `${chunk.title} ${chunk.path} ${(chunk.tags ?? []).join(' ')}`,
        ) ||
        (booksQuery && /books|book|seedha/i.test(`${chunk.title} ${chunk.path} ${(chunk.tags ?? []).join(' ')}`))
      );
    });
    return siteChunks.length ? siteChunks : approved.filter((chunk) => chunk.sourceType !== 'book');
  }

  // Islamic questions: creed and guidance first; books only when the question is book-related.
  const islamicChunks = approved.filter((chunk) => {
    if (!booksQuery && chunk.sourceType === 'book') {
      return false;
    }
    if (
      !booksQuery &&
      chunk.sourceType === 'faq' &&
      /books library|seedha rasta/i.test(`${chunk.title} ${chunk.text}`)
    ) {
      return false;
    }
    return (
      chunk.maslak === 'hanafi_barelvi' ||
      chunk.sourceType === 'creed' ||
      chunk.sourceType === 'guidance' ||
      (booksQuery && chunk.sourceType === 'book') ||
      (chunk.sourceType === 'faq' &&
        !/donate|contact|namaz|payments|sumup|paypal|natwest|books library|seedha rasta/i.test(
          `${chunk.title} ${chunk.text} ${(chunk.tags ?? []).join(' ')}`,
        ))
    );
  });

  return islamicChunks.length ? islamicChunks : approved.filter((chunk) => chunk.sourceType !== 'book');
}

export function scopeRetrievalBoost(
  chunk: StoredAssistantChunk,
  scope: QuestionScope,
  query = '',
): number {
  const booksQuery = isBooksRelatedQuery(query);

  if (scope === 'site_help') {
    if (chunk.sourceType === 'faq') return 0.12;
    if (chunk.maslak === 'site') return 0.1;
    if (booksQuery && chunk.sourceType === 'book') return 0.08;
    return 0;
  }

  if (chunk.sourceType === 'creed') return 0.12;
  if (chunk.sourceType === 'guidance') return 0.1;
  if (chunk.maslak === 'hanafi_barelvi' && chunk.sourceType !== 'book') return 0.08;
  if (booksQuery && chunk.sourceType === 'book') return 0.06;
  return 0;
}

export function gentleScopeReply(scope: QuestionScope, query: string): string | null {
  const language = detectQuestionLanguage(query);

  if (scope === 'off_topic') {
    return language === 'ur'
      ? `جزاک اللہ! میں Nagina Assistant ہوں اور نرمی سے اسلامی رہنمائی (اہلِ سنت والجماعت کے مطابق) اور Nagina Social Welfare کی ویب سائٹ سے متعلق معلومات میں مدد کر سکتا ہوں — جیسے عقائد، رہنمائی، عطیات، رابطہ اور نماز کے اوقات۔\n\nاگر آپ کو کتابوں یا Seedha Rasta library سے متعلق سوال ہو تو براہِ کرم واضح طور پر پوچھیں۔ ذاتی شرعی مسئلے کے لیے ہمارے دارالافتاء میں مفتی صاحب سے سوال پوچھیں: ${DARUL_IFTA_URL}`
      : `JazakAllah. I am here gently to help with Islamic guidance from our published Ahl al-Sunnah wa’l-Jama‘ah creed and guidance pages, and with Nagina Social Welfare website information such as donations, contact, and namaz times.\n\nIf your question is about the Seedha Rasta book library specifically, please ask about books directly. For a personal religious ruling, please ask Mufti Sahib on our Darul Ifta page: ${DARUL_IFTA_URL} — I am not a mufti.`;
  }

  if (scope === 'darul_ifta') {
    // A fixed reply, so facts about Mufti Sahib and the process are always exact.
    return language === 'ur'
      ? [
          'ہمارا دارالافتاء ایک آن لائن فتویٰ سروس ہے۔ سوالات کے جوابات حضرت مفتی ڈاکٹر خلیل احمد یوسفی صاحب مدظلہ العالی اہلِ سنت کے حنفی مسلک کی روشنی میں عطا فرماتے ہیں۔ مفتی صاحب منیرِ اسلام حضرت علامہ منیر احمد یوسفی رحمۃ اللہ علیہ کے صاحبزادے ہیں۔ آپ حافظِ قرآن ہیں؛ آپ نے جامعہ نظامیہ رضویہ سے درسِ نظامی اور جامعہ نعیمیہ سے تخصص فی الفقہ والافتاء مکمل فرمایا، اور ایم فل اور علومِ اسلامیہ میں پی ایچ ڈی کی ڈگریاں حاصل فرمائیں۔',
          '',
          'سوال کیسے بھیجیں:',
          `• فارم کے ذریعے: ${DARUL_IFTA_URL_UR}/ask/ (ایک فارم میں ایک سوال، مکمل تفصیل کے ساتھ)، یا واٹس ایپ پر ہمارے دفتر کو: ${OFFICE_WHATSAPP}`,
          '• سوال پہلے ہمارے دفتر آتا ہے؛ مفتی صاحب کی خدمت میں پیش کرنے سے پہلے آپ کا نام اور رابطے کی تفصیلات ہٹا دی جاتی ہیں۔',
          `• تحریری فتویٰ میں کم از کم 24 گھنٹے لگتے ہیں۔ آپ کو ایک حوالہ نمبر ملتا ہے جس سے آپ صورتحال دیکھ سکتے ہیں: ${DARUL_IFTA_URL}/track/`,
          '• سوال اور جواب صرف آپ کی اجازت سے شائع ہوتے ہیں، اور آپ کا نام کبھی شائع نہیں ہوتا۔',
          '',
          `مفتی صاحب کا تعارف: ${DARUL_IFTA_URL_UR}/mufti-khalil-ahmad-yousafi/`,
        ].join('\n')
      : [
          'Our Darul Ifta is an online fatwa service. Questions are answered by Hazrat Mufti Dr Khalil Ahmad Yousafi Sahib, in the light of the Hanafi school of the Ahl-e-Sunnat. Mufti Sahib is the son of Munir-e-Islam, Hazrat Allama Munir Ahmed Yusufi رحمۃ اللہ علیہ. He is a Hafiz of the Holy Qur’an; he completed the Dars-e-Nizami at Jamia Nizamia Rizvia and the Takhassus fi al-Fiqh wa al-Ifta (specialisation in Islamic jurisprudence and fatwa) at Jamia Naeemia, and holds an M.Phil. and a Ph.D.',
          '',
          'How to ask:',
          `• Use the form: ${DARUL_IFTA_URL}/ask/ (one question per form, with full details), or send it to our office on WhatsApp: ${OFFICE_WHATSAPP}`,
          '• Your question comes to our office first; your name and contact details are removed before it is presented to Mufti Sahib.',
          `• A written fatwa takes at least 24 hours. You receive a reference number to track it: ${DARUL_IFTA_URL}/track/`,
          '• The question and answer are published only if you agree, and your name is never published.',
          '',
          `About Mufti Sahib: ${DARUL_IFTA_URL}/mufti-khalil-ahmad-yousafi/`,
        ].join('\n');
  }

  if (scope === 'personal_fatwa') {
    return language === 'ur'
      ? `جزاک اللہ، آپ کا سوال سمجھ میں آ گیا۔ میں مفتی نہیں ہوں، اس لیے ذاتی یا پیچیدہ شرعی معاملات — جیسے طلاق، نکاح، طبی یا خاندانی فیصلے — پر فتویٰ نہیں دے سکتا۔\n\nآپ ہمارے دارالافتاء میں مفتی صاحب سے اپنا سوال پوچھ سکتے ہیں: ${DARUL_IFTA_URL}\nسوال پہلے ہمارے دفتر آتا ہے، اور تحریری جواب میں کم از کم 24 گھنٹے لگتے ہیں۔ میں عام اسلامی معلومات اور ویب سائٹ سے متعلق سوالات میں مدد کر سکتا ہوں۔`
      : `JazakAllah — I understand your question. I am not a mufti, so I cannot give a ruling on personal or sensitive religious matters such as marriage, divorce, or individual cases.\n\nYou can ask Mufti Sahib your question on our Darul Ifta page: ${DARUL_IFTA_URL}\nQuestions come to our office first, and a written answer takes at least 24 hours. I can still help with general Islamic information from our published Ahl al-Sunnah material and with website questions.`;
  }

  return null;
}

export function standardDisclaimer(query: string): string {
  return detectQuestionLanguage(query) === 'ur'
    ? `یہ معاون مفتی نہیں ہے۔ ہماری شائع شدہ اہلِ سنت والجماعت کی معلومات اور ویب سائٹ کے مطابق عام رہنمائی دیتا ہے۔ ذاتی شرعی مسائل کے لیے ہمارے دارالافتاء میں مفتی صاحب سے سوال پوچھیں: ${DARUL_IFTA_URL}`
    : `This assistant is not a mufti. It offers gentle general guidance from our published Ahl al-Sunnah wa’l-Jama‘ah material and website information. For a personal religious ruling, please ask Mufti Sahib on our Darul Ifta page: ${DARUL_IFTA_URL}`;
}

export function generalGuidanceDisclaimer(query: string): string {
  return detectQuestionLanguage(query) === 'ur'
    ? `یہ معاون مفتی نہیں ہے۔ یہ جواب عمومی اہلِ سنت والجماعت رہنمائی پر مبنی ہے، نہ کہ ذاتی فتویٰ۔ ذاتی مسئلے کے لیے ہمارے دارالافتاء میں مفتی صاحب سے سوال پوچھیں: ${DARUL_IFTA_URL}`
    : `This assistant is not a mufti. This answer offers gentle general Ahl al-Sunnah wa’l-Jama‘ah guidance rather than a personal ruling. For a personal matter, please ask Mufti Sahib on our Darul Ifta page: ${DARUL_IFTA_URL}`;
}
