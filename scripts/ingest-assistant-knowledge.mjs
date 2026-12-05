import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import ts from 'typescript';
import { Agent } from 'undici';
import { PDFParse } from 'pdf-parse';

const ROOT = process.cwd();
const PROJECT_ID = 'nagina-social-welfare-uk';
const SYNC_URL = 'https://europe-west2-nagina-social-welfare-uk.cloudfunctions.net/syncAssistantKnowledge';
const PREVIEW_PATH = path.join(ROOT, 'functions', 'src', 'generated', 'assistant-knowledge-preview.json');
const CAMPUSES_URL = 'https://europe-west2-nagina-social-welfare-uk.cloudfunctions.net/submitAdmission';
const BOOKS_CATALOG_URL = 'https://firebasestorage.googleapis.com/v0/b/nagina-social-welfare-uk.firebasestorage.app/o/books%2Fcatalog.json?alt=media';

function hash(value) {
  return createHash('sha256').update(value).digest('hex').slice(0, 16);
}

function normalizeText(value) {
  return value.replace(/\s+/g, ' ').trim();
}

function inferLanguage(value) {
  if (/[\u0600-\u06FF]/.test(value) && /[A-Za-z]/.test(value)) return 'mixed';
  return /[\u0600-\u06FF]/.test(value) ? 'ur' : 'en';
}

function chunkText(text, maxChars = 1800, overlap = 220) {
  const clean = normalizeText(text);
  if (!clean) return [];
  const chunks = [];
  let start = 0;
  while (start < clean.length) {
    let end = Math.min(clean.length, start + maxChars);
    if (end < clean.length) {
      const boundary = clean.lastIndexOf('. ', end);
      if (boundary > start + 600) end = boundary + 1;
    }
    const piece = clean.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

function literalToValue(node) {
  if (ts.isStringLiteralLike(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(literalToValue);
  if (ts.isObjectLiteralExpression(node)) {
    const out = {};
    for (const prop of node.properties) {
      if (ts.isPropertyAssignment(prop)) {
        const key = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null;
        if (key) out[key] = literalToValue(prop.initializer);
      }
    }
    return out;
  }
  if (ts.isPrefixUnaryExpression(node) && ts.isNumericLiteral(node.operand)) {
    return node.operator === ts.SyntaxKind.MinusToken ? -Number(node.operand.text) : Number(node.operand.text);
  }
  return null;
}

async function extractClassProperty(filePath, propertyName) {
  const source = await readFile(filePath, 'utf8');
  const sf = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let result = null;
  function visit(node) {
    if (ts.isPropertyDeclaration(node) && node.name && ts.isIdentifier(node.name) && node.name.text === propertyName && node.initializer) {
      result = literalToValue(node.initializer);
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  if (result == null) {
    throw new Error(`Could not find ${propertyName} in ${filePath}`);
  }
  return result;
}

async function extractExportedConst(filePath, constName) {
  const source = await readFile(filePath, 'utf8');
  const sf = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let result = null;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === constName && node.initializer) {
      result = literalToValue(node.initializer);
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  if (result == null) {
    throw new Error(`Could not find ${constName} in ${filePath}`);
  }
  return result;
}

function makeChunk({
  title,
  sourceType,
  path: routePath,
  text,
  tags = [],
  maslak = sourceType === 'faq' ? 'site' : 'hanafi_barelvi',
  approved = true,
}) {
  const clean = normalizeText(text);
  return {
    id: hash(`${sourceType}:${routePath}:${title}:${clean.slice(0, 140)}`),
    title,
    sourceType,
    path: routePath,
    text: clean,
    language: inferLanguage(clean),
    tags,
    maslak,
    approved,
  };
}

async function buildCuratedChunks() {
  const chunks = [];

  const ahleBaitSections = await extractClassProperty(
    path.join(ROOT, 'src/app/components/ahle-bait/ahle-bait.ts'),
    'sections',
  );
  for (const section of ahleBaitSections) {
    const parts = [section.title, section.lead, section.note]
      .concat((section.details || []))
      .concat((section.definitions || []).flatMap((item) => [item.title, item.text]))
      .concat((section.quotes || []).flatMap((quote) => [quote.label, quote.text, quote.source]))
      .concat(
        (section.subsections || []).flatMap((sub) => [
          sub.title,
          sub.lead,
          sub.note,
          ...((sub.quotes || []).flatMap((quote) => [quote.label, quote.text, quote.source])),
        ]),
      )
      .filter(Boolean);
    chunks.push(
      makeChunk({
        title: `Ahle Bait: ${section.title}`,
        sourceType: 'creed',
        path: '/ahle-bait',
        text: parts.join(' '),
        tags: ['ahle-bait', 'creed'],
      }),
    );
  }

  const sahabaPoints = await extractClassProperty(
    path.join(ROOT, 'src/app/components/sahaba-ikram/sahaba-ikram.ts'),
    'sahabahPoints',
  );
  for (const point of sahabaPoints) {
    chunks.push(
      makeChunk({
        title: `Sahaba Ikram: ${point.title}`,
        sourceType: 'creed',
        path: '/sahaba-ikram',
        text: [point.title, point.lead, ...(point.details || [])].join(' '),
        tags: ['sahaba', 'creed'],
      }),
    );
  }

  const auliaPoints = await extractClassProperty(
    path.join(ROOT, 'src/app/components/aulia-karam/aulia-karam.ts'),
    'auliaPoints',
  );
  for (const point of auliaPoints) {
    chunks.push(
      makeChunk({
        title: `Aulia Karam: ${point.title}`,
        sourceType: 'creed',
        path: '/aulia-karam',
        text: [point.title, point.lead, ...(point.details || [])].join(' '),
        tags: ['aulia', 'awliya', 'creed'],
      }),
    );
  }

  const auliaQuotes = await extractClassProperty(
    path.join(ROOT, 'src/app/components/aulia-karam/aulia-karam.ts'),
    'quotes',
  );
  chunks.push(
    makeChunk({
      title: 'Aulia Karam: Quran and Hadith',
      sourceType: 'creed',
      path: '/aulia-karam',
      text: auliaQuotes.flatMap((quote) => [quote.label, quote.text, quote.source]).join(' '),
      tags: ['aulia', 'awliya', 'creed'],
    }),
  );

  const basicBeliefsIntro = await extractClassProperty(
    path.join(ROOT, 'src/app/components/basic-beliefs/basic-beliefs.ts'),
    'intro',
  );
  const basicBeliefsDisclaimer = await extractClassProperty(
    path.join(ROOT, 'src/app/components/basic-beliefs/basic-beliefs.ts'),
    'disclaimer',
  );
  const basicBeliefsClosing = await extractClassProperty(
    path.join(ROOT, 'src/app/components/basic-beliefs/basic-beliefs.ts'),
    'closing',
  );
  const beliefCategories = await extractClassProperty(
    path.join(ROOT, 'src/app/components/basic-beliefs/basic-beliefs.ts'),
    'beliefCategories',
  );
  chunks.push(
    makeChunk({
      title: 'Basic Beliefs: Ahl al-Sunnah wa’l-Jama‘ah overview',
      sourceType: 'creed',
      path: '/basic-beliefs',
      text: [basicBeliefsIntro, basicBeliefsDisclaimer, basicBeliefsClosing].join(' '),
      tags: ['aqeedah', 'beliefs', 'hanafi-barelvi', 'creed'],
      maslak: 'hanafi_barelvi',
    }),
  );
  for (const category of beliefCategories) {
    const faqText = (category.faqs || [])
      .flatMap((faq) => [faq.question, faq.answer, faq.relatedLabel].filter(Boolean))
      .join(' ');
    chunks.push(
      makeChunk({
        title: `Basic Beliefs: ${category.title}`,
        sourceType: 'creed',
        path: '/basic-beliefs',
        text: [category.title, category.lead, faqText].filter(Boolean).join(' '),
        tags: ['aqeedah', 'beliefs', 'hanafi-barelvi', 'creed'],
        maslak: 'hanafi_barelvi',
      }),
    );
  }

  const khatmeQuotes = await extractClassProperty(
    path.join(ROOT, 'src/app/components/khatme-nabuwwat/khatme-nabuwwat.ts'),
    'quotes',
  );
  const khatmeReasons = await extractClassProperty(
    path.join(ROOT, 'src/app/components/khatme-nabuwwat/khatme-nabuwwat.ts'),
    'reasons',
  );
  chunks.push(
    makeChunk({
      title: 'Khatme Nabuwwat: Quran and Hadith',
      sourceType: 'creed',
      path: '/khatme-nabuwwat',
      text: khatmeQuotes.flatMap((quote) => [quote.label, quote.text, quote.source]).join(' '),
      tags: ['khatme-nabuwwat', 'creed'],
    }),
  );
  chunks.push(
    makeChunk({
      title: 'Khatme Nabuwwat: Why finality matters',
      sourceType: 'creed',
      path: '/khatme-nabuwwat',
      text: khatmeReasons.flatMap((reason) => [reason.title, reason.text]).join(' '),
      tags: ['khatme-nabuwwat', 'creed'],
    }),
  );

  const guidancePosters = await extractClassProperty(
    path.join(ROOT, 'src/app/components/guidance/guidance.ts'),
    'posters',
  );
  for (const poster of guidancePosters) {
    chunks.push(
      makeChunk({
        title: `Guidance: ${poster.title}`,
        sourceType: 'guidance',
        path: '/guidance',
        text: [poster.title, poster.subtitle, poster.alt].join(' '),
        tags: ['guidance'],
      }),
    );
  }

  const faq = [
    {
      title: 'About Nagina Social Welfare',
      path: '/about',
      text:
        'Nagina Social Welfare UK Limited is a registered charity (1196514) and company (08342937) in England and Wales. We serve UK communities through knowledge and compassion, with two arms: our Madrasas (Qur’an and Islamic education — Markaz Deen-e-Islam in Peterborough and Quran Academy in Manchester; see https://www.naginasocialwelfare.co.uk/madrasa/) and Nagina Social Welfare (community welfare). Our pillars are Faith (Ahl-e-Sunnat), Compassion, and Knowledge. Gift Aid is not currently claimed. More: https://www.naginasocialwelfare.co.uk/about/',
      tags: ['about', 'charity', 'organisation'],
    },
    {
      title: 'Donate methods',
      path: '/donate',
      text:
        'Donations fund Islamic education at our Madrasas and community welfare. Choose a fund first: Zakat, Sadaqah, Lillah, or Fitrana. Then choose where it goes: a general donation to the charity, or a specific centre (Markaz Deen-e-Islam in Peterborough or Quran Academy in Manchester); a centre gift adds the centre to the reference, for example ZAKAT-MANCHESTER. Then give by SumUp card checkout (£5 to £25,000), PayPal, NatWest PayIt, or UK bank transfer on https://www.naginasocialwelfare.co.uk/donate/. Bank: NatWest. Account name NAGINA SOCIAL WELFAR. Sort code 54-21-38. Account 29135877. BIC NWBKGB2L. IBAN GB09 NWBK 5421 3829 1358 77. Use the reference shown on the page: the fund name for a general gift (ZAKAT, SADAQAH, LILLAH, or FITRANA), or fund plus centre for a centre gift. Registered charity 1196514. Gift Aid is not currently claimed.',
      tags: ['donate', 'payments'],
    },
    {
      title: 'Zakat calculator',
      path: '/zakat',
      maslak: 'site',
      text:
        'Nagina Social Welfare UK has a zakat calculator at https://www.naginasocialwelfare.co.uk/zakat/. It uses 2.5% (one-fortieth). Gold nisab is 7.5 tola (87.48 g) and silver nisab is 52.5 tola (612.36 g). Gold-only wealth uses gold nisab; cash, silver, trade goods or mixed wealth uses silver nisab. Gold and silver jewellery is included even if worn, converting karat or sterling purity to fine metal. Deduct debts due now, not the full remaining mortgage. A lunar year (hawl) of owning nisab is required. This is an estimate, not a personal fatwa. After calculating, zakat can be given to charity 1196514 on the giving page.',
      tags: ['zakat', 'nisab', 'jewellery'],
    },
    {
      title: 'Madrasa admission form',
      path: '/apply',
      text:
        'New Madrasa places are applied for only on the website form https://www.naginasocialwelfare.co.uk/apply/ — do not send children’s details by WhatsApp or email. The first step asks which Madrasa the child will attend. At Markaz Deen-e-Islam (Peterborough) the 2026 intake is open in all three evening classes: Class 1 (16:30–17:30) and Class 2 (17:30–18:30) for children under 10; Class 3 (18:30–19:30 daily) for ages 10 and above. Quran Academy (Manchester) runs one class for all ages, Monday to Friday 17:00–18:00. The form has four steps: student, parent, medical and emergency, then class preference and declaration. After submit we email from info@naginasocialwelfare.co.uk. Track status at https://www.naginasocialwelfare.co.uk/apply/track/ with the application ID. Markaz Deen-e-Islam fees are £5 every Monday or paid in advance; each other Madrasa’s fee and class times are on its card on the Madrasa page. Uniform (white jooba for boys, black abaya for girls) is provided by the Madrasa. WhatsApp is for questions only.',
      tags: ['apply', 'admission', 'madrasa', 'form'],
    },
    {
      title: 'Contact Nagina Social Welfare',
      path: '/contact',
      text: 'Contact Nagina Social Welfare UK (UK head office) by email at info@naginasocialwelfare.co.uk, by phone or WhatsApp on +44 7831 684738 (tel:+447831684738, https://wa.me/447831684738), or visit 103 Burmer Road, Peterborough PE1 3HT (Google Maps: https://www.google.com/maps/search/?api=1&query=103%20Burmer%20Road%2C%20Peterborough%20PE1%203HT). Each Madrasa’s own phone, WhatsApp and address are listed on https://www.naginasocialwelfare.co.uk/contact/. Keep phone digits and the English address in left-to-right order in every language.',
      tags: ['contact'],
    },
    {
      title: 'Prayer times and Qibla',
      path: '/namaz',
      text: 'The site provides daily namaz times and a Qibla compass for the town of each of our Madrasas (Peterborough and Manchester); visitors pick the Madrasa at the top of https://www.naginasocialwelfare.co.uk/namaz/.',
      tags: ['namaz', 'qibla'],
    },
    {
      title: 'Books library',
      path: '/books',
      text: 'The books page lists Islamic PDFs that can be searched by title and opened for reading or download.',
      tags: ['books'],
    },
    {
      title: 'Sermons',
      path: '/sermons',
      text: 'The sermons page lists bayanat by Baba Ji Sarkar, mainly linking to YouTube videos from Nagina TV.',
      tags: ['sermons'],
    },
    {
      title: 'Assistant scope and disclaimer',
      path: '/assistant',
      text: 'Nagina Assistant gently helps with published Ahl al-Sunnah wa’l-Jama‘ah creed pages, guidance, books, donations, and site information in English and Urdu. It is not a mufti, never writes fatwas, and should not be used for binding rulings or personal legal, medical, or marital decisions. For a personal ruling, ask Mufti Sahib through the Darul Ifta at https://www.naginasocialwelfare.co.uk/darul-ifta/.',
      tags: ['assistant', 'disclaimer', 'maslak'],
      maslak: 'site',
    },
    {
      title: 'Darul Ifta: ask Mufti Sahib a question',
      path: '/darul-ifta',
      text:
        'Nagina Social Welfare UK has a Darul Ifta (online fatwa service) at https://www.naginasocialwelfare.co.uk/darul-ifta/. Anyone can ask a question about faith or daily life, in English or Urdu, and receive a written answer according to the Hanafi school of the Ahl-e-Sunnat from Hazrat Mufti Dr Khalil Ahmad Yousafi Sahib. Ask with the form at https://www.naginasocialwelfare.co.uk/darul-ifta/ask/ or send the question to the office on WhatsApp (+44 7831 684738, https://wa.me/447831684738). Send one question at a time, with full details. Every question comes first to the Nagina office at Markaz Deen-e-Islam, Peterborough, which removes the asker’s name and contact details and respectfully presents the question to Mufti Sahib. A written fatwa takes at least 24 hours; some questions need longer. The answer is sent by email or WhatsApp. Each question gets a reference number such as NSW-IFTA-0001 and can be tracked at https://www.naginasocialwelfare.co.uk/darul-ifta/track/ with the email or WhatsApp number used when asking. A question and its answer are published on the Darul Ifta page only if the asker agrees, always without names or contact details; private family matters such as divorce are never published. Every answer is written by Mufti Sahib himself: this assistant is not a mufti and never writes fatwas. دارالافتاء: حضرت مفتی ڈاکٹر خلیل احمد یوسفی صاحب مدظلہ العالی سے اردو یا انگریزی میں سوال پوچھیں؛ سوال پہلے نگینہ کے دفتر آتا ہے اور تحریری فتویٰ میں کم از کم 24 گھنٹے لگتے ہیں۔',
      tags: ['darul ifta', 'fatwa', 'mufti', 'ask a question', 'دارالافتاء', 'فتویٰ'],
    },
    {
      title: 'Hazrat Mufti Dr Khalil Ahmad Yousafi Sahib',
      path: '/darul-ifta/mufti-khalil-ahmad-yousafi',
      text:
        'Hazrat Mufti Dr Khalil Ahmad Yousafi Sahib (حضرت مفتی ڈاکٹر خلیل احمد یوسفی صاحب مدظلہ العالی), may Allah preserve him, is a respected Islamic scholar, researcher, jurist and academic, and the son (Sahibzada) of Munir-e-Islam, Hazrat Allama Munir Ahmed Yusufi رحمۃ اللہ علیہ, who was also his Shaykh on the spiritual path. He kindly answers the questions sent to the Nagina Social Welfare Darul Ifta, in the light of the Hanafi school of the Ahl-e-Sunnat wa al-Jama‘at, and writes every answer himself; he holds authorisation to issue fatwas. His journey of knowledge: Hifz-ul-Quran at Jamia Masjid Firdaus; Matriculation at a government school; Dars-e-Nizami at Jamia Nizamia Rizvia; Takhassus fi al-Fiqh wa al-Ifta (specialisation in Islamic jurisprudence and the issuing of fatwas) at Jamia Naeemia; M.Phil. at the University of Management and Technology (UMT); Ph.D. in Islamic Studies (completed) at the Imperial College of Business Studies, Lahore. His fields of scholarship: Fiqh, Usul al-Fiqh, Hadith sciences, Tafsir, Ulum al-Qur’an, Islamic law and Shariah, rational and transmitted sciences, spiritual sciences (Ruhaniyat), and Islamic philosophy. His doctoral thesis, سلسلہ نقشبندیہ میں تعمیرِ شخصیت کے اسالیب کا تحقیقی جائزہ (a research study of the methods of character building in the Naqshbandi order), examines knowledge joined with practice, purifying the heart, a path drawn from the Qur’an and Sunnah, and tasawwuf weighed by the Shariah. Mufti Sahib lives in Pakistan; the Nagina office in Peterborough respectfully presents each question to him without the asker’s name or contact details. Always speak of him respectfully as Mufti Sahib or by his full name. Profile: https://www.naginasocialwelfare.co.uk/darul-ifta/mufti-khalil-ahmad-yousafi/ — مفتی صاحب منیرِ اسلام حضرت علامہ منیر احمد یوسفی رحمۃ اللہ علیہ کے صاحبزادے ہیں۔ آپ حافظِ قرآن ہیں؛ جامعہ نظامیہ رضویہ سے درسِ نظامی، جامعہ نعیمیہ سے تخصص فی الفقہ والافتاء، UMT سے ایم فل اور امپیریل کالج آف بزنس سٹڈیز، لاہور سے علومِ اسلامیہ میں پی ایچ ڈی مکمل فرمائی۔',
      tags: ['mufti sahib', 'darul ifta', 'munir-e-islam', 'مفتی صاحب'],
    },
  ];
  faq.push(...(await buildCampusFaq()));
  faq.push(...(await buildMarkazFaq()));
  faq.push(...(await buildLegacyFaq()));
  for (const item of faq) {
    chunks.push(
      makeChunk({
        title: item.title,
        sourceType: 'faq',
        path: item.path,
        text: item.text,
        tags: item.tags,
        maslak: item.maslak ?? 'site',
      }),
    );
  }

  return chunks;
}

/** Peterborough's own page text (MARKAZ_ABOUT in centre-about.config.ts). */
async function buildMarkazFaq() {
  const pages = await extractExportedConst(
    path.join(ROOT, 'src/app/config/centre-about.config.ts'),
    'MARKAZ_ABOUT',
  );
  return Object.entries(pages).flatMap(([campusId, m]) => {
    const pagePath = `/${campusId}`;
    const tags = ['centre', 'about', campusId];
    return [
      {
        title: `${m.name}: about`,
        path: pagePath,
        text: `${m.intro.join(' ')} ${m.facts.map((f) => `${f.label}: ${f.value}.`).join(' ')}`,
        tags,
      },
      {
        title: `${m.name}: the week and the year`,
        path: pagePath,
        text: `${m.rhythmLead} ${m.rhythm.map((r) => `${r.when}: ${r.title}. ${r.text}`).join(' ')}`,
        tags: [...tags, 'activities', 'events'],
      },
      {
        title: `${m.name}: spiritual guide and head office`,
        path: pagePath,
        text: `${m.guide.name}. ${m.guide.text.join(' ')} ${m.headOffice.text}`,
        tags: [...tags, 'head-office'],
      },
    ];
  });
}

/** Transpiles a TS config (types only erased) and loads it, for files that use template strings. */
async function importTsModule(filePath) {
  const source = await readFile(filePath, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, isolatedModules: true },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}

/**
 * Manchester's own opening (QURAN_ACADEMY_ABOUT) and the legacy, chain and commitment text
 * shared by the Peterborough and Manchester pages (centre-legacy.config.ts).
 */
async function buildLegacyFaq() {
  const academy = await extractExportedConst(
    path.join(ROOT, 'src/app/config/centre-about.config.ts'),
    'QURAN_ACADEMY_ABOUT',
  );
  const legacy = await importTsModule(path.join(ROOT, 'src/app/config/centre-legacy.config.ts'));
  const items = [];
  for (const [campusId, m] of Object.entries(academy)) {
    items.push({
      title: `${m.name}: about`,
      path: `/${campusId}`,
      text: `${m.intro.join(' ')} ${m.facts.map((f) => `${f.label}: ${f.value}.`).join(' ')}`,
      tags: ['centre', 'about', campusId],
    });
  }
  const chain = legacy.CHAIN_NODES.map((n) => `${n.name} (${n.role})`).join(' → ');
  for (const campusId of Object.keys(legacy.CENTRE_LEGACY)) {
    const c = legacy.centreLegacy(campusId);
    const tags = ['centre', 'legacy', campusId];
    const pagePath = `/${campusId}`;
    items.push(
      {
        title: `${c.centreName}: our Islamic inspiration`,
        path: pagePath,
        text: `${c.inspirationOpening} ${legacy.INSPIRATION.paragraphs.join(' ')}`,
        tags: [...tags, 'inspiration', 'munir-ahmed-yusufi'],
      },
      {
        title: `${c.centreName}: one chain, one family`,
        path: pagePath,
        text: `${c.chainTitle}. ${c.chainText.join(' ')} The chain: ${chain}.`,
        tags: [...tags, 'head-office', 'unity'],
      },
      {
        title: `${c.centreName}: a legacy of education and community service`,
        path: pagePath,
        text: `${legacy.LEGACY.intro} ${legacy.LEGACY.cards.map((x) => `${x.title}: ${x.text}`).join(' ')} ${legacy.LEGACY.closing} ${legacy.PURPOSE.join(' ')}`,
        tags: [...tags, 'pakistan', 'education'],
      },
      {
        title: `${c.centreName}: our commitment and du’a`,
        path: pagePath,
        text: `${legacy.duaText(c.centreName).join(' ')} ${legacy.AYAH.translation} (${legacy.AYAH.source}). ${legacy.COMMITMENT.title}: ${legacy.COMMITMENT.lines.join(' ')} ${legacy.COMMITMENT.closing}`,
        tags: [...tags, 'commitment', 'dua'],
      },
    );
  }
  return items;
}

const OWN_PAGE_CONTACT_ONLY = new Set(['manchester']);
const OFFICE_PHONE = '07831 684738';
const OFFICE_WHATSAPP = '447831684738';
const OFFICE_EMAIL = 'info@naginasocialwelfare.co.uk';

/** One entry per madrasa from the office-editable campus list, so edits reach the assistant on the next ingest. */
async function buildCampusFaq() {
  const res = await fetch(CAMPUSES_URL, { headers: { Origin: 'https://www.naginasocialwelfare.co.uk' } });
  if (!res.ok) throw new Error(`Could not load Madrasa list: ${res.status}`);
  const campuses = (await res.json())?.campuses ?? [];
  return campuses.map((c) => {
    const fee = typeof c.monthlyFeeGbp === 'number' ? ` Fees are £${c.monthlyFeeGbp} a month.` : '';
    // Manchester's own number is shown only on its centre page; the assistant gives the main office instead.
    const contact = OWN_PAGE_CONTACT_ONLY.has(c.id)
      ? ` For questions, contact the main office on ${OFFICE_PHONE} (https://wa.me/${OFFICE_WHATSAPP}) or ${OFFICE_EMAIL}.`
      : ` Phone or WhatsApp ${c.phoneDisplay} (https://wa.me/${c.whatsappDigits}).`;
    return {
      title: `Madrasa: ${c.displayName}`,
      path: '/madrasa',
      text: `${c.displayName} is a Nagina Social Welfare Madrasa at ${c.addressLine}.${contact}${fee} Apply online at https://www.naginasocialwelfare.co.uk/apply/?campus=${c.id} and choose ${c.displayName}.`,
      tags: ['madrasa', 'campus', c.id],
    };
  });
}

async function buildBookChunks() {
  const res = await fetch(BOOKS_CATALOG_URL);
  if (!res.ok) throw new Error(`Could not load books catalog: ${res.status}`);
  const catalog = await res.json();
  const books = catalog.books || [];
  const chunks = [];

  for (const book of books) {
    const bookUrl = book.pdfUrl || `https://firebasestorage.googleapis.com/v0/b/nagina-social-welfare-uk.firebasestorage.app/o/books%2Fpdfs%2F${encodeURIComponent(book.slug + '.pdf')}?alt=media`;
    chunks.push(
      makeChunk({
        title: `${book.title} (catalog)` ,
        sourceType: 'book',
        path: '/books',
        text: `${book.title}. Language: ${book.language}. Available on the books page as a downloadable PDF.`,
        tags: ['book', book.slug, book.language.toLowerCase()],
      }),
    );

    try {
      const pdfRes = await fetch(bookUrl);
      if (!pdfRes.ok) {
        console.warn('Skipping PDF', book.slug, pdfRes.status);
        continue;
      }
      const buffer = Buffer.from(await pdfRes.arrayBuffer());
      const parser = new PDFParse({ data: buffer });
      const parsed = await parser.getText();
      const text = normalizeText(parsed.text || '');
      if (!text) continue;
      const pieces = chunkText(text);
      pieces.forEach((piece, index) => {
        chunks.push(
          makeChunk({
            title: `${book.title} — extract ${index + 1}`,
            sourceType: 'book',
            path: '/books',
            text: piece,
            tags: ['book', book.slug, book.language.toLowerCase()],
          }),
        );
      });
      await parser.destroy();
    } catch (error) {
      console.warn('Skipping PDF after parse error', book.slug, error instanceof Error ? error.message : error);
    }
  }

  return chunks;
}

function readSecret(name) {
  const raw = execFileSync(
    'npx',
    ['-y', 'firebase-tools@latest', 'functions:secrets:access', name, '--project', PROJECT_ID],
    { cwd: ROOT, encoding: 'utf8' },
  );
  return raw.trim().split(/\r?\n/).filter(Boolean).at(-1)?.trim() || '';
}

async function main() {
  const curated = await buildCuratedChunks();
  const books = await buildBookChunks();
  const chunks = [...curated, ...books];
  const version = new Date().toISOString();

  await writeFile(
    PREVIEW_PATH,
    JSON.stringify({ version, count: chunks.length, chunks }, null, 2),
    'utf8',
  );

  if (process.argv.includes('--preview-only')) {
    // Writes the preview file only; the live knowledge (assistant_chunks) is untouched.
    console.log(`Preview written: ${chunks.length} chunks (version ${version}). Not synced.`);
    return;
  }

  const token = process.env.ASSISTANT_SYNC_TOKEN || readSecret('ASSISTANT_SYNC_TOKEN');
  if (!token) {
    throw new Error('ASSISTANT_SYNC_TOKEN is missing.');
  }

  // The function embeds every chunk before it replies (up to 540s), so wait longer than fetch's 5 minutes.
  const response = await fetch(SYNC_URL, {
    dispatcher: new Agent({ headersTimeout: 600_000, bodyTimeout: 600_000 }),
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Assistant-Sync-Token': token,
    },
    body: JSON.stringify({ version, chunks }),
  });

  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Sync failed (${response.status}): ${body}`);
  }

  console.log(`Assistant sync complete. Version ${version}. ${chunks.length} chunks uploaded.`);
  console.log(body);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
