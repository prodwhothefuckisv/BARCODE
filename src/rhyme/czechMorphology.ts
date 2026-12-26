/**
 * Pure TypeScript Czech grammatical case detector and noun declension engine.
 *
 * Covers all 7 Czech cases (singular & plural) plus colloquial "obecná čeština"
 * instrumental plural endings (-ema, -ama, -ima, -ma) essential for Czech rap
 * (e.g. ulicema, hranicema, hlavama, prachama, očima, srdcema, nocema).
 *
 * Zero DOM dependencies so it runs identically in browsers and Node unit tests.
 */

import { CzechCaseInfo, CzechCaseKey, LexicalEntry } from '../types/barcode';
import { analyzePhonetics } from './czechPhonetics';

interface CaseMeta {
  caseNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  number: 'sg' | 'pl';
  label: string;
  shortLabel: string;
  question: string;
}

export const CASE_METADATA: Record<CzechCaseKey, CaseMeta> = {
  nom_sg: { caseNumber: 1, number: 'sg', label: '1. pád j. č.', shortLabel: '1. j.', question: 'kdo, co' },
  gen_sg: { caseNumber: 2, number: 'sg', label: '2. pád j. č.', shortLabel: '2. j.', question: 'koho, čeho' },
  dat_sg: { caseNumber: 3, number: 'sg', label: '3. pád j. č.', shortLabel: '3. j.', question: 'komu, čemu' },
  acc_sg: { caseNumber: 4, number: 'sg', label: '4. pád j. č.', shortLabel: '4. j.', question: 'koho, co' },
  voc_sg: { caseNumber: 5, number: 'sg', label: '5. pád j. č.', shortLabel: '5. j.', question: 'oslovení' },
  loc_sg: { caseNumber: 6, number: 'sg', label: '6. pád j. č.', shortLabel: '6. j.', question: 'o kom, o čem' },
  ins_sg: { caseNumber: 7, number: 'sg', label: '7. pád j. č.', shortLabel: '7. j.', question: 'kým, čím' },
  nom_pl: { caseNumber: 1, number: 'pl', label: '1. pád mn. č.', shortLabel: '1. mn.', question: 'kdo, co' },
  gen_pl: { caseNumber: 2, number: 'pl', label: '2. pád mn. č.', shortLabel: '2. mn.', question: 'koho, čeho' },
  dat_pl: { caseNumber: 3, number: 'pl', label: '3. pád mn. č.', shortLabel: '3. mn.', question: 'komu, čemu' },
  acc_pl: { caseNumber: 4, number: 'pl', label: '4. pád mn. č.', shortLabel: '4. mn.', question: 'koho, co' },
  voc_pl: { caseNumber: 5, number: 'pl', label: '5. pád mn. č.', shortLabel: '5. mn.', question: 'oslovení' },
  loc_pl: { caseNumber: 6, number: 'pl', label: '6. pád mn. č.', shortLabel: '6. mn.', question: 'o kom, o čem' },
  ins_pl: { caseNumber: 7, number: 'pl', label: '7. pád mn. č.', shortLabel: '7. mn.', question: 'kým, čím' },
};

export function buildCaseInfo(
  caseKey: CzechCaseKey,
  cases?: CzechCaseKey[],
  isColloquial = false
): CzechCaseInfo {
  const meta = CASE_METADATA[caseKey];
  const uniqueCases = cases && cases.length > 0 ? Array.from(new Set([caseKey, ...cases])) : [caseKey];
  return {
    caseKey,
    cases: uniqueCases,
    caseNumber: meta.caseNumber,
    number: meta.number,
    label: meta.label,
    shortLabel: meta.shortLabel,
    question: meta.question,
    isColloquial,
  };
}

export function getCaseLabel(caseKey: CzechCaseKey): string {
  return CASE_METADATA[caseKey].label;
}

export function isNonNominativeCase(info: CzechCaseInfo | null | undefined): boolean {
  if (!info) return false;
  return info.caseNumber !== 1;
}

interface InflectionSpec {
  form: string;
  caseTag: CzechCaseKey;
  cases?: CzechCaseKey[];
  isColloquial?: boolean;
}

/**
 * Curated irregular Czech nouns: paired body parts, stem vowel shortenings
 * (dům→domem, stůl→stolem, nůž→nožem, bůh→bohem, sníh→sněhem, píseň→písní),
 * fleeting -e- (sen→snem, den→dnem, konec→koncem, blázen→bláznem),
 * pluralia tantum used heavily in rap (prachy→prachama, peníze→penězma),
 * and high-frequency soft nouns (srdce, noc, věc, zbraň, člověk, dítě).
 */
const IRREGULAR_PARADIGMS: Record<string, InflectionSpec[]> = {
  // Paired body parts (special dual instrumental endings)
  ruka: [
    { form: 'ruky', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl', 'voc_pl'] },
    { form: 'ruce', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg', 'nom_pl', 'acc_pl', 'voc_pl'] },
    { form: 'ruku', caseTag: 'acc_sg' },
    { form: 'ruko', caseTag: 'voc_sg' },
    { form: 'rukou', caseTag: 'ins_sg' },
    { form: 'rukám', caseTag: 'dat_pl' },
    { form: 'rukách', caseTag: 'loc_pl' },
    { form: 'rukama', caseTag: 'ins_pl', isColloquial: true },
  ],
  noha: [
    { form: 'nohy', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl', 'voc_pl'] },
    { form: 'noze', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'nohu', caseTag: 'acc_sg' },
    { form: 'noho', caseTag: 'voc_sg' },
    { form: 'nohou', caseTag: 'ins_sg' },
    { form: 'nohám', caseTag: 'dat_pl' },
    { form: 'nohách', caseTag: 'loc_pl' },
    { form: 'nohama', caseTag: 'ins_pl', isColloquial: true },
  ],
  oko: [
    { form: 'oka', caseTag: 'gen_sg' },
    { form: 'oku', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'okem', caseTag: 'ins_sg' },
    { form: 'oči', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl', 'voc_pl'] },
    { form: 'očí', caseTag: 'gen_pl' },
    { form: 'očím', caseTag: 'dat_pl' },
    { form: 'očích', caseTag: 'loc_pl' },
    { form: 'očima', caseTag: 'ins_pl' },
  ],
  ucho: [
    { form: 'ucha', caseTag: 'gen_sg' },
    { form: 'uchu', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'uchem', caseTag: 'ins_sg' },
    { form: 'uši', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl', 'voc_pl'] },
    { form: 'uší', caseTag: 'gen_pl' },
    { form: 'uším', caseTag: 'dat_pl' },
    { form: 'uších', caseTag: 'loc_pl' },
    { form: 'ušima', caseTag: 'ins_pl' },
  ],

  // Stem vowel shortening (ů→o, ú→o, í→ě/e, e→∅)
  dům: [
    { form: 'domu', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'domě', caseTag: 'loc_sg' },
    { form: 'dome', caseTag: 'voc_sg' },
    { form: 'domem', caseTag: 'ins_sg' },
    { form: 'domy', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl', 'voc_pl'] },
    { form: 'domů', caseTag: 'gen_pl' },
    { form: 'domům', caseTag: 'dat_pl' },
    { form: 'domech', caseTag: 'loc_pl' },
    { form: 'domama', caseTag: 'ins_pl', isColloquial: true },
  ],
  stůl: [
    { form: 'stolu', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'stole', caseTag: 'loc_sg', cases: ['loc_sg', 'voc_sg'] },
    { form: 'stolem', caseTag: 'ins_sg' },
    { form: 'stoly', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl', 'voc_pl'] },
    { form: 'stolů', caseTag: 'gen_pl' },
    { form: 'stolům', caseTag: 'dat_pl' },
    { form: 'stolech', caseTag: 'loc_pl' },
    { form: 'stolama', caseTag: 'ins_pl', isColloquial: true },
  ],
  nůž: [
    { form: 'nože', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl', 'voc_pl'] },
    { form: 'noži', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg', 'voc_sg'] },
    { form: 'nožem', caseTag: 'ins_sg' },
    { form: 'nožů', caseTag: 'gen_pl' },
    { form: 'nožům', caseTag: 'dat_pl' },
    { form: 'nožích', caseTag: 'loc_pl' },
    { form: 'nožema', caseTag: 'ins_pl', isColloquial: true },
    { form: 'nožemi', caseTag: 'ins_pl' },
  ],
  bůh: [
    { form: 'boha', caseTag: 'gen_sg', cases: ['gen_sg', 'acc_sg'] },
    { form: 'bohu', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'bože', caseTag: 'voc_sg' },
    { form: 'bohem', caseTag: 'ins_sg' },
    { form: 'bohové', caseTag: 'nom_pl', cases: ['nom_pl', 'voc_pl'] },
    { form: 'bohů', caseTag: 'gen_pl' },
    { form: 'bohům', caseTag: 'dat_pl' },
    { form: 'bozích', caseTag: 'loc_pl' },
    { form: 'bohama', caseTag: 'ins_pl', isColloquial: true },
  ],
  důl: [
    { form: 'dolu', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'dolem', caseTag: 'ins_sg' },
    { form: 'doly', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'dolů', caseTag: 'gen_pl' },
    { form: 'dolům', caseTag: 'dat_pl' },
    { form: 'dolech', caseTag: 'loc_pl' },
    { form: 'dolama', caseTag: 'ins_pl', isColloquial: true },
  ],
  kůl: [
    { form: 'kolu', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'kolem', caseTag: 'ins_sg' },
    { form: 'koly', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'kolů', caseTag: 'gen_pl' },
  ],
  mráz: [
    { form: 'mrazu', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'mrazem', caseTag: 'ins_sg' },
    { form: 'mrazy', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'mrazů', caseTag: 'gen_pl' },
    { form: 'mrazech', caseTag: 'loc_pl' },
    { form: 'mrazama', caseTag: 'ins_pl', isColloquial: true },
  ],
  práh: [
    { form: 'prahu', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'prahem', caseTag: 'ins_sg' },
    { form: 'prahy', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'prahů', caseTag: 'gen_pl' },
    { form: 'prahama', caseTag: 'ins_pl', isColloquial: true },
  ],
  sníh: [
    { form: 'sněhu', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'sněhem', caseTag: 'ins_sg' },
    { form: 'sněhy', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'sněhů', caseTag: 'gen_pl' },
    { form: 'snězích', caseTag: 'loc_pl' },
    { form: 'sněhama', caseTag: 'ins_pl', isColloquial: true },
  ],
  krev: [
    { form: 'krve', caseTag: 'gen_sg' },
    { form: 'krvi', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'krví', caseTag: 'ins_sg' },
  ],
  píseň: [
    { form: 'písně', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl'] },
    { form: 'písni', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'písní', caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
    { form: 'písním', caseTag: 'dat_pl' },
    { form: 'písních', caseTag: 'loc_pl' },
    { form: 'písněma', caseTag: 'ins_pl', isColloquial: true },
    { form: 'písněmi', caseTag: 'ins_pl' },
  ],
  báseň: [
    { form: 'básně', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl'] },
    { form: 'básni', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'básní', caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
    { form: 'básním', caseTag: 'dat_pl' },
    { form: 'básních', caseTag: 'loc_pl' },
    { form: 'básněma', caseTag: 'ins_pl', isColloquial: true },
    { form: 'básněmi', caseTag: 'ins_pl' },
  ],
  vášeň: [
    { form: 'vášně', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl'] },
    { form: 'vášni', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'vášní', caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
    { form: 'vášním', caseTag: 'dat_pl' },
    { form: 'vášních', caseTag: 'loc_pl' },
    { form: 'vášněma', caseTag: 'ins_pl', isColloquial: true },
    { form: 'vášněmi', caseTag: 'ins_pl' },
  ],
  déšť: [
    { form: 'deště', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl'] },
    { form: 'dešti', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'deštěm', caseTag: 'ins_sg' },
    { form: 'dešťů', caseTag: 'gen_pl' },
    { form: 'deštích', caseTag: 'loc_pl' },
    { form: 'deštěma', caseTag: 'ins_pl', isColloquial: true },
  ],
  plášť: [
    { form: 'pláště', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl'] },
    { form: 'plášti', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'pláštěm', caseTag: 'ins_sg' },
    { form: 'plášťů', caseTag: 'gen_pl' },
    { form: 'pláštích', caseTag: 'loc_pl' },
    { form: 'pláštěma', caseTag: 'ins_pl', isColloquial: true },
  ],
  vítr: [
    { form: 'větru', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'větrem', caseTag: 'ins_sg' },
    { form: 'větry', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'větrů', caseTag: 'gen_pl' },
    { form: 'větrech', caseTag: 'loc_pl' },
    { form: 'větrama', caseTag: 'ins_pl', isColloquial: true },
  ],
  kámen: [
    { form: 'kamene', caseTag: 'gen_sg' },
    { form: 'kameni', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'kamenem', caseTag: 'ins_sg' },
    { form: 'kameny', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'kamenů', caseTag: 'gen_pl' },
    { form: 'kamenech', caseTag: 'loc_pl' },
    { form: 'kamenama', caseTag: 'ins_pl', isColloquial: true },
  ],
  plamen: [
    { form: 'plamene', caseTag: 'gen_sg' },
    { form: 'plameni', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'plamenem', caseTag: 'ins_sg' },
    { form: 'plameny', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'plamenů', caseTag: 'gen_pl' },
    { form: 'plamenech', caseTag: 'loc_pl' },
    { form: 'plamenama', caseTag: 'ins_pl', isColloquial: true },
  ],
  pramen: [
    { form: 'pramene', caseTag: 'gen_sg' },
    { form: 'prameni', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'pramenem', caseTag: 'ins_sg' },
    { form: 'prameny', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'pramenů', caseTag: 'gen_pl' },
    { form: 'pramenech', caseTag: 'loc_pl' },
    { form: 'pramenama', caseTag: 'ins_pl', isColloquial: true },
  ],

  // Fleeting -e- nouns
  sen: [
    { form: 'snu', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'snem', caseTag: 'ins_sg' },
    { form: 'sny', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'snů', caseTag: 'gen_pl' },
    { form: 'snům', caseTag: 'dat_pl' },
    { form: 'snech', caseTag: 'loc_pl' },
    { form: 'snama', caseTag: 'ins_pl', isColloquial: true },
  ],
  den: [
    { form: 'dne', caseTag: 'gen_sg' },
    { form: 'dnu', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'dnem', caseTag: 'ins_sg' },
    { form: 'dny', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'dnů', caseTag: 'gen_pl' },
    { form: 'dnům', caseTag: 'dat_pl' },
    { form: 'dnech', caseTag: 'loc_pl' },
    { form: 'dnama', caseTag: 'ins_pl', isColloquial: true },
  ],
  pes: [
    { form: 'psa', caseTag: 'gen_sg', cases: ['gen_sg', 'acc_sg'] },
    { form: 'psovi', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'psem', caseTag: 'ins_sg' },
    { form: 'psi', caseTag: 'nom_pl' },
    { form: 'psů', caseTag: 'gen_pl' },
    { form: 'psům', caseTag: 'dat_pl' },
    { form: 'psech', caseTag: 'loc_pl' },
    { form: 'psama', caseTag: 'ins_pl', isColloquial: true },
  ],
  lev: [
    { form: 'lva', caseTag: 'gen_sg', cases: ['gen_sg', 'acc_sg'] },
    { form: 'lvovi', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'lvem', caseTag: 'ins_sg' },
    { form: 'lvi', caseTag: 'nom_pl' },
    { form: 'lvů', caseTag: 'gen_pl' },
    { form: 'lvům', caseTag: 'dat_pl' },
    { form: 'lvech', caseTag: 'loc_pl' },
    { form: 'lvama', caseTag: 'ins_pl', isColloquial: true },
  ],
  konec: [
    { form: 'konce', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl'] },
    { form: 'konci', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'koncem', caseTag: 'ins_sg' },
    { form: 'konců', caseTag: 'gen_pl' },
    { form: 'koncům', caseTag: 'dat_pl' },
    { form: 'koncích', caseTag: 'loc_pl' },
    { form: 'koncema', caseTag: 'ins_pl', isColloquial: true },
  ],
  lovec: [
    { form: 'lovce', caseTag: 'gen_sg', cases: ['gen_sg', 'acc_sg', 'acc_pl'] },
    { form: 'lovci', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg', 'nom_pl'] },
    { form: 'lovcem', caseTag: 'ins_sg' },
    { form: 'lovců', caseTag: 'gen_pl' },
    { form: 'lovcům', caseTag: 'dat_pl' },
    { form: 'lovcích', caseTag: 'loc_pl' },
    { form: 'lovcema', caseTag: 'ins_pl', isColloquial: true },
  ],
  střelec: [
    { form: 'střelce', caseTag: 'gen_sg', cases: ['gen_sg', 'acc_sg', 'acc_pl'] },
    { form: 'střelci', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg', 'nom_pl'] },
    { form: 'střelcem', caseTag: 'ins_sg' },
    { form: 'střelců', caseTag: 'gen_pl' },
    { form: 'střelcům', caseTag: 'dat_pl' },
    { form: 'střelcích', caseTag: 'loc_pl' },
    { form: 'střelcema', caseTag: 'ins_pl', isColloquial: true },
  ],
  herec: [
    { form: 'herce', caseTag: 'gen_sg', cases: ['gen_sg', 'acc_sg', 'acc_pl'] },
    { form: 'herci', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg', 'nom_pl'] },
    { form: 'hercem', caseTag: 'ins_sg' },
    { form: 'herců', caseTag: 'gen_pl' },
    { form: 'hercům', caseTag: 'dat_pl' },
    { form: 'hercích', caseTag: 'loc_pl' },
    { form: 'hercema', caseTag: 'ins_pl', isColloquial: true },
  ],
  tanec: [
    { form: 'tance', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl'] },
    { form: 'tanci', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'tancem', caseTag: 'ins_sg' },
    { form: 'tanců', caseTag: 'gen_pl' },
    { form: 'tancům', caseTag: 'dat_pl' },
    { form: 'tancích', caseTag: 'loc_pl' },
    { form: 'tancema', caseTag: 'ins_pl', isColloquial: true },
  ],
  blázen: [
    { form: 'blázna', caseTag: 'gen_sg', cases: ['gen_sg', 'acc_sg'] },
    { form: 'bláznovi', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'bláznem', caseTag: 'ins_sg' },
    { form: 'blázni', caseTag: 'nom_pl' },
    { form: 'bláznů', caseTag: 'gen_pl' },
    { form: 'bláznům', caseTag: 'dat_pl' },
    { form: 'bláznech', caseTag: 'loc_pl' },
    { form: 'bláznama', caseTag: 'ins_pl', isColloquial: true },
  ],
  kousek: [
    { form: 'kousku', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'kouskem', caseTag: 'ins_sg' },
    { form: 'kousky', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'kousků', caseTag: 'gen_pl' },
    { form: 'kouskům', caseTag: 'dat_pl' },
    { form: 'kouscích', caseTag: 'loc_pl' },
    { form: 'kouskama', caseTag: 'ins_pl', isColloquial: true },
  ],
  zmatek: [
    { form: 'zmatku', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'zmatkem', caseTag: 'ins_sg' },
    { form: 'zmatky', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'zmatků', caseTag: 'gen_pl' },
    { form: 'zmatkama', caseTag: 'ins_pl', isColloquial: true },
  ],
  zbytek: [
    { form: 'zbytku', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'zbytkem', caseTag: 'ins_sg' },
    { form: 'zbytky', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'zbytků', caseTag: 'gen_pl' },
    { form: 'zbytkama', caseTag: 'ins_pl', isColloquial: true },
  ],
  svátek: [
    { form: 'svátku', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'svátkem', caseTag: 'ins_sg' },
    { form: 'svátky', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'svátků', caseTag: 'gen_pl' },
    { form: 'svátkama', caseTag: 'ins_pl', isColloquial: true },
  ],
  začátek: [
    { form: 'začátku', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'začátkem', caseTag: 'ins_sg' },
    { form: 'začátky', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'začátků', caseTag: 'gen_pl' },
    { form: 'začátkama', caseTag: 'ins_pl', isColloquial: true },
  ],
  lístek: [
    { form: 'lístku', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'lístkem', caseTag: 'ins_sg' },
    { form: 'lístky', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'lístků', caseTag: 'gen_pl' },
    { form: 'lístkama', caseTag: 'ins_pl', isColloquial: true },
  ],
  účet: [
    { form: 'účtu', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'účtem', caseTag: 'ins_sg' },
    { form: 'účty', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'účtů', caseTag: 'gen_pl' },
    { form: 'účtama', caseTag: 'ins_pl', isColloquial: true },
  ],
  počet: [
    { form: 'počtu', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'počtem', caseTag: 'ins_sg' },
    { form: 'počty', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'počtů', caseTag: 'gen_pl' },
  ],
  součet: [
    { form: 'součtu', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'součtem', caseTag: 'ins_sg' },
    { form: 'součty', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'součtů', caseTag: 'gen_pl' },
  ],

  // Key irregular collectives / soft nouns
  člověk: [
    { form: 'člověka', caseTag: 'gen_sg', cases: ['gen_sg', 'acc_sg'] },
    { form: 'člověku', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'člověče', caseTag: 'voc_sg' },
    { form: 'člověkem', caseTag: 'ins_sg' },
    { form: 'lidé', caseTag: 'nom_pl', cases: ['nom_pl', 'voc_pl'] },
    { form: 'lidi', caseTag: 'acc_pl', cases: ['acc_pl', 'nom_pl', 'voc_pl'] },
    { form: 'lidí', caseTag: 'gen_pl' },
    { form: 'lidem', caseTag: 'dat_pl' },
    { form: 'lidech', caseTag: 'loc_pl' },
    { form: 'lidma', caseTag: 'ins_pl', isColloquial: true },
    { form: 'lidmi', caseTag: 'ins_pl' },
  ],
  kluk: [
    { form: 'kluka', caseTag: 'acc_sg', cases: ['acc_sg', 'gen_sg'] },
    { form: 'klukovi', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'kluku', caseTag: 'voc_sg' },
    { form: 'klukem', caseTag: 'ins_sg' },
    { form: 'kluci', caseTag: 'nom_pl', cases: ['nom_pl', 'voc_pl'] },
    { form: 'kluků', caseTag: 'gen_pl' },
    { form: 'klukům', caseTag: 'dat_pl' },
    { form: 'kluky', caseTag: 'acc_pl', cases: ['acc_pl', 'ins_pl'] },
    { form: 'klucích', caseTag: 'loc_pl' },
    { form: 'klukama', caseTag: 'ins_pl', isColloquial: true },
  ],
  bratr: [
    { form: 'bratra', caseTag: 'acc_sg', cases: ['acc_sg', 'gen_sg'] },
    { form: 'bratrovi', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'bratře', caseTag: 'voc_sg' },
    { form: 'bratrem', caseTag: 'ins_sg' },
    { form: 'bratři', caseTag: 'nom_pl', cases: ['nom_pl', 'voc_pl'] },
    { form: 'bratrů', caseTag: 'gen_pl' },
    { form: 'bratrům', caseTag: 'dat_pl' },
    { form: 'bratry', caseTag: 'acc_pl', cases: ['acc_pl', 'ins_pl'] },
    { form: 'bratrech', caseTag: 'loc_pl' },
    { form: 'bratrama', caseTag: 'ins_pl', isColloquial: true },
  ],
  máma: [
    { form: 'mámy', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl', 'voc_pl'] },
    { form: 'mámě', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'mámu', caseTag: 'acc_sg' },
    { form: 'mámo', caseTag: 'voc_sg' },
    { form: 'mámou', caseTag: 'ins_sg' },
    { form: 'mámám', caseTag: 'dat_pl' },
    { form: 'mámách', caseTag: 'loc_pl' },
    { form: 'mámama', caseTag: 'ins_pl', isColloquial: true },
  ],
  žena: [
    { form: 'ženy', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl', 'voc_pl'] },
    { form: 'ženě', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'ženu', caseTag: 'acc_sg' },
    { form: 'ženo', caseTag: 'voc_sg' },
    { form: 'ženou', caseTag: 'ins_sg' },
    { form: 'ženám', caseTag: 'dat_pl' },
    { form: 'ženách', caseTag: 'loc_pl' },
    { form: 'ženama', caseTag: 'ins_pl', isColloquial: true },
  ],
  otec: [
    { form: 'otce', caseTag: 'acc_sg', cases: ['acc_sg', 'gen_sg', 'acc_pl'] },
    { form: 'otci', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'otče', caseTag: 'voc_sg' },
    { form: 'otcem', caseTag: 'ins_sg' },
    { form: 'otcové', caseTag: 'nom_pl', cases: ['nom_pl', 'voc_pl'] },
    { form: 'otců', caseTag: 'gen_pl' },
    { form: 'otcům', caseTag: 'dat_pl' },
    { form: 'otcích', caseTag: 'loc_pl' },
    { form: 'otcema', caseTag: 'ins_pl', isColloquial: true },
  ],
  pán: [
    { form: 'pána', caseTag: 'acc_sg', cases: ['acc_sg', 'gen_sg'] },
    { form: 'pánovi', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'pane', caseTag: 'voc_sg' },
    { form: 'pánem', caseTag: 'ins_sg' },
    { form: 'páni', caseTag: 'nom_pl', cases: ['nom_pl', 'voc_pl'] },
    { form: 'pánů', caseTag: 'gen_pl' },
    { form: 'pánům', caseTag: 'dat_pl' },
    { form: 'pány', caseTag: 'acc_pl', cases: ['acc_pl', 'ins_pl'] },
    { form: 'pánech', caseTag: 'loc_pl' },
    { form: 'pánama', caseTag: 'ins_pl', isColloquial: true },
  ],
  chlap: [
    { form: 'chlapa', caseTag: 'acc_sg', cases: ['acc_sg', 'gen_sg'] },
    { form: 'chlapovi', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'chlape', caseTag: 'voc_sg' },
    { form: 'chlapem', caseTag: 'ins_sg' },
    { form: 'chlapi', caseTag: 'nom_pl', cases: ['nom_pl', 'voc_pl'] },
    { form: 'chlapů', caseTag: 'gen_pl' },
    { form: 'chlapům', caseTag: 'dat_pl' },
    { form: 'chlapy', caseTag: 'acc_pl', cases: ['acc_pl', 'ins_pl'] },
    { form: 'chlapech', caseTag: 'loc_pl' },
    { form: 'chlapama', caseTag: 'ins_pl', isColloquial: true },
  ],
  dítě: [
    { form: 'dítěte', caseTag: 'gen_sg' },
    { form: 'dítěti', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'dítětem', caseTag: 'ins_sg' },
    { form: 'děti', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl', 'voc_pl'] },
    { form: 'dětí', caseTag: 'gen_pl' },
    { form: 'dětem', caseTag: 'dat_pl' },
    { form: 'dětech', caseTag: 'loc_pl' },
    { form: 'dětma', caseTag: 'ins_pl', isColloquial: true },
    { form: 'dětmi', caseTag: 'ins_pl' },
  ],
  věc: [
    { form: 'věci', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg', 'nom_pl', 'acc_pl'] },
    { form: 'věcí', caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
    { form: 'věcem', caseTag: 'dat_pl' },
    { form: 'věcech', caseTag: 'loc_pl' },
    { form: 'věcma', caseTag: 'ins_pl', isColloquial: true },
    { form: 'věcmi', caseTag: 'ins_pl' },
  ],
  noc: [
    { form: 'noci', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg', 'nom_pl', 'acc_pl'] },
    { form: 'nocí', caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
    { form: 'nocím', caseTag: 'dat_pl' },
    { form: 'nocích', caseTag: 'loc_pl' },
    { form: 'nocema', caseTag: 'ins_pl', isColloquial: true },
    { form: 'nocemi', caseTag: 'ins_pl' },
  ],
  moc: [
    { form: 'moci', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg'] },
    { form: 'mocí', caseTag: 'ins_sg' },
  ],
  řeč: [
    { form: 'řeči', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg', 'nom_pl', 'acc_pl'] },
    { form: 'řečí', caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
    { form: 'řečem', caseTag: 'dat_pl' },
    { form: 'řečech', caseTag: 'loc_pl' },
    { form: 'řečma', caseTag: 'ins_pl', isColloquial: true },
    { form: 'řečmi', caseTag: 'ins_pl' },
  ],
  kost: [
    { form: 'kosti', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg', 'nom_pl', 'acc_pl'] },
    { form: 'kostí', caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
    { form: 'kostem', caseTag: 'dat_pl' },
    { form: 'kostech', caseTag: 'loc_pl' },
    { form: 'kostma', caseTag: 'ins_pl', isColloquial: true },
    { form: 'kostmi', caseTag: 'ins_pl' },
  ],
  zbraň: [
    { form: 'zbraně', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl'] },
    { form: 'zbrani', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'zbraní', caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
    { form: 'zbraním', caseTag: 'dat_pl' },
    { form: 'zbraních', caseTag: 'loc_pl' },
    { form: 'zbraněma', caseTag: 'ins_pl', isColloquial: true },
    { form: 'zbraněmi', caseTag: 'ins_pl' },
  ],
  tvář: [
    { form: 'tváře', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl'] },
    { form: 'tváři', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'tváří', caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
    { form: 'tvářím', caseTag: 'dat_pl' },
    { form: 'tvářích', caseTag: 'loc_pl' },
    { form: 'tvářema', caseTag: 'ins_pl', isColloquial: true },
    { form: 'tvářemi', caseTag: 'ins_pl' },
  ],
  dlaň: [
    { form: 'dlaně', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl'] },
    { form: 'dlani', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'dlaní', caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
    { form: 'dlaním', caseTag: 'dat_pl' },
    { form: 'dlaních', caseTag: 'loc_pl' },
    { form: 'dlaněma', caseTag: 'ins_pl', isColloquial: true },
    { form: 'dlaněmi', caseTag: 'ins_pl' },
  ],
  zeď: [
    { form: 'zdi', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg', 'nom_pl', 'acc_pl'] },
    { form: 'zdí', caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
    { form: 'zdím', caseTag: 'dat_pl' },
    { form: 'zdích', caseTag: 'loc_pl' },
    { form: 'zděma', caseTag: 'ins_pl', isColloquial: true },
  ],
  loď: [
    { form: 'lodi', caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg', 'nom_pl', 'acc_pl'] },
    { form: 'lodí', caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
    { form: 'lodím', caseTag: 'dat_pl' },
    { form: 'lodích', caseTag: 'loc_pl' },
    { form: 'loděma', caseTag: 'ins_pl', isColloquial: true },
  ],
  síť: [
    { form: 'sítě', caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl'] },
    { form: 'síti', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'sítí', caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
    { form: 'sítím', caseTag: 'dat_pl' },
    { form: 'sítích', caseTag: 'loc_pl' },
    { form: 'sítěma', caseTag: 'ins_pl', isColloquial: true },
  ],
  srdce: [
    { form: 'srdci', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'srdcem', caseTag: 'ins_sg' },
    { form: 'srdcí', caseTag: 'gen_pl' },
    { form: 'srdcím', caseTag: 'dat_pl' },
    { form: 'srdcích', caseTag: 'loc_pl' },
    { form: 'srdcema', caseTag: 'ins_pl', isColloquial: true },
    { form: 'srdcemi', caseTag: 'ins_pl' },
  ],
  moře: [
    { form: 'moři', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'mořem', caseTag: 'ins_sg' },
    { form: 'moří', caseTag: 'gen_pl' },
    { form: 'mořím', caseTag: 'dat_pl' },
    { form: 'mořích', caseTag: 'loc_pl' },
    { form: 'mořema', caseTag: 'ins_pl', isColloquial: true },
    { form: 'mořemi', caseTag: 'ins_pl' },
  ],
  pole: [
    { form: 'poli', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'polem', caseTag: 'ins_sg' },
    { form: 'polí', caseTag: 'gen_pl' },
    { form: 'polím', caseTag: 'dat_pl' },
    { form: 'polích', caseTag: 'loc_pl' },
    { form: 'polema', caseTag: 'ins_pl', isColloquial: true },
    { form: 'polemi', caseTag: 'ins_pl' },
  ],
  slunce: [
    { form: 'slunci', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'sluncem', caseTag: 'ins_sg' },
    { form: 'sluncí', caseTag: 'gen_pl' },
    { form: 'sluncích', caseTag: 'loc_pl' },
    { form: 'sluncema', caseTag: 'ins_pl', isColloquial: true },
  ],
  nebe: [
    { form: 'nebi', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'nebem', caseTag: 'ins_sg' },
  ],
  zvíře: [
    { form: 'zvířete', caseTag: 'gen_sg' },
    { form: 'zvířeti', caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
    { form: 'zvířetem', caseTag: 'ins_sg' },
    { form: 'zvířata', caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
    { form: 'zvířat', caseTag: 'gen_pl' },
    { form: 'zvířatům', caseTag: 'dat_pl' },
    { form: 'zvířatech', caseTag: 'loc_pl' },
    { form: 'zvířatama', caseTag: 'ins_pl', isColloquial: true },
  ],

  // Pluralia tantum & rap staples
  prachy: [
    { form: 'prachů', caseTag: 'gen_pl' },
    { form: 'prachům', caseTag: 'dat_pl' },
    { form: 'prachách', caseTag: 'loc_pl' },
    { form: 'prachama', caseTag: 'ins_pl', isColloquial: true },
  ],
  peníze: [
    { form: 'peněz', caseTag: 'gen_pl' },
    { form: 'penězům', caseTag: 'dat_pl' },
    { form: 'penězích', caseTag: 'loc_pl' },
    { form: 'penězma', caseTag: 'ins_pl', isColloquial: true },
    { form: 'penězi', caseTag: 'ins_pl' },
  ],
  dveře: [
    { form: 'dveří', caseTag: 'gen_pl' },
    { form: 'dveřím', caseTag: 'dat_pl' },
    { form: 'dveřích', caseTag: 'loc_pl' },
    { form: 'dveřma', caseTag: 'ins_pl', isColloquial: true },
    { form: 'dveřmi', caseTag: 'ins_pl' },
  ],
  šachy: [
    { form: 'šachů', caseTag: 'gen_pl' },
    { form: 'šachách', caseTag: 'loc_pl' },
    { form: 'šachama', caseTag: 'ins_pl', isColloquial: true },
  ],
  záda: [
    { form: 'zad', caseTag: 'gen_pl' },
    { form: 'zádům', caseTag: 'dat_pl' },
    { form: 'zádech', caseTag: 'loc_pl' },
    { form: 'zádama', caseTag: 'ins_pl', isColloquial: true },
  ],
  ústa: [
    { form: 'úst', caseTag: 'gen_pl' },
    { form: 'ústům', caseTag: 'dat_pl' },
    { form: 'ústech', caseTag: 'loc_pl' },
    { form: 'ústama', caseTag: 'ins_pl', isColloquial: true },
  ],
  hodiny: [
    { form: 'hodin', caseTag: 'gen_pl' },
    { form: 'hodinám', caseTag: 'dat_pl' },
    { form: 'hodinách', caseTag: 'loc_pl' },
    { form: 'hodinama', caseTag: 'ins_pl', isColloquial: true },
  ],
};

/** Soft masculine nouns ending in -e (zrádce, soudce, vládce, vůdce, rádce, ...) */
const SOFT_MASC_E = new Set([
  'zrádce', 'soudce', 'vládce', 'vůdce', 'rádce', 'průvodce', 'důchodce', 'svůdce', 'původce',
]);

/** Soft masculine consonant-ending nouns (hráč, muž, klíč, meč, král, řidič, stroj, boj, ...) */
const SOFT_MASC_CONS = new Set([
  'hráč', 'muž', 'klíč', 'meč', 'pláč', 'král', 'řidič', 'hasič', 'učitel', 'spisovatel',
  'nepřítel', 'přítel', 'malíř', 'rytíř', 'lékař', 'pekař', 'stroj', 'boj', 'pokoj',
  'zdroj', 'kraj', 'ráj', 'máj', 'děj', 'olej', 'cíl', 'styl', 'koš', 'stříž', 'míč',
  'bič', 'rýž', 'výkřik', 'nástroj', 'vývoj', 'souboj', 'závoj', 'odboj', 'pokój',
  'anděl', 'ďábel', 'velitel', 'majitel', 'podnikatel', 'zákazník', 'čtenář',
  'novinář', 'scenárista', 'kuchař', 'vodič', 'počítač',
  'řetěz', 'kříž', 'měsíc', 'tisíc', 'zloděj', 'prodej',
  'výdej', 'závěj', 'chlapec', 'cizinec', 'jezdec', 'dravec',
]);

/** Safe subset of soft consonant-ending feminine nouns (outside IRREGULAR_PARADIGMS) */
const SOFT_FEM_OST_CONS = new Set([
  'bolest', 'radost', 'mladost', 'starost', 'slabost', 'rychlost', 'temnost',
  'budoucnost', 'minulost', 'skutečnost', 'možnost', 'vlastnost', 'záležitost',
  'událost', 'osobnost', 'příležitost', 'nenávist', 'závist', 'milost', 'lítost',
  'pověst', 'cnost', 'čest', 'smrt', 'paměť', 'oběť', 'trať', 'chuť', 'pouť', 'odpověď', 'zpověď',
]);

/** Hard masculine animate nouns (so acc_sg = gen_sg -a, dat_sg = -ovi, NOT -u!) */
const HARD_MASC_ANIMATE = new Set([
  'chlap', 'kluk', 'vnuk', 'bratr', 'otec', 'syn', 'kamarád', 'soused', 'šéf', 'pán',
  'bůh', 'král', 'démon', 'pilot', 'idiot', 'patriot', 'robot', 'vrah', 'fízl', 'hejtr',
  'lůzr', 'raper', 'rapper', 'dealer', 'dýler', 'hrdina', 'borec', 'býk', 'vlk', 'had',
  'sup', 'tigr', 'tygr', 'medvěd', 'jelen', 'krokodýl', 'dinosaurus', 'drak', 'čert',
  'duch', 'boháč', 'žebrák', 'hlupák', 'voják', 'náčelník', 'doktor', 'profesor',
  'ministr', 'prezident', 'kamarát', 'partner', 'rival', 'gangster', 'šampion', 'mistr',
  'sám', 'zákazník', 'nepřítel', 'přítel', 'student', 'klient', 'agent', 'talent',
  'pacient', 'oponent', 'asistent', 'prezident', 'konkurent', 'kretén', 'fenomén', 'suverén',
]);

/** Indeclinable / foreign nouns we must not corrupt with Czech endings */
const NON_DECLINABLE = new Set([
  'flow', 'money', 'vibe', 'gangsta', 'afterparty', 'backstage', 'freestyle', 'mainstream',
  'underground', 'moneyflow', 'baby', 'lady', 'story', 'sorry', 'party', 'párty', 'klima',
  'drama', 'téma', 'schéma', 'karma', 'dogma', 'trauma', 'stigma', 'koma', 'kóma', 'panorama',
  'radio', 'rádio', 'studio', 'video', 'audio', 'solo', 'sólo', 'zero', 'hero', 'nitro',
  'intro', 'outro', 'logo', 'ego', 'metro', 'tango', 'bongo', 'mango', 'casino', 'kino',
  'photo', 'foto', 'auto', 'salo', 'menu', 'taxi', 'alibi', 'skóre', 'finále', 'klišé',
  'kafe', 'pyré', 'fólie', 'show', 'crew', 'true', 'cool', 'real', 'deal', 'feel', 'high',
  'low', 'life', 'time', 'fame', 'game', 'fake', 'swag', 'mood', 'hood', 'ice', 'line',
  'lines', 'rhyme', 'mind', 'bars', 'cash', 'flex', 'boss', 'haters', 'bitch', 'moneybag',
  'moneyup', 'crazy', 'lazy', 'easy', 'face', 'race', 'case', 'space', 'place', 'pace',
  'play', 'stay', 'way', 'day', 'pay', 'say', 'fade', 'shade', 'paid', 'made', 'wave',
  'save', 'gold', 'cold', 'sold', 'zone', 'phone', 'tone', 'bone', 'alone', 'night', 'light',
  'ride', 'dream', 'street', 'smoke', 'bro', 'style', 'mic', 'drop', 'loop', 'check', 'trash',
  'flash', 'grind', 'drive', 'club', 'dj', 'mc', 'vip', 'ok', 'yep', 'yeah', 'yo', 'jeah',
  'weekend', 'shooter', 'baller', 'killer', 'loser', 'level', 'devil', 'label', 'glock',
  'rock', 'shock', 'detail', 'saxophone', 'paranoia', 'accent', 'client',
]);

/** Czech hard/soft velar + alveolar palatalization for hard fem -a dat/loc sg (-ě / -e) */
function makeHardFemDatLocSg(stem: string): string {
  if (stem.endsWith('ch')) return `${stem.slice(0, -2)}še`;
  if (stem.endsWith('k')) return `${stem.slice(0, -1)}ce`;
  if (stem.endsWith('h')) return `${stem.slice(0, -1)}ze`;
  if (stem.endsWith('g')) return `${stem.slice(0, -1)}ze`;
  if (stem.endsWith('r')) return `${stem.slice(0, -1)}ře`;
  const last = stem[stem.length - 1];
  // Labials & d, t, n take -ě (hlava→hlavě, voda→vodě, cesta→cestě, žena→ženě, doba→době)
  if ('bpdfmvnt'.includes(last)) {
    return `${stem}ě`;
  }
  // s, z, l, c, j, č, š, ž, ř take -e (síla→síle, škola→škole, krása→kráse, slza→slze)
  return `${stem}e`;
}

/** Simple safe check for whether a bare stem makes a valid Czech hard-fem gen_pl (e.g. hlav, cest, vod, žen, rodin) */
function canFormSafeBareGenPl(stem: string): boolean {
  if (stem.length < 2) return false;
  const last = stem[stem.length - 1];
  const prev = stem[stem.length - 2];
  const vowels = 'aáeéěiíoóuúůyý';
  // vowel + single consonant (hlava→hlav, voda→vod, žena→žen, scéna→scén, rodina→rodin, tráva→tráv, sláva→sláv)
  if (vowels.includes(prev) && !vowels.includes(last)) return true;
  // Safe common 2-consonant endings that never insert fleeting -e-
  if (/(st|zd|vd|rd|nd|nt|rt|lt|rk|lk|rn|ln|rm|lm|rv|lv|rb|lb)$/.test(stem)) return true;
  return false;
}

/** Check if a noun ends in a hard consonant suitable for Czech hard masc declension */
function isHardMascEnding(word: string): boolean {
  return /[bdfghklmnprstvz]$/.test(word) && !/[ďťňčšžřc]$/.test(word);
}

/** Uncountable abstract/mass nouns & loanwords whose plural forms sound unnatural in Czech */
const UNCOUNTABLE_SINGULAR_ONLY = new Set([
  'čest', 'ticho', 'spěch', 'klid', 'hlad', 'chlad', 'vzduch', 'mír', 'zlato',
  'stříbro', 'bronz', 'píle', 'vůle', 'půle', 'budoucnost', 'minulost', 'rychlost',
  'temnost', 'mladost', 'slabost', 'nenávist', 'závist', 'milost', 'lítost', 'west',
  'mha', 'pot', 'smích', 'dým', 'kouř', 'déšť', 'sláva', 'únava', 'pravda', 'víra',
  'míra', 'pohoda', 'svoboda', 'zima', 'síla', 'smůla', 'hudba', 'tvorba', 'odvaha',
  'mlha', 'pycha', 'pýcha', 'touha', 'vina', 'tma', 'čisto', 'pusto', 'šero', 'horko',
  'vedro', 'mokro', 'sucho', 'teplo', 'bláto', 'maso', 'mléko', 'máslo', 'pivo',
]);

/** Essential Czech nouns whose inflected forms belong in the full index */
const SUPPLEMENTAL_RAP_LEMMAS = [
  'ruka', 'noha', 'oko', 'ucho', 'věc', 'řeč', 'kost', 'dítě', 'dveře',
  'člověk', 'kluk', 'bratr', 'máma', 'žena', 'otec', 'pán', 'chlap',
];

/** Capitalize generated form to match a proper noun base word (e.g. Praha -> Prahou) */
function matchCase(source: string, target: string): string {
  if (!source) return target;
  const first = source[0];
  if (first === first.toUpperCase() && first !== first.toLowerCase()) {
    return target[0].toUpperCase() + target.slice(1);
  }
  return target;
}

/** Generate clean, grammatically accurate inflected forms for a single base Czech noun */
function declineBaseNoun(entry: LexicalEntry): InflectionSpec[] {
  const w = entry.normalized;
  if (!w || w.length < 3 || w.includes(' ') || entry.isPhrase || entry.isCustom) return [];
  if (NON_DECLINABLE.has(w)) return [];

  // 1. Explicit irregular paradigm (paired body parts, shortenings, fleeting -e-, pluralia tantum)
  if (IRREGULAR_PARADIGMS[w]) {
    const specs = IRREGULAR_PARADIGMS[w];
    return UNCOUNTABLE_SINGULAR_ONLY.has(w)
      ? specs.filter((s) => s.caseTag.endsWith('_sg'))
      : specs;
  }

  // Only decline base lemmas (skip already-inflected core entries like 'prachů', 'ulicích', 'žen')
  if (entry.lemma && entry.lemma.toLowerCase() !== w) return [];

  // Skip singular-only abstracts/loanwords where generated plurals sound unnatural
  if (UNCOUNTABLE_SINGULAR_ONLY.has(w)) {
    // Allow singular oblique forms for common feminine -a nouns (slávou, únavou, svobodou, pravdou, vírou, pohodou...)
    if (w.endsWith('a') && w.length >= 4 && !/(mha|tma)$/.test(w)) {
      const stem = w.slice(0, -1);
      return [
        { form: `${stem}y`, caseTag: 'gen_sg' },
        { form: makeHardFemDatLocSg(stem), caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
        { form: `${stem}u`, caseTag: 'acc_sg' },
        { form: `${stem}o`, caseTag: 'voc_sg' },
        { form: `${stem}ou`, caseTag: 'ins_sg' },
      ];
    }
    return [];
  }

  // Skip words starting with uppercase except Praha/Evropa/Morava-style hard fem place names
  const isProper = entry.word[0] !== entry.word[0].toLowerCase();
  if (isProper && !/a$/.test(w)) return [];

  // 2. Soft masculine -e (zrádce, soudce, vládce, vůdce, rádce, ...)
  if (SOFT_MASC_E.has(w)) {
    const stem = w.slice(0, -1); // zrádc
    return [
      { form: `${stem}i`, caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
      { form: `${stem}em`, caseTag: 'ins_sg' },
      { form: `${stem}ů`, caseTag: 'gen_pl' },
      { form: `${stem}ům`, caseTag: 'dat_pl' },
      { form: `${stem}ích`, caseTag: 'loc_pl' },
      { form: `${stem}ema`, caseTag: 'ins_pl', isColloquial: true },
      { form: `${stem}emi`, caseTag: 'ins_pl' },
    ];
  }

  // 3. Soft feminine -ice (ulice, hranice, stanice, silnice, temnice, sklenice, tradice, pozice, ...)
  if (w.endsWith('ice') && w.length >= 5) {
    const stem = w.slice(0, -1); // ulic
    return [
      { form: `${stem}i`, caseTag: 'dat_sg', cases: ['dat_sg', 'acc_sg', 'loc_sg'] },
      { form: `${stem}í`, caseTag: 'ins_sg' },
      { form: stem, caseTag: 'gen_pl' },
      { form: `${stem}ím`, caseTag: 'dat_pl' },
      { form: `${stem}ích`, caseTag: 'loc_pl' },
      { form: `${stem}ema`, caseTag: 'ins_pl', isColloquial: true },
      { form: `${stem}emi`, caseTag: 'ins_pl' },
    ];
  }

  // 4. Soft feminine -e/-ě (duše, chvíle, kuše, růže, bouře, naděje, mříže, role)
  if (/([šžčřj]|l)e$/.test(w) && w.length >= 4 && !w.endsWith('ole')) {
    const stem = w.slice(0, -1); // duš, chvíl, růž, bouř, naděj
    return [
      { form: `${stem}i`, caseTag: 'dat_sg', cases: ['dat_sg', 'acc_sg', 'loc_sg'] },
      { form: `${stem}í`, caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
      { form: `${stem}ím`, caseTag: 'dat_pl' },
      { form: `${stem}ích`, caseTag: 'loc_pl' },
      { form: `${stem}ema`, caseTag: 'ins_pl', isColloquial: true },
      { form: `${stem}emi`, caseTag: 'ins_pl' },
    ];
  }

  // 5. Soft feminine -ost / -est / -ěť / -ať / -uť / -oď (radost, bolest, paměť, oběť, ...)
  if (SOFT_FEM_OST_CONS.has(w)) {
    const isPalT = w.endsWith('ť') || w.endsWith('ď');
    const base = isPalT ? `${w.slice(0, -1)}${w.endsWith('ť') ? 't' : 'd'}` : w;
    const eStem = isPalT ? `${base}ě` : `${base}e`;
    const iStem = `${base}i`;
    return [
      { form: iStem, caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg', 'voc_sg', 'nom_pl', 'acc_pl', 'voc_pl'] },
      { form: `${base}í`, caseTag: 'ins_sg', cases: ['ins_sg', 'gen_pl'] },
      { form: `${eStem}m`, caseTag: 'dat_pl' },
      { form: `${eStem}ch`, caseTag: 'loc_pl' },
      { form: `${eStem}ma`, caseTag: 'ins_pl', isColloquial: true },
      { form: `${base}mi`, caseTag: 'ins_pl' },
    ];
  }

  // 6. Hard feminine -a (hlava, cesta, voda, žena, scéna, láska, rodina, hodina, ...)
  // Exclude masculine -a animate (hrdina, táta, kolega, starosta, ...) and neuter -ma (klima, drama)
  if (
    w.endsWith('a') &&
    w.length >= 4 &&
    !/(ista|onaut|graf|log|gama|dina|táta|lita)$/.test(w) &&
    !HARD_MASC_ANIMATE.has(w)
  ) {
    const stem = w.slice(0, -1);
    const out: InflectionSpec[] = [
      { form: `${stem}y`, caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl', 'voc_pl'] },
      { form: makeHardFemDatLocSg(stem), caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
      { form: `${stem}u`, caseTag: 'acc_sg' },
      { form: `${stem}o`, caseTag: 'voc_sg' },
      { form: `${stem}ou`, caseTag: 'ins_sg' },
      { form: `${stem}ám`, caseTag: 'dat_pl' },
      { form: `${stem}ách`, caseTag: 'loc_pl' },
      { form: `${stem}ama`, caseTag: 'ins_pl', isColloquial: true },
      { form: `${stem}ami`, caseTag: 'ins_pl' },
    ];
    if (canFormSafeBareGenPl(stem)) {
      out.push({ form: stem, caseTag: 'gen_pl' });
    }
    return out;
  }

  // 7. Hard neuter -o (město, těsto, gesto, slovo, tělo, místo, číslo, světlo, zrcadlo, ...)
  if (w.endsWith('o') && w.length >= 4 && !/(io|eo|uo|ao)$/.test(w)) {
    const stem = w.slice(0, -1);
    const last = stem[stem.length - 1];
    const out: InflectionSpec[] = [
      { form: `${stem}a`, caseTag: 'gen_sg', cases: ['gen_sg', 'nom_pl', 'acc_pl', 'voc_pl'] },
      { form: `${stem}u`, caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
      { form: `${stem}em`, caseTag: 'ins_sg' },
      { form: `${stem}ům`, caseTag: 'dat_pl' },
      { form: `${stem}ech`, caseTag: 'loc_pl' },
      { form: `${stem}ama`, caseTag: 'ins_pl', isColloquial: true },
    ];
    // Safe loc_sg -ě/-e for simple stems (město→městě, slovo→slově, tělo→těle, místo→místě)
    if ('bpdfmvnt'.includes(last)) {
      out.push({ form: `${stem}ě`, caseTag: 'loc_sg' });
    } else if ('lrzs'.includes(last)) {
      out.push({ form: `${stem}e`, caseTag: 'loc_sg' });
    }
    if (canFormSafeBareGenPl(stem)) {
      out.push({ form: stem, caseTag: 'gen_pl' });
    }
    return out;
  }

  // 8. Soft masculine consonant-ending nouns (hráč, muž, klíč, meč, král, řidič, stroj, boj, ...)
  if (SOFT_MASC_CONS.has(w)) {
    const isAnim = HARD_MASC_ANIMATE.has(w);
    const out: InflectionSpec[] = [
      { form: `${w}e`, caseTag: 'gen_sg', cases: isAnim ? ['gen_sg', 'acc_sg', 'acc_pl'] : ['gen_sg', 'nom_pl', 'acc_pl', 'voc_pl'] },
      { form: `${w}i`, caseTag: 'dat_sg', cases: isAnim ? ['dat_sg', 'loc_sg', 'voc_sg', 'nom_pl', 'voc_pl'] : ['dat_sg', 'loc_sg', 'voc_sg'] },
      { form: `${w}em`, caseTag: 'ins_sg' },
      { form: `${w}ů`, caseTag: 'gen_pl' },
      { form: `${w}ům`, caseTag: 'dat_pl' },
      { form: `${w}ích`, caseTag: 'loc_pl' },
      { form: `${w}ema`, caseTag: 'ins_pl', isColloquial: true },
      { form: `${w}emi`, caseTag: 'ins_pl' },
    ];
    return out;
  }

  // 9. Hard masculine nouns (rok, krok, blok, rým, tón, stín, hlas, čas, svět, refrén, terén, život, ...)
  if (isHardMascEnding(w) && !/(ek|ec|el|en)$/.test(w)) {
    const isAnim = HARD_MASC_ANIMATE.has(w);
    const isVelar = /(k|h|ch|g)$/.test(w);
    const out: InflectionSpec[] = [
      { form: `${w}em`, caseTag: 'ins_sg' },
      { form: `${w}ů`, caseTag: 'gen_pl' },
      { form: `${w}ům`, caseTag: 'dat_pl' },
      { form: `${w}ama`, caseTag: 'ins_pl', isColloquial: true },
    ];

    if (isAnim) {
      out.push(
        { form: `${w}a`, caseTag: 'acc_sg', cases: ['acc_sg', 'gen_sg'] },
        { form: `${w}ovi`, caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
        { form: isVelar ? `${w}u` : `${w}e`, caseTag: 'voc_sg' }
      );
      if (!isVelar) {
        out.push({ form: `${w}y`, caseTag: 'acc_pl', cases: ['acc_pl', 'ins_pl'] });
      }
    } else {
      out.push(
        { form: `${w}u`, caseTag: 'gen_sg', cases: ['gen_sg', 'dat_sg', 'loc_sg', ...(isVelar ? ['voc_sg' as CzechCaseKey] : [])] },
        { form: `${w}y`, caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl', 'voc_pl'] }
      );
      if (!isVelar && !/(x|q|w)$/.test(w)) {
        out.push({ form: `${w}e`, caseTag: 'voc_sg' });
      }
    }

    // Safe loc_pl: non-velars take -ech (světech, hlasech, časech, rýmech, tónech, stínech, životech)
    if (!isVelar && !/(x|q|w)$/.test(w)) {
      out.push({ form: `${w}ech`, caseTag: 'loc_pl' });
    } else if (w.endsWith('k')) {
      out.push({ form: `${w.slice(0, -1)}cích`, caseTag: 'loc_pl' });
    }

    return out;
  }

  return [];
}

/**
 * Generate all inflected Czech LexicalEntry items from the curated core lexicon.
 * Every generated form gets its exact syllable count from analyzePhonetics().
 * Core entries take precedence on collisions.
 */
export function generateInflectedEntries(coreEntries: LexicalEntry[]): LexicalEntry[] {
  const existing = new Set<string>(coreEntries.map((e) => e.normalized));
  const generated: LexicalEntry[] = [];

  // Process curated irregular/supplemental Czech paradigms FIRST so high-frequency forms
  // like lidem (člověk → 3. pád mn. č.) aren't shadowed by rare homographs (lid → lidem).
  for (const lemma of SUPPLEMENTAL_RAP_LEMMAS) {
    const specs = IRREGULAR_PARADIGMS[lemma];
    if (!specs) continue;
    for (const spec of specs) {
      const normalized = spec.form.toLowerCase().trim();
      if (!normalized || existing.has(normalized)) continue;
      existing.add(normalized);

      const ph = analyzePhonetics(normalized);
      if (ph.syllableCount < 1) continue;

      generated.push({
        word: spec.form,
        normalized,
        lemma,
        pos: 'noun',
        phonetic: ph.phonetic,
        syllables: ph.syllableCount,
        vowelTail: ph.vowelTail,
        isPhrase: false,
        isSlang: false,
        isCustom: false,
        frequency: 4,
        caseTag: spec.caseTag,
        cases: spec.cases ?? [spec.caseTag],
        caseLabel: getCaseLabel(spec.caseTag),
        isInflected: true,
        isColloquial: Boolean(spec.isColloquial),
      });
    }
  }

  for (const entry of coreEntries) {
    if (entry.pos !== 'noun' || entry.isPhrase || entry.isCustom) continue;
    const specs = declineBaseNoun(entry);
    if (specs.length === 0) continue;

    for (const spec of specs) {
      const normalized = spec.form.toLowerCase().trim();
      if (!normalized || existing.has(normalized)) continue;
      existing.add(normalized);

      const ph = analyzePhonetics(normalized);
      if (ph.syllableCount < 1) continue;

      const displayWord = matchCase(entry.word, spec.form);
      const derivedFreq = Math.max(1, entry.frequency ?? 3);

      generated.push({
        word: displayWord,
        normalized,
        lemma: entry.lemma ?? entry.normalized,
        pos: 'noun',
        phonetic: ph.phonetic,
        syllables: ph.syllableCount,
        vowelTail: ph.vowelTail,
        isPhrase: false,
        isSlang: Boolean(entry.isSlang),
        isCustom: false,
        frequency: derivedFreq,
        caseTag: spec.caseTag,
        cases: spec.cases ?? [spec.caseTag],
        caseLabel: getCaseLabel(spec.caseTag),
        isInflected: true,
        isColloquial: Boolean(spec.isColloquial),
      });
    }
  }

  return generated;
}

/** Base Czech words whose endings resemble oblique suffixes (-em, -ích, -ech, -ám, -u, -ou, ...) */
const BASE_EXCLUDED_FROM_OBLIQUE: Record<string, CzechCaseKey> = {
  // -ech / -ích
  dech: 'nom_sg',
  smích: 'nom_sg',
  hřích: 'nom_sg',
  spěch: 'nom_sg',
  plech: 'nom_sg',
  mech: 'nom_sg',
  cech: 'nom_sg',
  vdech: 'nom_sg',
  výdech: 'nom_sg',
  nádech: 'nom_sg',
  ořech: 'nom_sg',
  úspěch: 'nom_sg',
  posměch: 'nom_sg',
  povzdech: 'nom_sg',
  přeslech: 'nom_sg',
  // -em
  jsem: 'nom_sg',
  krém: 'nom_sg',
  systém: 'nom_sg',
  problém: 'nom_sg',
  extrém: 'nom_sg',
  pojem: 'nom_sg',
  zájem: 'nom_sg',
  objem: 'nom_sg',
  nájem: 'nom_sg',
  příjem: 'nom_sg',
  výjem: 'nom_sg',
  týmem: 'ins_sg',
  // -ám / -ím / -ům
  dům: 'nom_sg',
  stín: 'nom_sg',
  sám: 'nom_sg',
  mám: 'nom_sg',
  dám: 'nom_sg',
  znám: 'nom_sg',
  čím: 'ins_sg',
  kým: 'ins_sg',
  // -ou
  jsou: 'nom_sg',
  jdou: 'nom_sg',
  // -y / -i base pluralia tantum
  prachy: 'nom_pl',
  šachy: 'nom_pl',
  hodiny: 'nom_pl',
  dveře: 'nom_pl',
  peníze: 'nom_pl',
  záda: 'nom_pl',
  ústa: 'nom_pl',
};

/** Common base Czech words ending in -e/-ě/-u that are nominative singular, not oblique */
const KNOWN_NOM_SG_E = new Set([
  'ulice', 'hranice', 'stanice', 'silnice', 'temnice', 'sklenice', 'tradice', 'pozice',
  'ambice', 'krabice', 'palice', 'opice', 'lavice', 'rovnice', 'srdce', 'moře', 'pole',
  'slunce', 'nebe', 'duše', 'chvíle', 'kuše', 'růže', 'bouře', 'naděje', 'mříže', 'role',
  'zrádce', 'soudce', 'vládce', 'vůdce', 'rádce', 'průvodce', 'důchodce', 'svůdce', 'původce',
  'ovoce', 'vejce', 'zvíře', 'dítě', 'líce', 'práce', 'lžíce', 'kuchyně', 'bohyně', 'jeskyně',
  'tvrze', 'kapse', 'dveře', 'více', 'sladce', 'prudce', 'hluše', 'suše', 'lehce', 'těžce',
]);

/** Reverse lookup from curated irregular word forms (e.g. ruce→dat_sg, noze→dat_sg, domě→loc_sg, oči→nom_pl) */
const IRREGULAR_FORM_LOOKUP = new Map<string, InflectionSpec>();
for (const specs of Object.values(IRREGULAR_PARADIGMS)) {
  for (const spec of specs) {
    const key = spec.form.toLowerCase();
    if (!IRREGULAR_FORM_LOOKUP.has(key)) {
      IRREGULAR_FORM_LOOKUP.set(key, spec);
    }
  }
}

/** Colloquial/slang Czech vocative words (5. pád — oslovení) */
const VOCATIVE_SLANG = new Set(['kámo', 'brácho', 'vole', 'šéfe', 'hochu', 'kluku', 'frajeře', 'borče']);

/**
 * Detect the grammatical case and number of any Czech word (including unseen words
 * like "nemocnicema", "chodníkama", "garážích", "autobusům", "ulicema").
 * Prefers known metadata from the lexicon entry when provided.
 */
export function detectCzechCase(
  rawWord: string,
  knownEntry?: LexicalEntry | null
): CzechCaseInfo {
  const w = rawWord.toLowerCase().trim();
  if (!w) return buildCaseInfo('nom_sg');

  if (VOCATIVE_SLANG.has(w)) {
    return buildCaseInfo('voc_sg', ['voc_sg'], true);
  }

  if (knownEntry?.caseTag) {
    return buildCaseInfo(
      knownEntry.caseTag,
      knownEntry.cases,
      Boolean(knownEntry.isColloquial)
    );
  }

  // Non-noun base entries (verbs, adjectives, adverbs, phrases, slang) are not case-declined nouns
  if (knownEntry && knownEntry.pos !== 'noun' && !knownEntry.isInflected) {
    return buildCaseInfo('nom_sg');
  }

  const irregMatch = IRREGULAR_FORM_LOOKUP.get(w);
  if (irregMatch) {
    return buildCaseInfo(
      irregMatch.caseTag,
      irregMatch.cases,
      Boolean(irregMatch.isColloquial)
    );
  }

  // Known irregular lookup even if word isn't tagged on core entry
  if (BASE_EXCLUDED_FROM_OBLIQUE[w]) {
    return buildCaseInfo(BASE_EXCLUDED_FROM_OBLIQUE[w]);
  }
  if (KNOWN_NOM_SG_E.has(w)) {
    return buildCaseInfo('nom_sg');
  }

  // 1. Colloquial instrumental plural (-ema, -ama, -ima, -ěma, -ma) — unmistakable 7. pád mn. č.
  if (
    w.length >= 5 &&
    /(ema|ama|ima|ěma)$/.test(w) &&
    !/(hlava|zima|máma|dáma|téma|drama|karma|klima|fáma|lama|mama|gama|panorama|pyjama|rýma)$/.test(w)
  ) {
    return buildCaseInfo('ins_pl', ['ins_pl'], true);
  }
  if (
    /(lidma|dětma|věcma|řečma|kostma|dveřma|penězma|očima|ušima|rukama|nohama|snama|dnama|psama|lvama)$/.test(w)
  ) {
    const isStandardDual = w === 'očima' || w === 'ušima';
    return buildCaseInfo('ins_pl', ['ins_pl'], !isStandardDual);
  }

  // 2. Standard instrumental plural (-ami, -emi, -ěmi)
  if (w.length >= 5 && /(ami|emi|ěmi)$/.test(w)) {
    return buildCaseInfo('ins_pl', ['ins_pl'], false);
  }

  // 3. Locative plural (-ách, -ích, -ech, -ěch)
  if (w.length >= 5 && /(ách|ích|ech|ěch)$/.test(w)) {
    return buildCaseInfo('loc_pl', ['loc_pl'], false);
  }

  // 4. Dative plural (-ám, -ům, -ím)
  if (w.length >= 4 && /(ám|ům)$/.test(w)) {
    return buildCaseInfo('dat_pl', ['dat_pl'], false);
  }
  if (w.length >= 5 && w.endsWith('ím') && !/(sím|vím|jím|pím|spím|chybím|běžím|vidím|slyším|cítím|držím|řeším|věřím|tvořím|stavím|učím|křičím|končím|řídím|těším)$/.test(w)) {
    return buildCaseInfo('dat_pl', ['dat_pl'], false);
  }

  // 5. Genitive plural (-ů)
  if (w.length >= 3 && w.endsWith('ů')) {
    return buildCaseInfo('gen_pl', ['gen_pl'], false);
  }

  // 6. Instrumental singular (-ou, -em, -í)
  if (w.length >= 4 && w.endsWith('ou')) {
    return buildCaseInfo('ins_sg', ['ins_sg'], false);
  }
  if (w.length >= 4 && w.endsWith('em')) {
    return buildCaseInfo('ins_sg', ['ins_sg'], false);
  }

  // 7. Animate dative/locative singular (-ovi)
  if (w.length >= 5 && w.endsWith('ovi')) {
    return buildCaseInfo('dat_sg', ['dat_sg', 'loc_sg'], false);
  }

  // 8. Soft feminine instrumental singular (-í)
  if (
    w.length >= 4 &&
    w.endsWith('í') &&
    !/(ní|tí|dí|ví|bí|pí|mí|sí|zí|ří|čí|ší|ží|jí)$/.test(w)
  ) {
    return buildCaseInfo('ins_sg', ['ins_sg', 'gen_pl'], false);
  }

  // 9. Accusative / genitive / dative / locative singular (-u)
  if (w.length >= 4 && w.endsWith('u') && !/(uju|iju|eju|ají|ejí)$/.test(w)) {
    return buildCaseInfo('acc_sg', ['acc_sg', 'gen_sg', 'dat_sg', 'loc_sg'], false);
  }

  // 10. Locative / dative singular (-ě / -e) when NOT a known base nominative word
  if (w.length >= 4 && w.endsWith('ě')) {
    return buildCaseInfo('loc_sg', ['loc_sg', 'dat_sg'], false);
  }

  // 11. Plural -y (if knownEntry is noun base, stay nom_sg; otherwise treat as nom/acc/voc pl)
  if (w.length >= 4 && w.endsWith('y') && (!knownEntry || knownEntry.isInflected)) {
    return buildCaseInfo('nom_pl', ['nom_pl', 'acc_pl', 'voc_pl', 'gen_sg'], false);
  }

  return buildCaseInfo('nom_sg');
}

/**
 * Look up the inflected form of a Czech word for a target grammatical case & number.
 * Prefers colloquial instrumental plural (-ema/-ama) for rap flow when available.
 */
export function findWordFormForCase(
  allEntries: LexicalEntry[],
  word: string,
  targetCase: CzechCaseKey
): LexicalEntry | null {
  const norm = word.toLowerCase().trim();
  if (!norm) return null;

  const entry = allEntries.find((e) => e.normalized === norm) ?? null;
  const lemma = (entry?.lemma ?? norm).toLowerCase();

  if (targetCase === 'nom_sg') {
    return allEntries.find((e) => e.normalized === lemma) ?? entry;
  }

  const sameLemma = allEntries.filter(
    (e) => (e.lemma ?? e.normalized).toLowerCase() === lemma && e.pos === 'noun'
  );
  if (sameLemma.length === 0) return null;

  // Prefer colloquial ins_pl (-ema/-ama) for rap, then exact primary caseTag, then shared cases
  const exact = sameLemma.filter((e) => e.caseTag === targetCase);
  if (exact.length > 0) {
    if (targetCase === 'ins_pl') {
      const col = exact.find((e) => e.isColloquial);
      if (col) return col;
    }
    return exact[0];
  }

  const shared = sameLemma.filter((e) => e.cases?.includes(targetCase));
  if (shared.length > 0) {
    if (targetCase === 'ins_pl') {
      const col = shared.find((e) => e.isColloquial);
      if (col) return col;
    }
    return shared[0];
  }

  // In Czech, 5. pád mn. č. (voc_pl) is always identical to 1. pád mn. č. (nom_pl)
  if (targetCase === 'voc_pl') {
    const nomPl = sameLemma.find((e) => e.caseTag === 'nom_pl' || e.cases?.includes('nom_pl'));
    if (nomPl) return nomPl;
  }

  // Some cases equal the base form (e.g. ulice in gen_sg / voc_sg / nom_pl / acc_pl, srdce in gen_sg / voc_sg / nom_pl)
  if (
    entry &&
    entry.pos === 'noun' &&
    entry.normalized === lemma &&
    (targetCase === 'voc_sg' || targetCase === 'nom_pl' || targetCase === 'acc_pl' || targetCase === 'voc_pl' || targetCase === 'gen_sg') &&
    /(e|ě|í)$/.test(lemma)
  ) {
    return entry;
  }

  return null;
}

export function isVocativeSlang(word: string): boolean {
  return VOCATIVE_SLANG.has(word.toLowerCase().trim());
}
