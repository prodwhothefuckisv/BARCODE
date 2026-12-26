/**
 * English Rap Phonetics & Grapheme-to-Phoneme (G2P) Engine for Czech Rap.
 *
 * Converts English words and rap loanwords into authentic Czech-aligned phonetic
 * transcriptions so that:
 * - "night" -> /najt/ (rhyming with "majk", "bajt", "tajt")
 * - "shine" -> /šajn/ (rhyming with "fajn", "design")
 * - "smoke" -> /smouk/ (rhyming with "brouk", "klouk")
 * - "bitch" -> /bič/ (rhyming with "klíč", "míč", "bič")
 * - "check" -> /ček/ (rhyming with "věk", "lék", "špek")
 * - "drank" -> /drenk/ (rhyming with "tank", "tenk")
 * - "plug"  -> /plak/ (rhyming with "tlak", "vlak", "fakt")
 * - "queen" -> /kvín/ (rhyming with "stín", "plyn", "lín")
 * - "backa" -> /beka/ (rhyming with "špeka", "fleka")
 */

// Curated high-frequency English rap words with standard Czech rap pronunciation
const CURATED_ENGLISH_G2P: Record<string, string> = {
  // -ight / -ite / -ite
  night: 'najt',
  nights: 'najts',
  light: 'lajt',
  lights: 'lajts',
  fight: 'fajt',
  fights: 'fajts',
  bright: 'brajt',
  tight: 'tajt',
  white: 'vajt',
  right: 'rajt',
  sight: 'sajt',
  flight: 'flajt',
  might: 'majt',
  knight: 'najt',
  bite: 'bajt',
  site: 'sajt',
  hype: 'hajp',
  type: 'tajp',

  // -ine / -ime / -ibe / -ike
  shine: 'šajn',
  line: 'lajn',
  lines: 'lajns',
  fine: 'fajn',
  mine: 'majn',
  time: 'tajm',
  times: 'tajms',
  rhyme: 'rajm',
  rhymes: 'rajms',
  prime: 'prajm',
  crime: 'krajm',
  vibe: 'vajp',
  vibes: 'vajps',
  tribe: 'trajp',
  like: 'lajk',
  mike: 'majk',
  mic: 'majk',
  mics: 'majks',
  strike: 'strajk',
  bike: 'bajk',
  life: 'lajf',
  wife: 'vajf',
  knife: 'najf',
  price: 'prajs',
  ice: 'ajs',
  nice: 'najs',
  dice: 'dajs',
  drive: 'drajv',
  five: 'fajv',
  alive: 'alajf',
  style: 'stajl',
  styles: 'stajls',
  freestyle: 'frístajl',
  lifestyle: 'lajfstajl',

  // -oke / -ow / -o / -oa
  smoke: 'smouk',
  smokes: 'smouks',
  broke: 'brouk',
  joke: 'džouk',
  choke: 'čouk',
  hope: 'houp',
  dope: 'doup',
  rope: 'roup',
  scope: 'skoup',
  flow: 'flou',
  flows: 'flous',
  show: 'šou',
  shows: 'šous',
  blow: 'blou',
  glow: 'glou',
  low: 'lou',
  slow: 'slou',
  pro: 'pro',
  bro: 'brou',
  road: 'roud',
  goat: 'gout',
  coat: 'kout',
  boat: 'bout',
  zone: 'zoun',
  phone: 'foun',
  stone: 'stoun',
  alone: 'aloun',
  home: 'houm',

  // -eed / -eet / -eam / -eal
  weed: 'víd',
  weedu: 'vídu',
  weedem: 'vídem',
  speed: 'spíd',
  need: 'níd',
  feed: 'fíd',
  street: 'strít',
  streets: 'stríts',
  beat: 'bít',
  beaty: 'bíty',
  beatu: 'bítu',
  beatem: 'bítem',
  heat: 'hít',
  meet: 'mít',
  sheet: 'šít',
  sweet: 'svít',
  feet: 'fít',
  dream: 'drím',
  dreams: 'dríms',
  team: 'tím',
  cream: 'krím',
  stream: 'strím',
  beam: 'bím',
  real: 'ríl',
  deal: 'díl',
  feel: 'fíl',
  heal: 'híl',
  steel: 'stíl',
  queen: 'kvín',
  green: 'grín',
  screen: 'skrín',
  scene: 'scín',
  deep: 'díp',
  sleep: 'slíp',
  keep: 'kíp',

  // -ake / -ame / -ate / -ain
  fake: 'fejk',
  fejk: 'fejk',
  make: 'mejk',
  take: 'tejk',
  shake: 'šejk',
  snake: 'snejk',
  break: 'brejk',
  fame: 'fejm',
  game: 'gejm',
  games: 'gejms',
  name: 'nejm',
  same: 'sejm',
  hate: 'hejt',
  late: 'lejt',
  state: 'stejt',
  gate: 'gejt',
  date: 'dejt',
  wait: 'vejt',
  rain: 'rejn',
  pain: 'pejn',
  chain: 'čejn',
  chains: 'čejns',
  main: 'mejn',
  brain: 'brejn',
  train: 'trejn',

  // -ack / -eck (a -> e in rap: back->bek)
  back: 'bek',
  backa: 'beka',
  backu: 'beku',
  backem: 'bekem',
  track: 'trek',
  tracka: 'treka',
  tracky: 'treky',
  black: 'blek',
  crack: 'krek',
  pack: 'pek',
  stack: 'stek',
  attack: 'atek',
  check: 'ček',
  deck: 'dek',
  neck: 'nek',
  flex: 'fleks',
  flexu: 'fleksu',
  flexem: 'fleksem',
  text: 'tekst',
  next: 'nekst',

  // -itch / -ip / -iss / -ill
  bitch: 'bič',
  bitches: 'bičis',
  snitch: 'snič',
  switch: 'svič',
  rich: 'rič',
  hit: 'hit',
  spit: 'spit',
  fit: 'fit',
  shit: 'šit',
  drip: 'drip',
  trip: 'trip',
  clip: 'klip',
  flip: 'flip',
  whip: 'vip',
  skip: 'skip',
  diss: 'dis',
  kiss: 'kis',
  miss: 'mis',
  kill: 'kil',
  skill: 'skil',
  skills: 'skils',
  drill: 'dril',
  chill: 'čil',
  bill: 'bil',
  bills: 'bils',
  hill: 'hil',

  // -ash (cash -> keš)
  cash: 'keš',
  trash: 'treš',
  flash: 'fleš',
  smash: 'smeš',
  crash: 'kreš',
  dash: 'deš',

  // -ap / -an / -ank (a -> e in rap loanwords)
  trap: 'trep',
  rap: 'rep',
  cap: 'kep',
  map: 'mep',
  slap: 'slep',
  clap: 'klep',
  man: 'men',
  fan: 'fen',
  plan: 'plen',
  drank: 'drenk',
  bank: 'benk',
  tank: 'tenk',
  rank: 'renk',
  gang: 'genk',
  bang: 'benk',

  // -ug / -ub / -un / -uck (u -> a in rap loanwords: plug -> plak)
  plug: 'plak',
  plugu: 'plagu',
  drug: 'drak',
  drugs: 'draks',
  thug: 'tak',
  club: 'klap',
  sub: 'sap',
  gun: 'gan',
  guns: 'gans',
  run: 'ran',
  sun: 'san',
  fun: 'fan',
  one: 'van',
  done: 'dan',
  fuck: 'fak',
  truck: 'trak',
  stuck: 'stak',
  luck: 'lak',
  duck: 'dak',
  money: 'many',
  honey: 'hany',
  blood: 'blat',
  love: 'laf',
  hustle: 'hasl',
  hustler: 'hasler',
  young: 'jank',

  // -out / -ound / -own (ou/ow -> au)
  out: 'aut',
  shout: 'šaut',
  clout: 'klaut',
  doubt: 'daut',
  sound: 'saund',
  round: 'raund',
  ground: 'graund',
  underground: 'andergraund',
  pound: 'paund',
  down: 'daun',
  town: 'taun',
  brown: 'braun',
  crown: 'kraun',

  // Common rap / youth culture terms
  bars: 'bárs',
  punchline: 'pančlajn',
  cypher: 'sajfr',
  hood: 'hut',
  good: 'gut',
  cool: 'kúl',
  fool: 'fúl',
  pool: 'púl',
  rule: 'rúl',
  rules: 'rúls',
  look: 'luk',
  book: 'buk',
  hook: 'huk',
  crook: 'kruk',
  boy: 'boj',
  toy: 'toj',
  noise: 'nojz',
  voice: 'vojs',
  joint: 'džojnt',
  point: 'pojnt',
  swag: 'svek',
  drop: 'drop',
  top: 'top',
  pop: 'pop',
  stop: 'stop',
  rock: 'rok',
  block: 'blok',
  shock: 'šok',
  clock: 'klok',
  god: 'got',
  shot: 'šot',
  hot: 'hot',
  spot: 'spot',
  plot: 'plot',
  lot: 'lot',
};

/**
 * Detects whether a word exhibits clear English orthographic patterns
 * or is an established English loanword.
 */
export function detectWordLanguage(rawWord: string): 'cs' | 'en' {
  const clean = rawWord.trim().toLowerCase();
  if (!clean) return 'cs';

  // If word contains Czech unique diacritics (ě, š, č, ř, ž, ý, á, í, é, ú, ů, ť, ď, ň), it's Czech
  if (/[ěščřžýáíéúůťďň]/.test(clean)) {
    return 'cs';
  }

  // Exact match in curated English rap vocabulary
  if (CURATED_ENGLISH_G2P[clean]) {
    return 'en';
  }

  // Common English word endings and suffixes
  if (
    clean.endsWith('ing') ||
    clean.endsWith('tion') ||
    clean.endsWith('sion') ||
    clean.endsWith('ness') ||
    clean.endsWith('ment') ||
    clean.endsWith('able') ||
    clean.endsWith('ible') ||
    clean.endsWith('less') ||
    clean.endsWith('ship')
  ) {
    return 'en';
  }

  // Strong English letter combinations (virtually absent in native Czech)
  if (
    clean.includes('ight') ||
    clean.includes('igh') ||
    clean.includes('ck') ||
    clean.includes('sh') ||
    clean.includes('th') ||
    clean.includes('wh') ||
    clean.includes('ph') ||
    clean.includes('ee') ||
    clean.includes('ea') ||
    clean.includes('oo') ||
    clean.includes('oa') ||
    clean.includes('qu') ||
    clean.includes('tch')
  ) {
    return 'en';
  }

  // Words starting with 'w' or 'x' (extremely rare in native Czech)
  if (clean.startsWith('w') || clean.startsWith('x') || clean.includes('w')) {
    return 'en';
  }

  // Silent -e preceded by single vowel + consonant in English (e.g. shine, smoke, late, time, bite, fake, cube)
  // Exclude typical Czech noun and verb endings (-ice like ulice/hranice, -ce like srdce, -te, -me)
  if (
    /(ake|ike|oke|uke|ame|ime|ome|ape|ipe|ope|ube|ate|ite|ote|ute|ave|ive|ove|ine|one|une|ide|ade|ode|aze|ize)\b/i.test(clean) &&
    !clean.endsWith('ice') &&
    !clean.endsWith('ce') &&
    !clean.endsWith('te') &&
    !clean.endsWith('me')
  ) {
    return 'en';
  }

  return 'cs';
}

/**
 * Transcribes an English word into an authentic Czech rap phonetic spelling.
 *
 * Examples:
 * - "night" -> "najt"
 * - "shine" -> "šajn"
 * - "bitch" -> "bič"
 * - "check" -> "ček"
 * - "smoke" -> "smouk"
 * - "drank" -> "drenk"
 * - "plug"  -> "plak"
 * - "backa" -> "beka"
 */
export function transcribeEnglishWord(rawWord: string): string {
  const norm = rawWord.trim().toLowerCase();
  if (!norm) return '';

  // 1. Direct curated match
  if (CURATED_ENGLISH_G2P[norm]) {
    return CURATED_ENGLISH_G2P[norm];
  }

  // Check if it is an inflected English loanword (e.g. "backa", "weedu", "flexem", "trackama")
  // Check common Czech noun declension suffixes attached to English roots
  const inflections = [
    { suffix: 'ama', cut: 3, replacement: 'ama' },
    { suffix: 'ema', cut: 3, replacement: 'ema' },
    { suffix: 'ích', cut: 3, replacement: 'ích' },
    { suffix: 'ech', cut: 3, replacement: 'ech' },
    { suffix: 'em', cut: 2, replacement: 'em' },
    { suffix: 'em', cut: 2, replacement: 'em' },
    { suffix: 'ům', cut: 2, replacement: 'ům' },
    { suffix: 'ou', cut: 2, replacement: 'ou' },
    { suffix: 'om', cut: 2, replacement: 'om' },
    { suffix: 'y', cut: 1, replacement: 'i' },
    { suffix: 'ů', cut: 1, replacement: 'ú' },
    { suffix: 'u', cut: 1, replacement: 'u' },
    { suffix: 'a', cut: 1, replacement: 'a' },
    { suffix: 'e', cut: 1, replacement: 'e' },
    { suffix: 'i', cut: 1, replacement: 'i' },
  ];

  for (const inf of inflections) {
    if (norm.endsWith(inf.suffix) && norm.length > inf.cut + 2) {
      const root = norm.slice(0, -inf.cut);
      if (CURATED_ENGLISH_G2P[root]) {
        // e.g. root "back" -> "bek", inflected -> "bek" + "a" = "beka"
        const rootPh = CURATED_ENGLISH_G2P[root];
        return `${rootPh}${inf.replacement}`;
      }
    }
  }

  // 2. Dynamic English Rap G2P Rules
  let s = norm;

  // Initial consonant clusters / special prefixes
  s = s.replace(/^kn/g, 'n');
  s = s.replace(/^ps/g, 's');
  s = s.replace(/^wr/g, 'r');
  s = s.replace(/^wh/g, 'v');

  // Specific common digraphs and trigraphs
  s = s.replace(/ight\b/g, 'ajt');
  s = s.replace(/igh/g, 'aj');

  // Silent -e modifying previous vowel (magic e)
  // -ake, -ame, -ate, -ave, -ade, -ace, -aze -> -ejk, -ejm, -ejt, ...
  s = s.replace(/a([bcdfghjklmnprstvz])e\b/g, 'ej$1');
  // -ike, -ime, -ite, -ive, -ide, -ine, -ice, -ize -> -ajk, -ajm, -ajt, ...
  s = s.replace(/i([bcdfghjklmnprstvz])e\b/g, 'aj$1');
  // -oke, -ome, -ote, -ove, -ode, -one, -oze, -ope -> -ouk, -oum, -out, ...
  s = s.replace(/o([bcdfghjklmnprstvz])e\b/g, 'ou$1');
  // -uke, -ute, -ude, -une, -uze, -upe -> -úk, -út, ...
  s = s.replace(/u([bcdfghjklmnprstvz])e\b/g, 'ú$1');

  // Specific common vowel pairs
  s = s.replace(/tch/g, 'č');
  s = s.replace(/ch/g, 'č');
  s = s.replace(/sh/g, 'š');
  s = s.replace(/th/g, 't');
  s = s.replace(/ph/g, 'f');
  s = s.replace(/ck/g, 'k');
  s = s.replace(/qu/g, 'kv');

  s = s.replace(/ee/g, 'í');
  s = s.replace(/ea/g, 'í');
  s = s.replace(/oo/g, 'ú');
  s = s.replace(/oa/g, 'ou');
  s = s.replace(/ai/g, 'ej');
  s = s.replace(/ay/g, 'ej');
  s = s.replace(/ey/g, 'ej');
  s = s.replace(/oi/g, 'oj');
  s = s.replace(/oy/g, 'oj');

  // ou / ow: default to 'au' in words like "round", "out", "town", but 'ou' in "flow", "glow", "show"
  s = s.replace(/\b(fl|gl|sh|bl|sl|sn|cr|gr|kn|thr)ow\b/g, '$1ou');
  s = s.replace(/ow\b/g, 'ou');
  s = s.replace(/ow/g, 'au');
  s = s.replace(/ou/g, 'au');

  // Hard/soft c: c followed by e, i, y -> s
  s = s.replace(/c([eiyí])/g, 's$1');
  s = s.replace(/c/g, 'k');

  // j -> dž
  s = s.replace(/j/g, 'dž');

  // w -> v
  s = s.replace(/w/g, 'v');

  // x -> ks
  s = s.replace(/x/g, 'ks');

  // Short a in closed single syllables in rap slang -> e (e.g. rap->rep, trap->trep, track->trek)
  // Match single syllable: consonant(s) + a + consonant(s)
  s = s.replace(/^([bcdfghjklmnprstvzščž]+)a([bcdfghjklmnprstvzščž]+)$/g, '$1e$2');

  // Short u in closed single syllables -> a (e.g. plug->plak, club->klap, gun->gan, thug->tak)
  s = s.replace(/^([bcdfghjklmnprstvzščž]+)u([bcdfghjklmnprstvzščž]+)$/g, '$1a$2');

  // Terminal silent e remaining (e.g. after clusters like dance -> dens)
  s = s.replace(/([bcdfghjklmnprstvzščž]{2,})e\b/g, '$1');
  s = s.replace(/([^aeiouyáéíóúů])e\b/g, '$1');

  // Final devoicing in Czech phonetics (dup->dup, dub->dup, plug->plak)
  const finalObstruents: Record<string, string> = {
    b: 'p',
    d: 't',
    ď: 'ť',
    g: 'k',
    v: 'f',
    z: 's',
    ž: 'š',
    h: 'x',
  };
  const lastChar = s.slice(-1);
  if (finalObstruents[lastChar]) {
    s = s.slice(0, -1) + finalObstruents[lastChar];
  }

  return s;
}
