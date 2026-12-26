import {
  CzechCaseInfo,
  CzechCaseKey,
  CzechGrammarInfo,
  LexicalEntry,
  LineAnalysis,
  LineRhymeHighlight,
  LyricSection,
  PartOfSpeech,
  RHYME_COLORS,
  RhymeCategory,
  RhymeGroup,
  RhymeSuggestion,
  SectionRhymeScheme,
  WordOrigin,
} from '../types/barcode';
import { getFullLexicon } from './czechLexicon';
import {
  buildCaseInfo,
  detectCzechCase,
  findWordFormForCase,
  isNonNominativeCase,
} from './czechMorphology';
import {
  analyzeCzechGrammar,
  detectVerbForm,
  getPosShortLabel,
  POS_METADATA,
  posSupportsCase,
} from './czechGrammar';
import { analyzeGrammarWithContext } from './contextTagger';
import {
  analyzePhonetics,
  countLineSyllables,
  getLastWordRange,
  getRhymeGroupKey,
  PhoneticAnalysis,
  scoreRhymeSimilarity,
  tokenizeWords,
} from './czechPhonetics';
import { detectWordLanguage, transcribeEnglishWord } from './englishPhonetics';
import { analyzeWithMajka } from './majkaMorphology';

export interface RhymeQueryOptions {
  syllableWindow?: 1 | 2 | 3 | 4;
  category?: RhymeCategory | 'all';
  posFilter?: PartOfSpeech | 'all';
  targetCase?: CzechCaseKey | 'auto';
  limit?: number;
  customEntries?: LexicalEntry[];
  minScore?: number;
  lineContext?: string;
  manualPosOverride?: PartOfSpeech | 'auto';
  originFilter?: 'all' | 'cs' | 'en' | 'slang';
  queryLanguage?: 'auto' | 'cs' | 'en';
  phoneticOverride?: string;
}

export interface LexiconSearchFilters {
  query?: string;
  syllables?: number | 'any';
  pos?: PartOfSpeech | 'all';
  caseFilter?: CzechCaseKey | 'any';
  onlySlang?: boolean;
  onlyPhrases?: boolean;
  originFilter?: 'all' | 'cs' | 'en' | 'slang';
  customEntries?: LexicalEntry[];
  limit?: number;
}

// Memoized phonetic analysis map for blazing fast live lookups (<10ms)
const phoneticCache = new WeakMap<LexicalEntry, PhoneticAnalysis>();

function getEntryPhonetics(entry: LexicalEntry): PhoneticAnalysis {
  let cached = phoneticCache.get(entry);
  if (!cached) {
    // Curated rap loanwords have custom phonetic pronunciations aligned with Czech rhyming
    cached = analyzePhonetics(entry.phonetic || entry.normalized);
    phoneticCache.set(entry, cached);
  }
  return cached;
}

function getAllEntries(customEntries: LexicalEntry[] = []): LexicalEntry[] {
  const full = getFullLexicon();
  if (!customEntries.length) return full;
  const seen = new Set(full.map((e) => e.normalized));
  const merged = [...full];
  for (const ce of customEntries) {
    if (!seen.has(ce.normalized)) {
      seen.add(ce.normalized);
      merged.push(ce);
    }
  }
  return merged;
}

function entryMatchesCase(entry: LexicalEntry, queryCase: CzechCaseInfo | null): boolean {
  if (!queryCase) return false;
  if (entry.hasCase === false) return false;
  if (!entry.caseTag && (!entry.cases || entry.cases.length === 0)) return false;
  const entryCases = entry.cases && entry.cases.length > 0 ? entry.cases : [entry.caseTag!];
  // Primary match always counts
  if (entryCases.includes(queryCase.caseKey)) return true;
  // For multi-case oblique queries, only cross-match oblique cases of the SAME number
  // (prevents e.g. 3. j. "králi" from counting 1./5. mn. "sály" as same-case match).
  if (queryCase.cases.length > 1) {
    const queryIsOblique = queryCase.caseNumber !== 1;
    return queryCase.cases.some((qc) => {
      if (queryIsOblique && (qc === 'nom_sg' || qc === 'nom_pl' || qc === 'voc_pl')) return false;
      if (queryCase.number === 'sg' && qc.endsWith('_pl')) return false;
      if (queryCase.number === 'pl' && qc.endsWith('_sg')) return false;
      return entryCases.includes(qc);
    });
  }
  return false;
}

function classifySuggestion(
  entry: LexicalEntry,
  score: number,
  matchedSyllables: number,
  isExact: boolean,
  isMultisyllabic: boolean,
  isAssonance: boolean,
  isConsonance: boolean
): { category: RhymeCategory; matchLabel: string } {
  if (entry.isPhrase) {
    return {
      category: 'phrase',
      matchLabel: isExact && matchedSyllables >= 2 ? `${matchedSyllables}-syl phrase` : 'Phrase rhyme',
    };
  }
  if (entry.isSlang && score >= 62) {
    return {
      category: 'slang',
      matchLabel: isExact ? 'Exact slang' : 'Near slang',
    };
  }
  if (isMultisyllabic && matchedSyllables >= 2 && score >= 82) {
    return {
      category: 'multisyllabic',
      matchLabel: `${matchedSyllables}-syllable`,
    };
  }
  if (isExact && score >= 88) {
    return { category: 'exact', matchLabel: 'Exact rhyme' };
  }
  if (isAssonance) {
    return { category: 'near', matchLabel: 'Assonance' };
  }
  if (isConsonance) {
    return { category: 'near', matchLabel: 'Slant rhyme' };
  }
  return { category: 'near', matchLabel: 'Near rhyme' };
}

/**
 * Core Czech rhyme finder.
 * Ranks candidates strictly by phonetic similarity first, while prioritizing
 * matching grammatical cases when the query word is inflected (e.g. ulicema,
 * hlavama, ulicích, městech, rokem, kroků, hlavu).
 */
export function findRhymes(
  rawQuery: string,
  options: RhymeQueryOptions = {}
): {
  queryWord: string;
  baseQueryWord: string;
  inflectedFromBase: boolean;
  queryPhonetics: PhoneticAnalysis;
  queryGrammar: CzechGrammarInfo;
  queryCase: CzechCaseInfo | null;
  suggestions: RhymeSuggestion[];
  countsByCategory: Record<RhymeCategory | 'all', number>;
  detectedLanguage: 'cs' | 'en' | 'slang';
  isCustomPhonetic: boolean;
} {
  const {
    syllableWindow = 2,
    category = 'all',
    posFilter = 'all',
    targetCase = 'auto',
    limit = 60,
    customEntries = [],
    minScore = 54,
    lineContext,
    manualPosOverride = 'auto',
    originFilter = 'all',
    queryLanguage = 'auto',
    phoneticOverride,
  } = options;

  const trimmed = rawQuery.trim();
  const words = tokenizeWords(trimmed);
  const baseQueryWord = words.length > 0 ? words[words.length - 1] : '';
  const baseWordNorm = baseQueryWord.toLowerCase();

  const emptyCounts: Record<RhymeCategory | 'all', number> = {
    all: 0,
    exact: 0,
    near: 0,
    multisyllabic: 0,
    phrase: 0,
    internal: 0,
    slang: 0,
    sameCase: 0,
  };

  const allEntries = getAllEntries(customEntries);
  const knownQueryEntry = allEntries.find((e) => e.normalized === baseWordNorm) ?? null;

  // Language detection & phonetic transcription
  const isEnQuery =
    queryLanguage === 'en' ||
    (queryLanguage !== 'cs' && (knownQueryEntry?.origin === 'en' || detectWordLanguage(baseWordNorm) === 'en'));

  const detectedLanguage: 'cs' | 'en' | 'slang' = isEnQuery
    ? 'en'
    : knownQueryEntry?.origin === 'slang' || knownQueryEntry?.isSlang
    ? 'slang'
    : 'cs';

  let effectivePhoneticStr = '';
  let isCustomPhonetic = false;

  if (phoneticOverride && phoneticOverride.trim().length > 0) {
    effectivePhoneticStr = phoneticOverride.trim().toLowerCase();
    isCustomPhonetic = true;
  } else if (isEnQuery) {
    effectivePhoneticStr = knownQueryEntry?.phonetic || transcribeEnglishWord(baseWordNorm);
  } else if (knownQueryEntry?.phonetic) {
    effectivePhoneticStr = knownQueryEntry.phonetic;
  } else {
    effectivePhoneticStr = words.length > 1 ? baseWordNorm : trimmed;
  }

  let lastOnlyPh = analyzePhonetics(effectivePhoneticStr);
  lastOnlyPh = {
    ...lastOnlyPh,
    normalized: baseWordNorm,
    original: trimmed,
  };
  const queryPhonetics = words.length > 1 ? analyzePhonetics(trimmed) : lastOnlyPh;

  if (!baseWordNorm || lastOnlyPh.syllables.length === 0) {
    return {
      queryWord: '',
      baseQueryWord: '',
      inflectedFromBase: false,
      queryPhonetics: lastOnlyPh,
      queryGrammar: analyzeCzechGrammar(''),
      queryCase: null,
      suggestions: [],
      countsByCategory: emptyCounts,
      detectedLanguage,
      isCustomPhonetic,
    };
  }

  let effectiveWord = baseQueryWord;
  let effectiveNorm = baseWordNorm;
  let inflectedFromBase = false;

  // Use contextual line tagger if lineContext is provided, falling back to lexicon or morphology
  let queryGrammar = analyzeGrammarWithContext(baseWordNorm, lineContext, knownQueryEntry);
  if (isEnQuery) {
    queryGrammar = {
      ...queryGrammar,
      origin: 'en',
    };
  }

  // Enrich with Majka morphology from FI MUNI
  const majka = analyzeWithMajka(baseWordNorm);
  if (majka.lemma) {
    queryGrammar.majkaLemma = majka.lemma;
    queryGrammar.majkaTag = majka.tag;
  }

  // Manual POS override selected by user in UI
  if (manualPosOverride && manualPosOverride !== 'auto') {
    const overridePos = manualPosOverride;
    const overrideSupportsCase = posSupportsCase(overridePos);
    const overrideMeta = POS_METADATA[overridePos];
    const overrideCase = overrideSupportsCase
      ? (queryGrammar.caseInfo ?? detectCzechCase(baseWordNorm))
      : null;
    queryGrammar = {
      pos: overridePos,
      posLabel: overrideMeta.label,
      posShortLabel: overrideMeta.shortLabel,
      flexionType: overrideSupportsCase ? 'declinable' : overridePos === 'verb' ? 'conjugable' : 'indeclinable',
      hasCase: overrideSupportsCase,
      caseInfo: overrideCase,
      verbInfo: overridePos === 'verb' ? (queryGrammar.verbInfo ?? detectVerbForm(baseWordNorm)) : null,
      summary: `${overrideMeta.label} · ${overrideSupportsCase ? (overrideCase ? `${overrideCase.label} (${overrideCase.question})` : 'skloňuje se') : overridePos === 'verb' ? 'časuje se (bez pádu)' : 'neohebné (bez pádu)'}`,
      origin: queryGrammar.origin,
      isContextual: false,
      majkaLemma: queryGrammar.majkaLemma,
      majkaTag: queryGrammar.majkaTag,
    };
  }

  let queryCase: CzechCaseInfo | null = queryGrammar.caseInfo;
  if (!queryCase && majka.caseInfo && queryGrammar.hasCase) {
    queryCase = majka.caseInfo;
    queryGrammar.caseInfo = majka.caseInfo;
  }

  if (targetCase !== 'auto' && queryGrammar.hasCase) {
    const inflectedEntry = findWordFormForCase(allEntries, baseWordNorm, targetCase);
    if (inflectedEntry) {
      effectiveWord = inflectedEntry.word;
      effectiveNorm = inflectedEntry.normalized;
      inflectedFromBase = effectiveNorm !== baseWordNorm;
      lastOnlyPh = getEntryPhonetics(inflectedEntry);
      queryCase = buildCaseInfo(
        targetCase,
        [targetCase],
        Boolean(inflectedEntry.isColloquial)
      );
      queryGrammar = {
        ...queryGrammar,
        caseInfo: queryCase,
        summary: `${queryGrammar.posLabel} · ${queryCase.label} (${queryCase.question})${queryCase.isColloquial ? ' · hovor.' : ''}`,
      };
    } else {
      queryCase = buildCaseInfo(targetCase, [targetCase], false);
      queryGrammar = {
        ...queryGrammar,
        caseInfo: queryCase,
        summary: `${queryGrammar.posLabel} · ${queryCase.label} (${queryCase.question})`,
      };
    }
  } else if (targetCase !== 'auto' && !queryGrammar.hasCase) {
    // Non-case words (verbs, adverbs, prepositions, conjunctions, particles, interjections, indeclinable)
    // cannot be inflected into grammatical cases — keep queryCase null.
    queryCase = null;
  }

  const prioritizeSameCase = Boolean(
    queryCase && ((targetCase !== 'auto' && queryGrammar.hasCase) || isNonNominativeCase(queryCase))
  );
  const queryNorm = queryPhonetics.normalized;

  const candidates: (RhymeSuggestion & {
    freq: number;
    exactRank: number;
    isBaseForm: boolean;
    exactPrimaryCase: boolean;
  })[] = [];

  for (const entry of allEntries) {
    // Skip self and phrases whose final word simply echoes the query word (e.g. "temná noc" for "noc")
    if (
      entry.normalized === queryNorm ||
      entry.normalized === effectiveNorm ||
      (targetCase !== 'auto' && entry.normalized === baseWordNorm && targetCase !== 'nom_sg')
    ) {
      continue;
    }
    if (posFilter !== 'all' && entry.pos !== posFilter) {
      continue;
    }
    if (originFilter && originFilter !== 'all') {
      const candOrigin = entry.origin ?? (entry.isSlang ? 'slang' : 'cs');
      if (originFilter === 'cs' && candOrigin !== 'cs') continue;
      if (originFilter === 'en' && candOrigin !== 'en') continue;
      if (originFilter === 'slang' && candOrigin !== 'slang' && !entry.isSlang) continue;
    }
    if (entry.isPhrase) {
      const entryWords = entry.normalized.split(' ');
      if (entryWords[entryWords.length - 1] === effectiveNorm) {
        continue;
      }
    }

    const entryPh = getEntryPhonetics(entry);
    // Score primarily on the effective final word (inflected when targetCase selected)
    const baseRes = scoreRhymeSimilarity(lastOnlyPh, entryPh, syllableWindow);

    let bestRes = baseRes;
    if (words.length > 1 && targetCase === 'auto') {
      const fullRes = scoreRhymeSimilarity(queryPhonetics, entryPh, syllableWindow);
      if (fullRes.score > bestRes.score) {
        bestRes = fullRes;
      }
    }

    if (bestRes.score < minScore) continue;

    const classified = classifySuggestion(
      entry,
      bestRes.score,
      bestRes.matchedSyllables,
      bestRes.isExact,
      bestRes.isMultisyllabic,
      bestRes.isAssonance,
      bestRes.isConsonance
    );

    const exactRank = bestRes.isMultisyllabic
      ? 3
      : bestRes.isExact
        ? 2
        : bestRes.score >= 72
          ? 1
          : 0;

    const sameCaseMatch = entryMatchesCase(entry, queryCase);
    const exactPrimaryCase = Boolean(queryCase && entry.hasCase !== false && entry.caseTag === queryCase.caseKey);
    const samePosMatch = entry.pos === queryGrammar.pos;

    candidates.push({
      word: entry.word,
      category: classified.category,
      score: bestRes.score,
      syllables: entry.syllables,
      matchedSyllables: bestRes.matchedSyllables,
      phonetic: entry.phonetic,
      pos: entry.pos,
      posShortLabel: getPosShortLabel(entry.pos),
      origin: entry.origin ?? (entry.isSlang ? 'slang' : 'cs'),
      isPhrase: Boolean(entry.isPhrase),
      isSlang: Boolean(entry.isSlang),
      isCustom: Boolean(entry.isCustom),
      matchLabel: classified.matchLabel,
      hasCase: entry.hasCase,
      caseTag: entry.hasCase === false ? undefined : entry.caseTag,
      cases: entry.hasCase === false ? undefined : entry.cases,
      caseLabel: entry.hasCase === false ? undefined : entry.caseLabel,
      verbShortLabel: entry.verbShortLabel,
      isColloquial: entry.isColloquial,
      sameCaseMatch,
      samePosMatch,
      freq: entry.frequency ?? 3,
      exactRank,
      isBaseForm: !entry.isInflected,
      exactPrimaryCase,
    });
  }

  // Sort strictly by phonetic rhyme quality FIRST so every top suggestion truly rhymes,
  // using grammatical case match only as a tie-breaker among equally strong rhymes.
  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.exactRank !== a.exactRank) return b.exactRank - a.exactRank;
    if (prioritizeSameCase) {
      const aMatch = a.sameCaseMatch ? 1 : 0;
      const bMatch = b.sameCaseMatch ? 1 : 0;
      if (bMatch !== aMatch) return bMatch - aMatch;
      if (a.exactPrimaryCase !== b.exactPrimaryCase) return b.exactPrimaryCase ? 1 : -1;
    } else if (a.isBaseForm !== b.isBaseForm) {
      return b.isBaseForm ? 1 : -1;
    }
    if (b.matchedSyllables !== a.matchedSyllables) return b.matchedSyllables - a.matchedSyllables;
    const aPhrase = a.isPhrase ? 1 : 0;
    const bPhrase = b.isPhrase ? 1 : 0;
    if (aPhrase !== bPhrase) return aPhrase - bPhrase;
    const aSylDiff = Math.abs(a.syllables - lastOnlyPh.syllableCount);
    const bSylDiff = Math.abs(b.syllables - lastOnlyPh.syllableCount);
    if (aSylDiff !== bSylDiff) return aSylDiff - bSylDiff;
    const aFunc = a.pos === 'prep' || a.pos === 'conj' || a.pos === 'part' ? 1 : 0;
    const bFunc = b.pos === 'prep' || b.pos === 'conj' || b.pos === 'part' ? 1 : 0;
    if (aFunc !== bFunc) return aFunc - bFunc;
    if (b.freq !== a.freq) return b.freq - a.freq;
    return a.syllables - b.syllables;
  });

  // Derive compact single/two-syllable INTERNAL rhyme picks (true rhymes only, >= 78%)
  const internalPool = candidates
    .filter((c) => !c.isPhrase && c.syllables <= 2 && c.score >= 78)
    .slice(0, 14)
    .map((c) => ({
      ...c,
      category: 'internal' as RhymeCategory,
      matchLabel: 'Mid-line fit',
    }));

  const sameCasePool = candidates.filter((c) => c.sameCaseMatch);
  const strongAllPool = candidates.filter((c) => c.score >= 70);
  const effectiveAllPool = strongAllPool.length > 0 ? strongAllPool : candidates;
  const strongSamePool = sameCasePool.filter((c) => c.score >= 70);
  const effectiveSamePool = strongSamePool.length > 0 ? strongSamePool : sameCasePool;

  // Count per category
  const countsByCategory: Record<RhymeCategory | 'all', number> = {
    all: effectiveAllPool.length,
    exact: 0,
    near: 0,
    multisyllabic: 0,
    phrase: 0,
    internal: internalPool.length,
    slang: 0,
    sameCase: effectiveSamePool.length,
  };

  for (const c of candidates) {
    countsByCategory[c.category] += 1;
    if (c.category === 'multisyllabic' && c.score >= 88) {
      countsByCategory.exact += 1;
    }
  }

  let filtered: RhymeSuggestion[];
  if (category === 'all') {
    filtered = effectiveAllPool;
  } else if (category === 'sameCase') {
    filtered = effectiveSamePool;
  } else if (category === 'internal') {
    filtered = internalPool;
  } else if (category === 'exact') {
    filtered = candidates.filter(
      (c) => c.category === 'exact' || (c.category === 'multisyllabic' && c.score >= 88)
    );
  } else {
    filtered = candidates.filter((c) => c.category === category);
  }

  return {
    queryWord: effectiveWord,
    baseQueryWord,
    inflectedFromBase,
    queryPhonetics: lastOnlyPh,
    queryGrammar,
    queryCase,
    suggestions: filtered.slice(0, limit),
    countsByCategory,
    detectedLanguage,
    isCustomPhonetic,
  };
}

/**
 * Independent Czech vocabulary search (Dictionary tab).
 */
export function searchLexicon(filters: LexiconSearchFilters = {}): LexicalEntry[] {
  const {
    query = '',
    syllables = 'any',
    pos = 'all',
    caseFilter = 'any',
    onlySlang = false,
    onlyPhrases = false,
    originFilter = 'all',
    customEntries = [],
    limit = 80,
  } = filters;

  const q = query.toLowerCase().trim();
  const entries = getAllEntries(customEntries);

  const matched = entries.filter((entry) => {
    if (syllables !== 'any' && entry.syllables !== syllables) return false;
    if (pos !== 'all' && entry.pos !== pos) return false;
    if (caseFilter !== 'any') {
      const entryCases = entry.cases && entry.cases.length > 0
        ? entry.cases
        : entry.caseTag
          ? [entry.caseTag]
          : [];
      if (!entryCases.includes(caseFilter)) return false;
    }
    if (onlySlang && !entry.isSlang) return false;
    if (onlyPhrases && !entry.isPhrase) return false;
    if (originFilter && originFilter !== 'all') {
      const candOrigin = entry.origin ?? (entry.isSlang ? 'slang' : 'cs');
      if (originFilter === 'cs' && candOrigin !== 'cs') return false;
      if (originFilter === 'en' && candOrigin !== 'en') return false;
      if (originFilter === 'slang' && candOrigin !== 'slang' && !entry.isSlang) return false;
    }
    if (!q) return true;
    return (
      entry.normalized.includes(q) ||
      entry.phonetic.includes(q) ||
      (entry.lemma?.toLowerCase().includes(q) ?? false)
    );
  });

  matched.sort((a, b) => {
    // Prefix matches first when query provided
    if (q) {
      const aStarts = a.normalized.startsWith(q) ? 0 : 1;
      const bStarts = b.normalized.startsWith(q) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
    }
    // Prefer base forms when browsing without a specific case filter
    if (caseFilter === 'any' && !q && Boolean(a.isInflected) !== Boolean(b.isInflected)) {
      return a.isInflected ? 1 : -1;
    }
    return (b.frequency ?? 3) - (a.frequency ?? 3);
  });

  return matched.slice(0, limit);
}

/**
 * Analyze a single lyric line: word count, exact syllables, ending word/phrase,
 * phonetic transcription, and internal rhyme pairs inside the line.
 */
export function analyzeLine(text: string): LineAnalysis {
  const words = tokenizeWords(text);
  const syllableCount = countLineSyllables(text);
  const endingWord = words.length > 0 ? words[words.length - 1] : '';
  const endingPhrase = words.length >= 2 ? words.slice(-2).join(' ') : endingWord;

  const endingNorm = endingWord.toLowerCase();
  const isEnEnding = detectWordLanguage(endingNorm) === 'en';
  const phStr = isEnEnding ? transcribeEnglishWord(endingNorm) : endingWord;
  const ph = analyzePhonetics(phStr);
  const knownEndingEntry = endingNorm
    ? (getFullLexicon().find((e) => e.normalized === endingNorm) ?? null)
    : null;
  const endingGrammar = endingWord ? analyzeGrammarWithContext(endingWord, text, knownEndingEntry) : undefined;
  if (endingGrammar && isEnEnding) {
    endingGrammar.origin = 'en';
  }

  // Detect internal rhymes among non-identical words inside the line
  const internalRhymes: { wordA: string; wordB: string; score: number }[] = [];
  const analyzed = words
    .filter((w) => w.length >= 3)
    .map((w) => {
      const norm = w.toLowerCase();
      const isWEn = detectWordLanguage(norm) === 'en';
      const wPhStr = isWEn ? transcribeEnglishWord(norm) : norm;
      return { w, ph: analyzePhonetics(wPhStr) };
    });

  const pairSeen = new Set<string>();
  for (let i = 0; i < analyzed.length; i++) {
    for (let j = i + 1; j < analyzed.length; j++) {
      const a = analyzed[i];
      const b = analyzed[j];
      if (a.w === b.w) continue;
      const key = a.w < b.w ? `${a.w}|${b.w}` : `${b.w}|${a.w}`;
      if (pairSeen.has(key)) continue;
      const res = scoreRhymeSimilarity(a.ph, b.ph, 2);
      if (res.score >= 80) {
        pairSeen.add(key);
        internalRhymes.push({ wordA: a.w, wordB: b.w, score: res.score });
      }
    }
  }
  internalRhymes.sort((a, b) => b.score - a.score);

  return {
    text,
    wordCount: words.length,
    syllableCount,
    endingWord,
    endingPhrase,
    phoneticWord: ph.phonetic,
    phoneticTail: ph.displayTail,
    internalRhymes: internalRhymes.slice(0, 5),
    endingGrammar,
  };
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function detectPatternLabel(letters: string[]): string {
  if (letters.length === 0) return 'Empty';
  const matched = letters.filter((l) => l !== 'X');
  if (matched.length < 2) return 'Free';
  if (letters.length >= 4 && !letters.slice(0, 4).includes('X')) {
    const str4 = letters.slice(0, 4).join('');
    if (/^AAAA/.test(str4)) return 'AAAA';
    if (/^AABB/.test(str4)) return 'AABB';
    if (/^ABAB/.test(str4)) return 'ABAB';
    if (/^ABBA/.test(str4)) return 'ABBA';
    if (/^AABA/.test(str4)) return 'AABA';
    if (/^ABCB/.test(str4)) return 'ABCB';
  }
  if (letters.length >= 4 && letters[1] === letters[3] && letters[1] !== 'X') {
    return 'ABCB';
  }
  if (letters.length >= 2 && letters[0] === letters[1] && letters[0] !== 'X') {
    return 'AA';
  }
  if (letters.length >= 3 && letters[0] === letters[2] && letters[0] !== 'X') {
    return 'ABA';
  }
  return 'Free';
}

/**
 * Analyze rhyming line endings across all sections of a song.
 * Assigns consistent color groups to rhyming endings (only highlights keys shared by 2+ lines in a section).
 */
export function analyzeDocumentRhymes(sections: LyricSection[]): {
  highlightsByLineId: Record<string, LineRhymeHighlight>;
  groups: RhymeGroup[];
  schemesBySectionId: Record<string, SectionRhymeScheme>;
} {
  const highlightsByLineId: Record<string, LineRhymeHighlight> = {};
  const groups: RhymeGroup[] = [];
  const schemesBySectionId: Record<string, SectionRhymeScheme> = {};

  let globalGroupCounter = 0;

  for (const section of sections) {
    const keyToLines = new Map<
      string,
      { lineId: string; word: string; start: number; end: number; tail: string }[]
    >();
    const nonEmptyOrdered: { lineId: string; key: string }[] = [];

    for (const line of section.lines) {
      const range = getLastWordRange(line.text);
      if (!range) continue;
      const key = getRhymeGroupKey(range.word);
      if (!key) continue;
      const ph = analyzePhonetics(range.word);
      nonEmptyOrdered.push({ lineId: line.id, key });
      const list = keyToLines.get(key) ?? [];
      list.push({
        lineId: line.id,
        word: range.word,
        start: range.start,
        end: range.end,
        tail: ph.displayTail,
      });
      keyToLines.set(key, list);
    }

    // Assign section-local letters for scheme detection
    const keyToLetter = new Map<string, string>();
    let letterIdx = 0;
    const rawLetters: string[] = [];

    for (const item of nonEmptyOrdered) {
      const count = keyToLines.get(item.key)?.length ?? 0;
      if (count >= 2) {
        if (!keyToLetter.has(item.key)) {
          keyToLetter.set(item.key, LETTERS[letterIdx % LETTERS.length]);
          letterIdx += 1;
        }
        rawLetters.push(keyToLetter.get(item.key)!);
      } else {
        rawLetters.push('X');
      }
    }

    schemesBySectionId[section.id] = {
      sectionId: section.id,
      pattern: detectPatternLabel(rawLetters),
      rawLetters,
      lineCount: nonEmptyOrdered.length,
    };

    // Only highlight actual rhyme groups (2+ lines sharing the phonetic ending in this section)
    let sectionColorIdx = 0;
    for (const [key, entries] of keyToLines.entries()) {
      if (entries.length < 2) continue;
      const colorHex = RHYME_COLORS[sectionColorIdx % RHYME_COLORS.length];
      const label = keyToLetter.get(key) ?? 'A';
      sectionColorIdx += 1;

      const groupId = globalGroupCounter++;
      groups.push({
        id: groupId,
        colorHex,
        label,
        vowelKey: key,
        lineIds: entries.map((e) => e.lineId),
      });

      for (const e of entries) {
        highlightsByLineId[e.lineId] = {
          lineId: e.lineId,
          sectionId: section.id,
          word: e.word,
          charStart: e.start,
          charEnd: e.end,
          groupId,
          label,
          colorHex,
          phoneticTail: e.tail,
        };
      }
    }
  }

  return { highlightsByLineId, groups, schemesBySectionId };
}
