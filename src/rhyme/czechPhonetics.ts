/**
 * Pure TypeScript Czech phonological transcription (G2P), syllable counter,
 * and phonetic rhyme similarity engine.
 *
 * Accounts for:
 * - Czech long vs short vowels and diphthongs (ou, au, eu)
 * - Palatalization (dě/tě/ně/bě/pě/vě/mě, di/ti/ni, dí/tí/ní)
 * - Regressive voicing assimilation in consonant clusters
 * - Word-final obstruent devoicing (dub→dup, led→let, bůh→búx, krev→kref)
 * - Syllabic consonants r, l, m (prst, vlk, krk, smrt, osm)
 * - Common Czech rap loanwords (beat→bít, flow→flou, vibe→vajp, cash→keš, ...)
 *
 * Zero DOM dependencies so it runs identically in browsers and Node unit tests.
 */

export interface PhoneticSyllable {
  onset: string;
  nucleus: string; // canonical vowel key: a, A (long á), e, E, i, I, o, O, u, U, OU, AU, EU, R, L
  coda: string;
  raw: string;
}

export interface PhoneticAnalysis {
  original: string;
  normalized: string;
  phonetic: string; // readable Czech phonetic transcription
  syllables: PhoneticSyllable[];
  syllableCount: number;
  vowelSequence: string[]; // array of canonical nuclei
  vowelTail: string; // last 2 nuclei joined
  rhymeTail1: string; // last syllable nucleus + coda
  rhymeTail2: string; // last 2 syllables nuclei + codas
  displayTail: string; // e.g. "-Én" / "-en"
}

/**
 * Pronunciation overrides for high-frequency foreign/rap loanwords
 * used naturally in contemporary Czech rap lyrics.
 */
const LOANWORD_PRONUNCIATION: Record<string, string> = {
  beat: 'bít',
  beaty: 'bíty',
  beatů: 'bítů',
  beatem: 'bítem',
  beatu: 'bítu',
  flow: 'flou',
  vibe: 'vajp',
  viby: 'vajby',
  vibu: 'vajbu',
  hype: 'hajp',
  hypu: 'hajpu',
  hypem: 'hajpem',
  gang: 'genk',
  gangy: 'genky',
  gangu: 'gengu',
  gangsta: 'genksta',
  cash: 'keš',
  keš: 'keš',
  keše: 'keše',
  joint: 'džojnt',
  jointa: 'džojnta',
  jointu: 'džojntu',
  jointem: 'džojntem',
  jointy: 'džojnty',
  jointů: 'džojntů',
  jointama: 'džojntama',
  chill: 'čil',
  chillu: 'čilu',
  cool: 'kúl',
  flex: 'fleks',
  drip: 'drip',
  dripy: 'dripy',
  trap: 'trep',
  trapu: 'trapu',
  rap: 'rep',
  rapu: 'repu',
  rapper: 'reper',
  raper: 'reper',
  rapeři: 'repeři',
  bars: 'bárs',
  bar: 'bár',
  bary: 'báry',
  barů: 'bárů',
  swag: 'svek',
  fame: 'fejm',
  game: 'gejm',
  time: 'tajm',
  life: 'lajf',
  fake: 'fejk',
  fejk: 'fejk',
  fejky: 'fejky',
  real: 'ríl',
  deal: 'díl',
  díl: 'díl',
  feel: 'fíl',
  team: 'tím',
  tým: 'tím',
  dream: 'drím',
  street: 'strít',
  smoke: 'smouk',
  bro: 'brou',
  show: 'šou',
  low: 'lou',
  night: 'najt',
  light: 'lajt',
  ride: 'rajt',
  high: 'haj',
  style: 'stajl',
  stajl: 'stajl',
  mic: 'majk',
  majk: 'majk',
  crew: 'krú',
  true: 'trú',
  hood: 'hut',
  mood: 'mút',
  track: 'trek',
  tracky: 'treky',
  tracku: 'treku',
  check: 'ček',
  trash: 'treš',
  flash: 'fleš',
  boss: 'bos',
  bose: 'bose',
  bosi: 'bosi',
  haters: 'hejtrs',
  hater: 'hejtr',
  hejter: 'hejtr',
  hejty: 'hejty',
  money: 'many',
  bitch: 'bič',
  moneyflow: 'manyflou',
  freestyle: 'frístajl',
  autotune: 'outoťún',
  bass: 'bejs',
  basy: 'basy',
  drop: 'drop',
  loop: 'lúp',
  lúpy: 'lúpy',
  mix: 'miks',
  hit: 'hit',
  hity: 'hity',
  star: 'stár',
  king: 'kink',
  ice: 'ajs',
  grind: 'grajnt',
  drive: 'drajf',
  lines: 'lajns',
  line: 'lajn',
  rhyme: 'rajm',
  mind: 'majnt',
  club: 'klap',
  klub: 'klup',
  kluby: 'klubí',
  dj: 'dídžej',
  mc: 'emsí',
  vip: 'víajpí',
  ok: 'oukej',
  yep: 'jep',
  yeah: 'jé',
  yo: 'jou',
  jeah: 'jé',
  fade: 'fejt',
  shade: 'šejt',
  paid: 'pejt',
  made: 'mejt',
  play: 'plej',
  stay: 'stej',
  way: 'vej',
  day: 'dej',
  pay: 'pej',
  say: 'sej',
  wave: 'vejf',
  save: 'sejf',
  pace: 'pejs',
  face: 'fejs',
  race: 'rejs',
  case: 'kejs',
  space: 'spejs',
  place: 'plejs',
  gold: 'goult',
  cold: 'koult',
  sold: 'soult',
  zone: 'zoun',
  phone: 'foun',
  tone: 'toun',
  bone: 'boun',
  alone: 'eloun',
  block: 'blok',
  blok: 'blok',
  glock: 'glok',
  rock: 'rok',
  shock: 'šok',
  level: 'levl',
  devil: 'devl',
  label: 'lejbl',
  moneybag: 'manybek',
  weekend: 'víkent',
  dealer: 'díler',
  dýler: 'díler',
  shooter: 'šútr',
  baller: 'bóler',
  killer: 'kiler',
  loser: 'lúzr',
  lůzr: 'lúzr',
  lúzři: 'lúzři',
  hatersgonnahate: 'hejtrsgonahejt',
  underground: 'andrgraunt',
  mainstream: 'mejnstrím',
  backstage: 'bekstejdž',
  afterparty: 'áftrpárty',
  party: 'párty',
  párty: 'párty',
  story: 'story',
  sorry: 'sory',
  baby: 'bejby',
  lady: 'lejdy',
  crazy: 'krejzy',
  lazy: 'lejzy',
  easy: 'ízy',
  moneyup: 'manyap',
  solo: 'sólo',
  zero: 'zíro',
  hero: 'híro',
  nitro: 'najtro',
  intro: 'intro',
  outro: 'outro',
  detail: 'detajl',
  saxophone: 'saksofon',
  paranoia: 'paranoja',
  chilluju: 'čiluju',
  accent: 'akcent',
  client: 'klient',
};

/**
 * Czech prefix + u- hiatus patterns where ou/au/eu is TWO separate syllables,
 * NOT a single diphthong (e.g. na-u-ka, za-u-jí-má, po-u-lič-ní, ne-u-na-ve-ný).
 */
const HIATUS_WORD_PATTERNS: { regex: RegExp; splitIndex: number }[] = [
  { regex: /^(pouličň|použ|pouč|poukáz|poukaz|poupr|pousm)/, splitIndex: 1 }, // po-u...
  { regex: /^(nauk|nauč|naúč)/, splitIndex: 1 }, // na-u...
  { regex: /^(zaují|zaujm|zauja|zauč)/, splitIndex: 1 }, // za-u...
  { regex: /^(douč|doupra|douží)/, splitIndex: 1 }, // do-u...
  { regex: /^(prouč|prouží)/, splitIndex: 1 }, // pro-u...
  { regex: /^neu/, splitIndex: 1 }, // ne-u...
];

function isHiatusAt(phonetic: string, idx: number): boolean {
  for (const { regex, splitIndex } of HIATUS_WORD_PATTERNS) {
    if (idx === splitIndex && regex.test(phonetic)) {
      return true;
    }
  }
  return false;
}

const VOICED_TO_VOICELESS: Record<string, string> = {
  b: 'p',
  d: 't',
  ď: 'ť',
  g: 'k',
  v: 'f',
  z: 's',
  ž: 'š',
  h: 'x', // Czech final/assimilated h devoices to [x] (ch): bůh→búx, sníh→sníx
  ʒ: 'c',
  ǯ: 'č',
};

const VOICELESS_TO_VOICED: Record<string, string> = {
  p: 'b',
  t: 'd',
  ť: 'ď',
  k: 'g',
  f: 'v',
  s: 'z',
  š: 'ž',
  x: 'h',
  c: 'ʒ',
  č: 'ǯ',
};

// Note: 'v' can be devoiced, and triggers NO voicing on preceding consonant
const PAIRED_VOICELESS = new Set(['p', 't', 'ť', 'k', 'f', 's', 'š', 'x', 'c', 'č']);
const PAIRED_VOICED_TRIGGERS = new Set(['b', 'd', 'ď', 'g', 'z', 'ž', 'h', 'ʒ', 'ǯ']);
const OBSTRUENTS = new Set([
  ...PAIRED_VOICELESS,
  ...PAIRED_VOICED_TRIGGERS,
  'v',
]);

// Canonical vowel nuclei for phonetic matching
const VOWEL_CANONICAL: Record<string, string> = {
  a: 'a',
  á: 'A',
  e: 'e',
  é: 'E',
  i: 'i',
  í: 'I',
  y: 'i',
  ý: 'I',
  o: 'o',
  ó: 'O',
  u: 'u',
  ú: 'U',
  ů: 'U',
};

const LONG_TO_SHORT: Record<string, string> = {
  A: 'a',
  E: 'e',
  I: 'i',
  O: 'o',
  U: 'u',
};

// Consonant similarity groups for near/slant rhyme scoring
const CONSONANT_GROUP: Record<string, string> = {
  p: 'labial_stop',
  b: 'labial_stop',
  t: 'alv_stop',
  d: 'alv_stop',
  ť: 'pal_stop',
  ď: 'pal_stop',
  k: 'vel_stop',
  g: 'vel_stop',
  m: 'nasal',
  n: 'nasal',
  ň: 'nasal',
  f: 'lab_fric',
  v: 'lab_fric',
  s: 'sibilant',
  z: 'sibilant',
  š: 'pal_sib',
  ž: 'pal_sib',
  c: 'affricate',
  ʒ: 'affricate',
  č: 'pal_aff',
  ǯ: 'pal_aff',
  x: 'vel_fric',
  h: 'vel_fric',
  r: 'liquid',
  ř: 'liquid',
  l: 'liquid',
  j: 'glide',
};

const ALL_VOWEL_CHARS = new Set(Object.keys(VOWEL_CANONICAL));

/** Clean punctuation while preserving Czech diacritics and spaces */
export function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extract clean word tokens from a line of lyrics */
export function tokenizeWords(line: string): string[] {
  const cleaned = line
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return [];
  return cleaned.split(' ').filter((w) => w.length > 0 && /[\p{L}]/u.test(w));
}

/**
 * Find the character range of the last lexical word in a line
 * (for exact inline rhyme highlighting in the editor).
 */
export function getLastWordRange(line: string): {
  word: string;
  start: number;
  end: number;
} | null {
  const regex = /[\p{L}\p{N}]+/gu;
  let match: RegExpExecArray | null;
  let last: { word: string; start: number; end: number } | null = null;
  while ((match = regex.exec(line)) !== null) {
    if (/[\p{L}]/u.test(match[0])) {
      last = {
        word: match[0],
        start: match.index,
        end: match.index + match[0].length,
      };
    }
  }
  return last;
}

/** Convert a single Czech word to an internal phonetic character sequence */
export function transcribeCzechWord(rawWord: string): string {
  const clean = normalizeText(rawWord).split(' ')[0] || '';
  if (!clean) return '';

  // Apply loanword overrides when exact match; protect Czech 'ch' [x] with a sentinel before 'x'→'ks'
  let s = LOANWORD_PRONUNCIATION[clean] ?? clean;
  s = s
    .replace(/ch/g, '\uE001') // protect Czech 'ch' [x]
    .replace(/dž/g, 'ǯ')
    .replace(/dz/g, 'ʒ')
    .replace(/qu/g, 'kv')
    .replace(/q/g, 'k')
    .replace(/w/g, 'v')
    .replace(/x/g, 'ks')
    .replace(/\uE001/g, 'x');

  // Palatalization rules for ě and i/í
  s = s
    .replace(/mě/g, 'mňe')
    .replace(/bě/g, 'bje')
    .replace(/pě/g, 'pje')
    .replace(/vě/g, 'vje')
    .replace(/fě/g, 'fje')
    .replace(/dě/g, 'ďe')
    .replace(/tě/g, 'ťe')
    .replace(/ně/g, 'ňe')
    .replace(/ě/g, 'je')
    .replace(/dí/g, 'ďí')
    .replace(/tí/g, 'ťí')
    .replace(/ní/g, 'ňí')
    .replace(/di/g, 'ďi')
    .replace(/ti/g, 'ťi')
    .replace(/ni/g, 'ňi');

  // Normalize orthographic vowel twins to canonical phonetic vowels
  s = s
    .replace(/ů/g, 'ú')
    .replace(/ý/g, 'í')
    .replace(/y/g, 'i');

  // Split into mutable array for assimilation & final devoicing
  const chars = Array.from(s);

  // Word-final devoicing of obstruents (runs right-to-left over trailing cluster)
  for (let i = chars.length - 1; i >= 0; i--) {
    const ch = chars[i];
    if (VOICED_TO_VOICELESS[ch]) {
      chars[i] = VOICED_TO_VOICELESS[ch];
    } else if (PAIRED_VOICELESS.has(ch)) {
      // continue devoicing leftward through obstruent cluster (e.g., hvozd -> hvost)
      continue;
    } else {
      break;
    }
  }

  // Regressive voicing assimilation inside consonant clusters (right-to-left)
  for (let i = chars.length - 2; i >= 0; i--) {
    const curr = chars[i];
    const next = chars[i + 1];
    if (!OBSTRUENTS.has(curr) || !OBSTRUENTS.has(next)) continue;

    if (PAIRED_VOICELESS.has(next) || next === 'f') {
      if (VOICED_TO_VOICELESS[curr]) {
        chars[i] = VOICED_TO_VOICELESS[curr];
      }
    } else if (PAIRED_VOICED_TRIGGERS.has(next)) {
      // Remember: 'v' does NOT voice preceding voiceless consonants
      if (VOICELESS_TO_VOICED[curr]) {
        chars[i] = VOICELESS_TO_VOICED[curr];
      }
    }
  }

  return chars.join('');
}

/**
 * Segment a phonetic Czech word into syllables with canonical nuclei.
 * Handles diphthongs (ou, au, eu) and syllabic consonants (r, l, m).
 */
export function segmentSyllables(phonetic: string): PhoneticSyllable[] {
  if (!phonetic) return [];

  // Identify nuclei positions: { start, end, nucleus }
  const nuclei: { start: number; end: number; nucleus: string }[] = [];
  const chars = Array.from(phonetic);

  let i = 0;
  while (i < chars.length) {
    const c = chars[i];
    const next = chars[i + 1];

    // Diphthongs (skip true Czech morpheme-boundary hiatus like po-u-lič-ní, na-u-ka, za-u-jí-má)
    if (!isHiatusAt(phonetic, i)) {
      if (c === 'o' && next === 'u') {
        nuclei.push({ start: i, end: i + 1, nucleus: 'OU' });
        i += 2;
        continue;
      }
      if (c === 'a' && next === 'u') {
        nuclei.push({ start: i, end: i + 1, nucleus: 'AU' });
        i += 2;
        continue;
      }
      if (c === 'e' && next === 'u') {
        nuclei.push({ start: i, end: i + 1, nucleus: 'EU' });
        i += 2;
        continue;
      }
    }

    // Standard vowel
    if (VOWEL_CANONICAL[c]) {
      nuclei.push({ start: i, end: i, nucleus: VOWEL_CANONICAL[c] });
      i += 1;
      continue;
    }

    i += 1;
  }

  // Detect syllabic r / l (and word-final -sm / -dm like osm, sedm)
  const isVowelAt = (idx: number): boolean => {
    if (idx < 0 || idx >= chars.length) return false;
    return ALL_VOWEL_CHARS.has(chars[idx]);
  };

  for (let idx = 0; idx < chars.length; idx++) {
    const c = chars[idx];
    const prevIsV = isVowelAt(idx - 1);
    const nextIsV = isVowelAt(idx + 1);
    if ((c === 'r' || c === 'l') && !prevIsV && !nextIsV) {
      // Only syllabic after a true consonant (prst, vlk, krk, bratr, žánr, fízl),
      // NOT after the glide 'j' (stajl=1, frístajl=2, detajl=2).
      if (idx > 0 && chars[idx - 1] !== 'j') {
        nuclei.push({ start: idx, end: idx, nucleus: c === 'r' ? 'R' : 'L' });
      }
    } else if (
      c === 'm' &&
      idx === chars.length - 1 &&
      idx > 0 &&
      !prevIsV &&
      (chars[idx - 1] === 's' || chars[idx - 1] === 'd')
    ) {
      // osm, sedm
      nuclei.push({ start: idx, end: idx, nucleus: 'L' });
    }
  }

  nuclei.sort((a, b) => a.start - b.start);

  // Fallback for vowelless abbreviations / fragments
  if (nuclei.length === 0) {
    return [{ onset: '', nucleus: '', coda: phonetic, raw: phonetic }];
  }

  const syllables: PhoneticSyllable[] = [];
  for (let n = 0; n < nuclei.length; n++) {
    const curr = nuclei[n];
    const prevEnd = n === 0 ? -1 : nuclei[n - 1].end;
    const nextStart = n === nuclei.length - 1 ? chars.length : nuclei[n + 1].start;

    const betweenPrev = chars.slice(prevEnd + 1, curr.start);
    const betweenNext = chars.slice(curr.end + 1, nextStart);

    let onsetChars: string[];
    if (n === 0) {
      onsetChars = betweenPrev;
    } else {
      // Maximal onset heuristic: keep last consonant as onset of current syllable
      onsetChars = betweenPrev.length >= 1 ? betweenPrev.slice(-1) : [];
    }

    let codaChars: string[];
    if (n === nuclei.length - 1) {
      codaChars = betweenNext;
    } else {
      codaChars = betweenNext.length >= 1 ? betweenNext.slice(0, -1) : [];
    }

    const onset = onsetChars.join('');
    const coda = codaChars.join('');
    const nucleusRaw = chars.slice(curr.start, curr.end + 1).join('');

    syllables.push({
      onset,
      nucleus: curr.nucleus,
      coda,
      raw: onset + nucleusRaw + coda,
    });
  }

  return syllables;
}

const NON_SYLLABIC_PREPOSITIONS = new Set(['v', 'k', 's', 'z']);

/**
 * Full phonetic analysis of a word or short multi-word phrase.
 */
export function analyzePhonetics(raw: string): PhoneticAnalysis {
  const words = tokenizeWords(raw);
  if (words.length === 0) {
    return {
      original: raw,
      normalized: '',
      phonetic: '',
      syllables: [],
      syllableCount: 0,
      vowelSequence: [],
      vowelTail: '',
      rhymeTail1: '',
      rhymeTail2: '',
      displayTail: '',
    };
  }

  const wordPhonetics = words.map(transcribeCzechWord);
  // Across word boundaries inside phrases, final word undergoes final devoicing.
  const phoneticJoined = wordPhonetics.join(' ');
  const syllables: PhoneticSyllable[] = [];
  for (let idx = 0; idx < wordPhonetics.length; idx++) {
    // Czech vowelless prepositions (v, k, s, z) attach to the following word and add 0 syllables
    if (words.length > 1 && NON_SYLLABIC_PREPOSITIONS.has(words[idx]) && idx < words.length - 1) {
      continue;
    }
    syllables.push(...segmentSyllables(wordPhonetics[idx]));
  }

  const vowelSequence = syllables.map((s) => s.nucleus).filter(Boolean);
  const vowelTail = vowelSequence.slice(-2).join('');

  const last1 = syllables[syllables.length - 1];
  const last2 = syllables[syllables.length - 2];

  const rhymeTail1 = last1 ? `${last1.nucleus}${last1.coda}` : '';
  const rhymeTail2 =
    last2 && last1
      ? `${last2.nucleus}${last2.coda}${last1.onset}${last1.nucleus}${last1.coda}`
      : rhymeTail1;

  const displayTail = last1
    ? `-${last1.raw.slice(last1.onset.length) || last1.raw}`
    : '';

  return {
    original: raw,
    normalized: words.join(' '),
    phonetic: phoneticJoined,
    syllables,
    syllableCount: Math.max(1, syllables.length),
    vowelSequence,
    vowelTail,
    rhymeTail1,
    rhymeTail2,
    displayTail,
  };
}

/** Count exact Czech syllables in a full line of lyrics */
export function countLineSyllables(line: string): number {
  const words = tokenizeWords(line);
  if (words.length === 0) return 0;
  let total = 0;
  for (let idx = 0; idx < words.length; idx++) {
    const w = words[idx];
    // Czech vowelless prepositions (v, k, s, z) are proclitics (0 syllables) before another word
    if (words.length > 1 && NON_SYLLABIC_PREPOSITIONS.has(w) && idx < words.length - 1) {
      continue;
    }
    const ph = transcribeCzechWord(w);
    const syls = segmentSyllables(ph);
    total += Math.max(1, syls.length);
  }
  return total;
}

/** Compare two canonical vowel nuclei (0..1) — keeps diphthongs strict (aj != a, ej != e!) */
function compareVowels(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1.0; // exact match including length (é == é, e == e, OU == OU, AJ == AJ)
  const shortA = LONG_TO_SHORT[a] ?? a;
  const shortB = LONG_TO_SHORT[b] ?? b;
  if (shortA === shortB) return 0.85; // Czech vowel length pair (e vs é, a vs á, i vs í, o vs ó, u vs ú)
  // Allow o <-> OU (bro / flow) ONLY as moderate slant; NEVER allow AU/AJ/EU/EJ to match plain short vowels!
  if ((a === 'o' && b === 'OU') || (a === 'OU' && b === 'o') || (a === 'O' && b === 'OU') || (a === 'OU' && b === 'O')) {
    return 0.72;
  }
  return 0.0;
}

/** Compare two consonant codas (0..1) strictly */
function compareCodas(a: string, b: string): number {
  const normA = a.replace(/x/g, 'ks');
  const normB = b.replace(/x/g, 'ks');
  if (normA === normB) return 1.0;
  // Open syllable vs closed syllable (e.g., "no" vs "noc", "tma" vs "čas") NEVER rhymes!
  if (!normA || !normB) return 0.0;
  const lastA = normA[normA.length - 1];
  const lastB = normB[normB.length - 1];
  if (lastA === lastB) {
    // Same final consonant, e.g., -rt vs -t or -st vs -t (slant)
    return normA.length === normB.length ? 1.0 : 0.72;
  }
  const gA = CONSONANT_GROUP[lastA];
  const gB = CONSONANT_GROUP[lastB];
  if (gA && gA === gB) {
    // Same phonetic manner+place class (e.g. m/n nasals, p/b? already devoiced, t/k stops)
    // Distinguish true Czech near pairs (m/n, s/š, z/ž, h/x, r/l) from unrelated stops
    if (gA === 'nasal' || gA === 'vel_fric' || gA === 'liquid') return 0.68;
    if (gA === 'sibilant' || gA === 'pal_sib') return 0.58;
    return 0.42;
  }
  return 0.0;
}

/** Compare linking onset/cluster consonants strictly (critical for Czech open rhymes like -ice, -ava, -esta, -achy!) */
function compareOnsets(a: string, b: string): number {
  if (a === b) return 1.0;
  if (!a || !b) return 0.05;
  // Cluster-length mismatch (e.g. cesta "st" vs kometa "t", noční "čň" vs oni "ň", žena "n" vs jedna "dn", srdce "tc" vs více "c"):
  // Treat as slant/near (0.62) when one ends with the other, NEVER as an exact match!
  if (a.length !== b.length) {
    if (a.endsWith(b) || b.endsWith(a)) return 0.62;
    return 0.15;
  }
  const lastA = a[a.length - 1];
  const lastB = b[b.length - 1];
  if (lastA === lastB) return 0.85;
  const gA = CONSONANT_GROUP[lastA];
  const gB = CONSONANT_GROUP[lastB];
  if (gA && gA === gB) {
    if (gA === 'vel_fric') return 0.62; // prachy (x) vs prahy (h)
    if (gA === 'nasal' || gA === 'liquid') return 0.55;
    if (gA === 'lab_fric') return 0.5;
    return 0.35;
  }
  return 0.0;
}

/**
 * Re-normalize diphthongs ending in 'j' (aj, ej, oj, uj) inside syllable analysis
 * so "vibe" (/vajp/) is treated as nucleus 'AJ' + coda 'p', NOT plain 'a' + coda 'jp'!
 */
function getCzechRimeNucleus(syl: PhoneticSyllable): { nucleus: string; coda: string } {
  if (syl.coda.startsWith('j') && ['a', 'A', 'e', 'E', 'o', 'O', 'u', 'U'].includes(syl.nucleus)) {
    const base = LONG_TO_SHORT[syl.nucleus] ?? syl.nucleus;
    return {
      nucleus: `${base.toUpperCase()}J`, // AJ, EJ, OJ, UJ
      coda: syl.coda.slice(1),
    };
  }
  return { nucleus: syl.nucleus, coda: syl.coda };
}

export interface RhymeScoreResult {
  score: number; // 0..100
  matchedSyllables: number;
  isExact: boolean;
  isMultisyllabic: boolean;
  isAssonance: boolean;
  isConsonance: boolean;
}

/**
 * Linguistically strict Czech rhyme scorer.
 *
 * Core Czech phonology rule:
 * - Closed-ending words (rok, noc, kretén, beton, led, krev, beat, cash, vibe):
 *   match from the final vowel + coda outward (-ok, -oc, -én, -on, -et, -ef, -ít, -eš, -ajp).
 * - Open-ending words of 2+ syllables (ulice, prachy, hlava, sláva, cesta, město, voda, rodina):
 *   Czech feminine rhymes match from the PENULTIMATE vowel through the INTERVENING consonant(s)
 *   to the final vowel (-ice, -achy, -ava, -esta, -esto, -oda, -ina).
 *   Mismatching consonants (ulice vs lije, prachy vs šaty, hlava vs dala) are demoted to
 *   weak assonance (52–65%) — NEVER 100% exact or multisyllabic!
 * - Open 1-syllable words (no, to, co, tma, hra) NEVER rhyme with closed words or 2-syllable open words
 *   like město or cesta.
 */
export function scoreRhymeSimilarity(
  a: PhoneticAnalysis,
  b: PhoneticAnalysis,
  windowSize: 1 | 2 | 3 | 4 = 2
): RhymeScoreResult {
  const sA = a.syllables;
  const sB = b.syllables;
  const ZERO: RhymeScoreResult = {
    score: 0,
    matchedSyllables: 0,
    isExact: false,
    isMultisyllabic: false,
    isAssonance: false,
    isConsonance: false,
  };
  if (sA.length === 0 || sB.length === 0) return ZERO;

  const finalA = sA[sA.length - 1];
  const finalB = sB[sB.length - 1];
  const rimeA = getCzechRimeNucleus(finalA);
  const rimeB = getCzechRimeNucleus(finalB);

  const isOpenA = rimeA.coda === '';
  const isOpenB = rimeB.coda === '';

  // STRICT RULE 1: Open vs closed mismatch (e.g. "noc" vs "no", "čas" vs "tma") → reject!
  if (isOpenA !== isOpenB) {
    return ZERO;
  }

  // Diphthong-aware final vowel & coda comparison
  const finalV = compareVowels(rimeA.nucleus, rimeB.nucleus);
  const finalC = compareCodas(rimeA.coda, rimeB.coda);

  // Check if same-sound monosyllable pun (e.g., led / let, byt / být, cash / keš)
  const isHomophone =
    a.phonetic === b.phonetic && a.normalized !== b.normalized;

  // === CASE A: OPEN-ENDING WORDS (end in a vowel: ulice, prachy, hlava, sláva, město, cesta, flow) ===
  if (isOpenA && isOpenB) {
    // Allow 1-syllable open ↔ 1-syllable open (flow/show/bro/jsou, to/co/no/kdo, tma/hra)
    if (sA.length === 1 && sB.length === 1) {
      if (finalV < 0.72) return ZERO;
      // Same ending open vowel: check diphthong / vowel length
      const exact = finalV === 1.0 && a.normalized !== b.normalized;
      const score = exact
        ? isHomophone ? 95 : 96
        : Math.round(finalV * 88);
      return {
        score,
        matchedSyllables: 1,
        isExact: exact,
        isMultisyllabic: false,
        isAssonance: false,
        isConsonance: false,
      };
    }

    // STRICT RULE 2: 2+ syllable open word (město, cesta, ulice, hlava) vs 1-syllable open word (no, to, tma, hra)
    // Only allow if penultimate syllable of the longer word doesn't exist — wait: in Czech rap,
    // "město" does NOT rhyme with "no"/"to"/"co" and "cesta" does NOT rhyme with "tma"/"hra"!
    if (sA.length === 1 || sB.length === 1) {
      // Exception: final syllable is a LONG stressed diphthong/vowel like -ou (flow / hlavou / cestou / silou!)
      const isStrongLongDiphthong =
        ['OU', 'AU', 'EU', 'AJ', 'EJ', 'OJ', 'UJ'].includes(rimeA.nucleus) &&
        finalV >= 0.72;
      if (!isStrongLongDiphthong) {
        return ZERO;
      }
      const score = finalV === 1.0 ? 94 : 82;
      return {
        score,
        matchedSyllables: 1,
        isExact: finalV === 1.0,
        isMultisyllabic: false,
        isAssonance: false,
        isConsonance: false,
      };
    }

    // Both words have 2+ syllables and end in a vowel → CZECH FEMININE RHYME!
    // Must compare V_{n-1} + coda_{n-1} + onset_n + V_n!
    const prevA = sA[sA.length - 2];
    const prevB = sB[sB.length - 2];
    const prevV = compareVowels(prevA.nucleus, prevB.nucleus);
    const prevC = compareCodas(prevA.coda, prevB.coda);
    // Treat empty-vs-nonempty codas before onset (e.g., ces-ta vs měs-ta: both have s; ul-i-ce vs hra-ni-ce: both empty!)
    const clusterA = `${prevA.coda}${finalA.onset}`;
    const clusterB = `${prevB.coda}${finalB.onset}`;
    const linkScore =
      clusterA === clusterB
        ? 1.0
        : prevA.coda === prevB.coda
          ? compareOnsets(finalA.onset, finalB.onset)
          : compareOnsets(clusterA, clusterB);

    // If final vowels don't even share quality (e.g. "ulice" vs "voda"), reject
    if (finalV < 0.72) return ZERO;

    // Count exact matched syllables walking back
    let matchedSyllables = 0;
    if (finalV >= 0.85 && linkScore >= 0.85) {
      matchedSyllables = 1;
      if (prevV >= 0.85) {
        matchedSyllables = 2;
      }
    }

    // Check deeper 3+ syllable match (e.g., "ulicema / hranicema", "ulice / hranice", "rodina / hodina")
    let prevOnsetScore = 0;
    let p3VowelScore = 0;
    if (matchedSyllables === 2 && sA.length >= 3 && sB.length >= 3) {
      const p3A = sA[sA.length - 3];
      const p3B = sB[sB.length - 3];
      prevOnsetScore = compareOnsets(prevA.onset, prevB.onset);
      p3VowelScore = compareVowels(p3A.nucleus, p3B.nucleus);
      if (windowSize >= 3 && p3VowelScore >= 0.85) {
        const l3 = compareOnsets(`${p3A.coda}${prevA.onset}`, `${p3B.coda}${prevB.onset}`);
        if (l3 >= 0.8) matchedSyllables = 3;
      }
    }

    // STRICT SCORING TIERS FOR OPEN FEMININE RHYMES:
    // 1. Exact consonant cluster + both vowels match (ulice/hranice, hlava/sláva, prachy/strachy, město/těsto, cesta/města)
    if (prevV >= 0.84 && linkScore >= 0.9 && finalV >= 0.85) {
      const lengthBonus = prevV === 1.0 && finalV === 1.0 ? 1.0 : 0.96; // hlava/sláva = 94-95, cesta/města = 97
      // Differentiate 3-syllable precision even at 2s window:
      // ulicema ↔ hranicema (-icema, 99-100) > srdcema (-cema, 97) > dušema (-ema, 95)
      let precisionAdj = 0;
      if (matchedSyllables >= 3) {
        precisionAdj = 0.03;
      } else if (sA.length >= 3 && sB.length >= 3) {
        if (p3VowelScore >= 0.84 && prevOnsetScore >= 0.9) {
          precisionAdj = 0.025; // exact -icema / -icích / -ice
        } else if (prevOnsetScore >= 0.9) {
          precisionAdj = 0.005; // exact -cema / -cích
        } else if (prevOnsetScore < 0.4) {
          precisionAdj = -0.015; // only -ema / -ích
        }
      }
      const score = Math.min(100, Math.round((0.97 * lengthBonus + precisionAdj) * 100));
      return {
        score: isHomophone ? Math.max(92, score - 2) : score,
        matchedSyllables: Math.max(2, matchedSyllables),
        isExact: true,
        isMultisyllabic: matchedSyllables >= 2,
        isAssonance: false,
        isConsonance: false,
      };
    }

    // 2. Near feminine rhyme: both vowels match + SIMILAR consonant class (e.g. prachy/prahy [x/h], hlava/zprava [v/f])
    if (prevV >= 0.8 && linkScore >= 0.5 && finalV >= 0.8) {
      const score = Math.round(74 + linkScore * 12 + (prevV === 1.0 ? 2 : 0));
      return {
        score: Math.min(86, score),
        matchedSyllables: 1,
        isExact: false,
        isMultisyllabic: false,
        isAssonance: false,
        isConsonance: true,
      };
    }

    // 3. Pure Assonance ONLY: both vowels match, consonants DO NOT (ulice/lije, hlava/dala, prachy/šaty)
    // STRICTLY capped at 52–62% so they NEVER outrank or pollute real rhymes!
    if (prevV >= 0.84 && finalV >= 0.84) {
      const score = prevV === 1.0 && finalV === 1.0 ? 60 : 54;
      return {
        score,
        matchedSyllables: 0,
        isExact: false,
        isMultisyllabic: false,
        isAssonance: true,
        isConsonance: false,
      };
    }

    // 4. Matching ONLY final open syllable C+V (e.g. "město" vs "auto" -to, "cesta" vs "samota" -ta, "ulice" vs "práce" -ce!)
    if (linkScore >= 0.9 && finalV >= 0.85 && prevC >= 0) {
      const isStrongEnding =
        clusterA.length >= 2 ||
        ['c', 'č', 'š', 'ž', 'ň', 'ť', 'ď', 'x'].includes(finalA.onset);
      const score = isStrongEnding ? 70 : 58;
      return {
        score,
        matchedSyllables: 1,
        isExact: false,
        isMultisyllabic: false,
        isAssonance: false,
        isConsonance: false,
      };
    }

    // Anything else (just matching bare final vowel -a/-e/-o with different consonants) → NOT a rhyme!
    return ZERO;
  }

  // === CASE B: CLOSED-ENDING WORDS (rok, noc, kretén, beton, led, krev, beat, cash, vibe) ===
  // Require at least some coda similarity — otherwise completely different endings (e.g. noc vs rok)!
  if (finalC < 0.4) {
    // Allow pure consonance only if user gets no better matches, never exact
    return ZERO;
  }

  // If vowel completely mismatches (e.g. "rok" vs "krk"), weak consonance at best
  if (finalV < 0.72) {
    if (finalC === 1.0 && rimeA.coda.length >= 1) {
      return {
        score: 48,
        matchedSyllables: 0,
        isExact: false,
        isMultisyllabic: false,
        isAssonance: false,
        isConsonance: true,
      };
    }
    return ZERO;
  }

  // Walk backwards across window to measure true multi-syllabic bonus (requires vowel + linking consonant agreement)
  let matchedSyllables = 1;
  let extraSyllableBonus = 0;
  let multiQuality = 0;
  const maxCompare = Math.min(windowSize, sA.length, sB.length);

  for (let offset = 2; offset <= maxCompare; offset++) {
    const sylA = sA[sA.length - offset];
    const sylB = sB[sB.length - offset];
    const nextA = sA[sA.length - offset + 1];
    const nextB = sB[sB.length - offset + 1];

    const vScore = compareVowels(sylA.nucleus, sylB.nucleus);
    const linkScore = compareOnsets(`${sylA.coda}${nextA.onset}`, `${sylB.coda}${nextB.onset}`);

    if (offset === matchedSyllables + 1 && vScore >= 0.72 && linkScore >= 0.9) {
      // Exact linking consonant + same or diphthong-related penultimate vowel (e.g. po-cit / sou-cit)
      matchedSyllables += 1;
      multiQuality += (vScore * 0.7 + linkScore * 0.3) / (offset - 1);
      extraSyllableBonus += (vScore === 1.0 ? 0.045 : vScore >= 0.85 ? 0.032 : 0.025) + 0.03;
    } else if (offset === matchedSyllables + 1 && vScore >= 0.85 && linkScore >= 0.35) {
      matchedSyllables += 1;
      multiQuality += (vScore * 0.7 + linkScore * 0.3) / (offset - 1);
      extraSyllableBonus += vScore === 1.0 ? 0.03 : 0.02;
    } else if (offset === matchedSyllables + 1 && vScore >= 0.85) {
      // Different linking consonant (e.g. kre-tén / re-frén / te-rén, ži-vot / ro-bot): solid vowel multi-rhyme
      matchedSyllables += 1;
      extraSyllableBonus += vScore === 1.0 ? 0.025 : 0.015;
    } else {
      break;
    }
  }

  // Determine exactness for closed-ending Czech rhymes:
  // Exact = EXACT final vowel (including length: é==é, á==á, í==í, o==o) + EXACT final coda!
  const isExactFinal = finalV === 1.0 && finalC === 1.0;
  // Vowel-length Czech twin = e.g. kretén (-én) vs den (-en), stín (-ín) vs plyn (-yn)
  const isLengthTwin = finalV >= 0.84 && finalV < 1.0 && finalC === 1.0;

  let score: number;
  if (isExactFinal) {
    // Anchor true exact 1-syllable rhymes at 90–93, and exact multisyllabic rhymes at 94–100!
    // That way "terén"/"refrén"/"suverén"/"saxofon"/"telefon" ALWAYS beat "den"/"jeden"/"zvon"!
    if (matchedSyllables >= 2) {
      score = Math.round(Math.min(100, (0.93 + extraSyllableBonus) * 100));
    } else {
      score = 92;
    }
  } else if (isLengthTwin) {
    // kretén ↔ den/sen/ven, stín ↔ plyn/syn, život ↔ podvod (actually same o!)
    if (matchedSyllables >= 2) {
      score = Math.round(Math.min(88, (0.81 + extraSyllableBonus) * 100));
    } else {
      score = 79;
    }
  } else {
    // Slant closed rhyme (e.g., matching vowel + similar nasal/sibilant/fricative coda: čas/odraz is exact after devoicing;
    // rok/tok is exact; čas/strach is 0; noc/koš is 0; rým/stín is ~74%!)
    const raw = finalV * 0.58 + finalC * 0.42 + multiQuality * 0.08;
    score = Math.round(Math.min(78, raw * 80));
    if (score < 52) return ZERO;
  }

  return {
    score,
    matchedSyllables,
    isExact: isExactFinal && a.normalized !== b.normalized,
    isMultisyllabic: matchedSyllables >= 2 && isExactFinal,
    isAssonance: false,
    isConsonance: !isExactFinal && !isLengthTwin && finalC >= 0.55,
  };
}

/**
 * Compute a strict grouping key for automatic rhyme highlighting across lines in the editor.
 * - Closed-ending words group by exact vowel quality + exact final consonant (kretén/refrén/terén, rok/krok, noc/moc, led/svět).
 * - Open-ending 2+ syllable words group by V_{n-1} + linking consonant cluster + V_n (ulice/hranice, hlava/sláva, cesta/města).
 * So "ulice" will NEVER falsely highlight together with "lije", and "cesta" will NEVER highlight with "tma"!
 */
export function getRhymeGroupKey(rawWord: string): string {
  const analysis = analyzePhonetics(rawWord);
  const s = analysis.syllables;
  if (s.length === 0) return '';
  const last = s[s.length - 1];
  const rime = getCzechRimeNucleus(last);
  const vLast = LONG_TO_SHORT[rime.nucleus] ?? rime.nucleus;

  if (rime.coda !== '') {
    // Closed ending: exact vowel quality + exact final coda
    return `C:${vLast}:${rime.coda}`;
  }
  if (s.length >= 2) {
    // Open feminine ending: penultimate vowel + intervening consonant cluster + final vowel
    const prev = s[s.length - 2];
    const vPrev = LONG_TO_SHORT[prev.nucleus] ?? prev.nucleus;
    const cluster = `${prev.coda}${last.onset}`;
    return `O2:${vPrev}:${cluster}:${vLast}`;
  }
  // Open 1-syllable ending (flow, show, bro, tma, hra)
  return `O1:${vLast}`;
}

/**
 * Format phonetic transcription for display in Line Analysis / Dictionary.
 */
export function formatPhoneticDisplay(phonetic: string): string {
  if (!phonetic) return '';
  return `/${phonetic}/`;
}
