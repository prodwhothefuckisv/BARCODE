/**
 * Context-aware Czech syntactic parser and Part-of-Speech (POS) tagger for rap lyrics.
 *
 * In real songwriting (e.g. "Ubalim si špeka, ubalim to na backa"), words often appear:
 *   - without full diacritics ("ubalim" instead of "ubalím")
 *   - in distinctive syntactic patterns (reflexive clitics "si", "se"; direct objects "to", "ho")
 *   - after prepositions ("na backa", "do basy", "s fízlama")
 *   - as English rap loanwords inflected into Czech cases ("backa" = acc_sg, "weedem" = ins_sg)
 *
 * This tagger combines:
 *   1. Token-level neighborhood parsing (preceding prepositions, modal auxiliaries, clitics)
 *   2. Verbal stem + inflection recognition (even for informal unaccented rap lyrics)
 *   3. Prepositional case government (předložkové vazby pro 2., 3., 4., 6., 7. pád)
 *   4. English loanword & slang morphological disambiguation
 */

import {
  CzechCaseInfo,
  CzechGrammarInfo,
  LexicalEntry,
  PartOfSpeech,
  VerbFormInfo,
  WordOrigin,
} from '../types/barcode';
import {
  analyzeCzechGrammar,
  getPosLabel,
  getPosShortLabel,
  POS_METADATA,
  posSupportsCase,
} from './czechGrammar';
import { buildCaseInfo, detectCzechCase } from './czechMorphology';
import { tokenizeWords } from './czechPhonetics';

/** Reflexive and pronominal clitics that bind tightly to verbs in Czech */
const VERB_CLITICS_SET = new Set([
  'si', 'se', 'to', 'ho', 'jí', 'mi', 'ti', 'mu', 'nás', 'vás', 'je', 'mě', 'tě',
]);

/** Modal verbs and auxiliaries that govern an infinitive */
const MODAL_AUX_SET = new Set([
  'chci', 'chceš', 'chce', 'chceme', 'chcete', 'chtějí', 'chcou',
  'musím', 'musis', 'musíš', 'musí', 'musime', 'musíme', 'musite', 'musíte',
  'můžu', 'muzu', 'můžeš', 'muzes', 'může', 'muze', 'můžem', 'muzem', 'můžeme', 'můžete',
  'budu', 'budeš', 'budes', 'bude', 'budeme', 'budete', 'budou',
  'bych', 'bys', 'by', 'bychom', 'byste',
  'mám', 'mam', 'máš', 'mas', 'má', 'ma', 'máme', 'máte', 'mají', 'maji',
  'zkus', 'zkusím', 'zkusim', 'zkusíme', 'zkusime', 'nech', 'nechci',
]);

/** Subject personal pronouns that frequently introduce a verb predicate */
const SUBJECT_PRONOUNS_SET = new Set([
  'já', 'ja', 'ty', 'on', 'ona', 'ono', 'my', 'vy', 'oni', 'ony',
]);

/** Preposition government map (Předložkové vazby) */
interface PrepGov {
  caseNum: 2 | 3 | 4 | 6 | 7;
  primaryKey: 'gen_sg' | 'dat_sg' | 'acc_sg' | 'loc_sg' | 'ins_sg';
  label: string;
}

const PREPOSITION_GOVERNANCE: Record<string, PrepGov> = {
  // Genitive (2. pád)
  do: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },
  od: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },
  ode: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },
  z: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },
  ze: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },
  bez: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },
  beze: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },
  u: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },
  kolem: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },
  okolo: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },
  podle: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },
  vedle: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },
  místo: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },
  během: { caseNum: 2, primaryKey: 'gen_sg', label: '2. pád (koho, čeho)' },

  // Dative (3. pád)
  k: { caseNum: 3, primaryKey: 'dat_sg', label: '3. pád (komu, čemu)' },
  ke: { caseNum: 3, primaryKey: 'dat_sg', label: '3. pád (komu, čemu)' },
  ku: { caseNum: 3, primaryKey: 'dat_sg', label: '3. pád (komu, čemu)' },
  proti: { caseNum: 3, primaryKey: 'dat_sg', label: '3. pád (komu, čemu)' },
  naproti: { caseNum: 3, primaryKey: 'dat_sg', label: '3. pád (komu, čemu)' },
  díky: { caseNum: 3, primaryKey: 'dat_sg', label: '3. pád (komu, čemu)' },
  diky: { caseNum: 3, primaryKey: 'dat_sg', label: '3. pád (komu, čemu)' },
  kvůli: { caseNum: 3, primaryKey: 'dat_sg', label: '3. pád (komu, čemu)' },
  kvuli: { caseNum: 3, primaryKey: 'dat_sg', label: '3. pád (komu, čemu)' },

  // Accusative (4. pád)
  pro: { caseNum: 4, primaryKey: 'acc_sg', label: '4. pád (koho, co)' },
  přes: { caseNum: 4, primaryKey: 'acc_sg', label: '4. pád (koho, co)' },
  pres: { caseNum: 4, primaryKey: 'acc_sg', label: '4. pád (koho, co)' },
  skrz: { caseNum: 4, primaryKey: 'acc_sg', label: '4. pád (koho, co)' },
  skrze: { caseNum: 4, primaryKey: 'acc_sg', label: '4. pád (koho, co)' },
  // "na" with direction or accusative idiom ("na backa", "na špeka", "na padesát procent")
  na: { caseNum: 4, primaryKey: 'acc_sg', label: '4. pád (koho, co)' },

  // Locative (6. pád)
  v: { caseNum: 6, primaryKey: 'loc_sg', label: '6. pád (o kom, o čem)' },
  ve: { caseNum: 6, primaryKey: 'loc_sg', label: '6. pád (o kom, o čem)' },
  po: { caseNum: 6, primaryKey: 'loc_sg', label: '6. pád (o kom, o čem)' },
  při: { caseNum: 6, primaryKey: 'loc_sg', label: '6. pád (o kom, o čem)' },
  pri: { caseNum: 6, primaryKey: 'loc_sg', label: '6. pád (o kom, o čem)' },

  // Instrumental (7. pád)
  s: { caseNum: 7, primaryKey: 'ins_sg', label: '7. pád (kým, čím)' },
  se: { caseNum: 7, primaryKey: 'ins_sg', label: '7. pád (kým, čím)' },
  před: { caseNum: 7, primaryKey: 'ins_sg', label: '7. pád (kým, čím)' },
  pred: { caseNum: 7, primaryKey: 'ins_sg', label: '7. pád (kým, čím)' },
  přede: { caseNum: 7, primaryKey: 'ins_sg', label: '7. pád (kým, čím)' },
  pod: { caseNum: 7, primaryKey: 'ins_sg', label: '7. pád (kým, čím)' },
  pode: { caseNum: 7, primaryKey: 'ins_sg', label: '7. pád (kým, čím)' },
  nad: { caseNum: 7, primaryKey: 'ins_sg', label: '7. pád (kým, čím)' },
  nade: { caseNum: 7, primaryKey: 'ins_sg', label: '7. pád (kým, čím)' },
  mezi: { caseNum: 7, primaryKey: 'ins_sg', label: '7. pád (kým, čím)' },
};

/**
 * Strips Czech diacritics for relaxed matching of informal rap lyrics
 */
export function removeCzechDiacritics(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Detects if an inflected token looks like an informal or accented Czech verb.
 * Suffixes recognized include both proper diacritics (-ím, -ám) and unaccented rap forms (-im, -am).
 */
export function detectCzechVerbPattern(
  word: string
): { isVerb: boolean; verbInfo: VerbFormInfo | null } {
  const w = word.toLowerCase().trim();
  if (w.length < 3) return { isVerb: false, verbInfo: null };

  // Common verbal prefixes in Czech
  const hasVerbPrefix = /^(u|vy|za|po|od|při|pri|do|na|roz|pře|pre|pro|z|s|ob|ne)/.test(w);

  // 1st person singular: -ím, -im, -ám, -am, -uju, -uji, -iju, -eju, -u
  if (/(ím|im|ám|am|uju|uji|iju|eju)$/.test(w) || (hasVerbPrefix && w.endsWith('u') && w.length >= 4)) {
    return {
      isVerb: true,
      verbInfo: { form: 'present', label: '1. os. j. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'sg' },
    };
  }

  // 2nd person singular: -íš, -is, -áš, -as, -eš, -es, -uješ, -ujes
  if (/(íš|is|áš|as|eš|es|uješ|ujes|iješ|ijes)$/.test(w) && w.length >= 3) {
    return {
      isVerb: true,
      verbInfo: { form: 'present', label: '2. os. j. č. · přít. čas', shortLabel: 'přít.', person: 2, number: 'sg' },
    };
  }

  // 1st person plural: -íme, -ime, -áme, -ame, -eme, -ujeme, -ujume
  if (/(íme|ime|áme|ame|eme|ujeme)$/.test(w) && w.length >= 4) {
    return {
      isVerb: true,
      verbInfo: { form: 'present', label: '1. os. mn. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'pl' },
    };
  }

  // 2nd person plural: -íte, -ite, -áte, -ate, -ete, -ujete
  if (/(íte|ite|áte|ate|ete|ujete)$/.test(w) && w.length >= 4) {
    return {
      isVerb: true,
      verbInfo: { form: 'present', label: '2. os. mn. č. · přít. čas', shortLabel: 'přít.', person: 2, number: 'pl' },
    };
  }

  // 3rd person plural: -ají, -aji, -ejí, -eji, -ějí, -ujou, -ijou, -ou
  if (/(ají|aji|ejí|eji|ějí|ujou|ijou|ou)$/.test(w) && w.length >= 4) {
    return {
      isVerb: true,
      verbInfo: { form: 'present', label: '3. os. mn. č. · přít. čas', shortLabel: 'přít.', person: 3, number: 'pl' },
    };
  }

  // Infinitive: -it, -at, -et, -ět, -out, -nout, -ovat, -ct, -ci
  if (/(ovat|nout|out|ět|et|it|at|ct|ci)$/.test(w) && w.length >= 4) {
    return {
      isVerb: true,
      verbInfo: { form: 'infinitive', label: 'infinitiv', shortLabel: 'inf.' },
    };
  }

  // Past participle: -al, -il, -el, -ěl, -nul, -ala, -ila, -eli, -ali, -li
  if (/(oval|oval|nul|nula|nuli|aly|ali|ala|alo|ili|ila|ilo|eli|ela|elo)$/.test(w) && w.length >= 4) {
    return {
      isVerb: true,
      verbInfo: { form: 'past', label: 'minulý čas', shortLabel: 'min.' },
    };
  }

  return { isVerb: false, verbInfo: null };
}

/**
 * Tokenize a line into words while keeping relative positions.
 */
function extractLineTokens(line: string): string[] {
  return tokenizeWords(line.toLowerCase());
}

/**
 * Determine the syntactic role of a target word within its line context.
 *
 * Example:
 *   Line: "Ubalim si špeka, ubalim to na backa"
 *   Target "ubalim": followed by "si" / "to" -> VERB (1. os. j. č.)
 *   Target "špeka": object after "ubalim si" -> NOUN (4. pád j. č.)
 *   Target "backa": governed by "na" -> NOUN (4. pád j. č., English origin)
 */
export function analyzeGrammarWithContext(
  targetWord: string,
  lineContext?: string,
  knownEntry?: LexicalEntry | null
): CzechGrammarInfo {
  const w = targetWord.toLowerCase().trim();
  if (!w) {
    return analyzeCzechGrammar('', knownEntry);
  }

  const origin: WordOrigin = knownEntry?.origin ?? (knownEntry?.isSlang ? 'slang' : 'cs');

  // If word is multiword phrase, handle via standard grammar analyzer
  if (w.includes(' ') || knownEntry?.isPhrase) {
    return analyzeCzechGrammar(targetWord, knownEntry);
  }

  // Tokenize the context line if provided
  let tokens: string[] = [];
  let targetIndex = -1;

  if (lineContext && lineContext.trim().length > 0) {
    tokens = extractLineTokens(lineContext);
    // Find the word's position in the line
    const wNorm = removeCzechDiacritics(w);
    targetIndex = tokens.findIndex((t) => t === w || removeCzechDiacritics(t) === wNorm);
    // If not found in tokens, see if target word is at the end of line
    if (targetIndex === -1 && tokens.length > 0) {
      const lastToken = tokens[tokens.length - 1];
      if (lastToken.includes(w) || w.includes(lastToken)) {
        targetIndex = tokens.length - 1;
      }
    }
  }

  const prevToken = targetIndex > 0 ? tokens[targetIndex - 1] : null;
  const prev2Token = targetIndex > 1 ? tokens[targetIndex - 2] : null;
  const nextToken = targetIndex >= 0 && targetIndex < tokens.length - 1 ? tokens[targetIndex + 1] : null;

  // =========================================================================
  // RULE 1: Prepositional government (Předložková vazba)
  // E.g.: "na backa", "do basy", "s fízlama", "k baru", "před fízly"
  // =========================================================================
  const governingPrep = prevToken && PREPOSITION_GOVERNANCE[prevToken]
    ? PREPOSITION_GOVERNANCE[prevToken]
    : prev2Token && PREPOSITION_GOVERNANCE[prev2Token] && (prevToken === 'ten' || prevToken === 'tu' || prevToken === 'to' || prevToken === 'můj' || prevToken === 'tvůj' || prevToken === 'celej' || prevToken === 'svůj')
      ? PREPOSITION_GOVERNANCE[prev2Token]
      : null;

  if (governingPrep) {
    // Word is governed by a preposition -> strictly a declinable noun (or adjective)!
    const isNumberPl = /(ech|ách|ach|ích|ich|ma|ami|mi|ů|u|y|i|e)$/.test(w) && !/(ka|ba|da|la|na|ra|sa|ta|va|za)$/.test(w);
    const caseKey = isNumberPl
      ? (governingPrep.primaryKey.replace('_sg', '_pl') as any)
      : governingPrep.primaryKey;

    const caseInfo: CzechCaseInfo = buildCaseInfo(
      caseKey,
      [caseKey],
      w.endsWith('ma') || w.endsWith('ej') || origin === 'slang'
    );

    const pos: PartOfSpeech = knownEntry?.pos && knownEntry.pos !== 'verb' ? knownEntry.pos : 'noun';
    const posMeta = POS_METADATA[pos];

    return {
      pos,
      posLabel: posMeta.label,
      posShortLabel: posMeta.shortLabel,
      flexionType: 'declinable',
      hasCase: true,
      caseInfo,
      verbInfo: null,
      summary: `${posMeta.label} · ${caseInfo.label} (${caseInfo.question})`,
      origin,
      isContextual: true,
    };
  }

  // =========================================================================
  // RULE 2: Verb bound to reflexive or pronominal clitics
  // E.g.: "ubalim si", "ubalím to", "balí se", "dám si", "dám to", "vzal ho"
  // =========================================================================
  const isFollowedByClitic = nextToken && VERB_CLITICS_SET.has(nextToken);
  const isPrecededByClitic = prevToken && VERB_CLITICS_SET.has(prevToken) && !PREPOSITION_GOVERNANCE[prevToken];
  const isPrecededBySubject = prevToken && SUBJECT_PRONOUNS_SET.has(prevToken);
  const isPrecededByModal = prevToken && MODAL_AUX_SET.has(prevToken);

  const verbCheck = detectCzechVerbPattern(w);

  if (isFollowedByClitic || isPrecededBySubject || (isPrecededByModal && verbCheck.isVerb)) {
    const vi = verbCheck.verbInfo ?? {
      form: 'present',
      label: '1. os. j. č. · přít. čas',
      shortLabel: 'přít.',
      person: 1,
      number: 'sg',
    };
    const meta = POS_METADATA.verb;
    return {
      pos: 'verb',
      posLabel: meta.label,
      posShortLabel: meta.shortLabel,
      flexionType: 'conjugable',
      hasCase: false,
      caseInfo: null,
      verbInfo: vi,
      summary: `${meta.label} · ${vi.label} (nemá pád)`,
      origin,
      isContextual: true,
    };
  }

  // =========================================================================
  // RULE 3: Direct object after transitive verb + clitic
  // E.g. "ubalim si špeka" -> "špeka" is direct object in 4. pád j. č. (acc_sg)!
  // =========================================================================
  if (prevToken === 'si' && prev2Token) {
    const prev2Verb = detectCzechVerbPattern(prev2Token);
    if (prev2Verb.isVerb) {
      const caseInfo = buildCaseInfo('acc_sg', ['acc_sg', 'gen_sg'], false);
      const meta = POS_METADATA.noun;
      return {
        pos: 'noun',
        posLabel: meta.label,
        posShortLabel: meta.shortLabel,
        flexionType: 'declinable',
        hasCase: true,
        caseInfo,
        verbInfo: null,
        summary: `${meta.label} · ${caseInfo.label} (${caseInfo.question})`,
        origin,
        isContextual: true,
      };
    }
  }

  // =========================================================================
  // RULE 4: Word itself has unmistakable Czech verb conjugation pattern
  // E.g. "ubalim", "ubalím", "motám", "strilem", "dropnu", "zandávám", "flexím"
  // =========================================================================
  if (verbCheck.isVerb && (!knownEntry || knownEntry.pos === 'verb')) {
    const vi = verbCheck.verbInfo!;
    const meta = POS_METADATA.verb;
    return {
      pos: 'verb',
      posLabel: meta.label,
      posShortLabel: meta.shortLabel,
      flexionType: 'conjugable',
      hasCase: false,
      caseInfo: null,
      verbInfo: vi,
      summary: `${meta.label} · ${vi.label} (nemá pád)`,
      origin,
      isContextual: Boolean(targetIndex >= 0),
    };
  }

  // =========================================================================
  // RULE 5: Known entry from curated lexicon (slang, english, standard)
  // =========================================================================
  if (knownEntry) {
    const standardGrammar = analyzeCzechGrammar(w, knownEntry);
    return {
      ...standardGrammar,
      origin: knownEntry.origin ?? (knownEntry.isSlang ? 'slang' : 'cs'),
      isContextual: false,
    };
  }

  // =========================================================================
  // RULE 6: Fallback to general morphological analyzer
  // =========================================================================
  const standardGrammar = analyzeCzechGrammar(w, null);
  return {
    ...standardGrammar,
    origin,
    isContextual: false,
  };
}
