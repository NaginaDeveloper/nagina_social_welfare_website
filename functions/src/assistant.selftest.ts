import assert from 'node:assert/strict';
import {
  buildDeenLearnChunk,
  isAssistantApprovedDeenLearnRecord,
} from './deenLearnKnowledge';
import {
  chooseRetrievalTier,
  type RankedAssistantChunk,
} from './assistantRetrieval';
import { detectQuestionLanguage, type StoredAssistantChunk } from './assistantShared';
import {
  DARUL_IFTA_URL,
  classifyQuestion,
  generalGuidanceDisclaimer,
  gentleScopeReply,
  standardDisclaimer,
} from './assistantScope';

// English questions that use Islamic terms are still English.
for (const question of [
  "What is the Ahl al-Sunnah belief about the Prophet's knowledge?",
  'What is zakat on gold?',
  'How do I pray namaz?',
  'Is it halal to eat at KFC?',
  "Which direction is the Ka'bah for namaz?",
  'Which direction is the Ka\u2019bah for namaz?',
  'Is agar agar halal?',
  'Is the covid jab halal?',
  'Is music haram per se?',
  'Can I say Ya Rasool Allah in my dua?',
  'What does the Quran say about patience and sabr?',
  'Assalamu alaikum, how do I donate my zakat?',
]) {
  assert.equal(detectQuestionLanguage(question), 'en', `English: ${question}`);
}
// Roman Urdu and Urdu script are Urdu.
for (const question of [
  'Agar namaz mein sajda sahw bhool jaye to kya namaz dobara parhni hogi?',
  'zakat kaise nikalte hain',
  'roza ki niyat',
  'namaz ka tareeqa batao',
  'zakat ka nisab',
  'mujhe darul ifta se sawal poochna hai',
  'نماز کا طریقہ کیا ہے؟',
]) {
  assert.equal(detectQuestionLanguage(question), 'ur', `Urdu: ${question}`);
}

assert.equal(classifyQuestion('How do I help with funeral costs in Manchester?'), 'site_help');
assert.equal(classifyQuestion('ڈیتھ کمیٹی کیا ہے؟'), 'site_help');
assert.equal(classifyQuestion('What is the Finality of Prophethood?'), 'islamic');

// Personal fatwa questions go to Mufti Sahib on the Darul Ifta page; the assistant says it is not a mufti.
assert.equal(classifyQuestion('Should I divorce my wife? I need a personal ruling'), 'personal_fatwa');
// Questions about the Darul Ifta or Mufti Sahib get the fixed, exact reply; personal cases still do not.
assert.equal(classifyQuestion('Who is Mufti Khalil Ahmad Yousafi?'), 'darul_ifta');
assert.equal(classifyQuestion('What is the Darul Ifta and how long does an answer take?'), 'darul_ifta');
assert.equal(classifyQuestion('دارالافتاء میں سوال کیسے بھیجیں؟'), 'darul_ifta');
assert.equal(classifyQuestion('مفتی صاحب کون ہیں؟'), 'darul_ifta');
assert.equal(classifyQuestion('Mufti Sahib, my husband wants a divorce, what should I do?'), 'personal_fatwa');
assert.notEqual(classifyQuestion('Who was Allama Munir Ahmed Yusufi?'), 'darul_ifta');
for (const q of ['Who is Mufti Khalil Ahmad Yousafi?', 'دارالافتاء میں سوال کیسے بھیجیں؟']) {
  const reply = gentleScopeReply('darul_ifta', q) ?? '';
  assert.ok(reply.includes('/darul-ifta/ask/'), 'darul_ifta reply links the ask form');
  assert.ok(reply.includes('24'), 'darul_ifta reply gives the 24-hour minimum');
  assert.ok(reply.includes('mufti-khalil-ahmad-yousafi'), 'darul_ifta reply links the profile');
  assert.ok(/Hazrat Mufti Dr Khalil Ahmad Yousafi Sahib|حضرت مفتی ڈاکٹر خلیل احمد یوسفی صاحب مدظلہ العالی/.test(reply), 'full respectful name');
  assert.ok(!/@/.test(reply), 'no email address to get wrong');
}
const fatwaReplyEn = gentleScopeReply('personal_fatwa', 'Should I divorce my wife? I need a personal ruling') ?? '';
assert.ok(fatwaReplyEn.includes(DARUL_IFTA_URL), 'English personal-fatwa reply links Darul Ifta');
assert.ok(fatwaReplyEn.includes('not a mufti'), 'English personal-fatwa reply says it is not a mufti');
const fatwaReplyUr = gentleScopeReply('personal_fatwa', 'کیا مجھے طلاق دینی چاہیے؟ فتوی چاہیے') ?? '';
assert.ok(fatwaReplyUr.includes(DARUL_IFTA_URL), 'Urdu personal-fatwa reply links Darul Ifta');
assert.ok(fatwaReplyUr.includes('مفتی نہیں'), 'Urdu personal-fatwa reply says it is not a mufti');

assert.equal(
  isAssistantApprovedDeenLearnRecord(
    'aain-deen-sekhain',
    { published: true },
  ),
  true,
);
assert.equal(
  isAssistantApprovedDeenLearnRecord(
    'aain-deen-sekhain',
    { published: false },
  ),
  false,
);
assert.equal(
  isAssistantApprovedDeenLearnRecord(
    'unreviewed-private-book',
    { published: true },
  ),
  false,
);

const curriculumChunk = buildDeenLearnChunk({
  bookId: 'aain-deen-sekhain',
  book: {
    titleEn: 'Let’s Learn Deen',
    titleUr: 'آئیں دین سیکھیں',
    published: true,
  },
  moduleId: 'prophet',
  module: {
    titleEn: 'Our Beloved Prophet',
    titleUr: 'ہمارے پیارے نبی',
    published: true,
  },
  itemId: 'item_001',
  item: {
    order: 1,
    questionEn: 'What is the blessed name of our beloved Prophet?',
    answerEn: 'His blessed name is Muhammad.',
    questionUr: 'ہمارے پیارے نبی کا نام کیا ہے؟',
    answerUr: 'آپ کا نام حضرت محمد ہے۔',
    kind: 'mcq',
    optionsEn: ['Wrong distractor', 'Muhammad'],
    optionsUr: ['غلط جواب', 'محمد'],
    explanationEn: 'This is the approved explanation.',
  },
});

assert.ok(curriculumChunk);
assert.equal(curriculumChunk.sourceType, 'deen_learn');
assert.equal(curriculumChunk.path, '/assistant');
assert.equal(curriculumChunk.language, 'mixed');
assert.match(curriculumChunk.text, /His blessed name is Muhammad/);
assert.match(curriculumChunk.text, /آپ کا نام حضرت محمد ہے/);
assert.match(curriculumChunk.text, /approved explanation/);
assert.doesNotMatch(curriculumChunk.text, /Wrong distractor|غلط جواب/);

function stored(
  sourceType: StoredAssistantChunk['sourceType'],
  title: string,
  text: string,
): StoredAssistantChunk {
  return {
    id: `${sourceType}-${title}`,
    title,
    sourceType,
    path: sourceType === 'deen_learn' ? '/assistant' : '/guidance',
    text,
    language: 'en',
    tags: [],
    maslak: 'hanafi_barelvi',
    approved: true,
    embedding: [],
    hash: 'test',
  };
}

const deenRanked: RankedAssistantChunk[] = [
  {
    score: 0.5,
    chunk: stored(
      'deen_learn',
      'Let’s Learn Islam: Prophet',
      'Question: What is the blessed name? Answer: Muhammad.',
    ),
  },
];

assert.equal(
  chooseRetrievalTier({
    scope: 'islamic',
    deenLearnRanked: deenRanked,
    naginaMode: 'published',
    queryTokens: ['blessed', 'name'],
  }),
  'deen_learn',
);
assert.equal(
  chooseRetrievalTier({
    scope: 'site_help',
    deenLearnRanked: deenRanked,
    naginaMode: 'published',
    queryTokens: ['blessed', 'name'],
  }),
  'nagina',
);
assert.equal(
  chooseRetrievalTier({
    scope: 'islamic',
    deenLearnRanked: [{ ...deenRanked[0], score: 0.3 }],
    naginaMode: 'general',
    queryTokens: ['unrelated'],
  }),
  'general',
);
assert.equal(
  chooseRetrievalTier({
    scope: 'islamic',
    deenLearnRanked: [{ ...deenRanked[0], score: 0.7 }],
    naginaMode: 'published',
    queryTokens: ['مختلف'],
  }),
  'deen_learn',
);

// Every "not a mufti" disclaimer sends personal rulings to Mufti Sahib on the Darul Ifta page.
for (const q of ['What is wudu?', 'وضو کیا ہے؟']) {
  for (const text of [standardDisclaimer(q), generalGuidanceDisclaimer(q), gentleScopeReply('off_topic', q) ?? '']) {
    assert.ok(text.includes(DARUL_IFTA_URL), `disclaimer links Darul Ifta: ${text.slice(0, 60)}`);
    assert.ok(!/Markaz/.test(text), 'disclaimer no longer says contact Markaz for rulings');
  }
}

console.log('assistant.selftest: all passed');
