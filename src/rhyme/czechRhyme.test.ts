import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePhonetics,
  countLineSyllables,
  transcribeCzechWord,
} from './czechPhonetics';
import {
  analyzeDocumentRhymes,
  analyzeLine,
  findRhymes,
  searchLexicon,
} from './rhymeEngine';
import { createCustomLexicalEntry, getCoreLexicon, getFullLexicon } from './czechLexicon';
import { detectCzechCase } from './czechMorphology';
import { analyzeCzechGrammar, ALL_POS_LIST, posSupportsCase } from './czechGrammar';
import { detectWordLanguage, transcribeEnglishWord } from './englishPhonetics';
import { analyzeWithMajka, parseMajkaTag } from './majkaMorphology';

test('Czech word-final obstruent devoicing works accurately', () => {
  assert.equal(transcribeCzechWord('dub'), 'dup');
  assert.equal(transcribeCzechWord('hlad'), 'hlat');
  assert.equal(transcribeCzechWord('led'), 'let');
  assert.equal(transcribeCzechWord('med'), 'met');
  assert.equal(transcribeCzechWord('krev'), 'kref');
  assert.equal(transcribeCzechWord('bůh'), 'búx');
  assert.equal(transcribeCzechWord('sníh'), 'sňíx'); // ní palatalizes to [ɲiː] in Czech
  assert.equal(transcribeCzechWord('muž'), 'muš');
  assert.equal(transcribeCzechWord('nůž'), 'núš');
});

test('Czech regressive voicing assimilation and palatalization work', () => {
  assert.equal(transcribeCzechWord('obchod'), 'opxot');
  assert.equal(transcribeCzechWord('kdo'), 'gdo');
  assert.equal(transcribeCzechWord('tužka'), 'tuška');
  assert.equal(transcribeCzechWord('město'), 'mňesto');
  assert.equal(transcribeCzechWord('svět'), 'svjet'); // v does NOT voice s
});

test('Czech syllable counting handles vowels, diphthongs, and syllabic r/l', () => {
  assert.equal(analyzePhonetics('kretén').syllableCount, 2);
  assert.equal(analyzePhonetics('fenomén').syllableCount, 3);
  assert.equal(analyzePhonetics('terén').syllableCount, 2);
  assert.equal(analyzePhonetics('refrén').syllableCount, 2);
  assert.equal(analyzePhonetics('vlk').syllableCount, 1);
  assert.equal(analyzePhonetics('prst').syllableCount, 1);
  assert.equal(analyzePhonetics('ulice').syllableCount, 3);
  assert.equal(analyzePhonetics('mikrofon').syllableCount, 3);
  assert.equal(countLineSyllables('Makám po celej rok, leden únor kretén'), 12);
});

test('Core Czech lexicon is rich and indexed without duplicates', () => {
  const lexicon = getCoreLexicon();
  assert.ok(lexicon.length >= 700, `Expected >= 700 entries, got ${lexicon.length}`);
  const seen = new Set<string>();
  for (const e of lexicon) {
    assert.ok(!seen.has(e.normalized), `Duplicate entry: ${e.normalized}`);
    seen.add(e.normalized);
    assert.ok(e.syllables >= 1);
    assert.ok(e.phonetic.length >= 1);
  }
});

test('Rhyme engine returns genuine Czech rhymes for "kretén"', () => {
  const res = findRhymes('kretén', { syllableWindow: 2, limit: 40 });
  const words = res.suggestions.map((s) => s.word);
  assert.ok(words.includes('fenomén'), `Missing fenomén in ${words.slice(0, 15).join(', ')}`);
  assert.ok(words.includes('terén'), `Missing terén in ${words.slice(0, 15).join(', ')}`);
  assert.ok(words.includes('refrén'), `Missing refrén in ${words.slice(0, 15).join(', ')}`);

  // Should also suggest natural phrases ending in -en
  const phrases = findRhymes('kretén', { category: 'phrase', syllableWindow: 2 });
  assert.ok(phrases.suggestions.length > 0, 'Expected phrase rhyme suggestions for kretén');
  assert.ok(
    phrases.suggestions.some((p) => p.word.includes('den') || p.word.includes('ven')),
    `Expected phrase like každej den / jedu ven, got ${phrases.suggestions.map((p) => p.word).join(', ')}`
  );
});

test('Rhyme engine matches across spelling differences via Czech phonetics', () => {
  // led (-d devoiced to -t) rhymes with let, svět, zpět
  const led = findRhymes('led', { syllableWindow: 1, limit: 30 }).suggestions.map((s) => s.word);
  assert.ok(led.includes('let'), `led should rhyme with let, got ${led.join(', ')}`);
  assert.ok(led.includes('svět'), `led should rhyme with svět, got ${led.join(', ')}`);
  assert.ok(led.includes('zpět'), `led should rhyme with zpět, got ${led.join(', ')}`);

  // sníh (-h devoiced to -x) rhymes with smích / hřích
  const snih = findRhymes('sníh', { syllableWindow: 1, limit: 30 }).suggestions.map((s) => s.word);
  assert.ok(snih.includes('smích'), `sníh should rhyme with smích, got ${snih.join(', ')}`);
  assert.ok(snih.includes('hřích'), `sníh should rhyme with hřích, got ${snih.join(', ')}`);

  // stín (í) matches plyn (y) phonetically
  const stin = findRhymes('stín', { syllableWindow: 1, limit: 30 }).suggestions.map((s) => s.word);
  assert.ok(stin.includes('plyn'), `stín should rhyme with plyn, got ${stin.join(', ')}`);

  // Rap loanword: beat (/bít/) matches žít / mít / štít
  const beat = findRhymes('beat', { syllableWindow: 1, limit: 30 }).suggestions.map((s) => s.word);
  assert.ok(beat.includes('štít') || beat.includes('žít'), `beat should rhyme with štít/žít, got ${beat.join(', ')}`);
});

test('Rhyme engine returns strong rhymes for classic Czech rap roots (den, čas, rok, noc)', () => {
  const den = findRhymes('den', { syllableWindow: 1 }).suggestions.map((s) => s.word);
  assert.ok(den.includes('sen') && den.includes('ven'));

  const cas = findRhymes('čas', { syllableWindow: 1 }).suggestions.map((s) => s.word);
  assert.ok(cas.includes('hlas') && cas.includes('zas'));

  const rok = findRhymes('rok', { syllableWindow: 1 }).suggestions.map((s) => s.word);
  assert.ok(rok.includes('krok') && rok.includes('blok'));

  const noc = findRhymes('noc', { syllableWindow: 1 }).suggestions.map((s) => s.word);
  assert.ok(noc.includes('moc') && noc.includes('pomoc'));
});

test('Rhyme engine handles empty input and supports custom lexicon words', () => {
  assert.equal(findRhymes('').suggestions.length, 0);
  assert.equal(findRhymes('   ...  ').suggestions.length, 0);

  const custom = [createCustomLexicalEntry('sirenén', 'slang')];
  const res = findRhymes('kretén', { customEntries: custom, limit: 60 });
  assert.ok(res.suggestions.some((s) => s.word === 'sirenén' && s.isCustom));
});

test('Line analysis detects internal rhymes and word/syllable stats', () => {
  const info = analyzeLine('Celou noc cítím tu moc, běžím sám');
  assert.equal(info.wordCount, 7);
  assert.equal(info.endingWord, 'sám');
  assert.ok(
    info.internalRhymes.some(
      (p) => (p.wordA === 'noc' && p.wordB === 'moc') || (p.wordA === 'moc' && p.wordB === 'noc')
    ),
    'Expected internal rhyme pair noc ↔ moc'
  );
});

test('Document rhyme analyzer detects AABB, ABAB, and AAAA schemes', () => {
  const res = analyzeDocumentRhymes([
    {
      id: 's1',
      name: 'Verse AABB',
      lines: [
        { id: 'l1', text: 'Běží rok' },
        { id: 'l2', text: 'Držím krok' },
        { id: 'l3', text: 'Temná noc' },
        { id: 'l4', text: 'Velká moc' },
      ],
    },
    {
      id: 's2',
      name: 'Verse AAAA',
      lines: [
        { id: 'l5', text: 'Leden únor kretén' },
        { id: 'l6', text: 'První silnej refrén' },
        { id: 'l7', text: 'Místní tvrdý terén' },
        { id: 'l8', text: 'Skutečnej fenomén' },
      ],
    },
    {
      id: 's3',
      name: 'Verse ABAB',
      lines: [
        { id: 'l9', text: 'Nový den' },
        { id: 'l10', text: 'Běží čas' },
        { id: 'l11', text: 'Čistej sen' },
        { id: 'l12', text: 'Slyšíš hlas' },
      ],
    },
    {
      id: 's4',
      name: 'Intro Free',
      lines: [
        { id: 'l13', text: 'Praha v noci svítí, žádnej stres' },
        { id: 'l14', text: 'Píšu další řádky, další den' },
      ],
    },
  ]);

  assert.equal(res.schemesBySectionId['s1'].pattern, 'AABB');
  assert.equal(res.schemesBySectionId['s2'].pattern, 'AAAA');
  assert.equal(res.schemesBySectionId['s3'].pattern, 'ABAB');
  assert.equal(res.schemesBySectionId['s4'].pattern, 'Free');
  assert.ok(res.highlightsByLineId['l5']);
  assert.equal(res.highlightsByLineId['l5'].colorHex, res.highlightsByLineId['l8'].colorHex);
});

test('Lexicon search filters by syllables and slang', () => {
  const slangOnly = searchLexicon({ onlySlang: true, limit: 20 });
  assert.ok(slangOnly.length > 0);
  assert.ok(slangOnly.every((e) => e.isSlang));

  const oneSyl = searchLexicon({ syllables: 1, limit: 20 });
  assert.ok(oneSyl.length > 0);
  assert.ok(oneSyl.every((e) => e.syllables === 1));
});

test('Regression: Czech feminine & closed rhymes match genuinely with zero bogus 100% hits', () => {
  const topWords = (q: string, n = 10, win: 1 | 2 | 3 | 4 = 2) =>
    findRhymes(q, { syllableWindow: win, limit: 40 }).suggestions.slice(0, n).map((s) => s.word);

  // ulice -> hranice/stanice/silnice/temnice/sklenice/tradice/pozice/ambice; NO lije/myje/vize >= 80
  const ulice = findRhymes('ulice', { syllableWindow: 2, limit: 60 }).suggestions;
  const uliceTop = ulice.slice(0, 10).map((s) => s.word);
  assert.ok(uliceTop.includes('hranice'), `ulice missing hranice in ${uliceTop.join(', ')}`);
  assert.ok(uliceTop.includes('stanice'), `ulice missing stanice in ${uliceTop.join(', ')}`);
  assert.ok(uliceTop.includes('silnice'), `ulice missing silnice in ${uliceTop.join(', ')}`);
  for (const bad of ['lije', 'myje', 'vize', 'krize']) {
    const m = ulice.find((s) => s.word === bad);
    assert.ok(!m || m.score < 80, `ulice falsely scored ${bad} at ${m?.score}`);
  }

  // prachy -> strachy/šachy/krachy at top; NO šaty/paty/vlaky/mraky
  const prachy = findRhymes('prachy', { syllableWindow: 2, limit: 40 }).suggestions;
  assert.ok(prachy.slice(0, 5).some((s) => s.word === 'strachy' || s.word === 'šachy' || s.word === 'krachy'));
  for (const bad of ['šaty', 'paty', 'vlaky', 'mraky']) {
    const m = prachy.find((s) => s.word === bad);
    assert.ok(!m || m.score < 70, `prachy falsely scored ${bad} at ${m?.score}`);
  }

  // hlava -> zábava/únava/sláva/zpráva/tráva ahead of dala/psala/zrada/praha
  const hlava = findRhymes('hlava', { syllableWindow: 2, limit: 60 }).suggestions;
  const idx = (arr: typeof hlava, w: string) => arr.findIndex((s) => s.word === w);
  assert.ok(idx(hlava, 'zábava') >= 0 && idx(hlava, 'sláva') >= 0, 'hlava missing zábava/sláva');
  for (const bad of ['dala', 'psala', 'zrada', 'praha']) {
    const bi = idx(hlava, bad);
    assert.ok(bi === -1 || bi > idx(hlava, 'sláva'), `hlava ranked ${bad} ahead of sláva`);
  }

  // cesta -> města/tresta/nevěsta/vesta; NO tma/hra; kometa is NOT exact (>=90)
  const cesta = findRhymes('cesta', { syllableWindow: 2, limit: 40 }).suggestions;
  assert.ok(cesta.slice(0, 6).some((s) => s.word === 'města'));
  assert.ok(cesta.slice(0, 6).some((s) => s.word === 'nevěsta'));
  assert.ok(!cesta.some((s) => s.word === 'tma' || s.word === 'hra'), 'cesta must not match tma/hra');
  const kometa = cesta.find((s) => s.word === 'kometa');
  assert.ok(!kometa || kometa.score < 90, `cesta must not score kometa as exact (${kometa?.score})`);

  // město -> těsto/gesto/přesto; NO no/to/co/kdo/dno/sklo/zlo/zlato
  const mesto = findRhymes('město', { syllableWindow: 2, limit: 40 }).suggestions;
  assert.ok(mesto.slice(0, 5).some((s) => s.word === 'těsto'));
  assert.ok(mesto.slice(0, 5).some((s) => s.word === 'gesto'));
  for (const bad of ['no', 'to', 'co', 'kdo', 'dno', 'sklo', 'zlo']) {
    assert.ok(!mesto.some((s) => s.word === bad), `město must not match ${bad}`);
  }

  // noc -> NO no/to
  const noc = topWords('noc', 20, 1);
  assert.ok(!noc.includes('no') && !noc.includes('to'), `noc must not match no/to: ${noc.join(', ')}`);

  // vibe -> hype; NO chlap/šlap/klap
  const vibe = findRhymes('vibe', { syllableWindow: 2, limit: 20 }).suggestions.map((s) => s.word);
  assert.ok(vibe.includes('hype'), `vibe missing hype: ${vibe.join(', ')}`);
  for (const bad of ['chlap', 'šlap', 'klap']) {
    assert.ok(!vibe.includes(bad), `vibe must not match ${bad}`);
  }

  // pocit -> soucit ranked strictly ahead of točit/skočit
  const pocit = findRhymes('pocit', { syllableWindow: 2, limit: 40 }).suggestions;
  const soucitIdx = pocit.findIndex((s) => s.word === 'soucit');
  const tocitIdx = pocit.findIndex((s) => s.word === 'točit');
  assert.ok(soucitIdx >= 0, 'pocit missing soucit');
  assert.ok(tocitIdx === -1 || soucitIdx < tocitIdx, 'soucit must rank ahead of točit for pocit');

  // srdce -> zrádce/soudce/vládce/vůdce; NO jsme
  const srdce = findRhymes('srdce', { syllableWindow: 2, limit: 40 }).suggestions.map((s) => s.word);
  assert.ok(!srdce.includes('jsme'), 'srdce must not match jsme');
  assert.ok(srdce.slice(0, 8).includes('zrádce'), `srdce top missing zrádce: ${srdce.slice(0, 8).join(', ')}`);

  // kretén -> terén/refrén/suverén/bazén/fenomén strictly above den/sen/ven
  const kreten = findRhymes('kretén', { syllableWindow: 2, limit: 60 }).suggestions;
  const kIdx = (w: string) => kreten.findIndex((s) => s.word === w);
  const denIdx = kIdx('den');
  for (const exact of ['terén', 'refrén', 'suverén', 'bazén', 'fenomén']) {
    const ei = kIdx(exact);
    assert.ok(ei >= 0 && (denIdx === -1 || ei < denIdx), `kretén must rank ${exact} (${ei}) above den (${denIdx})`);
  }

  // život -> multisyllabic i/í+ot (pilot, idiot, patriot, přívod) at top + exact -ot (robot, hrot, plot, pot)
  const zivot = topWords('život', 25, 2);
  assert.ok(zivot.slice(0, 10).includes('pilot'), `život top 10 missing pilot: ${zivot.slice(0, 10).join(', ')}`);
  assert.ok(zivot.slice(0, 10).includes('idiot') && zivot.slice(0, 10).includes('patriot'), `život top 10 missing idiot/patriot: ${zivot.slice(0, 10).join(', ')}`);
  assert.ok(zivot.includes('robot') && zivot.includes('přívod') && zivot.includes('důvod'), `život missing robot/přívod/důvod: ${zivot.join(', ')}`);

  // noční -> roční/boční/oční; oni NOT exact (>=90)
  const nocni = findRhymes('noční', { syllableWindow: 2, limit: 20 }).suggestions;
  const oni = nocni.find((s) => s.word === 'oni');
  assert.ok(!oni || oni.score < 90, `noční must not score oni as exact (${oni?.score})`);

  // žena -> ozvěna/proměna/odměna; pravda je jen jedna NOT exact (>=90)
  const zena = findRhymes('žena', { syllableWindow: 2, limit: 30 }).suggestions;
  assert.ok(zena.slice(0, 6).some((s) => s.word === 'ozvěna' || s.word === 'proměna'));
  const jedna = zena.find((s) => s.word === 'pravda je jen jedna');
  assert.ok(!jedna || jedna.score < 90, `žena must not score jedna as exact (${jedna?.score})`);
});

test('Every dictionary entry has an exact verified syllable count with zero missing or mismatched values', () => {
  const lexicon = getCoreLexicon();
  assert.ok(lexicon.length >= 2100);

  for (const entry of lexicon) {
    assert.ok(
      Number.isInteger(entry.syllables) && entry.syllables >= 1,
      `Entry "${entry.word}" has invalid syllable count: ${entry.syllables}`
    );
    const computed = analyzePhonetics(entry.normalized).syllableCount;
    assert.equal(
      entry.syllables,
      computed,
      `Syllable mismatch for "${entry.word}": stored ${entry.syllables} vs computed ${computed}`
    );
    if (entry.isPhrase) {
      assert.equal(
        entry.syllables,
        countLineSyllables(entry.normalized),
        `Phrase "${entry.word}" syllable count does not equal sum of its words`
      );
    }
  }

  const exactChecks: Record<string, number> = {
    stajl: 1,
    freestyle: 2,
    detail: 2,
    saxophone: 3,
    paranoia: 4,
    pouliční: 4,
    nauka: 3,
    zaujímá: 4,
    chilluju: 3,
    accent: 2,
    client: 2,
    žánr: 2,
    bratr: 2,
    fízl: 2,
    hejtr: 2,
    lůzr: 2,
    masakr: 3,
    vakuum: 3,
    euforie: 4,
    chameleon: 4,
    milion: 3,
    srdce: 2,
    prst: 1,
    vlk: 1,
    proud: 1,
    doufat: 2,
    afterparty: 4,
    underground: 3,
    mainstream: 2,
    backstage: 2,
  };

  for (const [word, expected] of Object.entries(exactChecks)) {
    const entry = lexicon.find((e) => e.normalized === word);
    assert.ok(entry, `Missing entry "${word}" in lexicon`);
    assert.equal(entry.syllables, expected, `Expected ${word} = ${expected} syl, got ${entry.syllables}`);
  }

  // Czech vowelless prepositions (v, k, s, z) are 0-syllable proclitics before a word
  assert.equal(countLineSyllables('v ruce mikrofon'), 5);
  assert.equal(countLineSyllables('Praha v noci svítí, žádnej stres'), 9);
  assert.equal(countLineSyllables('Slapuju to vpřed, v nádrži je plnej plyn'), 12);
  assert.equal(countLineSyllables('s tebou'), 2);
  assert.equal(countLineSyllables('v sobě'), 2);
  assert.equal(countLineSyllables('z nuly na sto'), 4);
  assert.equal(countLineSyllables('kluk z ulice'), 4);
});

test('Czech grammatical case detector identifies all 7 cases and colloquial instrumental plurals', () => {
  // 7. pád mn. č. (kým, čím) — colloquial -ema / -ama / -ima / -ma
  const ulicema = detectCzechCase('ulicema');
  assert.equal(ulicema.caseKey, 'ins_pl');
  assert.equal(ulicema.caseNumber, 7);
  assert.equal(ulicema.number, 'pl');
  assert.equal(ulicema.question, 'kým, čím');
  assert.equal(ulicema.isColloquial, true);

  assert.equal(detectCzechCase('nemocnicema').caseKey, 'ins_pl');
  assert.equal(detectCzechCase('chodníkama').caseKey, 'ins_pl');
  assert.equal(detectCzechCase('hlavama').caseKey, 'ins_pl');
  assert.equal(detectCzechCase('očima').caseKey, 'ins_pl');
  assert.equal(detectCzechCase('rukama').caseKey, 'ins_pl');
  assert.equal(detectCzechCase('lidma').caseKey, 'ins_pl');
  assert.equal(detectCzechCase('ulicemi').caseKey, 'ins_pl');
  assert.equal(detectCzechCase('ulicemi').isColloquial, false);

  // Other oblique cases
  assert.equal(detectCzechCase('ulicích').caseKey, 'loc_pl');
  assert.equal(detectCzechCase('městech').caseKey, 'loc_pl');
  assert.equal(detectCzechCase('snům').caseKey, 'dat_pl');
  assert.equal(detectCzechCase('ulicím').caseKey, 'dat_pl');
  assert.equal(detectCzechCase('kroků').caseKey, 'gen_pl');
  assert.equal(detectCzechCase('rokem').caseKey, 'ins_sg');
  assert.equal(detectCzechCase('hlavou').caseKey, 'ins_sg');
  assert.equal(detectCzechCase('hlavu').caseKey, 'acc_sg');

  // Nominative base forms stay 1. pád j. č. (not misclassified)
  assert.equal(detectCzechCase('ulice').caseKey, 'nom_sg');
  assert.equal(detectCzechCase('srdce').caseKey, 'nom_sg');
  assert.equal(detectCzechCase('zrádce').caseKey, 'nom_sg');
  assert.equal(detectCzechCase('smích').caseKey, 'nom_sg');
  assert.equal(detectCzechCase('dech').caseKey, 'nom_sg');
  assert.equal(detectCzechCase('dům').caseKey, 'nom_sg');
});

test('Full declined Czech lexicon covers mutations, paired body parts, shortenings, and exact syllables', () => {
  const full = getFullLexicon();
  assert.ok(full.length >= 6000, `Expected >= 6000 full entries, got ${full.length}`);

  const byWord = new Map(full.map((e) => [e.normalized, e]));
  const mustExist: Record<string, { caseTag: string; syllables: number }> = {
    ulicema: { caseTag: 'ins_pl', syllables: 4 },
    ulicemi: { caseTag: 'ins_pl', syllables: 4 },
    ulicích: { caseTag: 'loc_pl', syllables: 3 },
    hranicema: { caseTag: 'ins_pl', syllables: 4 },
    stanicema: { caseTag: 'ins_pl', syllables: 4 },
    silnicema: { caseTag: 'ins_pl', syllables: 4 },
    dušema: { caseTag: 'ins_pl', syllables: 3 },
    chvílema: { caseTag: 'ins_pl', syllables: 3 },
    srdcema: { caseTag: 'ins_pl', syllables: 3 },
    rukama: { caseTag: 'ins_pl', syllables: 3 },
    nohama: { caseTag: 'ins_pl', syllables: 3 },
    očima: { caseTag: 'ins_pl', syllables: 3 },
    ušima: { caseTag: 'ins_pl', syllables: 3 },
    věcma: { caseTag: 'ins_pl', syllables: 2 },
    dětma: { caseTag: 'ins_pl', syllables: 2 },
    ruce: { caseTag: 'dat_sg', syllables: 2 },
    domem: { caseTag: 'ins_sg', syllables: 2 },
    domě: { caseTag: 'loc_sg', syllables: 2 },
    stolem: { caseTag: 'ins_sg', syllables: 2 },
    nožem: { caseTag: 'ins_sg', syllables: 2 },
    bohem: { caseTag: 'ins_sg', syllables: 2 },
    snem: { caseTag: 'ins_sg', syllables: 1 },
    dnem: { caseTag: 'ins_sg', syllables: 1 },
    koncem: { caseTag: 'ins_sg', syllables: 2 },
    hlavou: { caseTag: 'ins_sg', syllables: 2 },
    prachama: { caseTag: 'ins_pl', syllables: 3 },
    hlavama: { caseTag: 'ins_pl', syllables: 3 },
  };

  for (const [word, expected] of Object.entries(mustExist)) {
    const entry = byWord.get(word);
    assert.ok(entry, `Missing declined form "${word}" in full lexicon`);
    assert.equal(entry.caseTag, expected.caseTag, `Wrong case for "${word}"`);
    assert.equal(entry.syllables, expected.syllables, `Wrong syllables for "${word}"`);
  }

  // Every single generated entry has an exact verified syllable count
  for (const entry of full) {
    const checkTarget = entry.origin === 'en' ? entry.phonetic : entry.normalized;
    assert.equal(
      entry.syllables,
      analyzePhonetics(checkTarget).syllableCount,
      `Syllable mismatch in full lexicon for "${entry.word}"`
    );
  }

  // Uncountable singular-only nouns must not produce unnatural plurals
  for (const bogus of ['čestech', 'čestema', 'tichama', 'spěchama', 'westech']) {
    assert.ok(!byWord.has(bogus), `Unnatural plural "${bogus}" should not be generated`);
  }
});

test('Rhyme engine prioritizes same grammatical case for declined Czech queries', () => {
  // ulicema -> -icema (hranicema, stanicema, silnicema, pozicema, ...) strictly at top in 7. pád mn. č.
  const ulicema = findRhymes('ulicema', { syllableWindow: 2, limit: 25 });
  assert.equal(ulicema.queryCase?.caseKey, 'ins_pl');
  assert.ok(ulicema.countsByCategory.sameCase > 50);
  const topU = ulicema.suggestions.slice(0, 12).map((s) => s.word);
  assert.ok(topU.includes('hranicema'), `ulicema top missing hranicema: ${topU.join(', ')}`);
  assert.ok(topU.includes('stanicema'), `ulicema top missing stanicema: ${topU.join(', ')}`);
  assert.ok(topU.includes('silnicema'), `ulicema top missing silnicema: ${topU.join(', ')}`);
  assert.ok(
    ulicema.suggestions.slice(0, 10).every((s) => s.sameCaseMatch && s.caseTag === 'ins_pl'),
    'Top 10 rhymes for ulicema must all be in 7. pád mn. č.'
  );

  // Unseen inflected word nemocnicema still gets same-case -icema rhymes!
  const nem = findRhymes('nemocnicema', { syllableWindow: 2, limit: 10 });
  assert.equal(nem.queryCase?.caseKey, 'ins_pl');
  assert.ok(nem.suggestions.slice(0, 5).some((s) => s.word === 'ulicema'));

  // očima -> ušima (paired body part dual instrumental!)
  const ocima = findRhymes('očima', { syllableWindow: 2, limit: 15 });
  assert.equal(ocima.queryCase?.caseKey, 'ins_pl');
  assert.ok(
    ocima.suggestions.slice(0, 5).some((s) => s.word === 'ušima'),
    `očima top missing ušima: ${ocima.suggestions.slice(0, 8).map((s) => s.word).join(', ')}`
  );

  // hlavama -> slávama / zprávama / zábavama
  const hlavama = findRhymes('hlavama', { syllableWindow: 2, limit: 15 });
  assert.ok(hlavama.suggestions.slice(0, 6).every((s) => s.sameCaseMatch));
  assert.ok(hlavama.suggestions.slice(0, 8).some((s) => s.word === 'zábavama' || s.word === 'zprávama'));

  // prachama -> strachama / krachama / šachama
  const prachama = findRhymes('prachama', { syllableWindow: 2, limit: 40 });
  assert.ok(prachama.suggestions.some((s) => s.word === 'strachama' || s.word === 'šachama' || s.word === 'krachama' || s.word === 'tahama'));

  // ulicích -> hranicích / stanicích / silnicích (6. pád mn. č.)
  const ulicich = findRhymes('ulicích', { syllableWindow: 2, limit: 20 });
  assert.equal(ulicich.queryCase?.caseKey, 'loc_pl');
  assert.ok(ulicich.suggestions.slice(0, 12).every((s) => s.sameCaseMatch));
  assert.ok(ulicich.suggestions.slice(0, 15).some((s) => s.word === 'hranicích'));

  // rokem -> krokem / bokem / blokem (7. pád j. č.)
  const rokem = findRhymes('rokem', { syllableWindow: 2, limit: 15 });
  assert.equal(rokem.queryCase?.caseKey, 'ins_sg');
  assert.ok(rokem.suggestions.slice(0, 5).every((s) => s.sameCaseMatch));
  assert.ok(rokem.suggestions.slice(0, 5).some((s) => s.word === 'krokem'));

  // kroků -> roků / boků / bloků (2. pád mn. č.)
  const kroku = findRhymes('kroků', { syllableWindow: 2, limit: 15 });
  assert.equal(kroku.queryCase?.caseKey, 'gen_pl');
  assert.ok(kroku.suggestions.slice(0, 5).some((s) => s.word === 'roků'));

  // category: 'sameCase' returns strictly same-case matches
  const onlySame = findRhymes('cestou', { category: 'sameCase', syllableWindow: 2, limit: 20 });
  assert.ok(onlySame.suggestions.length > 0);
  assert.ok(onlySame.suggestions.every((s) => s.sameCaseMatch));
  assert.ok(onlySame.suggestions.some((s) => s.word === 'nevěstou' || s.word === 'vestou'));
});

test('All 7 Czech cases (sg & pl) including 5th case vocative work end-to-end with targetCase auto-inflection', () => {
  // Check previously broken cases: lidem, kluka, bratře, bože, kámo, brácho, mámo, ženo, hlavo
  assert.equal(detectCzechCase('lidem').caseKey, 'dat_pl');
  assert.equal(detectCzechCase('kluka').caseKey, 'acc_sg');
  assert.equal(detectCzechCase('bratře').caseKey, 'voc_sg');
  assert.equal(detectCzechCase('bože').caseKey, 'voc_sg');
  assert.equal(detectCzechCase('člověče').caseKey, 'voc_sg');
  assert.equal(detectCzechCase('chlape').caseKey, 'voc_sg');
  assert.equal(detectCzechCase('pane').caseKey, 'voc_sg');
  assert.equal(detectCzechCase('mámo').caseKey, 'voc_sg');
  assert.equal(detectCzechCase('ženo').caseKey, 'voc_sg');
  assert.equal(detectCzechCase('kámo').caseKey, 'voc_sg');
  assert.equal(detectCzechCase('brácho').caseKey, 'voc_sg');

  // Oblique dat_sg "králi" must NOT return 1. mn. "sály" as sameCaseMatch
  const krali = findRhymes('králi', { category: 'sameCase', syllableWindow: 2, limit: 15 });
  assert.ok(krali.suggestions.every((s) => !s.cases || s.cases.some((c) => c === 'dat_sg' || c === 'loc_sg')));

  // Every single case 1..7 (sg & pl) is populated in the full lexicon
  const full = getFullLexicon();
  const all14 = [
    'nom_sg', 'gen_sg', 'dat_sg', 'acc_sg', 'voc_sg', 'loc_sg', 'ins_sg',
    'nom_pl', 'gen_pl', 'dat_pl', 'acc_pl', 'voc_pl', 'loc_pl', 'ins_pl',
  ] as const;
  for (const key of all14) {
    const count = full.filter((e) => e.caseTag === key || e.cases?.includes(key)).length;
    assert.ok(count >= 25, `Expected >= 25 lexicon entries for case ${key}, got ${count}`);
  }

  // Switching targetCase on "hlava" auto-inflects across all 7 cases!
  const expectedHlava = [
    { target: 'nom_sg' as const, form: 'hlava' },
    { target: 'gen_sg' as const, form: 'hlavy' },
    { target: 'dat_sg' as const, form: 'hlavě' },
    { target: 'acc_sg' as const, form: 'hlavu' },
    { target: 'voc_sg' as const, form: 'hlavo' },
    { target: 'loc_sg' as const, form: 'hlavě' },
    { target: 'ins_sg' as const, form: 'hlavou' },
    { target: 'nom_pl' as const, form: 'hlavy' },
    { target: 'gen_pl' as const, form: 'hlav' },
    { target: 'dat_pl' as const, form: 'hlavám' },
    { target: 'acc_pl' as const, form: 'hlavy' },
    { target: 'voc_pl' as const, form: 'hlavy' },
    { target: 'loc_pl' as const, form: 'hlavách' },
    { target: 'ins_pl' as const, form: 'hlavama' },
  ];
  for (const { target, form } of expectedHlava) {
    const res = findRhymes('hlava', { targetCase: target, syllableWindow: 2, limit: 10 });
    assert.equal(res.queryWord, form, `Expected hlava + ${target} → ${form}, got ${res.queryWord}`);
    assert.ok(res.suggestions.length > 0, `Expected rhymes for hlava in ${target} (${form})`);
    // All tab ranks strictly by genuine rhyme quality (score >= 70), preferring same case on ties
    assert.ok(res.suggestions.every((s) => s.score >= 70), `Weak non-rhyme leaked into All for ${target}`);
    // Same case tab stays strictly inside the requested grammatical case
    const strict = findRhymes('hlava', { targetCase: target, category: 'sameCase', syllableWindow: 2, limit: 10 });
    assert.ok(strict.suggestions.length > 0, `Expected same-case rhymes for hlava in ${target}`);
    assert.ok(strict.suggestions.every((s) => s.sameCaseMatch), `Expected strict sameCase for ${target}`);
  }

  // All tab MUST include genuinely rhyming words from OTHER cases too!
  const ulicGenPl = findRhymes('ulice', { targetCase: 'gen_pl', syllableWindow: 2, limit: 30 }).suggestions.map((s) => s.word);
  assert.ok(ulicGenPl.includes('hranic') && ulicGenPl.includes('nic'), `Expected both hranic and nic for ulic: ${ulicGenPl.join(', ')}`);

  const ulicDatPl = findRhymes('ulice', { targetCase: 'dat_pl', syllableWindow: 2, limit: 50 }).suggestions.map((s) => s.word);
  assert.ok(ulicDatPl.includes('hranicím') && (ulicDatPl.includes('vidím') || ulicDatPl.includes('slyším')), `Expected cross-case rhymes for ulicím: ${ulicDatPl.slice(0, 20).join(', ')}`);

  const ocima = findRhymes('očima', { syllableWindow: 2, limit: 15 }).suggestions.map((s) => s.word);
  assert.ok(ocima.includes('ušima') && ocima.includes('zima'), `Expected both ušima (7. mn.) and zima (1. j.) for očima: ${ocima.join(', ')}`);

  const cestou = findRhymes('cestou', { syllableWindow: 2, limit: 15 }).suggestions.map((s) => s.word);
  assert.ok(cestou.includes('nevěstou') && cestou.includes('flow'), `Expected both nevěstou (7. j.) and flow for cestou: ${cestou.join(', ')}`);

  // Switching targetCase on "ulice" across plural oblique cases
  assert.equal(findRhymes('ulice', { targetCase: 'gen_pl' }).queryWord, 'ulic');
  assert.equal(findRhymes('ulice', { targetCase: 'dat_pl' }).queryWord, 'ulicím');
  assert.equal(findRhymes('ulice', { targetCase: 'loc_pl' }).queryWord, 'ulicích');
  assert.equal(findRhymes('ulice', { targetCase: 'ins_pl' }).queryWord, 'ulicema');
  assert.equal(findRhymes('ulice', { targetCase: 'ins_sg' }).queryWord, 'ulicí');

  // 5th case (vocative) rhymes: hlavo -> slávo / zprávo / trávo / zábavo (no weak 60% assonance like zlato!)
  const hlavo = findRhymes('hlava', { targetCase: 'voc_sg', syllableWindow: 2, limit: 60 }).suggestions;
  assert.ok(
    hlavo.some((s) => s.word === 'zprávo' || s.word === 'zábavo' || s.word === 'trávo'),
    `Expected vocative rhymes for hlavo, got ${hlavo.map((s) => s.word).join(', ')}`
  );
  assert.ok(!hlavo.some((s) => s.word === 'zlato'), 'hlavo must not include weak 60% assonance zlato in All');
});

test('Czech grammar distinguishes all 10 parts of speech and never assigns fake cases to non-case words', () => {
  const full = getFullLexicon();
  const byWord = new Map(full.map((e) => [e.normalized, e]));

  // All 10 official Czech parts of speech (+ phrase + slang) are populated in the lexicon
  assert.equal(ALL_POS_LIST.length, 12);
  for (const posItem of ALL_POS_LIST) {
    const count = full.filter((e) => e.pos === posItem.id).length;
    assert.ok(count >= 10, `Expected >= 10 entries for POS "${posItem.id}", got ${count}`);
  }

  // Case support flags match Czech grammar
  assert.equal(posSupportsCase('noun'), true);
  assert.equal(posSupportsCase('adj'), true);
  assert.equal(posSupportsCase('pron'), true);
  assert.equal(posSupportsCase('num'), true);
  assert.equal(posSupportsCase('verb'), false);
  assert.equal(posSupportsCase('adv'), false);
  assert.equal(posSupportsCase('prep'), false);
  assert.equal(posSupportsCase('conj'), false);
  assert.equal(posSupportsCase('part'), false);
  assert.equal(posSupportsCase('interj'), false);
  assert.equal(posSupportsCase('phrase'), false);

  // Non-case words MUST have hasCase === false and queryCase === null
  const noCaseSamples: [string, string][] = [
    ['dělám', 'verb'],
    ['psát', 'verb'],
    ['stál', 'verb'],
    ['jsou', 'verb'],
    ['píšu', 'verb'],
    ['rychle', 'adv'],
    ['tam', 'adv'],
    ['bez', 'prep'],
    ['před', 'prep'],
    ['ale', 'conj'],
    ['protože', 'conj'],
    ['jen', 'part'],
    ['ani', 'part'],
    ['hej', 'interj'],
    ['čau', 'interj'],
    ['flow', 'slang'],
    ['vibe', 'slang'],
    ['půl', 'num'],
    ['dvakrát', 'num'],
  ];
  for (const [word, expectedPos] of noCaseSamples) {
    const res = findRhymes(word, { syllableWindow: 2, limit: 15 });
    assert.equal(res.queryGrammar.pos, expectedPos, `Wrong POS for "${word}"`);
    assert.equal(res.queryGrammar.hasCase, false, `"${word}" (${expectedPos}) must NOT have a grammatical case`);
    assert.equal(res.queryCase, null, `queryCase for "${word}" must be null`);
    assert.equal(res.countsByCategory.sameCase, 0, `sameCase count for non-case "${word}" must be 0`);
  }

  // Multiword phrases themselves have no single grammatical case, while findRhymes analyzes the final word
  assert.equal(analyzeCzechGrammar('velkej plán').pos, 'phrase');
  assert.equal(analyzeCzechGrammar('velkej plán').hasCase, false);
  const phraseEnd = findRhymes('velkej plán', { syllableWindow: 2, limit: 10 });
  assert.equal(phraseEnd.queryGrammar.pos, 'noun');
  assert.equal(phraseEnd.queryCase?.caseKey, 'nom_sg');

  // Attempting to force targetCase on a verb does NOT inflect or assign a case
  const verbForced = findRhymes('dělám', { targetCase: 'ins_pl', syllableWindow: 2 });
  assert.equal(verbForced.queryGrammar.hasCase, false);
  assert.equal(verbForced.queryCase, null);

  // Verb forms are accurately detected
  assert.equal(analyzeCzechGrammar('psát', byWord.get('psát')).verbInfo?.form, 'infinitive');
  assert.equal(analyzeCzechGrammar('dělám', byWord.get('dělám')).verbInfo?.form, 'present');
  assert.equal(analyzeCzechGrammar('dělám', byWord.get('dělám')).verbInfo?.person, 1);
  assert.equal(analyzeCzechGrammar('stál', byWord.get('stál')).verbInfo?.form, 'past');
  assert.equal(analyzeCzechGrammar('jsou', byWord.get('jsou')).verbInfo?.person, 3);
  assert.equal(analyzeCzechGrammar('jsou', byWord.get('jsou')).verbInfo?.number, 'pl');
  assert.equal(analyzeCzechGrammar('pojď').verbInfo?.form, 'imperative');

  // Unseen verbs, prepositions, conjunctions, particles, interjections, indeclinable loanwords
  assert.equal(analyzeCzechGrammar('rapuju').pos, 'verb');
  assert.equal(analyzeCzechGrammar('rapuju').hasCase, false);
  assert.equal(analyzeCzechGrammar('rapovat').pos, 'verb');
  assert.equal(analyzeCzechGrammar('rapovat').hasCase, false);
  assert.equal(analyzeCzechGrammar('taxi').hasCase, false);
  assert.equal(analyzeCzechGrammar('menu').hasCase, false);
  assert.equal(analyzeCzechGrammar('alibi').hasCase, false);

  // Pronouns, adjectives, numerals, pluralia tantum, and vocative slang keep accurate Czech cases
  assert.equal(byWord.get('nám')?.caseTag, 'dat_pl');
  assert.equal(byWord.get('vám')?.caseTag, 'dat_pl');
  assert.equal(byWord.get('nás')?.caseTag, 'gen_pl');
  assert.equal(byWord.get('tebou')?.caseTag, 'ins_sg');
  assert.equal(byWord.get('sebou')?.caseTag, 'ins_sg');
  assert.equal(byWord.get('tím')?.caseTag, 'ins_sg');
  assert.equal(byWord.get('všem')?.caseTag, 'dat_pl');
  assert.equal(byWord.get('všech')?.caseTag, 'gen_pl');
  assert.equal(byWord.get('prachy')?.caseTag, 'nom_pl');
  assert.equal(byWord.get('peníze')?.caseTag, 'nom_pl');
  assert.equal(byWord.get('dveře')?.caseTag, 'nom_pl');
  assert.equal(byWord.get('kámo')?.caseTag, 'voc_sg');
  assert.equal(byWord.get('kámo')?.hasCase, true);

  // Every verb/adv/prep/conj/part/interj/phrase in full lexicon has hasCase === false and no caseTag
  for (const e of full) {
    if (['verb', 'adv', 'prep', 'conj', 'part', 'interj', 'phrase'].includes(e.pos)) {
      assert.equal(e.hasCase, false, `Entry "${e.word}" (${e.pos}) must have hasCase: false`);
      assert.equal(e.caseTag, undefined, `Entry "${e.word}" (${e.pos}) must not have caseTag`);
    }
  }

  // Rhyme engine POS filter narrows strictly to the requested part of speech
  const verbRhymes = findRhymes('dělám', { posFilter: 'verb', syllableWindow: 2, limit: 20 });
  assert.ok(verbRhymes.suggestions.length > 0);
  assert.ok(verbRhymes.suggestions.every((s) => s.pos === 'verb' && s.hasCase === false));

  const nounRhymes = findRhymes('dělám', { posFilter: 'noun', syllableWindow: 1, limit: 20 });
  assert.ok(nounRhymes.suggestions.length > 0);
  assert.ok(nounRhymes.suggestions.every((s) => s.pos === 'noun'));

  // Line analysis exposes endingGrammar
  assert.equal(analyzeLine('Pořád na ulici sám').endingGrammar?.pos, 'pron');
  assert.equal(analyzeLine('Celou noc makám').endingGrammar?.pos, 'verb');
  assert.equal(analyzeLine('Celou noc makám').endingGrammar?.hasCase, false);
});

test('Czech rap slang lexicon includes extensive street vocabulary with verified cases', () => {
  const full = getFullLexicon();
  const byWord = new Map(full.map((e) => [e.normalized, e]));

  // Cannabis / street slang
  const spek = byWord.get('špek');
  assert.ok(spek, 'špek must exist in lexicon');
  assert.equal(spek.syllables, 1);
  assert.equal(spek.isSlang, true);

  const speka = byWord.get('špeka');
  assert.ok(speka, 'špeka must exist in lexicon');
  assert.equal(speka.caseTag, 'acc_sg');
  assert.equal(speka.syllables, 2);

  const spekama = byWord.get('špekama');
  assert.ok(spekama, 'špekama must exist in lexicon');
  assert.equal(spekama.caseTag, 'ins_pl');
  assert.equal(spekama.syllables, 3);

  const brko = byWord.get('brko');
  assert.ok(brko, 'brko must exist in lexicon');
  assert.equal(brko.syllables, 2);

  const fizlove = byWord.get('fízlové');
  assert.ok(fizlove, 'fízlové must exist in lexicon');
  assert.equal(fizlove.caseTag, 'nom_pl');

  const fizlama = byWord.get('fízlama');
  assert.ok(fizlama, 'fízlama must exist in lexicon');
  assert.equal(fizlama.caseTag, 'ins_pl');

  // Rap verbs & conjugations
  const ubalim = byWord.get('ubalím');
  assert.ok(ubalim, 'ubalím must exist in lexicon');
  assert.equal(ubalim.pos, 'verb');
  assert.equal(ubalim.hasCase, false);
  assert.equal(ubalim.syllables, 3);

  const zandam = byWord.get('zandám');
  assert.ok(zandam, 'zandám must exist in lexicon');
  assert.equal(zandam.pos, 'verb');
  assert.equal(zandam.hasCase, false);

  const hulim = byWord.get('hulím');
  assert.ok(hulim, 'hulím must exist in lexicon');
  assert.equal(hulim.pos, 'verb');
  assert.equal(hulim.hasCase, false);
});

test('English rap lexicon with dual phonetics enables cross-language rhymes (špeka ↔ backa)', () => {
  const full = getFullLexicon();
  const byWord = new Map(full.map((e) => [e.normalized, e]));

  const backa = byWord.get('backa');
  assert.ok(backa, 'backa must exist in lexicon');
  assert.equal(backa.origin, 'en');
  assert.equal(backa.phonetic, 'beka');
  assert.equal(backa.caseTag, 'acc_sg');
  assert.equal(backa.syllables, 2);

  // findRhymes('špeka') must return 'backa' with score >= 90%
  const resSpeka = findRhymes('špeka', { syllableWindow: 2, limit: 30 });
  const backaMatch = resSpeka.suggestions.find((s) => s.word === 'backa');
  assert.ok(backaMatch, `backa must be suggested for špeka, got: ${resSpeka.suggestions.slice(0, 10).map((s) => s.word).join(', ')}`);
  assert.ok(backaMatch.score >= 90, `backa score for špeka must be >= 90, got: ${backaMatch.score}`);
  assert.equal(backaMatch.origin, 'en');

  // findRhymes('backa') must return 'špeka' with score >= 90%
  const resBacka = findRhymes('backa', { syllableWindow: 2, limit: 30 });
  const spekaMatch = resBacka.suggestions.find((s) => s.word === 'špeka');
  assert.ok(spekaMatch, `špeka must be suggested for backa, got: ${resBacka.suggestions.slice(0, 10).map((s) => s.word).join(', ')}`);
  assert.ok(spekaMatch.score >= 90, `špeka score for backa must be >= 90, got: ${spekaMatch.score}`);

  // English weed (/víd/) rhymes with klid (/klit/ - near) or hit
  const resWeed = findRhymes('weed', { syllableWindow: 1, limit: 30 });
  const weedMatches = resWeed.suggestions.map((s) => s.word);
  assert.ok(weedMatches.includes('hit') || weedMatches.includes('beat') || weedMatches.includes('street'));
});

test('Context tagger accurately analyzes "Ubalim si špeka, ubalim to na backa"', () => {
  const line1 = 'Ubalim si špeka';
  const a1 = analyzeLine(line1);
  assert.equal(a1.endingWord, 'špeka');
  assert.equal(a1.endingGrammar?.pos, 'noun');
  assert.equal(a1.endingGrammar?.caseInfo?.caseKey, 'acc_sg');
  assert.equal(a1.endingGrammar?.hasCase, true);

  const line2 = 'ubalim to na backa';
  const a2 = analyzeLine(line2);
  assert.equal(a2.endingWord, 'backa');
  assert.equal(a2.endingGrammar?.pos, 'noun');
  assert.equal(a2.endingGrammar?.caseInfo?.caseKey, 'acc_sg');
  assert.equal(a2.endingGrammar?.origin, 'en');

  // Rhyming ending words across both lines
  const res = findRhymes(a2.endingWord, {
    lineContext: line2,
    syllableWindow: 2,
    targetCase: 'acc_sg',
  });
  assert.ok(res.suggestions.some((s) => s.word === 'špeka'));
});

test('Manual POS override and origin filtering work in findRhymes and searchLexicon', () => {
  // Manual override: force 'let' to be treated as a verb
  const forcedVerb = findRhymes('let', { manualPosOverride: 'verb' });
  assert.equal(forcedVerb.queryGrammar.pos, 'verb');
  assert.equal(forcedVerb.queryGrammar.hasCase, false);

  // Manual override: force 'let' to be treated as a noun
  const forcedNoun = findRhymes('let', { manualPosOverride: 'noun' });
  assert.equal(forcedNoun.queryGrammar.pos, 'noun');
  assert.equal(forcedNoun.queryGrammar.hasCase, true);

  // Origin filter in findRhymes
  const enOnly = findRhymes('špeka', { originFilter: 'en', limit: 20 });
  assert.ok(enOnly.suggestions.length > 0);
  assert.ok(enOnly.suggestions.every((s) => s.origin === 'en'));

  const csOnly = findRhymes('špeka', { originFilter: 'cs', limit: 20 });
  assert.ok(csOnly.suggestions.length > 0);
  assert.ok(csOnly.suggestions.every((s) => s.origin === 'cs'));

  // Origin filter in searchLexicon
  const dictEn = searchLexicon({ originFilter: 'en', limit: 50 });
  assert.ok(dictEn.length > 0);
  assert.ok(dictEn.every((e) => e.origin === 'en'));

  const dictSlang = searchLexicon({ originFilter: 'slang', limit: 50 });
  assert.ok(dictSlang.length > 0);
  assert.ok(dictSlang.every((e) => e.origin === 'slang' || e.isSlang));
});

test('English rap G2P engine accurately detects English and transcribes into Czech rap phonetics', () => {
  // Detection
  assert.equal(detectWordLanguage('night'), 'en');
  assert.equal(detectWordLanguage('smoke'), 'en');
  assert.equal(detectWordLanguage('bitch'), 'en');
  assert.equal(detectWordLanguage('drank'), 'en');
  assert.equal(detectWordLanguage('shine'), 'en');
  assert.equal(detectWordLanguage('plug'), 'en');
  assert.equal(detectWordLanguage('check'), 'en');
  assert.equal(detectWordLanguage('backa'), 'en');
  assert.equal(detectWordLanguage('ulice'), 'cs');
  assert.equal(detectWordLanguage('město'), 'cs');
  assert.equal(detectWordLanguage('kretén'), 'cs');

  // G2P Transcription
  assert.equal(transcribeEnglishWord('night'), 'najt');
  assert.equal(transcribeEnglishWord('smoke'), 'smouk');
  assert.equal(transcribeEnglishWord('bitch'), 'bič');
  assert.equal(transcribeEnglishWord('drank'), 'drenk');
  assert.equal(transcribeEnglishWord('shine'), 'šajn');
  assert.equal(transcribeEnglishWord('plug'), 'plak');
  assert.equal(transcribeEnglishWord('check'), 'ček');
  assert.equal(transcribeEnglishWord('game'), 'gejm');
  assert.equal(transcribeEnglishWord('queen'), 'kvín');
  assert.equal(transcribeEnglishWord('backa'), 'beka');
});

test('Majka morphological analyzer accurately provides lemmas, positional tags, and case detection', () => {
  // Nouns across cases
  const ulicema = analyzeWithMajka('ulicema');
  assert.equal(ulicema.lemma, 'ulice');
  assert.equal(ulicema.tag, 'k1gFnPc7');
  assert.equal(ulicema.pos, 'noun');
  assert.equal(ulicema.hasCase, true);
  assert.equal(ulicema.caseInfo?.caseNumber, 7);
  assert.equal(ulicema.isColloquial, true);

  const hlavou = analyzeWithMajka('hlavou');
  assert.equal(hlavou.lemma, 'hlava');
  assert.equal(hlavou.tag, 'k1gFnSc7');
  assert.equal(hlavou.caseInfo?.caseNumber, 7);
  assert.equal(hlavou.caseInfo?.number, 'sg');

  // Tag parser
  const parsed = parseMajkaTag('k1gFnPc7');
  assert.equal(parsed.pos, 'noun');
  assert.equal(parsed.caseNumber, 7);
  assert.equal(parsed.number, 'pl');
  assert.equal(parsed.caseKey, 'ins_pl');

  // Verbs (k5) - no case
  const delam = analyzeWithMajka('dělám');
  assert.equal(delam.lemma, 'dělat');
  assert.equal(delam.tag, 'k5eAaImIp1nS');
  assert.equal(delam.pos, 'verb');
  assert.equal(delam.hasCase, false);
  assert.equal(delam.caseInfo, null);

  // Adverbs (k6) - no case
  const rychle = analyzeWithMajka('rychle');
  assert.equal(rychle.lemma, 'rychle');
  assert.equal(rychle.tag, 'k6');
  assert.equal(rychle.pos, 'adv');
  assert.equal(rychle.hasCase, false);

  // Prepositions (k7) - no case
  const bez = analyzeWithMajka('bez');
  assert.equal(bez.lemma, 'bez');
  assert.equal(bez.tag, 'k7c2');
  assert.equal(bez.pos, 'prep');
  assert.equal(bez.hasCase, false);
});

test('findRhymes handles typed English words with authentic rap phonetics and supports manual phonetic override', () => {
  // English query "night" -> transcribed to /najt/, detectedLanguage: 'en'
  const nightRes = findRhymes('night', { syllableWindow: 1, limit: 30 });
  assert.equal(nightRes.detectedLanguage, 'en');
  assert.equal(nightRes.queryPhonetics.phonetic, 'najt');
  const nightWords = nightRes.suggestions.map((s) => s.word);
  assert.ok(
    nightWords.includes('fight') || nightWords.includes('light') || nightWords.includes('bajt') || nightWords.includes('tajt'),
    `night must rhyme with fight/light/bajt/tajt, got: ${nightWords.slice(0, 10).join(', ')}`
  );

  // English query "smoke" -> transcribed to /smouk/
  const smokeRes = findRhymes('smoke', { syllableWindow: 1, limit: 30 });
  assert.equal(smokeRes.detectedLanguage, 'en');
  assert.equal(smokeRes.queryPhonetics.phonetic, 'smouk');
  const smokeWords = smokeRes.suggestions.map((s) => s.word);
  assert.ok(
    smokeWords.includes('broke') || smokeWords.includes('joke') || smokeWords.includes('brouk') || smokeWords.includes('klouk'),
    `smoke must rhyme with broke/joke/brouk, got: ${smokeWords.slice(0, 10).join(', ')}`
  );

  // Manual phonetic override
  const overrideRes = findRhymes('night', { phoneticOverride: 'bič', syllableWindow: 1, limit: 20 });
  assert.equal(overrideRes.isCustomPhonetic, true);
  assert.equal(overrideRes.queryPhonetics.phonetic, 'bič');
  const overrideWords = overrideRes.suggestions.map((s) => s.word);
  assert.ok(
    overrideWords.includes('bitch') || overrideWords.includes('klíč') || overrideWords.includes('míč') || overrideWords.includes('bič'),
    `Overridden night (/bič/) must rhyme with bitch/klíč/míč, got: ${overrideWords.slice(0, 10).join(', ')}`
  );

  // Majka morphology is exposed in queryGrammar
  const ulicemaRes = findRhymes('ulicema');
  assert.equal(ulicemaRes.queryGrammar.majkaLemma, 'ulice');
  assert.equal(ulicemaRes.queryGrammar.majkaTag, 'k1gFnPc7');
});



