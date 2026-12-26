/**
 * Pure TypeScript Czech grammar analyzer covering all 10 official Czech parts of speech
 * (slovní druhy) plus rap phrases & slang:
 *
 * Ohebné — skloňují se (have grammatical case 1.–7., j./mn. č.):
 *   1. noun (podstatné jméno) — except strictly indeclinable loanwords (flow, taxi, menu, alibi...)
 *   2. adj  (přídavné jméno)
 *   3. pron (zájmeno)
 *   4. num  (číslovka) — except indeclinable quantitative forms (půl, mnoho, málo)
 *
 * Ohebné — časují se (NO grammatical case; have verb form, person, number, tense/mood):
 *   5. verb (sloveso)
 *
 * Neohebné (NO grammatical case):
 *   6. adv    (příslovce)
 *   7. prep   (předložka)
 *   8. conj   (spojka)
 *   9. part   (částice)
 *  10. interj (citoslovce)
 *
 * Songwriting categories:
 *  - phrase (víceslovný výraz — no single grammatical case)
 *  - slang  (indeclinable by default; vocative slang like kámo/brácho/vole has 5. pád j. č.)
 *
 * Zero DOM dependencies so it runs identically in browsers and Node unit tests.
 */

import {
  CzechCaseInfo,
  CzechCaseKey,
  CzechGrammarInfo,
  FlexionType,
  LexicalEntry,
  PartOfSpeech,
  VerbFormInfo,
} from '../types/barcode';
import { buildCaseInfo, detectCzechCase, isVocativeSlang } from './czechMorphology';

export interface PosMeta {
  label: string;
  shortLabel: string;
  flexionType: FlexionType;
  supportsCase: boolean;
  order: number;
}

export const POS_METADATA: Record<PartOfSpeech, PosMeta> = {
  noun: { label: 'Podstatné jméno', shortLabel: 'podst. jm.', flexionType: 'declinable', supportsCase: true, order: 1 },
  adj: { label: 'Přídavné jméno', shortLabel: 'příd. jm.', flexionType: 'declinable', supportsCase: true, order: 2 },
  pron: { label: 'Zájmeno', shortLabel: 'zájmeno', flexionType: 'declinable', supportsCase: true, order: 3 },
  num: { label: 'Číslovka', shortLabel: 'číslovka', flexionType: 'declinable', supportsCase: true, order: 4 },
  verb: { label: 'Sloveso', shortLabel: 'sloveso', flexionType: 'conjugable', supportsCase: false, order: 5 },
  adv: { label: 'Příslovce', shortLabel: 'příslovce', flexionType: 'indeclinable', supportsCase: false, order: 6 },
  prep: { label: 'Předložka', shortLabel: 'předložka', flexionType: 'indeclinable', supportsCase: false, order: 7 },
  conj: { label: 'Spojka', shortLabel: 'spojka', flexionType: 'indeclinable', supportsCase: false, order: 8 },
  part: { label: 'Částice', shortLabel: 'částice', flexionType: 'indeclinable', supportsCase: false, order: 9 },
  interj: { label: 'Citoslovce', shortLabel: 'citoslovce', flexionType: 'indeclinable', supportsCase: false, order: 10 },
  phrase: { label: 'Fráze', shortLabel: 'fráze', flexionType: 'indeclinable', supportsCase: false, order: 11 },
  slang: { label: 'Slang', shortLabel: 'slang', flexionType: 'indeclinable', supportsCase: false, order: 12 },
};

export const ALL_POS_LIST: { id: PartOfSpeech; label: string; shortLabel: string; supportsCase: boolean }[] = (
  Object.keys(POS_METADATA) as PartOfSpeech[]
)
  .sort((a, b) => POS_METADATA[a].order - POS_METADATA[b].order)
  .map((id) => ({
    id,
    label: POS_METADATA[id].label,
    shortLabel: POS_METADATA[id].shortLabel,
    supportsCase: POS_METADATA[id].supportsCase,
  }));

export function getPosLabel(pos: PartOfSpeech): string {
  return POS_METADATA[pos]?.label ?? pos;
}

export function getPosShortLabel(pos: PartOfSpeech): string {
  return POS_METADATA[pos]?.shortLabel ?? pos;
}

export function posSupportsCase(pos: PartOfSpeech): boolean {
  return POS_METADATA[pos]?.supportsCase ?? false;
}

/**
 * Strictly indeclinable Czech nouns & foreign/rap loanwords that do NOT take Czech case endings.
 * Note: Czech neuter loanwords like klima/drama/téma/auto/kino/metro/rádio/video/studio DO decline
 * in Czech (bez klimatu, v kině, do auta), so they are intentionally excluded from this set.
 */
export const INDECLINABLE_NO_CASE = new Set([
  'flow', 'money', 'vibe', 'gangsta', 'afterparty', 'backstage', 'freestyle', 'mainstream',
  'underground', 'moneyflow', 'baby', 'lady', 'story', 'sorry', 'party', 'párty',
  'menu', 'taxi', 'alibi', 'skóre', 'finále', 'klišé', 'pyré', 'show', 'crew', 'true',
  'cool', 'real', 'deal', 'feel', 'high', 'low', 'life', 'time', 'fame', 'game', 'fake',
  'swag', 'mood', 'hood', 'ice', 'line', 'lines', 'rhyme', 'mind', 'bars', 'cash', 'flex',
  'boss', 'haters', 'bitch', 'moneybag', 'moneyup', 'crazy', 'lazy', 'easy', 'face', 'race',
  'case', 'space', 'place', 'pace', 'play', 'stay', 'way', 'day', 'pay', 'say', 'fade', 'shade',
  'paid', 'made', 'wave', 'save', 'gold', 'cold', 'sold', 'zone', 'phone', 'tone', 'bone',
  'alone', 'night', 'light', 'ride', 'dream', 'street', 'smoke', 'bro', 'style', 'mic', 'drop',
  'loop', 'check', 'trash', 'flash', 'grind', 'drive', 'club', 'dj', 'mc', 'vip', 'ok', 'yep',
  'yeah', 'yo', 'jeah', 'hype', 'beat', 'beats', 'dope', 'drip', 'beef', 'diss', 'trap',
  'boombap', 'rap', 'track', 'tape', 'mix', 'hook', 'verse', 'outro', 'intro', 'promo',
]);

/** Pluralia tantum (pomnožná podstatná jména — exist only in plural in Czech) */
export const PLURALIA_TANTUM = new Set([
  'prachy', 'peníze', 'dveře', 'šachy', 'záda', 'ústa', 'hodiny', 'nůžky', 'kalhoty',
  'brýle', 'housle', 'sáně', 'váhy', 'džiny', 'džíny', 'noviny', 'základy', 'strachy',
]);

/** Closed-class Czech indeclinable sets for unseen query words */
const PREP_SET = new Set([
  'v', 've', 'k', 'ke', 'ku', 's', 'se', 'z', 'ze', 'na', 'do', 'od', 'ode', 'u', 'o',
  'pro', 'bez', 'beze', 'přes', 'před', 'přede', 'nad', 'nade', 'pod', 'pode', 'při', 'po',
  'za', 'mezi', 'proti', 'kolem', 'vedle', 'mimo', 'skrz', 'skrze', 'kvůli', 'podle', 'dle',
  'během', 'místo', 'krome', 'kromě', 'včetně', 'napříč', 'okolo', 'naproti', 'vůči', 'díky',
]);

const CONJ_SET = new Set([
  'a', 'i', 'nebo', 'ale', 'že', 'když', 'protože', 'aby', 'kdyby', 'jestli', 'pokud', 'než',
  'neboť', 'proto', 'zatímco', 'ačkoliv', 'přesto', 'přestože', 'jenže', 'takže', 'tedy',
  'teda', 'avšak', 'však', 'či', 'aniž', 'jakmile', 'dokud', 'poněvadž', 'sice',
]);

const PART_SET = new Set([
  'jen', 'jenom', 'až', 'ani', 'prý', 'kéž', 'ať', 'třeba', 'asi', 'snad', 'určitě', 'prostě',
  'vlastně', 'zrovna', 'dokonce', 'hlavně', 'alespoň', 'aspoň', 'no', 'tak', 'vždyť', 'přece',
  'prej', 'ne', 'ano', 'možná', 'právě', 'sotva', 'ba', 'právěže', 'vůbec', 'nikoliv',
]);

const INTERJ_SET = new Set([
  'hej', 'au', 'ach', 'fuj', 'halo', 'haló', 'bum', 'hele', 'čau', 'ahoj', 'nazdar', 'jo',
  'uf', 'jé', 'pšt', 'bác', 'prásk', 'žblunk', 'mňau', 'haf', 'ouch', 'aj', 'joj', 'ej',
  'brr', 'hm', 'hmm', 'aha', 'nojo', 'jejda', 'čus', 'zdar', 'serus', 'cau',
]);

const COMMON_ADV_SET = new Set([
  'tam', 'kam', 'sem', 'ven', 'dál', 'dále', 'blíž', 'výš', 'níž', 'dnes', 'včera', 'zítra',
  'teď', 'nyní', 'pak', 'potom', 'hned', 'brzy', 'pozdě', 'brzo', 'tady', 'zde', 'tu', 'všude',
  'nikde', 'někde', 'vždy', 'vždycky', 'nikdy', 'někdy', 'často', 'zase', 'zas', 'opět',
  'pořád', 'stále', 'ještě', 'už', 'již', 'velmi', 'moc', 'hodně', 'málo', 'trochu', 'příliš',
  'úplně', 'docela', 'skoro', 'téměř', 'dobře', 'špatně', 'rychle', 'pomalu', 'tiše', 'nahlas',
  'hluboko', 'vysoko', 'daleko', 'blízko', 'doma', 'domů', 'pryč', 'zpět', 'zpátky', 'vpřed',
  'vzad', 'nahoru', 'dolů', 'dole', 'nahoře', 'venku', 'uvnitř', 'dopředu', 'dozadu', 'stranou',
  'spolu', 'zvlášť', 'jinak', 'stejně', 'také', 'taky', 'rovněž', 'přímo', 'těžko', 'lehko',
  'jasně', 'klidně', 'silně', 'tvrdě', 'pevnĕ', 'pevně', 'čistě', 'věrně', 'věčně', 'navždy',
  'najednou', 'marně', 'zbytečně', 'snadno', 'skutečně', 'vážně', 'hrozně', 'strašně',
  'nikam', 'odkud', 'někam', 'jak', 'proč', 'kdy', 'kde', 'kudy', 'jinam', 'dávno', 'nedávno',
  'náhle', 'rychle', 'pomalu', 'znovu', 'líp', 'lépe', 'hůř', 'hůře', 'víc', 'více', 'míň',
  'méně', 'naplno', 'nahoře', 'dole', 'celkem', 'vcelku', 'zcela', 'akkorát', 'akorát',
  'dost', 'přesně', 'kolem', 'dokola', 'naproti', 'vedle', 'sotva', 'zatím', 'teprve',
]);

/** Explicit Czech pronoun case table */
const PRONOUN_CASE_MAP: Record<string, { caseTag: CzechCaseKey; cases: CzechCaseKey[]; isColloquial?: boolean }> = {
  // 1st person sg
  já: { caseTag: 'nom_sg', cases: ['nom_sg'] },
  mě: { caseTag: 'acc_sg', cases: ['acc_sg', 'gen_sg'] },
  mne: { caseTag: 'acc_sg', cases: ['acc_sg', 'gen_sg'] },
  mi: { caseTag: 'dat_sg', cases: ['dat_sg'] },
  mně: { caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
  mnou: { caseTag: 'ins_sg', cases: ['ins_sg'] },
  // 2nd person sg
  ty: { caseTag: 'nom_sg', cases: ['nom_sg'] },
  tě: { caseTag: 'acc_sg', cases: ['acc_sg', 'gen_sg'] },
  tebe: { caseTag: 'gen_sg', cases: ['gen_sg', 'acc_sg'] },
  ti: { caseTag: 'dat_sg', cases: ['dat_sg'] },
  tobě: { caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
  tebou: { caseTag: 'ins_sg', cases: ['ins_sg'] },
  // reflexive
  se: { caseTag: 'acc_sg', cases: ['acc_sg'] },
  sebe: { caseTag: 'gen_sg', cases: ['gen_sg', 'acc_sg'] },
  si: { caseTag: 'dat_sg', cases: ['dat_sg'] },
  sobě: { caseTag: 'dat_sg', cases: ['dat_sg', 'loc_sg'] },
  sebou: { caseTag: 'ins_sg', cases: ['ins_sg'] },
  // 1st & 2nd person pl
  my: { caseTag: 'nom_pl', cases: ['nom_pl'] },
  nás: { caseTag: 'gen_pl', cases: ['gen_pl', 'acc_pl', 'loc_pl'] },
  nám: { caseTag: 'dat_pl', cases: ['dat_pl'] },
  námi: { caseTag: 'ins_pl', cases: ['ins_pl'] },
  náma: { caseTag: 'ins_pl', cases: ['ins_pl'], isColloquial: true },
  vy: { caseTag: 'nom_pl', cases: ['nom_pl'] },
  vás: { caseTag: 'gen_pl', cases: ['gen_pl', 'acc_pl', 'loc_pl'] },
  vám: { caseTag: 'dat_pl', cases: ['dat_pl'] },
  vámi: { caseTag: 'ins_pl', cases: ['ins_pl'] },
  váma: { caseTag: 'ins_pl', cases: ['ins_pl'], isColloquial: true },
  // 3rd person
  on: { caseTag: 'nom_sg', cases: ['nom_sg'] },
  ona: { caseTag: 'nom_sg', cases: ['nom_sg'] },
  ono: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  oni: { caseTag: 'nom_pl', cases: ['nom_pl'] },
  ony: { caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
  jeho: { caseTag: 'gen_sg', cases: ['gen_sg', 'acc_sg'] },
  jej: { caseTag: 'acc_sg', cases: ['acc_sg'] },
  jemu: { caseTag: 'dat_sg', cases: ['dat_sg'] },
  mu: { caseTag: 'dat_sg', cases: ['dat_sg'] },
  ho: { caseTag: 'acc_sg', cases: ['acc_sg', 'gen_sg'] },
  ním: { caseTag: 'ins_sg', cases: ['ins_sg', 'loc_sg'] },
  nich: { caseTag: 'gen_pl', cases: ['gen_pl', 'loc_pl'] },
  nim: { caseTag: 'dat_pl', cases: ['dat_pl'] },
  nimi: { caseTag: 'ins_pl', cases: ['ins_pl'] },
  // Demonstrative / interrogative / relative / indefinite
  ten: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  ta: { caseTag: 'nom_sg', cases: ['nom_sg'] },
  to: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  tím: { caseTag: 'ins_sg', cases: ['ins_sg', 'dat_pl'] },
  toho: { caseTag: 'gen_sg', cases: ['gen_sg', 'acc_sg'] },
  tomu: { caseTag: 'dat_sg', cases: ['dat_sg'] },
  tom: { caseTag: 'loc_sg', cases: ['loc_sg'] },
  těch: { caseTag: 'gen_pl', cases: ['gen_pl', 'loc_pl'] },
  těm: { caseTag: 'dat_pl', cases: ['dat_pl'] },
  těmi: { caseTag: 'ins_pl', cases: ['ins_pl'] },
  těma: { caseTag: 'ins_pl', cases: ['ins_pl'], isColloquial: true },
  kdo: { caseTag: 'nom_sg', cases: ['nom_sg'] },
  koho: { caseTag: 'gen_sg', cases: ['gen_sg', 'acc_sg'] },
  komu: { caseTag: 'dat_sg', cases: ['dat_sg'] },
  kom: { caseTag: 'loc_sg', cases: ['loc_sg'] },
  kým: { caseTag: 'ins_sg', cases: ['ins_sg'] },
  co: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  čeho: { caseTag: 'gen_sg', cases: ['gen_sg'] },
  čemu: { caseTag: 'dat_sg', cases: ['dat_sg'] },
  čem: { caseTag: 'loc_sg', cases: ['loc_sg'] },
  čím: { caseTag: 'ins_sg', cases: ['ins_sg'] },
  nic: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  sám: { caseTag: 'nom_sg', cases: ['nom_sg'] },
  svůj: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  tvůj: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  můj: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  náš: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  váš: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  všechno: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  všichni: { caseTag: 'nom_pl', cases: ['nom_pl'] },
  všech: { caseTag: 'gen_pl', cases: ['gen_pl', 'loc_pl'] },
  všem: { caseTag: 'dat_pl', cases: ['dat_pl'] },
  všemi: { caseTag: 'ins_pl', cases: ['ins_pl'] },
  žádný: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  žádnej: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'], isColloquial: true },
  každý: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  každej: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'], isColloquial: true },
  jenž: { caseTag: 'nom_sg', cases: ['nom_sg'] },
  někdo: { caseTag: 'nom_sg', cases: ['nom_sg'] },
  něco: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  nikdo: { caseTag: 'nom_sg', cases: ['nom_sg'] },
};

/** Numerals that are indeclinable (nesklonné) or adverbial multiplicative (násobné) */
const INDECLINABLE_NUMERALS = new Set([
  'půl', 'mnoho', 'málo', 'kolik', 'tolik', 'několik', 'jednou', 'dvakrát', 'třikrát',
  'čtyřikrát', 'pětkrát', 'stokrát', 'tisíckrát', 'mockrát',
]);

/** Explicit numeral case map */
const NUMERAL_CASE_MAP: Record<string, { caseTag: CzechCaseKey; cases: CzechCaseKey[] }> = {
  jeden: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  jedna: { caseTag: 'nom_sg', cases: ['nom_sg'] },
  jedno: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  nula: { caseTag: 'nom_sg', cases: ['nom_sg'] },
  dva: { caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
  dvě: { caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
  tři: { caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
  čtyři: { caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
  pět: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  šest: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  sedm: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  osm: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  devět: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  deset: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  sto: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  tisíc: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  tisíce: { caseTag: 'nom_pl', cases: ['nom_pl', 'acc_pl'] },
  milion: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  první: { caseTag: 'nom_sg', cases: ['nom_sg', 'gen_sg', 'dat_sg', 'acc_sg', 'loc_sg', 'nom_pl', 'acc_pl'] },
  druhý: { caseTag: 'nom_sg', cases: ['nom_sg', 'acc_sg'] },
  třetí: { caseTag: 'nom_sg', cases: ['nom_sg', 'gen_sg', 'dat_sg', 'acc_sg', 'loc_sg', 'nom_pl', 'acc_pl'] },
};

/** Exact verb form overrides for irregular/short Czech verbs */
const EXACT_VERB_FORMS: Record<string, VerbFormInfo> = {
  jsem: { form: 'present', label: '1. os. j. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'sg' },
  jsi: { form: 'present', label: '2. os. j. č. · přít. čas', shortLabel: 'přít.', person: 2, number: 'sg' },
  jseš: { form: 'present', label: '2. os. j. č. · přít. čas', shortLabel: 'přít.', person: 2, number: 'sg' },
  seš: { form: 'present', label: '2. os. j. č. · přít. čas', shortLabel: 'přít.', person: 2, number: 'sg' },
  je: { form: 'present', label: '3. os. j. č. · přít. čas', shortLabel: 'přít.', person: 3, number: 'sg' },
  jsme: { form: 'present', label: '1. os. mn. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'pl' },
  jste: { form: 'present', label: '2. os. mn. č. · přít. čas', shortLabel: 'přít.', person: 2, number: 'pl' },
  jsou: { form: 'present', label: '3. os. mn. č. · přít. čas', shortLabel: 'přít.', person: 3, number: 'pl' },
  jdou: { form: 'present', label: '3. os. mn. č. · přít. čas', shortLabel: 'přít.', person: 3, number: 'pl' },
  jedou: { form: 'present', label: '3. os. mn. č. · přít. čas', shortLabel: 'přít.', person: 3, number: 'pl' },
  budu: { form: 'present', label: '1. os. j. č. · bud. čas', shortLabel: 'bud.', person: 1, number: 'sg' },
  budeš: { form: 'present', label: '2. os. j. č. · bud. čas', shortLabel: 'bud.', person: 2, number: 'sg' },
  bude: { form: 'present', label: '3. os. j. č. · bud. čas', shortLabel: 'bud.', person: 3, number: 'sg' },
  budeme: { form: 'present', label: '1. os. mn. č. · bud. čas', shortLabel: 'bud.', person: 1, number: 'pl' },
  budete: { form: 'present', label: '2. os. mn. č. · bud. čas', shortLabel: 'bud.', person: 2, number: 'pl' },
  budou: { form: 'present', label: '3. os. mn. č. · bud. čas', shortLabel: 'bud.', person: 3, number: 'pl' },
  bych: { form: 'conditional', label: 'podmiňovací způsob (1. os.)', shortLabel: 'podm.', person: 1, number: 'sg' },
  bys: { form: 'conditional', label: 'podmiňovací způsob (2. os.)', shortLabel: 'podm.', person: 2, number: 'sg' },
  by: { form: 'conditional', label: 'podmiňovací způsob', shortLabel: 'podm.' },
  bychom: { form: 'conditional', label: 'podmiňovací způsob (1. os. mn. č.)', shortLabel: 'podm.', person: 1, number: 'pl' },
  byste: { form: 'conditional', label: 'podmiňovací způsob (2. os. mn. č.)', shortLabel: 'podm.', person: 2, number: 'pl' },
  mám: { form: 'present', label: '1. os. j. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'sg' },
  dám: { form: 'present', label: '1. os. j. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'sg' },
  znám: { form: 'present', label: '1. os. j. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'sg' },
  nemám: { form: 'present', label: '1. os. j. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'sg' },
  nedám: { form: 'present', label: '1. os. j. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'sg' },
  neznám: { form: 'present', label: '1. os. j. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'sg' },
  vím: { form: 'present', label: '1. os. j. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'sg' },
  nevím: { form: 'present', label: '1. os. j. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'sg' },
  jím: { form: 'present', label: '1. os. j. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'sg' },
  spím: { form: 'present', label: '1. os. j. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'sg' },
  // Common imperatives (rozkazovací způsob)
  buď: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  měj: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  dej: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  běž: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  pojď: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  drž: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  stůj: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  řekni: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  udělej: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  zůstaň: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  zapomeň: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  zraň: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  dřeň: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  piš: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  jdi: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  jeď: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  mlč: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
  vstaň: { form: 'imperative', label: 'rozkazovací způsob', shortLabel: 'rozk.' },
};

/**
 * Analyze the conjugation form of a Czech verb.
 * Verbs in Czech NEVER have grammatical cases — they conjugate by person, number, tense, and mood.
 */
export function detectVerbForm(rawWord: string): VerbFormInfo {
  const w = rawWord.toLowerCase().trim();
  if (!w) return { form: 'unknown', label: 'slovesný tvar', shortLabel: 'slov.' };

  if (EXACT_VERB_FORMS[w]) return EXACT_VERB_FORMS[w];

  // Infinitive (-t, -ti, -ct, -ci)
  if (/(át|at|ít|it|ýt|yt|ět|et|ut|out|ovat|nout|ct|ci|ti)$/.test(w) && w.length >= 3) {
    return { form: 'infinitive', label: 'infinitiv', shortLabel: 'inf.' };
  }

  // Past tense (l-participle: -l, -la, -lo, -li, -ly)
  if (/(al|ál|il|íl|yl|ýl|el|ěl|ul|ol|la|lo|li|ly)$/.test(w) && w.length >= 3 && !/(ala|ila|yla|ela)$/.test(w) || /(ála|ila|yla|ěla|ala|alo|ali|aly)$/.test(w)) {
    return { form: 'past', label: 'minulý čas', shortLabel: 'min.' };
  }

  // Present tense: 1st person sg (-ám, -ím, -em, -uju, -uji, -u)
  if (/(ám|ím|uju|uji|iju|iji|eju|eji)$/.test(w) || (w.endsWith('u') && w.length >= 3)) {
    return { form: 'present', label: '1. os. j. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'sg' };
  }
  // 2nd person sg (-áš, -íš, -eš)
  if (/(áš|íš|eš|uješ|iješ|eješ)$/.test(w) && w.length >= 3) {
    return { form: 'present', label: '2. os. j. č. · přít. čas', shortLabel: 'přít.', person: 2, number: 'sg' };
  }
  // 1st person pl (-áme, -íme, -eme, -ujeme)
  if (/(áme|íme|eme|ujeme)$/.test(w) && w.length >= 4) {
    return { form: 'present', label: '1. os. mn. č. · přít. čas', shortLabel: 'přít.', person: 1, number: 'pl' };
  }
  // 2nd person pl (-áte, -íte, -ete, -ujete)
  if (/(áte|íte|ete|ujete)$/.test(w) && w.length >= 4) {
    return { form: 'present', label: '2. os. mn. č. · přít. čas', shortLabel: 'přít.', person: 2, number: 'pl' };
  }
  // 3rd person pl (-ají, -ejí, -ějí, -ou, -aj, -ej, -ěj, -ujou)
  if (/(ají|ejí|ějí|ujou|ijou|ou|aj|ej|ěj)$/.test(w) && w.length >= 3) {
    return { form: 'present', label: '3. os. mn. č. · přít. čas', shortLabel: 'přít.', person: 3, number: 'pl' };
  }
  // 3rd person sg (-á, -í, -e, -uje)
  if (/(uje|ije|eje|á|í|e)$/.test(w) && w.length >= 3) {
    return { form: 'present', label: '3. os. j. č. · přít. čas', shortLabel: 'přít.', person: 3, number: 'sg' };
  }

  return { form: 'unknown', label: 'časuje se (bez pádu)', shortLabel: 'slov.' };
}

/** Detect case for a Czech adjective (hard -ý/-á/-é, soft -í, colloquial -ej, nominal short form) */
export function detectAdjectiveCase(rawWord: string): CzechCaseInfo {
  const w = rawWord.toLowerCase().trim();
  if (!w) return buildCaseInfo('nom_sg');

  if (/(ými|ími)$/.test(w)) return buildCaseInfo('ins_pl', ['ins_pl'], false);
  if (/(ýma|íma)$/.test(w)) return buildCaseInfo('ins_pl', ['ins_pl'], true);
  if (/(ých|ích)$/.test(w)) return buildCaseInfo('gen_pl', ['gen_pl', 'loc_pl'], false);
  if (/(ého|ího)$/.test(w)) return buildCaseInfo('gen_sg', ['gen_sg', 'acc_sg'], false);
  if (/(ému|ímu)$/.test(w)) return buildCaseInfo('dat_sg', ['dat_sg'], false);
  if (/(ém)$/.test(w)) return buildCaseInfo('loc_sg', ['loc_sg'], false);
  if (/(ým|ím)$/.test(w)) return buildCaseInfo('ins_sg', ['ins_sg', 'loc_sg', 'dat_pl'], false);
  if (w.endsWith('ou') && w.length >= 4) return buildCaseInfo('acc_sg', ['acc_sg', 'ins_sg'], false);
  if (w.endsWith('ej') && w.length >= 4) return buildCaseInfo('nom_sg', ['nom_sg', 'acc_sg'], true);
  return buildCaseInfo('nom_sg', ['nom_sg']);
}

/** Detect case for a Czech pronoun; returns null if word isn't a known pronoun */
export function detectPronounCase(rawWord: string): CzechCaseInfo | null {
  const w = rawWord.toLowerCase().trim();
  const hit = PRONOUN_CASE_MAP[w];
  if (!hit) return null;
  return buildCaseInfo(hit.caseTag, hit.cases, Boolean(hit.isColloquial));
}

/** Detect case for a Czech numeral; returns null for indeclinable/multiplicative numerals (půl, mnoho, dvakrát) */
export function detectNumeralCase(rawWord: string): CzechCaseInfo | null {
  const w = rawWord.toLowerCase().trim();
  if (INDECLINABLE_NUMERALS.has(w)) return null;
  const hit = NUMERAL_CASE_MAP[w];
  if (hit) return buildCaseInfo(hit.caseTag, hit.cases, false);
  return buildCaseInfo('nom_sg', ['nom_sg', 'acc_sg']);
}

function buildSummary(
  pos: PartOfSpeech,
  hasCase: boolean,
  caseInfo: CzechCaseInfo | null,
  verbInfo: VerbFormInfo | null,
  isIndeclinableLoan = false
): string {
  const meta = POS_METADATA[pos];
  if (pos === 'verb' && verbInfo) {
    return `${meta.label} · ${verbInfo.label} (nemá pád)`;
  }
  if (hasCase && caseInfo) {
    const col = caseInfo.isColloquial ? ' · hovor.' : '';
    return `${meta.label} · ${caseInfo.label} (${caseInfo.question})${col}`;
  }
  if (pos === 'phrase') {
    return `${meta.label} · bez pádu`;
  }
  if (isIndeclinableLoan || (pos === 'noun' && !hasCase) || (pos === 'num' && !hasCase)) {
    return `${meta.label} · nesklonné (nemá pád)`;
  }
  if (pos === 'slang') {
    return `${meta.label} · nesklonný výraz (nemá pád)`;
  }
  return `${meta.label} · neohebné (nemá pád)`;
}

/**
 * Full Czech grammar analysis for any word (known lexicon entry or unseen word typed by the user).
 * Accurately distinguishes all 10 Czech parts of speech and NEVER assigns a fake case
 * to verbs, adverbs, prepositions, conjunctions, particles, interjections, phrases, or indeclinable loanwords.
 */
export function analyzeCzechGrammar(
  rawWord: string,
  knownEntry?: LexicalEntry | null
): CzechGrammarInfo {
  const w = rawWord.toLowerCase().trim();

  // Multiword phrases never have a single grammatical case
  if (knownEntry?.isPhrase || w.includes(' ')) {
    const meta = POS_METADATA.phrase;
    return {
      pos: 'phrase',
      posLabel: meta.label,
      posShortLabel: meta.shortLabel,
      flexionType: 'indeclinable',
      hasCase: false,
      caseInfo: null,
      verbInfo: null,
      summary: buildSummary('phrase', false, null, null),
    };
  }

  // Known lexicon entry: trust its curated part of speech!
  if (knownEntry) {
    const pos = knownEntry.pos;
    const meta = POS_METADATA[pos];

    // Vocative slang (kámo, brácho, vole, šéfe, hochu, borče, frajeře, kluku) genuinely has 5. pád j. č.!
    if (pos === 'slang' && isVocativeSlang(w)) {
      const ci = buildCaseInfo('voc_sg', ['voc_sg'], true);
      return {
        pos: 'slang',
        posLabel: 'Slang (oslovení)',
        posShortLabel: 'slang',
        flexionType: 'declinable',
        hasCase: true,
        caseInfo: ci,
        verbInfo: null,
        summary: `Slang · ${ci.label} (${ci.question})`,
      };
    }

    // Declinable pluralia tantum slang nouns (e.g. prachy → prachů, prachům, prachách, prachama)
    if (pos === 'slang' && PLURALIA_TANTUM.has(w)) {
      const ci = buildCaseInfo('nom_pl', ['nom_pl', 'acc_pl'], true);
      return {
        pos: 'slang',
        posLabel: 'Slang (podst. jm.)',
        posShortLabel: 'slang',
        flexionType: 'declinable',
        hasCase: true,
        caseInfo: ci,
        verbInfo: null,
        summary: `Slang · ${ci.label} (${ci.question})`,
      };
    }

    // Verbs conjugate — NEVER have a case!
    if (pos === 'verb') {
      const vi = EXACT_VERB_FORMS[w] ?? detectVerbForm(w);
      return {
        pos: 'verb',
        posLabel: meta.label,
        posShortLabel: meta.shortLabel,
        flexionType: 'conjugable',
        hasCase: false,
        caseInfo: null,
        verbInfo: vi,
        summary: buildSummary('verb', false, null, vi),
      };
    }

    // Indeclinable parts of speech (adv, prep, conj, part, interj, slang) — NEVER have a case!
    if (pos === 'adv' || pos === 'prep' || pos === 'conj' || pos === 'part' || pos === 'interj' || pos === 'slang') {
      return {
        pos,
        posLabel: meta.label,
        posShortLabel: meta.shortLabel,
        flexionType: 'indeclinable',
        hasCase: false,
        caseInfo: null,
        verbInfo: null,
        summary: buildSummary(pos, false, null, null),
      };
    }

    // Pronouns (zájmena)
    if (pos === 'pron') {
      const ci = knownEntry.caseTag
        ? buildCaseInfo(knownEntry.caseTag, knownEntry.cases, Boolean(knownEntry.isColloquial))
        : (detectPronounCase(w) ?? buildCaseInfo('nom_sg'));
      return {
        pos: 'pron',
        posLabel: meta.label,
        posShortLabel: meta.shortLabel,
        flexionType: 'declinable',
        hasCase: true,
        caseInfo: ci,
        verbInfo: null,
        summary: buildSummary('pron', true, ci, null),
      };
    }

    // Numerals (číslovky)
    if (pos === 'num') {
      if (INDECLINABLE_NUMERALS.has(w)) {
        return {
          pos: 'num',
          posLabel: meta.label,
          posShortLabel: meta.shortLabel,
          flexionType: 'indeclinable',
          hasCase: false,
          caseInfo: null,
          verbInfo: null,
          summary: buildSummary('num', false, null, null, true),
        };
      }
      const ci = knownEntry.caseTag
        ? buildCaseInfo(knownEntry.caseTag, knownEntry.cases, Boolean(knownEntry.isColloquial))
        : detectNumeralCase(w);
      return {
        pos: 'num',
        posLabel: meta.label,
        posShortLabel: meta.shortLabel,
        flexionType: ci ? 'declinable' : 'indeclinable',
        hasCase: Boolean(ci),
        caseInfo: ci,
        verbInfo: null,
        summary: buildSummary('num', Boolean(ci), ci, null, !ci),
      };
    }

    // Adjectives (přídavná jména)
    if (pos === 'adj') {
      const ci = knownEntry.caseTag
        ? buildCaseInfo(knownEntry.caseTag, knownEntry.cases, Boolean(knownEntry.isColloquial))
        : detectAdjectiveCase(w);
      return {
        pos: 'adj',
        posLabel: meta.label,
        posShortLabel: meta.shortLabel,
        flexionType: 'declinable',
        hasCase: true,
        caseInfo: ci,
        verbInfo: null,
        summary: buildSummary('adj', true, ci, null),
      };
    }

    // Nouns (podstatná jména) — exclude strictly indeclinable loanwords
    if (INDECLINABLE_NO_CASE.has(w)) {
      return {
        pos: 'noun',
        posLabel: meta.label,
        posShortLabel: meta.shortLabel,
        flexionType: 'indeclinable',
        hasCase: false,
        caseInfo: null,
        verbInfo: null,
        summary: buildSummary('noun', false, null, null, true),
      };
    }

    const ci = knownEntry.caseTag
      ? buildCaseInfo(knownEntry.caseTag, knownEntry.cases, Boolean(knownEntry.isColloquial))
      : PLURALIA_TANTUM.has(w)
        ? buildCaseInfo('nom_pl', ['nom_pl', 'acc_pl'])
        : detectCzechCase(w, knownEntry);
    return {
      pos: 'noun',
      posLabel: meta.label,
      posShortLabel: meta.shortLabel,
      flexionType: 'declinable',
      hasCase: true,
      caseInfo: ci,
      verbInfo: null,
      summary: buildSummary('noun', true, ci, null),
    };
  }

  // === Unseen word heuristics (not in lexicon) ===
  if (PREP_SET.has(w)) {
    const meta = POS_METADATA.prep;
    return { pos: 'prep', posLabel: meta.label, posShortLabel: meta.shortLabel, flexionType: 'indeclinable', hasCase: false, caseInfo: null, verbInfo: null, summary: buildSummary('prep', false, null, null) };
  }
  if (CONJ_SET.has(w)) {
    const meta = POS_METADATA.conj;
    return { pos: 'conj', posLabel: meta.label, posShortLabel: meta.shortLabel, flexionType: 'indeclinable', hasCase: false, caseInfo: null, verbInfo: null, summary: buildSummary('conj', false, null, null) };
  }
  if (PART_SET.has(w)) {
    const meta = POS_METADATA.part;
    return { pos: 'part', posLabel: meta.label, posShortLabel: meta.shortLabel, flexionType: 'indeclinable', hasCase: false, caseInfo: null, verbInfo: null, summary: buildSummary('part', false, null, null) };
  }
  if (INTERJ_SET.has(w)) {
    const meta = POS_METADATA.interj;
    return { pos: 'interj', posLabel: meta.label, posShortLabel: meta.shortLabel, flexionType: 'indeclinable', hasCase: false, caseInfo: null, verbInfo: null, summary: buildSummary('interj', false, null, null) };
  }
  if (COMMON_ADV_SET.has(w)) {
    const meta = POS_METADATA.adv;
    return { pos: 'adv', posLabel: meta.label, posShortLabel: meta.shortLabel, flexionType: 'indeclinable', hasCase: false, caseInfo: null, verbInfo: null, summary: buildSummary('adv', false, null, null) };
  }
  if (isVocativeSlang(w)) {
    const ci = buildCaseInfo('voc_sg', ['voc_sg'], true);
    return { pos: 'slang', posLabel: 'Slang (oslovení)', posShortLabel: 'slang', flexionType: 'declinable', hasCase: true, caseInfo: ci, verbInfo: null, summary: `Slang · ${ci.label} (${ci.question})` };
  }
  if (INDECLINABLE_NO_CASE.has(w)) {
    const meta = POS_METADATA.slang;
    return { pos: 'slang', posLabel: meta.label, posShortLabel: meta.shortLabel, flexionType: 'indeclinable', hasCase: false, caseInfo: null, verbInfo: null, summary: buildSummary('slang', false, null, null, true) };
  }
  if (PRONOUN_CASE_MAP[w]) {
    const ci = detectPronounCase(w)!;
    const meta = POS_METADATA.pron;
    return { pos: 'pron', posLabel: meta.label, posShortLabel: meta.shortLabel, flexionType: 'declinable', hasCase: true, caseInfo: ci, verbInfo: null, summary: buildSummary('pron', true, ci, null) };
  }
  if (INDECLINABLE_NUMERALS.has(w) || NUMERAL_CASE_MAP[w]) {
    const ci = detectNumeralCase(w);
    const meta = POS_METADATA.num;
    return { pos: 'num', posLabel: meta.label, posShortLabel: meta.shortLabel, flexionType: ci ? 'declinable' : 'indeclinable', hasCase: Boolean(ci), caseInfo: ci, verbInfo: null, summary: buildSummary('num', Boolean(ci), ci, null, !ci) };
  }
  if (EXACT_VERB_FORMS[w]) {
    const vi = EXACT_VERB_FORMS[w];
    const meta = POS_METADATA.verb;
    return { pos: 'verb', posLabel: meta.label, posShortLabel: meta.shortLabel, flexionType: 'conjugable', hasCase: false, caseInfo: null, verbInfo: vi, summary: buildSummary('verb', false, null, vi) };
  }

  // Unseen verbs by unmistakable Czech conjugation endings (-ovat, -nout, -uju/-uji/-uješ/-uje/-ujou)
  if (
    w.length >= 5 &&
    /(ovat|nout|uju|uji|uješ|uje|ujeme|ujete|ujou|ijou|eš|áme|íme|eme|áte|íte|ete)$/.test(w)
  ) {
    const vi = detectVerbForm(w);
    const meta = POS_METADATA.verb;
    return { pos: 'verb', posLabel: meta.label, posShortLabel: meta.shortLabel, flexionType: 'conjugable', hasCase: false, caseInfo: null, verbInfo: vi, summary: buildSummary('verb', false, null, vi) };
  }

  // Unseen adverbs (-sky, -cky)
  if (w.length >= 5 && /(sky|cky)$/.test(w)) {
    const meta = POS_METADATA.adv;
    return { pos: 'adv', posLabel: meta.label, posShortLabel: meta.shortLabel, flexionType: 'indeclinable', hasCase: false, caseInfo: null, verbInfo: null, summary: buildSummary('adv', false, null, null) };
  }

  // Unseen adjectives (-ý, -ého, -ému, -ých, -ými, -ýma)
  if (w.length >= 4 && /(ého|ému|ých|ými|ýma|ího|ímu|ích|ími|íma|ý)$/.test(w)) {
    const ci = detectAdjectiveCase(w);
    const meta = POS_METADATA.adj;
    return { pos: 'adj', posLabel: meta.label, posShortLabel: meta.shortLabel, flexionType: 'declinable', hasCase: true, caseInfo: ci, verbInfo: null, summary: buildSummary('adj', true, ci, null) };
  }

  // Default: unseen Czech noun (or inflected noun like "nemocnicema", "chodníkama", "garážích")
  const ci = detectCzechCase(w);
  const meta = POS_METADATA.noun;
  return {
    pos: 'noun',
    posLabel: meta.label,
    posShortLabel: meta.shortLabel,
    flexionType: 'declinable',
    hasCase: true,
    caseInfo: ci,
    verbInfo: null,
    summary: buildSummary('noun', true, ci, null),
  };
}
