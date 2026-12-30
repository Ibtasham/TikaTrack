/**
 * TikaBot's retrieval engine.
 *
 * A small, deterministic, offline retrieval-augmented generator. There is no
 * model and no network call: the "knowledge base" is the bundled FAQ data plus
 * the vaccine catalogue, and the "generation" step assembles the top-scoring
 * passages into an answer that always carries its source.
 *
 * Why not call an LLM? TikaTrack answers questions about giving medicine to
 * children, on Bangladeshi mobile connections, in two scripts. A hallucinated
 * dose interval is a safety incident, an API key in a static bundle is a leak,
 * and an offline user gets nothing at all. Ranked retrieval over vetted text
 * with a visible source is the right tool here.
 *
 * Scoring is BM25 over whitespace-and-script tokens, with:
 *   - a bilingual index (every document is indexed in both `en` and `bn`),
 *   - synonym/keyword expansion so "জ্বর" and "fever" reach the same document,
 *   - a small boost for high-priority medical guidance,
 *   - an urgency rule that surfaces emergency advice above everything else.
 */

import type { Language } from '../i18n/types.ts';
import { faqDatabase, type FAQEntry } from '../data/tikabot.ts';
import { getVaccineClinicalProfile } from '../data/vaccineClinicalDetails.ts';
import { allVaccines, type Vaccine } from '../data/vaccines.ts';
import { bridgeFor, isPublishable, programmeFor } from '../data/evidence/bridge.ts';
import { getConflict } from '../data/evidence/conflicts.ts';
import { claimsOf, getRecordByLegacyId } from '../data/evidence/records.ts';
import { isDocumentLevelSourceUrl } from '../data/evidence/sources.ts';
import type { GovernanceStatus } from '../data/evidence/governance.ts';

export type DocumentKind = 'faq' | 'vaccine';

export interface KnowledgeDocument {
  id: string;
  kind: DocumentKind;
  /** Human-readable label in both languages. */
  title: Record<Language, string>;
  /** The answer text, per language. */
  body: Record<Language, string>;
  /** Extra searchable text that is not shown verbatim (disease names, keywords). */
  keywords: Record<Language, string>;
  category: string;
  priority: 'high' | 'medium' | 'low';
  sources: string[];
  /** Related document ids, used for follow-up suggestions. */
  related: string[];
  /** Emergency content must be surfaced verbatim and above everything else. */
  urgent?: boolean;
  /** Normalized governance review status. */
  governanceStatus: GovernanceStatus;
  /** Whether TikaBot may present clinical claims here as established verified facts. */
  approvedForFact: boolean;
  /** Unresolved conflict ids associated with this document. */
  conflictIds?: string[];
}

export interface RetrievedPassage {
  document: KnowledgeDocument;
  score: number;
  /** Words from the query that actually matched, for the "why this answer" line. */
  matchedTerms: string[];
}

export interface BotAnswer {
  /** The text to show the user. */
  text: string;
  /** `true` when nothing scored above the confidence floor or content cannot be verified. */
  fallback: boolean;
  /** 0..1 — retrieval confidence, shown in the UI as an honesty signal. */
  confidence: number;
  passages: RetrievedPassage[];
  sources: string[];
  relatedIds: string[];
  /** Set when the query looks like an emergency. */
  urgent: boolean;
  category?: string;
  /** Governance status summary of the documents used to compose this answer. */
  evidenceStatus?: GovernanceStatus | 'UNVERIFIABLE';
  /** True when any answer passage awaits clinical review or carries an unresolved conflict. */
  containsUnverifiedClaims?: boolean;
  /** Always distinguishes educational guidance from professional medical advice. */
  educationalDisclaimer?: string;
  /** Safe referral notice when professional medical care is warranted. */
  safeReferral?: string;
  /** Set when query asked for diagnosis, prescription, or symptom-based medical decision. */
  refusedDiagnostic?: boolean;
}

// ---------------------------------------------------------------------------
// Corpus construction
// ---------------------------------------------------------------------------

const URGENT_CATEGORY = 'urgent';

/** Words that indicate the user may need emergency advice, in both languages. */
const URGENCY_TERMS = [
  'emergency',
  'urgent',
  'ambulance',
  'unconscious',
  'seizure',
  'convulsion',
  'breathing',
  'breathless',
  'swelling',
  'anaphylaxis',
  'allergic reaction',
  'high fever',
  '999',
  'জরুরি',
  'জরুরী',
  'অ্যাম্বুলেন্স',
  'অজ্ঞান',
  'খিঁচুনি',
  'শ্বাসকষ্ট',
  'উচ্চ জ্বর',
  'ফুলে গেছে',
  '৯৯৯',
];

function vaccineToDocument(vaccine: Vaccine): KnowledgeDocument {
  // A homepage is not a citation. Legacy entries pointing at `https://www.who.int`
  // or `https://dghs.gov.bd` no longer appear in the answer's source list.
  const sources = [vaccine.source, vaccine.sourceUrl].filter(
    (value): value is string => typeof value === 'string' && isDocumentLevelSourceUrl(value),
  );
  const bridge = bridgeFor(vaccine.id);
  const record = getRecordByLegacyId(vaccine.id);
  const openConflictIds = (bridge?.conflicts ?? []).filter(
    (id) => getConflict(id)?.status === 'unresolved',
  );
  const hasUnverifiedClinicalClaims = record
    ? claimsOf(record).some(
        (claim) =>
          claim.kind !== 'programme-fact' &&
          claim.kind !== 'disease-burden' &&
          claim.kind !== 'general-description' &&
          claim.reviewStatus !== 'evidence-verified',
      )
    : true;
  const hasGapFlag =
    bridge?.flags.includes('efficacy-without-source') ||
    bridge?.flags.includes('awaiting-professional-review') ||
    bridge?.flags.includes('source-url-is-homepage');
  const isVerified =
    bridge?.reviewStatus === 'evidence-verified' &&
    openConflictIds.length === 0 &&
    !hasGapFlag &&
    !hasUnverifiedClinicalClaims;
  const governanceStatus: GovernanceStatus =
    openConflictIds.length > 0
      ? 'CONFLICTING'
      : isVerified
        ? 'VERIFIED'
        : sources.length === 0
          ? 'SOURCE_INSUFFICIENT'
          : 'PENDING_REVIEW';

  const clinical = getVaccineClinicalProfile(vaccine);
  const programme = programmeFor(vaccine.id);

  // Safety rule (C1): unreviewed or conflicting clinical claims must NEVER be
  // presented as established facts in TikaBot responses.
  const enBody = isVerified
    ? [
        `${vaccine.fullName.en} protects against ${vaccine.disease.en}.`,
        `Type: ${clinical.platform.en}. Route: ${clinical.route.en} (${clinical.doseVolume.en}).`,
        `Schedule: ${vaccine.schedule.en}. Dosing & catch-up: ${clinical.dosingProtocol.en}`,
        `Doses: ${vaccine.doses}. Age group: ${vaccine.ageGroup}. Efficacy: ${vaccine.efficacy}. ${clinical.immunityProfile.en}`,
        `Cold chain: ${clinical.coldChain.en}`,
        `Special populations: ${clinical.specialPopulations.en}`,
        `Common side effects: ${vaccine.commonEffects.en}`,
        `Serious side effects: ${vaccine.seriousEffects.en}`,
        `Who should not take it: ${vaccine.contraindications.en}`,
        `Aftercare: ${clinical.aftercare.en}`,
        vaccine.description.en,
      ]
        .filter(Boolean)
        .join(' ')
    : [
        `${vaccine.fullName.en} (${vaccine.name.en}) is listed for ${vaccine.disease.en} (programme classification: ${programme}).`,
        openConflictIds.length > 0
          ? `Important notice: This entry has unresolved conflicting source information (${openConflictIds.join(', ')}). TikaBot cannot state its routine schedule or clinical dosing details as verified fact.`
          : 'Important notice: Detailed clinical dosing, efficacy, and contraindication values for this vaccine are awaiting independent professional clinical review and are not presented as established facts.',
        'Please consult a qualified healthcare provider or your nearest Bangladesh EPI centre to confirm current recommendations.',
      ].join(' ');

  const bnBody = isVerified
    ? [
        `${vaccine.fullName.bn} — ${vaccine.disease.bn} থেকে সুরক্ষা দেয়।`,
        `ধরন: ${clinical.platform.bn}। প্রয়োগের পথ: ${clinical.route.bn} (${clinical.doseVolume.bn})।`,
        `সূচি: ${vaccine.schedule.bn}। ডোজ ও ক্যাচ-আপ: ${clinical.dosingProtocol.bn}`,
        `ডোজ: ${vaccine.doses}। সুরক্ষা ও স্থায়িত্ব: ${clinical.immunityProfile.bn}`,
        `কোল্ড-চেইন: ${clinical.coldChain.bn}`,
        `গর্ভাবস্থা ও বিশেষ গোষ্ঠী: ${clinical.specialPopulations.bn}`,
        `সাধারণ পার্শ্বপ্রতিক্রিয়া: ${vaccine.commonEffects.bn}`,
        `গুরুতর পার্শ্বপ্রতিক্রিয়া: ${vaccine.seriousEffects.bn}`,
        `কাদের নেওয়া উচিত নয়: ${vaccine.contraindications.bn}`,
        `পরবর্তী যত্ন: ${clinical.aftercare.bn}`,
        vaccine.description.bn,
      ]
        .filter(Boolean)
        .join(' ')
    : [
        `${vaccine.fullName.bn} (${vaccine.name.bn}) — ${vaccine.disease.bn} প্রতিরোধের সাথে সম্পর্কিত (কর্মসূচি শ্রেণি: ${programme})।`,
        openConflictIds.length > 0
          ? `গুরুত্বপূর্ণ সতর্কতা: এই টিকার তথ্যে অমীমাংসিত সূত্র-দ্বন্দ্ব রয়েছে (${openConflictIds.join(', ')})। তাই এর নিয়মিত সূচি বা ক্লিনিকাল ডোজ তথ্যকে যাচাইকৃত সত্য হিসেবে উপস্থাপন করা হচ্ছে না।`
          : 'গুরুত্বপূর্ণ সতর্কতা: এই টিকার বিস্তারিত ডোজ, কার্যকারিতা ও নিষেধাজ্ঞার তথ্য এখনো যোগ্য চিকিৎসকের পর্যালোচনার অপেক্ষায় রয়েছে এবং প্রতিষ্ঠিত তথ্য হিসেবে উপস্থাপন করা হচ্ছে না।',
        'সর্বশেষ নির্দেশনা নিশ্চিত করতে যোগ্য চিকিৎসক বা নিকটস্থ বাংলাদেশ ইপিআই কেন্দ্রের পরামর্শ নিন।',
      ].join(' ');

  return {
    id: `vaccine-${vaccine.id}`,
    kind: 'vaccine',
    title: { en: vaccine.name.en, bn: vaccine.name.bn },
    body: { en: enBody, bn: bnBody },
    keywords: {
      en: [
        vaccine.id,
        vaccine.disease.en,
        vaccine.category,
        programme,
        vaccine.ageGroup,
        vaccine.introduced,
        clinical.platform.en,
        clinical.route.en,
        clinical.formulations,
      ]
        .filter(Boolean)
        .join(' '),
      bn: [
        vaccine.id,
        vaccine.disease.bn,
        programme,
        vaccine.ageGroup,
        clinical.platform.bn,
        clinical.route.bn,
      ]
        .filter(Boolean)
        .join(' '),
    },
    category: vaccine.category,
    // Priority follows the evidence-based classification, not the legacy
    // `category` field: hexavalent and MMR are labelled "routine" in the 2.x
    // dataset but are not national-programme antigens (conflict C-004).
    priority: programme === 'bd-nip-routine' ? 'high' : 'medium',
    sources,
    related: [],
    governanceStatus,
    approvedForFact: isVerified,
    conflictIds: openConflictIds,
  };
}

function faqToDocument(entry: FAQEntry): KnowledgeDocument {
  const hasTcvConflict = entry.id === 'schedule-basic';
  return {
    id: entry.id,
    kind: 'faq',
    title: entry.question,
    body: entry.answer,
    keywords: {
      en: [entry.id, entry.category].join(' '),
      bn: [entry.id, entry.category].join(' '),
    },
    category: entry.category,
    priority: entry.priority,
    sources: entry.sources ?? [],
    related: entry.relatedQuestions ?? [],
    urgent: entry.category === URGENT_CATEGORY,
    governanceStatus: hasTcvConflict ? 'CONFLICTING' : 'PENDING_REVIEW',
    approvedForFact: false,
    conflictIds: hasTcvConflict ? ['C-006'] : [],
  };
}

function buildCorpus(): KnowledgeDocument[] {
  // Research-stage and unlicensed products are kept out of the corpus. A card
  // always opens with "<product> protects against <disease>", which is a claim
  // no licensed product can support for `hiv`, `tb-new` or `cancer-cervical`
  // (conflict C-008). They stay in the catalogue behind an explicit notice.
  const vaccinable = allVaccines.filter((vaccine) => isPublishable(vaccine.id));
  return [...faqDatabase.map(faqToDocument), ...vaccinable.map(vaccineToDocument)];
}

let cachedCorpus: KnowledgeDocument[] | null = null;

/** The full knowledge base. Built once per session from the bundled data. */
export function getKnowledgeBase(): KnowledgeDocument[] {
  if (!cachedCorpus) cachedCorpus = buildCorpus();
  return cachedCorpus;
}

// ---------------------------------------------------------------------------
// Tokenisation
// ---------------------------------------------------------------------------

/**
 * Split text into lowercase searchable tokens.
 *
 * Bangla has no inter-word spaces around many particles and uses a matra-heavy
 * script, so a plain `\w+` regex drops most of it. We keep Unicode letters and
 * digits (including Bangla digits) and split on everything else, which is enough
 * for exact-term matching without pulling in a segmenter.
 */
export function tokenise(text: string): string[] {
  return (text ?? '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .filter((token) => token.length > 0);
}

/** Very light Bangla/English suffix stripping so "টিকাগুলো" matches "টিকা". */
const STRIP_SUFFIXES = ['গুলো', 'গুলি', 'দের', 'কে', 'তে', 'য়', 'ের', 's', 'es', 'ing', 'ed'];

export function stem(token: string): string {
  for (const suffix of STRIP_SUFFIXES) {
    if (token.length - suffix.length >= 3 && token.endsWith(suffix)) {
      return token.slice(0, -suffix.length);
    }
  }
  return token;
}

/** Terms that mean the same thing across languages or registers. */
const SYNONYMS: Record<string, string[]> = {
  fever: ['জ্বর', 'temperature', 'fevers'],
  জ্বর: ['fever', 'temperature'],
  vaccine: ['টিকা', 'vaccines', 'injection', 'টিকাদান', 'immunisation', 'immunization'],
  টিকা: ['vaccine', 'vaccines', 'injection', 'টিকাদান'],
  side: ['effect', 'effects', 'পার্শ্বপ্রতিক্রিয়া', 'reaction'],
  schedule: ['সূচি', 'routine', 'timing', 'epi', 'ইপিআই'],
  সূচি: ['schedule', 'routine', 'when'],
  missed: ['late', 'delayed', 'skip', 'skipped', 'বাদ', 'বকেয়া', 'overdue', 'catch'],
  free: ['cost', 'price', 'charge', 'বিনামূল্যে', 'টাকা', 'pay'],
  safe: ['safety', 'risk', 'নিরাপদ', 'ঝুঁকি'],
  pregnant: ['pregnancy', 'tt', 'td', 'tetanus', 'গর্ভবতী', 'গর্ভাবস্থা', 'টিটি'],
  child: ['baby', 'children', 'infant', 'শিশু', 'বাচ্চা', 'সন্তান'],
  শিশু: ['child', 'baby', 'infant'],
  centre: ['center', 'clinic', 'hospital', 'কেন্দ্র', 'where'],
  কেন্দ্র: ['centre', 'center', 'clinic'],
  certificate: ['passport', 'card', 'proof', 'সনদ', 'কার্ড'],
  corona: ['covid', 'করোনা'],
  covid: ['corona', 'করোনা'],
  vaccination: ['vaccine', 'vaccines', 'টিকা', 'টিকাদান', 'immunisation', 'immunization'],
  immunisation: ['vaccine', 'vaccination', 'টিকা', 'টিকাদান'],
  immunization: ['vaccine', 'vaccination', 'টিকা', 'টিকাদান'],
  children: ['child', 'baby', 'শিশু', 'বাচ্চা'],
  babies: ['baby', 'child', 'শিশু', 'বাচ্চা'],
  doses: ['dose', 'ডোজ'],
  schedules: ['schedule', 'সূচি'],
  fevers: ['fever', 'জ্বর'],
  cold: ['cough', 'illness', 'mild', 'সর্দি', 'কাশি'],
  cough: ['cold', 'mild', 'কাশি', 'সর্দি'],
  pain: ['sore', 'soreness', 'comfort', 'paracetamol', 'ব্যথা'],
  soreness: ['pain', 'sore', 'ব্যথা'],
  paracetamol: ['fever', 'pain', 'প্যারাসিটামল'],
  lost: ['missing', 'card', 'passport', 'হারিয়ে', 'কার্ড'],
  card: ['passport', 'certificate', 'lost', 'কার্ড', 'সনদ'],
  pregnancy: ['pregnant', 'tt', 'td', 'tetanus', 'গর্ভাবস্থা', 'টিটি'],
  tt: ['td', 'tetanus', 'pregnancy', 'টিটি', 'টিডি'],
  td: ['tt', 'tetanus', 'pregnancy', 'টিডি', 'টিটি'],
  travel: ['hajj', 'umrah', 'international', 'ভ্রমণ', 'হজ', 'ওমরাহ'],
  hajj: ['umrah', 'travel', 'meningococcal', 'হজ', 'ওমরাহ'],
  umrah: ['hajj', 'travel', 'meningococcal', 'ওমরাহ', 'হজ'],
  bcg: ['tuberculosis', 'birth', 'বিসিজি'],
  pentavalent: ['penta', 'dpt', 'hib', 'hepb', 'পেন্টাভ্যালেন্ট'],
  penta: ['pentavalent', 'dpt', 'পেন্টাভ্যালেন্ট'],
  polio: ['opv', 'ipv', 'fipv', 'পোলিও'],
  measles: ['mr', 'mmr', 'rubella', 'হাম'],
  typhoid: ['tcv', 'টাইফয়েড'],
  hpv: ['cervical', 'এইচপিভি'],
  rotavirus: ['diarrhoea', 'diarrhea', 'রোটাভাইরাস'],
  ব্যথা: ['pain', 'sore', 'soreness', 'paracetamol'],
  সর্দি: ['cold', 'cough'],
  কাশি: ['cough', 'cold'],
  হারিয়ে: ['lost', 'card'],
  হজ: ['hajj', 'umrah', 'travel'],
  ওমরাহ: ['umrah', 'hajj', 'travel'],
  ভ্রমণ: ['travel', 'hajj', 'umrah'],
};

/** Expand a query with synonyms so a Bangla question finds English documents too. */
/**
 * Common function words.
 *
 * They carry no topical signal, so letting them count as matches inflates the
 * wrong document: "What if my child has a high fever after vaccination?" would
 * otherwise score against any question that happens to start "What … my child".
 * Dropping them keeps BM25 focused on content terms. Only query tokens are
 * filtered — synonyms added on purpose (e.g. `when` for `schedule`) survive.
 */
const STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'am',
  'do',
  'does',
  'did',
  'have',
  'has',
  'had',
  'will',
  'would',
  'can',
  'could',
  'should',
  'shall',
  'may',
  'might',
  'must',
  'i',
  'you',
  'he',
  'she',
  'it',
  'we',
  'they',
  'me',
  'him',
  'her',
  'us',
  'them',
  'my',
  'your',
  'his',
  'its',
  'our',
  'their',
  'what',
  'which',
  'who',
  'whom',
  'whose',
  'when',
  'where',
  'why',
  'how',
  'if',
  'then',
  'than',
  'that',
  'this',
  'these',
  'those',
  'of',
  'to',
  'in',
  'on',
  'at',
  'by',
  'for',
  'with',
  'about',
  'into',
  'from',
  'as',
  'so',
  'and',
  'or',
  'but',
  'not',
  'no',
  'nor',
  'please',
  'tell',
  'there',
  'here',
  'very',
  'just',
  'also',
  'any',
  'some',
  'all',
  'after',
  'before',
  'during',
  'while',
  'against',
  'between',
  'above',
  'below',
  'hi',
  'hello',
  'hey',
  'hii',
  'helo',
  'ok',
  'okay',
  'thanks',
  'thank',
  'sir',
  'madam',
  'হ্যালো',
  'হাই',
  'ধন্যবাদ',
]);

export function expandQuery(tokens: string[]): Set<string> {
  const expanded = new Set<string>();
  for (const token of tokens) {
    if (STOPWORDS.has(token)) continue;
    expanded.add(token);
    expanded.add(stem(token));
    for (const synonym of SYNONYMS[token] ?? []) {
      expanded.add(synonym);
      expanded.add(stem(synonym));
    }
  }
  return expanded;
}

// ---------------------------------------------------------------------------
// Index + BM25
// ---------------------------------------------------------------------------

interface IndexedDocument {
  document: KnowledgeDocument;
  /** Token frequency per language, so a query in either language can match. */
  terms: Record<Language, Map<string, number>>;
  length: Record<Language, number>;
}

/** BM25 tuning. Standard defaults work well for a corpus this small. */
const BM25_K1 = 1.4;
const BM25_B = 0.75;

/** Titles are the strongest signal — matching one is usually the right answer. */
const TITLE_WEIGHT = 4;
const KEYWORD_WEIGHT = 2;
const PRIORITY_WEIGHT: Record<KnowledgeDocument['priority'], number> = {
  high: 1.25,
  medium: 1,
  low: 0.85,
};

/** Test helper: drop the memoised corpus (e.g. after mocking the data modules). */
export function resetKnowledgeBaseCache(): void {
  cachedCorpus = null;
  cachedIndex = null;
}

function buildTerms(document: KnowledgeDocument, language: Language): Map<string, number> {
  const terms = new Map<string, number>();
  const add = (text: string, weight: number) => {
    for (const raw of tokenise(text)) {
      for (const token of [raw, stem(raw)]) {
        terms.set(token, (terms.get(token) ?? 0) + weight);
      }
    }
  };
  add(document.title[language], TITLE_WEIGHT);
  add(document.body[language], 1);
  add(document.keywords[language], KEYWORD_WEIGHT);
  return terms;
}

let cachedIndex: IndexedDocument[] | null = null;

function getIndex(): IndexedDocument[] {
  if (cachedIndex) return cachedIndex;
  cachedIndex = getKnowledgeBase().map((document) => ({
    document,
    terms: {
      en: buildTerms(document, 'en'),
      bn: buildTerms(document, 'bn'),
    },
    length: {
      en: tokenise(`${document.title.en} ${document.body.en} ${document.keywords.en}`).length,
      bn: tokenise(`${document.title.bn} ${document.body.bn} ${document.keywords.bn}`).length,
    },
  }));
  return cachedIndex;
}

function documentFrequency(term: string): number {
  // A Bangla token can legitimately appear in an English document's keyword
  // list (and vice versa), so both language indexes count towards the DF.
  let count = 0;
  for (const entry of getIndex()) {
    if (entry.terms.en.has(term) || entry.terms.bn.has(term)) count += 1;
  }
  return Math.max(count, 1);
}

// ---------------------------------------------------------------------------
// Retrieval
// ---------------------------------------------------------------------------

export interface RetrieveOptions {
  language: Language;
  /** Maximum passages to return. */
  limit?: number;
}

/**
 * Rank the corpus against a query.
 *
 * Returns passages in descending relevance. Scores are not normalised — callers
 * should compare against `CONFIDENCE_FLOOR` on the *ratio* between the top score
 * and the query's own term weight, which is what `answer()` does.
 */
export function retrieve(query: string, options: RetrieveOptions): RetrievedPassage[] {
  const limit = options.limit ?? 4;
  const { language } = options;
  const other: Language = language === 'en' ? 'bn' : 'en';

  const queryTokens = tokenise(query);
  if (queryTokens.length === 0) return [];

  const terms = expandQuery(queryTokens);
  const index = getIndex();
  const totalDocuments = index.length;

  // Average document length across both languages, for BM25 normalisation.
  const averageLength =
    index.reduce((sum, entry) => sum + entry.length[language] + entry.length[other], 0) /
    Math.max(totalDocuments * 2, 1);

  const idf = new Map<string, number>();
  for (const term of terms) {
    const df = documentFrequency(term);
    idf.set(term, Math.log(1 + (totalDocuments - df + 0.5) / (df + 0.5)));
  }

  const passages: RetrievedPassage[] = [];

  for (const entry of index) {
    let score = 0;
    const matchedTerms: string[] = [];

    for (const term of terms) {
      const weight = idf.get(term) ?? 0;
      if (weight <= 0) continue;

      const frequency =
        (entry.terms[language].get(term) ?? 0) + (entry.terms[other].get(term) ?? 0) * 0.75;
      if (frequency === 0) continue;

      const length = (entry.length[language] + entry.length[other]) / 2 || 1;
      const denominator = frequency + BM25_K1 * (1 - BM25_B + (BM25_B * length) / averageLength);
      score += weight * ((frequency * (BM25_K1 + 1)) / denominator);
      matchedTerms.push(term);
    }

    if (score <= 0) continue;

    score *= PRIORITY_WEIGHT[entry.document.priority];
    // An exact title hit is a much stronger signal than scattered body matches.
    const titleTokens = new Set([
      ...tokenise(entry.document.title[language]),
      ...tokenise(entry.document.title[other]),
    ]);
    const titleHits = [...terms].filter((term) => titleTokens.has(term)).length;
    if (titleHits > 0) score *= 1 + Math.min(titleHits, 4) * 0.18;

    passages.push({ document: entry.document, score, matchedTerms: [...new Set(matchedTerms)] });
  }

  return passages.sort((a, b) => b.score - a.score).slice(0, limit);
}

// ---------------------------------------------------------------------------
// Answer synthesis
// ---------------------------------------------------------------------------

/** Below this ratio of top-score to query size, we say "I don't know". */
const CONFIDENCE_FLOOR = 0.45;
/** Above this, the answer is shown without hedging. */
const CONFIDENCE_STRONG = 1.6;

export function isUrgentQuery(query: string): boolean {
  const text = (query ?? '').toLowerCase();
  return URGENCY_TERMS.some((term) => text.includes(term));
}

function localise(document: KnowledgeDocument, language: Language): string {
  const text = document.body[language]?.trim();
  if (text) return text;
  return document.body[language === 'en' ? 'bn' : 'en']?.trim() ?? '';
}

function localiseTitle(document: KnowledgeDocument, language: Language): string {
  return document.title[language]?.trim() || document.title.en || document.id;
}

const CLINICAL_OR_TRACKER_SIGNAL =
  /\b(vaccin\w*|immunis\w*|immuniz\w*|dose|doses|bcg|opv|pcv|fipv|ipv|mr|mmr|tcv|hpv|tt|td|penta(?:valent)?|hexavalent|tetanus|polio|measles|rubella|typhoid|cholera|rabies|hepatitis|rotavirus|influenza|meningococcal|fever|pain|cold|cough|swelling|rash|schedule|baby|babies|child|children|infant|pregnant|pregnancy|clinic|centre|center|hospital|passport|card|qr|hajj|umrah|travel|free|cost|price|urgent|emergency)\b|টিকা|টিকাদান|ডোজ|জ্বর|ব্যথা|সূচি|শিশু|বাচ্চা|গর্ভ|কেন্দ্র|হাসপাতাল|পাসপোর্ট|কার্ড|হজ|ওমরাহ|ভ্রমণ|বিনামূল্যে|জরুরি/i;

export type ConversationalIntent =
  | 'greeting'
  | 'wellbeing'
  | 'identity'
  | 'gratitude'
  | 'farewell'
  | 'affirmation';

const CONVERSATIONAL_PATTERNS: Array<{ intent: ConversationalIntent; pattern: RegExp }> = [
  {
    intent: 'wellbeing',
    pattern:
      /^(?:(?:hi+|hello+|helo+|hey+|ass?alamu ?alaikum|salam|হ্যালো|হাই|সালাম)\s+)?(?:how are (?:you|u)(?: doing| today)?|how r u|how'?s it going|how do you do|what'?s up|whats up|kemon acho|kemon achen|ki khobor|ki obostha|কেমন আছো|কেমন আছেন|কি খবর|কি অবস্থা)$/,
  },
  {
    intent: 'identity',
    pattern:
      /^(?:(?:hi+|hello+|helo+|hey+|হ্যালো|হাই)\s+)?(?:who are (?:you|u)|what are (?:you|u)|what'?s your name|what is your name|tell me about yourself|what is tikabot|what is tikatrack|what can (?:you|u) do|how can (?:you|u) help(?: me)?|can (?:you|u) help(?: me)?|help(?: me)?|about(?: you)?|তুমি কে|আপনি কে|তোমার নাম কী|আপনার নাম কী|টিকাবট কী|টিকাট্র্যাক কী|সাহায্য(?: করুন| করো)?|কী করতে পারো|কি করতে পারেন)$/,
  },
  {
    intent: 'greeting',
    pattern:
      /^(?:hi+|hello+|helo+|hey+|hii+|yo|hola|ass?alamu ?alaikum|as-?salamu ?alaykum|salam|walaikum ?assalam|good (?:morning|afternoon|evening|day)|nomoshkar|namaste|nice to meet you|হ্যালো|হাই|সালাম|আসসালামু আলাইকুম|ওয়ালাইকুম আসসালাম|সুপ্রভাত|নমস্কার)(?:\s+(?:there|tikabot|bot|friend|all|everyone|ভাই|আপু))?$/,
  },
  {
    intent: 'gratitude',
    pattern:
      /^(?:thanks(?: a lot| so much| very much)?|thank (?:you|u)(?: so much| very much)?|thx|ty|much appreciated|appreciated|good job|well done|dhonnobad|onek dhonnobad|ধন্যবাদ|অনেক ধন্যবাদ|শুকরিয়া)$/,
  },
  {
    intent: 'farewell',
    pattern:
      /^(?:bye+|goodbye|good bye|see (?:you|ya)(?: soon| later)?|take care|good night|allah hafiz|khoda hafez|বিদায়|আল্লাহ হাফেজ|খোদা হাফেজ|শুভ রাত্রি)$/,
  },
  {
    intent: 'affirmation',
    pattern:
      /^(?:ok|okay|okey|k|got it|understood|alright|all right|cool|great|nice|awesome|fine|sounds good|ঠিক আছে|বুঝেছি|আচ্ছা|বেশ|ভালো)$/,
  },
];

const CONVERSATIONAL_REPLIES: Record<ConversationalIntent, Record<Language, string>> = {
  greeting: {
    en: "Assalamu Alaikum! Hello — I'm TikaBot, your family vaccination assistant. You can ask me about Bangladesh EPI baby schedules, missed doses, mild fever or side-effect care, pregnancy TT/Td vaccines, travel vaccines, or where to find a nearby EPI centre.",
    bn: 'আসসালামু আলাইকুম! হ্যালো — আমি টিকাবট, আপনার পরিবারের টিকাদান সহকারী। বাংলাদেশের ইপিআই শিশুদের টিকার সূচি, বাদ পড়া ডোজ, হালকা জ্বর বা পার্শ্বপ্রতিক্রিয়ার যত্ন, গর্ভাবস্থার টিটি/টিডি, ভ্রমণের টিকা অথবা নিকটস্থ ইপিআই কেন্দ্র সম্পর্কে যা খুশি জিজ্ঞাসা করুন।',
  },
  wellbeing: {
    en: "I'm doing great, thank you for asking! I'm ready to help keep your family's vaccinations on track. Would you like to check an EPI vaccine schedule, learn about after-shot care, or ask about a specific vaccine?",
    bn: 'আমি খুব ভালো আছি, জিজ্ঞাসা করার জন্য ধন্যবাদ! আপনার পরিবারের টিকাদান সময়মতো রাখতে আমি সাহায্য করতে প্রস্তুত। আপনি কি ইপিআই টিকার সূচি, টিকার পরবর্তী যত্ন, নাকি নির্দিষ্ট কোনো টিকা সম্পর্কে জানতে চান?',
  },
  identity: {
    en: "I'm TikaBot, built into TikaTrack to answer everyday vaccination questions in English and বাংলা. I can explain Bangladesh's national EPI schedule, what to do for missed doses or mild side effects, pregnancy and travel immunisations, and connect insights with a saved family profile on this device.",
    bn: 'আমি টিকাবট — টিকাট্র্যাকের দ্বিভাষিক (বাংলা ও ইংরেজি) টিকাদান সহকারী। বাংলাদেশের জাতীয় ইপিআই সূচি, বাদ পড়া ডোজ বা সাধারণ পার্শ্বপ্রতিক্রিয়ায় করণীয়, গর্ভাবস্থা ও ভ্রমণের টিকা সম্পর্কে আমি তথ্য দিতে পারি এবং আপনার সংরক্ষিত পারিবারিক রেকর্ডের সাথে তথ্য মিলিয়ে জানাতে পারি।',
  },
  gratitude: {
    en: "You're very welcome! If another question comes up before your next clinic visit — whether about dose timing, mild fever, or EPI centres — just type or tap the microphone button anytime.",
    bn: 'আপনাকেও অনেক ধন্যবাদ! পরবর্তী ক্লিনিক ভিজিটের আগে ডোজের সময়, হালকা জ্বর বা ইপিআই কেন্দ্র নিয়ে আর কোনো প্রশ্ন থাকলে যেকোনো সময় লিখে বা মাইক্রোফোন বোতামে চাপ দিয়ে জিজ্ঞাসা করুন।',
  },
  farewell: {
    en: 'Take care and stay protected! Feel free to return anytime whenever your family has an upcoming vaccine milestone.',
    bn: 'ভালো থাকুন এবং সুরক্ষিত থাকুন! পরিবারের পরবর্তী টিকার সময়সূচি বা যেকোনো প্রশ্নে আবার ফিরে আসবেন।',
  },
  affirmation: {
    en: 'Glad that helped! Let me know if you want to check another vaccine, dose spacing, or your saved family schedule.',
    bn: 'তথ্যটি কাজে লেগেছে জেনে ভালো লাগল! অন্য কোনো টিকা, ডোজের ব্যবধান বা পরিবারের সংরক্ষিত সূচি সম্পর্কে জানতে চাইলে বলুন।',
  },
};

export function matchConversationalIntent(
  query: string,
  language: Language,
): BotAnswer | null {
  const raw = (query ?? '').trim();
  if (!raw || isUrgentQuery(raw) || CLINICAL_OR_TRACKER_SIGNAL.test(raw)) {
    return null;
  }

  const normalized = raw
    .toLowerCase()
    .replace(/[!?.।,;:'"()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return null;

  for (const { intent, pattern } of CONVERSATIONAL_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        text: CONVERSATIONAL_REPLIES[intent][language],
        fallback: false,
        confidence: 1,
        passages: [],
        sources: [],
        relatedIds: ['schedule-basic', 'vaccine-safe', 'missed-dose'],
        urgent: false,
        category: 'conversation',
      };
    }
  }

  return null;
}

const DIAGNOSTIC_OR_PRESCRIPTION_PATTERN =
  /\b(diagnos\w*|prescrib\w*|prescription|what medicine|which medicine|which antibiotic|dosage of paracetamol|mg dose|should i give (?:my|the) (?:child|baby)|does my (?:child|baby) have|is my (?:child|baby) safe to skip)\b|রোগ নির্ণয়|কী ওষুধ|কোন ওষুধ|অ্যান্টিবায়োটিক|কতটুকু ওষুধ|প্রেসক্রিপশন|আমার শিশুর কি .* রোগ/i;

export function isDiagnosticOrPrescriptionQuery(query: string): boolean {
  const text = (query ?? '').trim();
  if (!text) return false;
  return DIAGNOSTIC_OR_PRESCRIPTION_PATTERN.test(text);
}

function educationalDisclaimerFor(language: Language): string {
  return language === 'bn'
    ? 'শিক্ষামূলক তথ্য: এটি পেশাদার চিকিৎসা পরামর্শ, রোগ নির্ণয় বা প্রেসক্রিপশন নয়।'
    : 'Educational information only — not medical advice, diagnosis, or a prescription.';
}

function safeReferralFor(language: Language): string {
  return language === 'bn'
    ? 'ব্যক্তিগত চিকিৎসা সিদ্ধান্তের জন্য যোগ্য চিকিৎসকের সাথে পরামর্শ করুন, স্বাস্থ্য বাতায়ন ১৬২৬৩ নম্বরে কল করুন, অথবা জরুরি অবস্থায় ৯৯৯ নম্বরে কল করুন।'
    : 'For individualized medical decisions, consult a qualified healthcare provider, call Bangladesh Health Hotline 16263, or call 999 in an emergency.';
}

/**
 * Answer a question.
 *
 * Handles natural conversational greetings and general assistant queries first,
 * blocks diagnosis/prescription requests safely, then assembles replies from
 * retrieved passages with explicit evidence-status transparency. When nothing
 * clears the confidence floor, the bot explicitly says it cannot verify the
 * information and refers the user to official care.
 */
export function answer(
  query: string,
  language: Language,
  options: { limit?: number; verifiedOnly?: boolean } = {},
): BotAnswer {
  const conversational = matchConversationalIntent(query, language);
  if (conversational) return conversational;

  const urgent = isUrgentQuery(query);
  const disclaimer = educationalDisclaimerFor(language);
  const referral = safeReferralFor(language);

  if (isDiagnosticOrPrescriptionQuery(query) && !urgent) {
    return {
      text:
        language === 'bn'
          ? 'আমি কোনো শিশুর রোগ নির্ণয় করতে, ওষুধ বা ডোজ নির্ধারণ করতে, বা লক্ষণের ভিত্তিতে ব্যক্তিগত চিকিৎসা সিদ্ধান্ত দিতে পারি না। অনুগ্রহ করে একজন যোগ্য চিকিৎসকের সাথে পরামর্শ করুন বা স্বাস্থ্য বাতায়ন ১৬২৬৩ নম্বরে কল করুন।'
          : 'I cannot diagnose a child, prescribe medications or dosages, or make individualized medical decisions from symptoms. Please consult a qualified doctor or call Bangladesh Health Hotline 16263 (or 999 for emergencies).',
      fallback: false,
      confidence: 1,
      passages: [],
      sources: [],
      relatedIds: ['urgent-fever', 'mild-illness'],
      urgent: false,
      category: 'safety-referral',
      evidenceStatus: 'UNVERIFIABLE',
      containsUnverifiedClaims: false,
      educationalDisclaimer: disclaimer,
      safeReferral: referral,
      refusedDiagnostic: true,
    };
  }

  const rawPassages = retrieve(query, { language, limit: options.limit ?? 3 });
  const passages = options.verifiedOnly
    ? rawPassages.filter((passage) => passage.document.approvedForFact)
    : rawPassages;

  // Emergency guidance always goes first and is always shown, even on a weak
  // match: the cost of a false positive here is one extra paragraph.
  const ordered = urgent
    ? [...passages].sort(
        (a, b) => Number(b.document.urgent ?? false) - Number(a.document.urgent ?? false),
      )
    : passages;

  if (ordered.length === 0) {
    return {
      text:
        language === 'bn'
          ? 'আমি যাচাইকৃত সূত্রের ভিত্তিতে এই তথ্যটি নিশ্চিত করতে পারছি না। অনুগ্রহ করে স্বাস্থ্য বাতায়ন ১৬২৬৩ নম্বরে কল করুন অথবা নিকটস্থ ইপিআই কেন্দ্র বা যোগ্য চিকিৎসকের সাথে যোগাযোগ করুন।'
          : 'I cannot verify this information from approved evidence records in TikaTrack. Please consult a qualified healthcare provider, visit your nearest EPI centre, or call 16263.',
      fallback: true,
      confidence: 0,
      passages: [],
      sources: [],
      relatedIds: [],
      urgent,
      evidenceStatus: 'UNVERIFIABLE',
      containsUnverifiedClaims: false,
      educationalDisclaimer: disclaimer,
      safeReferral: referral,
    };
  }

  const top = ordered[0];
  const confidence = Number(
    Math.min(3, top.score / Math.max(Math.sqrt(tokenise(query).length), 1)).toFixed(3),
  );
  const weak = confidence < CONFIDENCE_FLOOR;

  const used = weak ? ordered.slice(0, 1) : ordered.slice(0, 2);
  const containsUnverifiedClaims = used.some((passage) => !passage.document.approvedForFact);
  const hasConflict = used.some((passage) => passage.document.governanceStatus === 'CONFLICTING');
  const evidenceStatus: GovernanceStatus = hasConflict
    ? 'CONFLICTING'
    : containsUnverifiedClaims
      ? used[0].document.governanceStatus
      : 'VERIFIED';

  const parts = used.map((passage) => localise(passage.document, language));

  const sources = [
    ...new Set(used.flatMap((passage) => passage.document.sources).filter(Boolean)),
  ].slice(0, 4);

  const relatedIds = [...new Set(used.flatMap((passage) => passage.document.related))]
    .filter((id) => id !== used[0].document.id)
    .slice(0, 3);

  return {
    text: parts.filter(Boolean).join('\n\n'),
    fallback: weak,
    confidence,
    passages: used,
    sources,
    relatedIds,
    urgent,
    category: top.document.category,
    evidenceStatus,
    containsUnverifiedClaims,
    educationalDisclaimer: disclaimer,
    safeReferral: referral,
  };
}

/** Titles of the retrieved passages, for the "did you mean" list. */
export function answerTitles(result: BotAnswer, language: Language): string[] {
  return result.passages.map((passage) => localiseTitle(passage.document, language));
}

/** Look up a single document by id (used for related-question chips). */
export function getDocument(id: string): KnowledgeDocument | undefined {
  return getKnowledgeBase().find((document) => document.id === id);
}

/** Suggested opening questions, localised. */
export function suggestedQuestions(language: Language, count = 4): string[] {
  return getKnowledgeBase()
    .filter((document) => document.kind === 'faq' && document.priority === 'high')
    .slice(0, count)
    .map((document) => localiseTitle(document, language));
}

/** Confidence bands, so the UI can label a number honestly. */
export function confidenceBand(confidence: number): 'low' | 'medium' | 'high' {
  if (confidence < CONFIDENCE_FLOOR) return 'low';
  if (confidence < CONFIDENCE_STRONG) return 'medium';
  return 'high';
}
