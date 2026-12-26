/**
 * Majka Morphological Analyzer for Czech (FI MUNI NLP Centre Standard).
 *
 * Implements the morphological tagset and lemmatization conventions developed
 * by Pavel Šmerk at the Natural Language Processing Centre, Faculty of Informatics,
 * Masaryk University (FI MU Brno).
 *
 * Majka Positional Tagset:
 * - k: Slovní druh (Part of speech):
 *     k1 = substantivum (noun)
 *     k2 = adjektivum (adjective)
 *     k3 = pronoméno (pronoun)
 *     k4 = numerále (numeral)
 *     k5 = verbum (verb)
 *     k6 = adverbium (adverb)
 *     k7 = prepozice (preposition)
 *     k8 = konjunkce (conjunction)
 *     k9 = partikule (particle)
 *     k10 = interjekce (interjection)
 * - g: Rod (Gender): gM (maskulinum animatum), gI (inanimatum), gF (femininum), gN (neutrum)
 * - n: Číslo (Number): nS (singulár), nP (plurál), nD (duál)
 * - c: Pád (Case): c1..c7
 * - e: Negace (Negation): eA (afirmace), eN (negace)
 * - m: Slovesný způsob a čas: mI (indikativ), mF (infinitiv), mR (imperativ)
 * - p: Osoba: p1, p2, p3
 */

import {
  CzechCaseInfo,
  CzechCaseKey,
  PartOfSpeech,
  VerbFormInfo,
} from '../types/barcode';
import { buildCaseInfo, detectCzechCase } from './czechMorphology';
import { detectVerbForm } from './czechGrammar';

export interface MajkaAnalysis {
  word: string;
  lemma: string;
  tag: string; // e.g. "k1gFnPc7", "k5eAaImIp1nS", "k6"
  pos: PartOfSpeech;
  posLabel: string;
  posShortLabel: string;
  hasCase: boolean;
  caseInfo: CzechCaseInfo | null;
  verbInfo: VerbFormInfo | null;
  isColloquial?: boolean;
}

interface MajkaLexiconRecord {
  lemma: string;
  tag: string;
  pos: PartOfSpeech;
  isColloquial?: boolean;
}

/**
 * Curated high-precision Majka morphological database for standard and rap vocabulary.
 * Maps inflected forms directly to (lemma, tag, pos, isColloquial).
 */
const MAJKA_DATABASE: Record<string, MajkaLexiconRecord> = {
  // === Feminine -ice / -a nouns (ulice, hranice, hlava, ruka, noha) ===
  ulice: { lemma: 'ulice', tag: 'k1gFnSc1', pos: 'noun' },
  ulici: { lemma: 'ulice', tag: 'k1gFnSc4', pos: 'noun' },
  ulicí: { lemma: 'ulice', tag: 'k1gFnSc7', pos: 'noun' },
  ulic: { lemma: 'ulice', tag: 'k1gFnPc2', pos: 'noun' },
  ulicím: { lemma: 'ulice', tag: 'k1gFnPc3', pos: 'noun' },
  ulicích: { lemma: 'ulice', tag: 'k1gFnPc6', pos: 'noun' },
  ulicema: { lemma: 'ulice', tag: 'k1gFnPc7', pos: 'noun', isColloquial: true },
  ulicemi: { lemma: 'ulice', tag: 'k1gFnPc7', pos: 'noun' },

  hranice: { lemma: 'hranice', tag: 'k1gFnSc1', pos: 'noun' },
  hranici: { lemma: 'hranice', tag: 'k1gFnSc4', pos: 'noun' },
  hranic: { lemma: 'hranice', tag: 'k1gFnPc2', pos: 'noun' },
  hranicím: { lemma: 'hranice', tag: 'k1gFnPc3', pos: 'noun' },
  hranicích: { lemma: 'hranice', tag: 'k1gFnPc6', pos: 'noun' },
  hranicema: { lemma: 'hranice', tag: 'k1gFnPc7', pos: 'noun', isColloquial: true },
  hranicemi: { lemma: 'hranice', tag: 'k1gFnPc7', pos: 'noun' },

  stanice: { lemma: 'stanice', tag: 'k1gFnSc1', pos: 'noun' },
  stanicema: { lemma: 'stanice', tag: 'k1gFnPc7', pos: 'noun', isColloquial: true },
  silnice: { lemma: 'silnice', tag: 'k1gFnSc1', pos: 'noun' },
  silnicema: { lemma: 'silnice', tag: 'k1gFnPc7', pos: 'noun', isColloquial: true },
  nemocnice: { lemma: 'nemocnice', tag: 'k1gFnSc1', pos: 'noun' },
  nemocnicema: { lemma: 'nemocnice', tag: 'k1gFnPc7', pos: 'noun', isColloquial: true },

  hlava: { lemma: 'hlava', tag: 'k1gFnSc1', pos: 'noun' },
  hlavy: { lemma: 'hlava', tag: 'k1gFnSc2', pos: 'noun' },
  hlavě: { lemma: 'hlava', tag: 'k1gFnSc3', pos: 'noun' },
  hlavu: { lemma: 'hlava', tag: 'k1gFnSc4', pos: 'noun' },
  hlavo: { lemma: 'hlava', tag: 'k1gFnSc5', pos: 'noun' },
  hlavou: { lemma: 'hlava', tag: 'k1gFnSc7', pos: 'noun' },
  hlav: { lemma: 'hlava', tag: 'k1gFnPc2', pos: 'noun' },
  hlavám: { lemma: 'hlava', tag: 'k1gFnPc3', pos: 'noun' },
  hlavách: { lemma: 'hlava', tag: 'k1gFnPc6', pos: 'noun' },
  hlavama: { lemma: 'hlava', tag: 'k1gFnPc7', pos: 'noun', isColloquial: true },
  hlavami: { lemma: 'hlava', tag: 'k1gFnPc7', pos: 'noun' },

  ruka: { lemma: 'ruka', tag: 'k1gFnSc1', pos: 'noun' },
  ruce: { lemma: 'ruka', tag: 'k1gFnSc3', pos: 'noun' },
  ruku: { lemma: 'ruka', tag: 'k1gFnSc4', pos: 'noun' },
  rukou: { lemma: 'ruka', tag: 'k1gFnSc7', pos: 'noun' },
  rukama: { lemma: 'ruka', tag: 'k1gFnDc7', pos: 'noun', isColloquial: true },
  rukách: { lemma: 'ruka', tag: 'k1gFnPc6', pos: 'noun' },
  rukám: { lemma: 'ruka', tag: 'k1gFnPc3', pos: 'noun' },

  noha: { lemma: 'noha', tag: 'k1gFnSc1', pos: 'noun' },
  noze: { lemma: 'noha', tag: 'k1gFnSc3', pos: 'noun' },
  nohu: { lemma: 'noha', tag: 'k1gFnSc4', pos: 'noun' },
  nohou: { lemma: 'noha', tag: 'k1gFnSc7', pos: 'noun' },
  nohama: { lemma: 'noha', tag: 'k1gFnDc7', pos: 'noun', isColloquial: true },

  oko: { lemma: 'oko', tag: 'k1gNnSc1', pos: 'noun' },
  oči: { lemma: 'oko', tag: 'k1gFnPc1', pos: 'noun' },
  očí: { lemma: 'oko', tag: 'k1gFnPc2', pos: 'noun' },
  očím: { lemma: 'oko', tag: 'k1gFnPc3', pos: 'noun' },
  očích: { lemma: 'oko', tag: 'k1gFnPc6', pos: 'noun' },
  očima: { lemma: 'oko', tag: 'k1gFnDc7', pos: 'noun' },

  ucho: { lemma: 'ucho', tag: 'k1gNnSc1', pos: 'noun' },
  uši: { lemma: 'ucho', tag: 'k1gFnPc1', pos: 'noun' },
  uším: { lemma: 'ucho', tag: 'k1gFnPc3', pos: 'noun' },
  uších: { lemma: 'ucho', tag: 'k1gFnPc6', pos: 'noun' },
  ušima: { lemma: 'ucho', tag: 'k1gFnDc7', pos: 'noun' },

  // === Pluralia tantum & Street Nouns ===
  prachy: { lemma: 'prachy', tag: 'k1gInPc1', pos: 'noun', isColloquial: true },
  prachů: { lemma: 'prachy', tag: 'k1gInPc2', pos: 'noun', isColloquial: true },
  prachům: { lemma: 'prachy', tag: 'k1gInPc3', pos: 'noun', isColloquial: true },
  prachách: { lemma: 'prachy', tag: 'k1gInPc6', pos: 'noun', isColloquial: true },
  prachama: { lemma: 'prachy', tag: 'k1gInPc7', pos: 'noun', isColloquial: true },

  peníze: { lemma: 'peníze', tag: 'k1gInPc1', pos: 'noun' },
  peněz: { lemma: 'peníze', tag: 'k1gInPc2', pos: 'noun' },
  penězům: { lemma: 'peníze', tag: 'k1gInPc3', pos: 'noun' },
  penězích: { lemma: 'peníze', tag: 'k1gInPc6', pos: 'noun' },
  penězi: { lemma: 'peníze', tag: 'k1gInPc7', pos: 'noun' },
  penězma: { lemma: 'peníze', tag: 'k1gInPc7', pos: 'noun', isColloquial: true },

  šachy: { lemma: 'šachy', tag: 'k1gInPc1', pos: 'noun' },
  šachů: { lemma: 'šachy', tag: 'k1gInPc2', pos: 'noun' },
  šachama: { lemma: 'šachy', tag: 'k1gInPc7', pos: 'noun', isColloquial: true },

  dveře: { lemma: 'dveře', tag: 'k1gFnPc1', pos: 'noun' },
  dveří: { lemma: 'dveře', tag: 'k1gFnPc2', pos: 'noun' },
  dveřím: { lemma: 'dveře', tag: 'k1gFnPc3', pos: 'noun' },
  dveřích: { lemma: 'dveře', tag: 'k1gFnPc6', pos: 'noun' },
  dveřma: { lemma: 'dveře', tag: 'k1gFnPc7', pos: 'noun', isColloquial: true },

  // === Rap & cannabis vocabulary ===
  špek: { lemma: 'špek', tag: 'k1gInSc1', pos: 'noun', isColloquial: true },
  špeku: { lemma: 'špek', tag: 'k1gInSc2', pos: 'noun', isColloquial: true },
  špeka: { lemma: 'špek', tag: 'k1gInSc4', pos: 'noun', isColloquial: true },
  špekem: { lemma: 'špek', tag: 'k1gInSc7', pos: 'noun', isColloquial: true },
  špeky: { lemma: 'špek', tag: 'k1gInPc1', pos: 'noun', isColloquial: true },
  špeků: { lemma: 'špek', tag: 'k1gInPc2', pos: 'noun', isColloquial: true },
  špekama: { lemma: 'špek', tag: 'k1gInPc7', pos: 'noun', isColloquial: true },

  brko: { lemma: 'brko', tag: 'k1gNnSc1', pos: 'noun', isColloquial: true },
  brka: { lemma: 'brko', tag: 'k1gNnSc2', pos: 'noun', isColloquial: true },
  brkem: { lemma: 'brko', tag: 'k1gNnSc7', pos: 'noun', isColloquial: true },
  brkama: { lemma: 'brko', tag: 'k1gNnPc7', pos: 'noun', isColloquial: true },

  fízlové: { lemma: 'fízl', tag: 'k1gMnPc1', pos: 'noun', isColloquial: true },
  fízlů: { lemma: 'fízl', tag: 'k1gMnPc2', pos: 'noun', isColloquial: true },
  fízlama: { lemma: 'fízl', tag: 'k1gMnPc7', pos: 'noun', isColloquial: true },

  // English loanwords in Czech rap
  back: { lemma: 'back', tag: 'k1gInSc1', pos: 'noun' },
  backa: { lemma: 'back', tag: 'k1gInSc4', pos: 'noun', isColloquial: true },
  backu: { lemma: 'back', tag: 'k1gInSc2', pos: 'noun' },
  backem: { lemma: 'back', tag: 'k1gInSc7', pos: 'noun' },
  track: { lemma: 'track', tag: 'k1gInSc1', pos: 'noun' },
  tracka: { lemma: 'track', tag: 'k1gInSc4', pos: 'noun', isColloquial: true },
  tracky: { lemma: 'track', tag: 'k1gInPc1', pos: 'noun' },
  trackama: { lemma: 'track', tag: 'k1gInPc7', pos: 'noun', isColloquial: true },

  beat: { lemma: 'beat', tag: 'k1gInSc1', pos: 'noun' },
  beatu: { lemma: 'beat', tag: 'k1gInSc2', pos: 'noun' },
  beatem: { lemma: 'beat', tag: 'k1gInSc7', pos: 'noun' },
  beaty: { lemma: 'beat', tag: 'k1gInPc1', pos: 'noun' },
  weed: { lemma: 'weed', tag: 'k1gInSc1', pos: 'noun' },
  weedu: { lemma: 'weed', tag: 'k1gInSc2', pos: 'noun' },
  weedem: { lemma: 'weed', tag: 'k1gInSc7', pos: 'noun' },

  // === High-frequency Czech nouns with stem alternations ===
  den: { lemma: 'den', tag: 'k1gInSc1', pos: 'noun' },
  dne: { lemma: 'den', tag: 'k1gInSc2', pos: 'noun' },
  dnem: { lemma: 'den', tag: 'k1gInSc7', pos: 'noun' },
  dni: { lemma: 'den', tag: 'k1gInPc1', pos: 'noun' },
  dny: { lemma: 'den', tag: 'k1gInPc1', pos: 'noun' },
  dnů: { lemma: 'den', tag: 'k1gInPc2', pos: 'noun' },
  dnech: { lemma: 'den', tag: 'k1gInPc6', pos: 'noun' },
  dnama: { lemma: 'den', tag: 'k1gInPc7', pos: 'noun', isColloquial: true },

  sen: { lemma: 'sen', tag: 'k1gInSc1', pos: 'noun' },
  snu: { lemma: 'sen', tag: 'k1gInSc2', pos: 'noun' },
  snem: { lemma: 'sen', tag: 'k1gInSc7', pos: 'noun' },
  sny: { lemma: 'sen', tag: 'k1gInPc1', pos: 'noun' },
  snů: { lemma: 'sen', tag: 'k1gInPc2', pos: 'noun' },
  snům: { lemma: 'sen', tag: 'k1gInPc3', pos: 'noun' },
  snech: { lemma: 'sen', tag: 'k1gInPc6', pos: 'noun' },
  snama: { lemma: 'sen', tag: 'k1gInPc7', pos: 'noun', isColloquial: true },

  rok: { lemma: 'rok', tag: 'k1gInSc1', pos: 'noun' },
  roku: { lemma: 'rok', tag: 'k1gInSc2', pos: 'noun' },
  rokem: { lemma: 'rok', tag: 'k1gInSc7', pos: 'noun' },
  roky: { lemma: 'rok', tag: 'k1gInPc1', pos: 'noun' },
  roků: { lemma: 'rok', tag: 'k1gInPc2', pos: 'noun' },
  rokama: { lemma: 'rok', tag: 'k1gInPc7', pos: 'noun', isColloquial: true },

  dům: { lemma: 'dům', tag: 'k1gInSc1', pos: 'noun' },
  domu: { lemma: 'dům', tag: 'k1gInSc2', pos: 'noun' },
  domě: { lemma: 'dům', tag: 'k1gInSc6', pos: 'noun' },
  domem: { lemma: 'dům', tag: 'k1gInSc7', pos: 'noun' },
  domy: { lemma: 'dům', tag: 'k1gInPc1', pos: 'noun' },
  domů: { lemma: 'dům', tag: 'k1gInPc2', pos: 'noun' },
  domech: { lemma: 'dům', tag: 'k1gInPc6', pos: 'noun' },
  domama: { lemma: 'dům', tag: 'k1gInPc7', pos: 'noun', isColloquial: true },

  stůl: { lemma: 'stůl', tag: 'k1gInSc1', pos: 'noun' },
  stolu: { lemma: 'stůl', tag: 'k1gInSc2', pos: 'noun' },
  stolem: { lemma: 'stůl', tag: 'k1gInSc7', pos: 'noun' },
  stoly: { lemma: 'stůl', tag: 'k1gInPc1', pos: 'noun' },
  stolů: { lemma: 'stůl', tag: 'k1gInPc2', pos: 'noun' },
  stolama: { lemma: 'stůl', tag: 'k1gInPc7', pos: 'noun', isColloquial: true },

  noc: { lemma: 'noc', tag: 'k1gFnSc1', pos: 'noun' },
  noci: { lemma: 'noc', tag: 'k1gFnSc2', pos: 'noun' },
  nocí: { lemma: 'noc', tag: 'k1gFnSc7', pos: 'noun' },
  nocema: { lemma: 'noc', tag: 'k1gFnPc7', pos: 'noun', isColloquial: true },

  člověk: { lemma: 'člověk', tag: 'k1gMnSc1', pos: 'noun' },
  člověka: { lemma: 'člověk', tag: 'k1gMnSc2', pos: 'noun' },
  člověkem: { lemma: 'člověk', tag: 'k1gMnSc7', pos: 'noun' },
  člověče: { lemma: 'člověk', tag: 'k1gMnSc5', pos: 'noun' },
  lidé: { lemma: 'člověk', tag: 'k1gMnPc1', pos: 'noun' },
  lidi: { lemma: 'člověk', tag: 'k1gMnPc1', pos: 'noun' },
  lidí: { lemma: 'člověk', tag: 'k1gMnPc2', pos: 'noun' },
  lidem: { lemma: 'člověk', tag: 'k1gMnPc3', pos: 'noun' },
  lidech: { lemma: 'člověk', tag: 'k1gMnPc6', pos: 'noun' },
  lidma: { lemma: 'člověk', tag: 'k1gMnPc7', pos: 'noun', isColloquial: true },

  // === Verbs (k5) - no grammatical case ===
  dělat: { lemma: 'dělat', tag: 'k5eAaImF', pos: 'verb' },
  dělám: { lemma: 'dělat', tag: 'k5eAaImIp1nS', pos: 'verb' },
  děláš: { lemma: 'dělat', tag: 'k5eAaImIp2nS', pos: 'verb' },
  dělá: { lemma: 'dělat', tag: 'k5eAaImIp3nS', pos: 'verb' },
  děláme: { lemma: 'dělat', tag: 'k5eAaImIp1nP', pos: 'verb' },
  děláte: { lemma: 'dělat', tag: 'k5eAaImIp2nP', pos: 'verb' },
  dělají: { lemma: 'dělat', tag: 'k5eAaImIp3nP', pos: 'verb' },
  dělal: { lemma: 'dělat', tag: 'k5eAaImSpM', pos: 'verb' },

  psát: { lemma: 'psát', tag: 'k5eAaImF', pos: 'verb' },
  píšu: { lemma: 'psát', tag: 'k5eAaImIp1nS', pos: 'verb' },
  píšeš: { lemma: 'psát', tag: 'k5eAaImIp2nS', pos: 'verb' },
  píše: { lemma: 'psát', tag: 'k5eAaImIp3nS', pos: 'verb' },
  psal: { lemma: 'psát', tag: 'k5eAaImSpM', pos: 'verb' },

  být: { lemma: 'být', tag: 'k5eAaImF', pos: 'verb' },
  jsem: { lemma: 'být', tag: 'k5eAaImIp1nS', pos: 'verb' },
  jsi: { lemma: 'být', tag: 'k5eAaImIp2nS', pos: 'verb' },
  je: { lemma: 'být', tag: 'k5eAaImIp3nS', pos: 'verb' },
  jsme: { lemma: 'být', tag: 'k5eAaImIp1nP', pos: 'verb' },
  jste: { lemma: 'být', tag: 'k5eAaImIp2nP', pos: 'verb' },
  jsou: { lemma: 'být', tag: 'k5eAaImIp3nP', pos: 'verb' },
  byl: { lemma: 'být', tag: 'k5eAaImSpM', pos: 'verb' },

  mít: { lemma: 'mít', tag: 'k5eAaImF', pos: 'verb' },
  mám: { lemma: 'mít', tag: 'k5eAaImIp1nS', pos: 'verb' },
  máš: { lemma: 'mít', tag: 'k5eAaImIp2nS', pos: 'verb' },
  má: { lemma: 'mít', tag: 'k5eAaImIp3nS', pos: 'verb' },
  máme: { lemma: 'mít', tag: 'k5eAaImIp1nP', pos: 'verb' },
  nemám: { lemma: 'mít', tag: 'k5eNaImIp1nS', pos: 'verb' },

  stát: { lemma: 'stát', tag: 'k5eAaImF', pos: 'verb' },
  stál: { lemma: 'stát', tag: 'k5eAaImSpM', pos: 'verb' },
  stojím: { lemma: 'stát', tag: 'k5eAaImIp1nS', pos: 'verb' },

  makat: { lemma: 'makat', tag: 'k5eAaImF', pos: 'verb', isColloquial: true },
  makám: { lemma: 'makat', tag: 'k5eAaImIp1nS', pos: 'verb', isColloquial: true },
  ubalit: { lemma: 'ubalit', tag: 'k5eAaPmF', pos: 'verb', isColloquial: true },
  ubalím: { lemma: 'ubalit', tag: 'k5eAaPmIp1nS', pos: 'verb', isColloquial: true },
  hulit: { lemma: 'hulit', tag: 'k5eAaImF', pos: 'verb', isColloquial: true },
  hulím: { lemma: 'hulit', tag: 'k5eAaImIp1nS', pos: 'verb', isColloquial: true },
  zandat: { lemma: 'zandat', tag: 'k5eAaPmF', pos: 'verb', isColloquial: true },
  zandám: { lemma: 'zandat', tag: 'k5eAaPmIp1nS', pos: 'verb', isColloquial: true },

  // === Adverbs (k6) - no grammatical case ===
  rychle: { lemma: 'rychle', tag: 'k6', pos: 'adv' },
  pomalu: { lemma: 'pomalu', tag: 'k6', pos: 'adv' },
  tam: { lemma: 'tam', tag: 'k6', pos: 'adv' },
  kam: { lemma: 'kam', tag: 'k6', pos: 'adv' },
  sem: { lemma: 'sem', tag: 'k6', pos: 'adv' },
  ven: { lemma: 'ven', tag: 'k6', pos: 'adv' },
  dál: { lemma: 'dále', tag: 'k6', pos: 'adv' },
  zpět: { lemma: 'zpět', tag: 'k6', pos: 'adv' },
  teď: { lemma: 'teď', tag: 'k6', pos: 'adv' },
  hned: { lemma: 'hned', tag: 'k6', pos: 'adv' },
  vždycky: { lemma: 'vždycky', tag: 'k6', pos: 'adv' },
  pořád: { lemma: 'pořád', tag: 'k6', pos: 'adv' },
  zase: { lemma: 'zase', tag: 'k6', pos: 'adv' },

  // === Prepositions (k7) - no grammatical case ===
  bez: { lemma: 'bez', tag: 'k7c2', pos: 'prep' },
  do: { lemma: 'do', tag: 'k7c2', pos: 'prep' },
  od: { lemma: 'od', tag: 'k7c2', pos: 'prep' },
  z: { lemma: 'z', tag: 'k7c2', pos: 'prep' },
  ze: { lemma: 'z', tag: 'k7c2', pos: 'prep' },
  k: { lemma: 'k', tag: 'k7c3', pos: 'prep' },
  ke: { lemma: 'k', tag: 'k7c3', pos: 'prep' },
  ku: { lemma: 'k', tag: 'k7c3', pos: 'prep' },
  na: { lemma: 'na', tag: 'k7c4', pos: 'prep' },
  pro: { lemma: 'pro', tag: 'k7c4', pos: 'prep' },
  v: { lemma: 'v', tag: 'k7c6', pos: 'prep' },
  ve: { lemma: 'v', tag: 'k7c6', pos: 'prep' },
  o: { lemma: 'o', tag: 'k7c6', pos: 'prep' },
  po: { lemma: 'po', tag: 'k7c6', pos: 'prep' },
  při: { lemma: 'při', tag: 'k7c6', pos: 'prep' },
  s: { lemma: 's', tag: 'k7c7', pos: 'prep' },
  nad: { lemma: 'nad', tag: 'k7c7', pos: 'prep' },
  pod: { lemma: 'pod', tag: 'k7c7', pos: 'prep' },
  před: { lemma: 'před', tag: 'k7c7', pos: 'prep' },
  za: { lemma: 'za', tag: 'k7c7', pos: 'prep' },

  // === Conjunctions (k8) - no grammatical case ===
  a: { lemma: 'a', tag: 'k8', pos: 'conj' },
  i: { lemma: 'i', tag: 'k8', pos: 'conj' },
  ale: { lemma: 'ale', tag: 'k8', pos: 'conj' },
  že: { lemma: 'že', tag: 'k8', pos: 'conj' },
  aby: { lemma: 'aby', tag: 'k8', pos: 'conj' },
  když: { lemma: 'když', tag: 'k8', pos: 'conj' },
  protože: { lemma: 'protože', tag: 'k8', pos: 'conj' },
  nebo: { lemma: 'nebo', tag: 'k8', pos: 'conj' },
  než: { lemma: 'než', tag: 'k8', pos: 'conj' },
  jako: { lemma: 'jako', tag: 'k8', pos: 'conj' },

  // === Particles (k9) - no grammatical case ===
  jen: { lemma: 'jen', tag: 'k9', pos: 'part' },
  jenom: { lemma: 'jenom', tag: 'k9', pos: 'part' },
  ani: { lemma: 'ani', tag: 'k9', pos: 'part' },
  ať: { lemma: 'ať', tag: 'k9', pos: 'part' },
  nechť: { lemma: 'nechť', tag: 'k9', pos: 'part' },
  snad: { lemma: 'snad', tag: 'k9', pos: 'part' },
  prý: { lemma: 'prý', tag: 'k9', pos: 'part' },
  ano: { lemma: 'ano', tag: 'k9', pos: 'part' },
  ne: { lemma: 'ne', tag: 'k9', pos: 'part' },

  // === Interjections (k10) - no grammatical case ===
  hej: { lemma: 'hej', tag: 'k10', pos: 'interj' },
  čau: { lemma: 'čau', tag: 'k10', pos: 'interj' },
  aha: { lemma: 'aha', tag: 'k10', pos: 'interj' },
  ó: { lemma: 'ó', tag: 'k10', pos: 'interj' },
  ach: { lemma: 'ach', tag: 'k10', pos: 'interj' },
  fuj: { lemma: 'fuj', tag: 'k10', pos: 'interj' },
  bumbác: { lemma: 'bumbác', tag: 'k10', pos: 'interj' },

  // === Pronouns (k3) with grammatical case ===
  já: { lemma: 'já', tag: 'k3p1nSc1', pos: 'pron' },
  mě: { lemma: 'já', tag: 'k3p1nSc2', pos: 'pron' },
  mne: { lemma: 'já', tag: 'k3p1nSc2', pos: 'pron' },
  mně: { lemma: 'já', tag: 'k3p1nSc3', pos: 'pron' },
  mi: { lemma: 'já', tag: 'k3p1nSc3', pos: 'pron' },
  mnou: { lemma: 'já', tag: 'k3p1nSc7', pos: 'pron' },

  ty: { lemma: 'ty', tag: 'k3p2nSc1', pos: 'pron' },
  tebe: { lemma: 'ty', tag: 'k3p2nSc2', pos: 'pron' },
  tě: { lemma: 'ty', tag: 'k3p2nSc2', pos: 'pron' },
  tobě: { lemma: 'ty', tag: 'k3p2nSc3', pos: 'pron' },
  ti: { lemma: 'ty', tag: 'k3p2nSc3', pos: 'pron' },
  tebou: { lemma: 'ty', tag: 'k3p2nSc7', pos: 'pron' },

  on: { lemma: 'on', tag: 'k3gMnSc1', pos: 'pron' },
  ona: { lemma: 'on', tag: 'k3gFnSc1', pos: 'pron' },
  ono: { lemma: 'on', tag: 'k3gNnSc1', pos: 'pron' },
  ho: { lemma: 'on', tag: 'k3gMnSc2', pos: 'pron' },
  jí: { lemma: 'on', tag: 'k3gFnSc3', pos: 'pron' },
  mu: { lemma: 'on', tag: 'k3gMnSc3', pos: 'pron' },
  jím: { lemma: 'on', tag: 'k3gMnSc7', pos: 'pron' },
  jí_ins: { lemma: 'on', tag: 'k3gFnSc7', pos: 'pron' },

  my: { lemma: 'my', tag: 'k3p1nPc1', pos: 'pron' },
  nás: { lemma: 'my', tag: 'k3p1nPc2', pos: 'pron' },
  nám: { lemma: 'my', tag: 'k3p1nPc3', pos: 'pron' },
  námi: { lemma: 'my', tag: 'k3p1nPc7', pos: 'pron' },

  vy: { lemma: 'vy', tag: 'k3p2nPc1', pos: 'pron' },
  vás: { lemma: 'vy', tag: 'k3p2nPc2', pos: 'pron' },
  vám: { lemma: 'vy', tag: 'k3p2nPc3', pos: 'pron' },
  vámi: { lemma: 'vy', tag: 'k3p2nPc7', pos: 'pron' },

  oni: { lemma: 'on', tag: 'k3gMnPc1', pos: 'pron' },
  ony: { lemma: 'on', tag: 'k3gFnPc1', pos: 'pron' },
  ona_pl: { lemma: 'on', tag: 'k3gNnPc1', pos: 'pron' },
  jich: { lemma: 'on', tag: 'k3nPc2', pos: 'pron' },
  jim: { lemma: 'on', tag: 'k3nPc3', pos: 'pron' },
  nimi: { lemma: 'on', tag: 'k3nPc7', pos: 'pron' },

  se: { lemma: 'sebe', tag: 'k3c4', pos: 'pron' },
  si: { lemma: 'sebe', tag: 'k3c3', pos: 'pron' },
  sebe: { lemma: 'sebe', tag: 'k3c2', pos: 'pron' },
  sobě: { lemma: 'sebe', tag: 'k3c3', pos: 'pron' },
  sebou: { lemma: 'sebe', tag: 'k3c7', pos: 'pron' },

  ten: { lemma: 'ten', tag: 'k3gInSc1', pos: 'pron' },
  toho: { lemma: 'ten', tag: 'k3gInSc2', pos: 'pron' },
  tomu: { lemma: 'ten', tag: 'k3gInSc3', pos: 'pron' },
  to: { lemma: 'ten', tag: 'k3gNnSc1', pos: 'pron' },
  tím: { lemma: 'ten', tag: 'k3gInSc7', pos: 'pron' },
  ti_dem: { lemma: 'ten', tag: 'k3gMnPc1', pos: 'pron' },
  ty_dem: { lemma: 'ten', tag: 'k3gInPc1', pos: 'pron' },
  těch: { lemma: 'ten', tag: 'k3nPc2', pos: 'pron' },
  těm: { lemma: 'ten', tag: 'k3nPc3', pos: 'pron' },
  těmi: { lemma: 'ten', tag: 'k3nPc7', pos: 'pron' },
  těma: { lemma: 'ten', tag: 'k3nPc7', pos: 'pron', isColloquial: true },

  všichni: { lemma: 'všechen', tag: 'k3gMnPc1', pos: 'pron' },
  všechny: { lemma: 'všechen', tag: 'k3gInPc1', pos: 'pron' },
  všech: { lemma: 'všechen', tag: 'k3nPc2', pos: 'pron' },
  všem: { lemma: 'všechen', tag: 'k3nPc3', pos: 'pron' },
  všemi: { lemma: 'všechen', tag: 'k3nPc7', pos: 'pron' },
};

/**
 * Parses a Majka positional tag string into grammatical features.
 */
export function parseMajkaTag(tag: string): {
  pos: PartOfSpeech;
  caseNumber: number | null;
  number: 'sg' | 'pl' | 'du' | null;
  caseKey: CzechCaseKey | null;
} {
  let pos: PartOfSpeech = 'noun';
  if (tag.startsWith('k10')) pos = 'interj';
  else if (tag.startsWith('k1')) pos = 'noun';
  else if (tag.startsWith('k2')) pos = 'adj';
  else if (tag.startsWith('k3')) pos = 'pron';
  else if (tag.startsWith('k4')) pos = 'num';
  else if (tag.startsWith('k5')) pos = 'verb';
  else if (tag.startsWith('k6')) pos = 'adv';
  else if (tag.startsWith('k7')) pos = 'prep';
  else if (tag.startsWith('k8')) pos = 'conj';
  else if (tag.startsWith('k9')) pos = 'part';

  // Case (c1..c7)
  const caseMatch = tag.match(/c([1-7])/);
  const caseNumber = caseMatch ? parseInt(caseMatch[1], 10) : null;

  // Number (nS = singular, nP = plural, nD = dual)
  let number: 'sg' | 'pl' | 'du' | null = null;
  if (tag.includes('nS')) number = 'sg';
  else if (tag.includes('nP')) number = 'pl';
  else if (tag.includes('nD')) number = 'du';

  let caseKey: CzechCaseKey | null = null;
  if (caseNumber !== null) {
    const numPart = number === 'pl' || number === 'du' ? 'pl' : 'sg';
    const caseNameMap: Record<number, string> = {
      1: 'nom',
      2: 'gen',
      3: 'dat',
      4: 'acc',
      5: 'voc',
      6: 'loc',
      7: 'ins',
    };
    caseKey = `${caseNameMap[caseNumber]}_${numPart}` as CzechCaseKey;
  }

  return { pos, caseNumber, number, caseKey };
}

/**
 * Analyzes a word using the Majka (FI MUNI) morphological system.
 */
export function analyzeWithMajka(rawWord: string): MajkaAnalysis {
  const norm = rawWord.trim().toLowerCase();
  if (!norm) {
    return {
      word: rawWord,
      lemma: '',
      tag: 'k1gInSc1',
      pos: 'noun',
      posLabel: 'Podstatné jméno',
      posShortLabel: 'podst. jm.',
      hasCase: true,
      caseInfo: null,
      verbInfo: null,
    };
  }

  // 1. Direct match in curated Majka dictionary
  if (MAJKA_DATABASE[norm]) {
    const record = MAJKA_DATABASE[norm];
    const parsed = parseMajkaTag(record.tag);
    const hasCase = parsed.caseKey !== null && ['noun', 'adj', 'pron', 'num'].includes(record.pos);
    const caseInfo = hasCase && parsed.caseKey
      ? buildCaseInfo(parsed.caseKey, [parsed.caseKey], Boolean(record.isColloquial))
      : null;
    const verbInfo = record.pos === 'verb' ? detectVerbForm(norm) : null;

    return {
      word: rawWord,
      lemma: record.lemma,
      tag: record.tag,
      pos: record.pos,
      posLabel: getMajkaPosLabel(record.pos),
      posShortLabel: getMajkaPosShortLabel(record.pos),
      hasCase,
      caseInfo,
      verbInfo,
      isColloquial: record.isColloquial,
    };
  }

  // 2. Synthesize Majka tag using morphology rules for words outside static table
  const detectedCase = detectCzechCase(norm);
  const detectedVerb = detectVerbForm(norm);

  // Infinitives and conjugated verbs
  if (
    norm.endsWith('t') ||
    norm.endsWith('ti') ||
    norm.endsWith('ám') ||
    norm.endsWith('áš') ||
    norm.endsWith('áme') ||
    norm.endsWith('eme') ||
    norm.endsWith('ete') ||
    norm.endsWith('ou') ||
    norm.endsWith('il') ||
    norm.endsWith('al') ||
    norm.endsWith('ěl') ||
    norm.endsWith('oval') ||
    norm.endsWith('uju') ||
    norm.endsWith('uje')
  ) {
    const isInf = norm.endsWith('t') || norm.endsWith('ti');
    const isPast = norm.endsWith('l') || norm.endsWith('la') || norm.endsWith('lo') || norm.endsWith('li');
    const tag = isInf
      ? 'k5eAaImF'
      : isPast
      ? 'k5eAaImSpM'
      : 'k5eAaImIp1nS';

    return {
      word: rawWord,
      lemma: isInf ? norm : norm.replace(/(ám|íš|ím|uju|al|il|ěl)$/, 'at'),
      tag,
      pos: 'verb',
      posLabel: 'Sloveso',
      posShortLabel: 'sloveso',
      hasCase: false,
      caseInfo: null,
      verbInfo: detectedVerb,
    };
  }

  // Adjectives ending in -ý, -á, -é, -í, -ého, -ému, -ým, -ých
  if (
    norm.endsWith('ý') ||
    norm.endsWith('á') ||
    norm.endsWith('é') ||
    norm.endsWith('í') ||
    norm.endsWith('ého') ||
    norm.endsWith('ému') ||
    norm.endsWith('ých') ||
    norm.endsWith('ým') ||
    norm.endsWith('ými')
  ) {
    const cNum = detectedCase?.caseNumber ?? 1;
    const isPl = norm.endsWith('ých') || norm.endsWith('ým') || norm.endsWith('ými');
    const tag = `k2gIn${isPl ? 'P' : 'S'}c${cNum}`;

    return {
      word: rawWord,
      lemma: norm.replace(/(ého|ému|ých|ým|ými)$/, 'ý'),
      tag,
      pos: 'adj',
      posLabel: 'Přídavné jméno',
      posShortLabel: 'příd. jm.',
      hasCase: true,
      caseInfo: detectedCase,
      verbInfo: null,
      isColloquial: detectedCase?.isColloquial,
    };
  }

  // Default to Noun (k1) with detected case
  const cNum = detectedCase ? detectedCase.caseNumber : 1;
  const isPlural = detectedCase ? detectedCase.number === 'pl' : false;
  const tag = `k1gIn${isPlural ? 'P' : 'S'}c${cNum}`;

  return {
    word: rawWord,
    lemma: norm,
    tag,
    pos: 'noun',
    posLabel: 'Podstatné jméno',
    posShortLabel: 'podst. jm.',
    hasCase: true,
    caseInfo: detectedCase,
    verbInfo: null,
    isColloquial: detectedCase?.isColloquial,
  };
}

export function getMajkaPosLabel(pos: PartOfSpeech): string {
  const map: Record<PartOfSpeech, string> = {
    noun: 'Podstatné jméno (k1)',
    adj: 'Přídavné jméno (k2)',
    pron: 'Zájmeno (k3)',
    num: 'Číslovka (k4)',
    verb: 'Sloveso (k5)',
    adv: 'Příslovce (k6)',
    prep: 'Předložka (k7)',
    conj: 'Spojka (k8)',
    part: 'Částice (k9)',
    interj: 'Citoslovce (k10)',
    phrase: 'Fráze',
    slang: 'Slang / výpůjčka',
  };
  return map[pos] || 'Podstatné jméno (k1)';
}

export function getMajkaPosShortLabel(pos: PartOfSpeech): string {
  const map: Record<PartOfSpeech, string> = {
    noun: 'podst. jm.',
    adj: 'příd. jm.',
    pron: 'zájmeno',
    num: 'číslovka',
    verb: 'sloveso',
    adv: 'příslovce',
    prep: 'předložka',
    conj: 'spojka',
    part: 'částice',
    interj: 'citoslovce',
    phrase: 'fráze',
    slang: 'slang',
  };
  return map[pos] || 'podst. jm.';
}
