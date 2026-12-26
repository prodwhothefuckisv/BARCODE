import { FormEvent, useMemo, useState } from 'react';
import { Check, Copy, CornerDownLeft, Pencil, Plus, RotateCcw, Search, X } from 'lucide-react';
import {
  CzechCaseKey,
  LexicalEntry,
  LineAnalysis,
  PartOfSpeech,
  RhymeCategory,
  RhymeGroup,
  SectionRhymeScheme,
  TriggerMode,
} from '../types/barcode';
import { findRhymes, searchLexicon } from '../rhyme/rhymeEngine';
import { formatPhoneticDisplay } from '../rhyme/czechPhonetics';
import { ALL_POS_LIST, getPosShortLabel, posSupportsCase } from '../rhyme/czechGrammar';

type PanelTab = 'rhymes' | 'analysis' | 'dictionary';

const CASE_NUMBERS: { num: 1 | 2 | 3 | 4 | 5 | 6 | 7; question: string }[] = [
  { num: 1, question: 'kdo, co' },
  { num: 2, question: 'koho, čeho' },
  { num: 3, question: 'komu, čemu' },
  { num: 4, question: 'koho, co' },
  { num: 5, question: 'oslovení' },
  { num: 6, question: 'o kom, o čem' },
  { num: 7, question: 'kým, čím' },
];

const CASE_KEY_BY_NUM: Record<1 | 2 | 3 | 4 | 5 | 6 | 7, { sg: CzechCaseKey; pl: CzechCaseKey }> = {
  1: { sg: 'nom_sg', pl: 'nom_pl' },
  2: { sg: 'gen_sg', pl: 'gen_pl' },
  3: { sg: 'dat_sg', pl: 'dat_pl' },
  4: { sg: 'acc_sg', pl: 'acc_pl' },
  5: { sg: 'voc_sg', pl: 'voc_pl' },
  6: { sg: 'loc_sg', pl: 'loc_pl' },
  7: { sg: 'ins_sg', pl: 'ins_pl' },
};

const CATEGORY_TABS: { id: RhymeCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'sameCase', label: 'Same case' },
  { id: 'exact', label: 'Exact' },
  { id: 'near', label: 'Near' },
  { id: 'multisyllabic', label: 'Multi' },
  { id: 'phrase', label: 'Phrases' },
  { id: 'internal', label: 'Internal' },
  { id: 'slang', label: 'Slang' },
];

interface RhymePanelProps {
  activeLineText: string;
  activeLineAnalysis: LineAnalysis;
  activeSectionName: string;
  activeSectionScheme: SectionRhymeScheme | null;
  sectionRhymeGroups: RhymeGroup[];
  highlightWordsByGroupId: Record<number, string[]>;
  syllableWindow: 1 | 2 | 3 | 4;
  triggerMode: TriggerMode;
  customLexicon: LexicalEntry[];
  onSyllableWindowChange: (w: 1 | 2 | 3 | 4) => void;
  onInsertWord: (word: string) => void;
  onCopyWord: (word: string) => void;
  onAddCustomWord: (word: string, pos: PartOfSpeech) => void;
  manualQueryTrigger: string | null;
  onClearManualQueryTrigger: () => void;
}

export function RhymePanel({
  activeLineText,
  activeLineAnalysis,
  activeSectionName,
  activeSectionScheme,
  sectionRhymeGroups,
  highlightWordsByGroupId,
  syllableWindow,
  customLexicon,
  onSyllableWindowChange,
  onInsertWord,
  onCopyWord,
  onAddCustomWord,
}: RhymePanelProps) {
  const [tab, setTab] = useState<PanelTab>('rhymes');
  const [manualQuery, setManualQuery] = useState('');
  const [category, setCategory] = useState<RhymeCategory | 'all'>('all');
  const [rhymePos, setRhymePos] = useState<PartOfSpeech | 'all'>('all');
  const [manualPosOverride, setManualPosOverride] = useState<PartOfSpeech | 'auto'>('auto');
  const [originFilter, setOriginFilter] = useState<'all' | 'cs' | 'en' | 'slang'>('all');
  const [selectedCaseNum, setSelectedCaseNum] = useState<'auto' | 1 | 2 | 3 | 4 | 5 | 6 | 7>('auto');
  const [selectedNumber, setSelectedNumber] = useState<'sg' | 'pl'>('sg');

  // Dictionary search state
  const [dictQuery, setDictQuery] = useState('');
  const [dictSyllables, setDictSyllables] = useState<number | 'any'>('any');
  const [dictPos, setDictPos] = useState<PartOfSpeech | 'all'>('all');
  const [dictOriginFilter, setDictOriginFilter] = useState<'all' | 'cs' | 'en' | 'slang'>('all');
  const [dictCase, setDictCase] = useState<CzechCaseKey | 'any'>('any');
  const [dictOnlySlang, setDictOnlySlang] = useState(false);
  const [newWordDraft, setNewWordDraft] = useState('');
  const [queryLanguage, setQueryLanguage] = useState<'auto' | 'cs' | 'en'>('auto');
  const [phoneticOverride, setPhoneticOverride] = useState('');
  const [isEditingPhonetic, setIsEditingPhonetic] = useState(false);
  const [phoneticDraft, setPhoneticDraft] = useState('');

  // Effective query: manual input overrides active line ending when non-empty
  const effectiveQuery = manualQuery.trim() || activeLineAnalysis.endingPhrase || activeLineAnalysis.endingWord;
  const isManual = manualQuery.trim().length > 0;
  const targetCase: CzechCaseKey | 'auto' =
    selectedCaseNum === 'auto' ? 'auto' : CASE_KEY_BY_NUM[selectedCaseNum][selectedNumber];

  const rhymeResults = useMemo(() => {
    if (!effectiveQuery) return null;
    const res = findRhymes(effectiveQuery, {
      syllableWindow,
      category,
      posFilter: rhymePos,
      targetCase,
      lineContext: isManual ? undefined : activeLineText,
      manualPosOverride,
      originFilter,
      queryLanguage,
      phoneticOverride: phoneticOverride.trim() || undefined,
      customEntries: customLexicon,
      limit: 60,
    });
    // If user was on "Same case" and moved to a word with no grammatical case (verb/adv/prep/etc.),
    // show All genuine rhymes instead of an empty misleading list.
    if (category === 'sameCase' && !res.queryGrammar.hasCase) {
      return findRhymes(effectiveQuery, {
        syllableWindow,
        category: 'all',
        posFilter: rhymePos,
        targetCase: 'auto',
        lineContext: isManual ? undefined : activeLineText,
        manualPosOverride,
        originFilter,
        queryLanguage,
        phoneticOverride: phoneticOverride.trim() || undefined,
        customEntries: customLexicon,
        limit: 60,
      });
    }
    return res;
  }, [
    effectiveQuery,
    syllableWindow,
    category,
    rhymePos,
    targetCase,
    isManual,
    activeLineText,
    manualPosOverride,
    originFilter,
    queryLanguage,
    phoneticOverride,
    customLexicon,
  ]);

  const queryHasCase = Boolean(rhymeResults?.queryGrammar.hasCase);
  const activeCategory: RhymeCategory | 'all' =
    category === 'sameCase' && !queryHasCase ? 'all' : category;
  const visibleCategoryTabs = queryHasCase
    ? CATEGORY_TABS
    : CATEGORY_TABS.filter((c) => c.id !== 'sameCase');

  const dictPosSupportsCase = dictPos === 'all' || dictPos === 'slang' || posSupportsCase(dictPos);

  const dictResults = useMemo(() => {
    if (tab !== 'dictionary') return [];
    return searchLexicon({
      query: dictQuery,
      syllables: dictSyllables,
      pos: dictPos,
      caseFilter: dictPosSupportsCase ? dictCase : 'any',
      onlySlang: dictOnlySlang,
      originFilter: dictOriginFilter,
      customEntries: customLexicon,
      limit: 80,
    });
  }, [
    tab,
    dictQuery,
    dictSyllables,
    dictPos,
    dictCase,
    dictPosSupportsCase,
    dictOnlySlang,
    dictOriginFilter,
    customLexicon,
  ]);

  const handleQuickAddWord = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newWordDraft.trim();
    if (!cleaned) return;
    onAddCustomWord(cleaned, 'slang');
    setNewWordDraft('');
  };

  return (
    <aside
      aria-label="Czech Rhyme Engine and writing assistance"
      className="flex h-full min-h-0 flex-col border-l border-[#262632] bg-[#14141A]"
    >
      {/* Top tab switcher */}
      <div
        role="tablist"
        aria-label="Writing assistance tools"
        className="flex shrink-0 items-center border-b border-[#262632] px-3"
      >
        {(
          [
            { id: 'rhymes', label: 'Rhymes' },
            { id: 'analysis', label: 'Analysis' },
            { id: 'dictionary', label: 'Dictionary' },
          ] as { id: PanelTab; label: string }[]
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`relative whitespace-nowrap px-3 py-3 text-[13px] font-medium transition-colors ${
                active ? 'text-[#F4F4F6]' : 'text-[#9A9AA8] hover:text-[#F4F4F6]'
              }`}
            >
              {t.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-[2px] bg-[#9875FF]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* === TAB 1: LIVE CZECH RHYME ENGINE === */}
      {tab === 'rhymes' && (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Search input & syllable window */}
          <div className="shrink-0 space-y-2.5 border-b border-[#262632] p-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6E7D]"
                aria-hidden="true"
              />
              <label htmlFor="manual-rhyme-search" className="sr-only">
                Search Czech rhymes manually
              </label>
              <input
                id="manual-rhyme-search"
                type="text"
                value={manualQuery}
                onChange={(e) => setManualQuery(e.target.value)}
                placeholder="Search any Czech word..."
                className="w-full rounded-md border border-[#2A2A38] bg-[#101014] py-1.5 pr-8 pl-8 text-[13px] text-[#F4F4F6] placeholder-[#6E6E7D] focus:border-[#9875FF] focus:outline-none"
              />
              {manualQuery && (
                <button
                  type="button"
                  onClick={() => setManualQuery('')}
                  aria-label="Clear manual search and sync with editor"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[#9A9AA8] hover:text-[#F4F4F6]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Active source & syllable comparison window */}
            <div className="space-y-1.5 text-[12px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-1">
                  <span className="text-[#6E6E7D]">{isManual ? 'Query: ' : 'Line end: '}</span>
                  {rhymeResults?.inflectedFromBase && rhymeResults.baseQueryWord && (
                    <span className="text-[#9A9AA8]">{rhymeResults.baseQueryWord} → </span>
                  )}
                  <span className="font-semibold text-[#F4F4F6]">
                    {rhymeResults?.queryWord || '—'}
                  </span>

                  {/* Language switch */}
                  <div className="inline-flex items-center gap-0.5 rounded bg-[#101014] p-0.5" role="group" aria-label="Jazyk dotazu">
                    {(['auto', 'cs', 'en'] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setQueryLanguage(lang)}
                        title={`Režim výslovnosti: ${lang === 'auto' ? 'Auto detekce' : lang === 'cs' ? 'Čeština' : 'English rap'}`}
                        className={`rounded px-1.5 py-0.2 text-[10px] font-medium transition-colors ${
                          queryLanguage === lang
                            ? 'bg-[#262638] text-[#F4F4F6]'
                            : 'text-[#7E7E90] hover:text-[#F4F4F6]'
                        }`}
                      >
                        {lang === 'auto'
                          ? rhymeResults?.detectedLanguage
                            ? `Auto (${rhymeResults.detectedLanguage.toUpperCase()})`
                            : 'Auto'
                          : lang.toUpperCase()}
                      </button>
                    ))}
                  </div>

                  {/* Interactive Phonetic Override Editor */}
                  {rhymeResults?.queryWord && (
                    isEditingPhonetic ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setPhoneticOverride(phoneticDraft.trim());
                          setIsEditingPhonetic(false);
                        }}
                        className="inline-flex items-center gap-1"
                      >
                        <label htmlFor="phonetic-override-input" className="sr-only">
                          Vlastní fonetický přepis
                        </label>
                        <input
                          id="phonetic-override-input"
                          type="text"
                          value={phoneticDraft}
                          onChange={(e) => setPhoneticDraft(e.target.value)}
                          placeholder="např. najt, smouk..."
                          className="font-mono rounded border border-[#9875FF] bg-[#101014] px-1.5 py-0.5 text-[11px] text-[#F4F4F6] focus:outline-none w-24"
                          autoFocus
                        />
                        <button
                          type="submit"
                          title="Uložit vlastní výslovnost"
                          className="rounded bg-[#9875FF] p-0.5 text-[#101014] hover:bg-[#8660F0]"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingPhonetic(false)}
                          title="Zrušit úpravy"
                          className="rounded bg-[#20202B] p-0.5 text-[#9A9AA8] hover:text-[#F4F4F6]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </form>
                    ) : (
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPhoneticDraft(rhymeResults.queryPhonetics.phonetic);
                            setIsEditingPhonetic(true);
                          }}
                          title="Klikněte pro úpravu fonetické výslovnosti pro rýmy"
                          className={`font-mono-tabular inline-flex items-center gap-1 rounded border px-1.5 py-0.2 text-[11px] transition-colors ${
                            phoneticOverride
                              ? 'border-[#9875FF]/60 bg-[#9875FF]/20 text-[#C4B0FF]'
                              : 'border-[#2A2A38] bg-[#101014] text-[#9A9AA8] hover:border-[#9875FF]/40 hover:text-[#F4F4F6]'
                          }`}
                        >
                          <span>
                            {formatPhoneticDisplay(
                              rhymeResults.queryWord === rhymeResults.queryPhonetics.normalized
                                ? rhymeResults.queryPhonetics.phonetic
                                : rhymeResults.queryPhonetics.phonetic.split(' ').slice(-1)[0] ||
                                    rhymeResults.queryPhonetics.phonetic
                            )}
                          </span>
                          <Pencil className="h-2.5 w-2.5 opacity-60" aria-hidden="true" />
                        </button>
                        {phoneticOverride && (
                          <button
                            type="button"
                            onClick={() => setPhoneticOverride('')}
                            title="Obnovit automatickou výslovnost"
                            className="rounded p-0.5 text-[#7E7E90] hover:text-[#F4F4F6]"
                          >
                            <RotateCcw className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </div>
                    )
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-0.5 rounded bg-[#101014] p-0.5">
                  {([1, 2, 3, 4] as const).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onSyllableWindowChange(w)}
                      title={`Compare last ${w} syllable${w > 1 ? 's' : ''}`}
                      className={`font-mono-tabular rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                        syllableWindow === w
                          ? 'bg-[#9875FF] text-[#101014]'
                          : 'text-[#9A9AA8] hover:text-[#F4F4F6]'
                      }`}
                    >
                      {w}s
                    </button>
                  ))}
                </div>
              </div>

              {rhymeResults?.queryWord && rhymeResults.queryGrammar && (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px]">
                    <div className="flex items-center gap-1">
                      <label htmlFor="manual-pos-override" className="sr-only">
                        Slovní druh (Auto / Ruční přepnutí)
                      </label>
                      <select
                        id="manual-pos-override"
                        value={manualPosOverride}
                        onChange={(e) => setManualPosOverride(e.target.value as PartOfSpeech | 'auto')}
                        title="Slovní druh dotazu: Auto (kontext řádku) nebo ruční přepnutí"
                        className={`rounded border px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                          manualPosOverride !== 'auto'
                            ? 'border-[#9875FF]/60 bg-[#9875FF]/15 text-[#C4B0FF]'
                            : 'border-[#2A2A38] bg-[#101014] text-[#D2D2DC]'
                        } focus:border-[#9875FF] focus:outline-none`}
                      >
                        <option value="auto">
                          Auto ({rhymeResults.queryGrammar.posShortLabel})
                        </option>
                        {ALL_POS_LIST.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                      {rhymeResults.queryGrammar.origin === 'en' && (
                        <span className="rounded border border-[#9875FF]/40 bg-[#9875FF]/20 px-1 py-0.2 text-[9px] font-semibold text-[#C4B0FF]">
                          EN
                        </span>
                      )}
                      {(rhymeResults.queryGrammar.origin === 'slang' || rhymeResults.queryGrammar.pos === 'slang') && (
                        <span className="rounded border border-[#5B8DEF]/30 bg-[#5B8DEF]/15 px-1 py-0.2 text-[9px] font-medium text-[#7AA7FF]">
                          slang
                        </span>
                      )}
                    </div>
                    <span aria-hidden="true" className="text-[#4F4F62]">·</span>
                    {rhymeResults.queryGrammar.hasCase && rhymeResults.queryCase ? (
                      <>
                        <span
                          className={
                            rhymeResults.queryCase.caseNumber !== 1 || selectedCaseNum !== 'auto'
                              ? 'font-medium text-[#C4B0FF]'
                              : 'text-[#9A9AA8]'
                          }
                        >
                          {rhymeResults.queryCase.label} ({rhymeResults.queryCase.question})
                        </span>
                        {rhymeResults.queryCase.isColloquial && (
                          <span className="text-[#6E6E7D]">· hovor.</span>
                        )}
                      </>
                    ) : rhymeResults.queryGrammar.pos === 'verb' && rhymeResults.queryGrammar.verbInfo ? (
                      <span className="text-[#5B8DEF]">
                        {rhymeResults.queryGrammar.verbInfo.label} · bez pádu
                      </span>
                    ) : (
                      <span className="text-[#6E6E7D]">
                        {rhymeResults.queryGrammar.flexionType === 'indeclinable' &&
                        rhymeResults.queryGrammar.pos !== 'phrase'
                          ? rhymeResults.queryGrammar.pos === 'noun' || rhymeResults.queryGrammar.pos === 'num'
                            ? 'nesklonné · bez pádu'
                            : 'neohebné · bez pádu'
                          : 'bez pádu'}
                      </span>
                    )}

                    {/* Majka morphology annotation */}
                    {rhymeResults.queryGrammar.majkaLemma && (
                      <>
                        <span aria-hidden="true" className="text-[#4F4F62]">·</span>
                        <span
                          className="text-[#8E8EA0]"
                          title={`Morfologie Majka FI MUNI (značka: ${rhymeResults.queryGrammar.majkaTag || 'k1'})`}
                        >
                          Majka: <span className="text-[#D2D2DC]">{rhymeResults.queryGrammar.majkaLemma}</span>
                          {rhymeResults.queryGrammar.majkaTag && (
                            <span className="font-mono ml-1 text-[9px] text-[#6E6E7D]">
                              [{rhymeResults.queryGrammar.majkaTag}]
                            </span>
                          )}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Czech grammatical case switcher: ONLY shown for words that actually have grammatical cases */}
                  {rhymeResults.queryGrammar.hasCase && (
                    <div className="flex flex-wrap items-center gap-1 pt-0.5" role="group" aria-label="Czech grammatical case">
                      <button
                        type="button"
                        onClick={() => setSelectedCaseNum('auto')}
                        title="Detect case automatically from query word"
                        className={`rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                          selectedCaseNum === 'auto'
                            ? 'bg-[#262638] text-[#F4F4F6]'
                            : 'text-[#7E7E90] hover:bg-[#1D1D26] hover:text-[#F4F4F6]'
                        }`}
                      >
                        Auto
                      </button>
                      {CASE_NUMBERS.map(({ num, question }) => {
                        const active = selectedCaseNum === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setSelectedCaseNum(num)}
                            title={`${num}. pád (${question})`}
                            className={`font-mono-tabular rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                              active
                                ? 'bg-[#9875FF] text-[#101014]'
                                : 'text-[#9A9AA8] hover:bg-[#1D1D26] hover:text-[#F4F4F6]'
                            }`}
                          >
                            {num}.
                          </button>
                        );
                      })}
                      {selectedCaseNum !== 'auto' && (
                        <div className="ml-auto flex items-center gap-0.5 rounded bg-[#101014] p-0.5">
                          {(['sg', 'pl'] as const).map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setSelectedNumber(n)}
                              title={n === 'sg' ? 'Jednotné číslo' : 'Množné číslo'}
                              className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                                selectedNumber === n
                                  ? 'bg-[#262638] text-[#F4F4F6]'
                                  : 'text-[#7E7E90] hover:text-[#F4F4F6]'
                              }`}
                            >
                              {n === 'sg' ? 'j. č.' : 'mn. č.'}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Language / Origin filter */}
            <div className="flex items-center justify-between gap-1 border-t border-[#20202B] pt-1.5">
              <span className="text-[10px] font-medium text-[#6E6E7D]">Původ:</span>
              <div className="flex items-center gap-0.5 rounded bg-[#101014] p-0.5">
                {([
                  { id: 'all', label: 'Vše' },
                  { id: 'cs', label: 'Česky' },
                  { id: 'slang', label: 'Slang' },
                  { id: 'en', label: 'English' },
                ] as const).map((orig) => (
                  <button
                    key={orig.id}
                    type="button"
                    onClick={() => setOriginFilter(orig.id)}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                      originFilter === orig.id
                        ? 'bg-[#262638] text-[#F4F4F6]'
                        : 'text-[#8A8A9C] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {orig.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Category filters + Czech part-of-speech filter */}
            <div className="flex flex-wrap items-center gap-1">
              {visibleCategoryTabs.map((cat) => {
                const count = rhymeResults?.countsByCategory[cat.id] ?? 0;
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`shrink-0 whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-[#262638] text-[#F4F4F6]'
                        : 'text-[#9A9AA8] hover:bg-[#1D1D26] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {cat.label}
                    {rhymeResults && count > 0 && (
                      <span className="font-mono-tabular ml-1 text-[#6E6E7D]">{count}</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div>
              <label htmlFor="rhyme-pos-filter" className="sr-only">
                Filter rhymes by Czech part of speech
              </label>
              <select
                id="rhyme-pos-filter"
                value={rhymePos}
                onChange={(e) => setRhymePos(e.target.value as PartOfSpeech | 'all')}
                className="w-full rounded border border-[#2A2A38] bg-[#101014] px-2 py-1 text-[11px] text-[#D2D2DC] focus:border-[#9875FF] focus:outline-none"
              >
                <option value="all">Všechny slovní druhy</option>
                {ALL_POS_LIST.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Results list */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {!effectiveQuery ? (
              <div className="px-4 py-10 text-center text-[13px] text-[#9A9AA8]">
                Start writing a line in the editor or enter a Czech word above to get
                phonetic rhyme suggestions.
              </div>
            ) : !rhymeResults || rhymeResults.suggestions.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-[13px] text-[#D2D2DC]">
                  No {category === 'sameCase' ? 'same-case ' : category !== 'all' ? `${category} ` : ''}matches found for &ldquo;
                  {rhymeResults?.queryWord || effectiveQuery}&rdquo;.
                </p>
                <p className="mt-1.5 text-[12px] text-[#9A9AA8]">
                  Try lowering the syllable window (1s) or switching to All / Near rhymes.
                </p>
                {category !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setCategory('all')}
                    className="mt-3 text-[12px] font-medium text-[#9875FF] hover:underline"
                  >
                    Show all categories
                  </button>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-[#20202B]" aria-label="Rhyme suggestions">
                {rhymeResults.suggestions.map((item) => (
                  <li
                    key={`${item.category}-${item.word}`}
                    className="group flex items-center justify-between gap-2 px-3 py-2 transition-colors hover:bg-[#1D1D26]"
                  >
                    <button
                      type="button"
                      onClick={() => onInsertWord(item.word)}
                      className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-[#9875FF]"
                      title={`Insert "${item.word}" into active line`}
                    >
                      <div className="flex items-baseline gap-2">
                        <span className="truncate text-[14px] font-medium text-[#F4F4F6] group-hover:text-white">
                          {item.word}
                        </span>
                        {item.origin === 'en' && (
                          <span className="shrink-0 rounded border border-[#9875FF]/40 bg-[#9875FF]/20 px-1 py-0.2 text-[9px] font-semibold text-[#C4B0FF]">
                            EN
                          </span>
                        )}
                        {(item.origin === 'slang' || item.isSlang) && item.origin !== 'en' && (
                          <span className="shrink-0 rounded border border-[#5B8DEF]/30 bg-[#5B8DEF]/15 px-1 py-0.2 text-[9px] font-medium text-[#7AA7FF]">
                            slang
                          </span>
                        )}
                        {item.isCustom && (
                          <span className="shrink-0 text-[10px] text-[#5B8DEF]">custom</span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] tracking-[0.01em] text-[#9A9AA8]">
                        <span>{item.matchLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{item.syllables} syl</span>
                        <span aria-hidden="true">·</span>
                        <span className={item.samePosMatch ? 'text-[#B4B4C4]' : 'text-[#7E7E90]'}>
                          {item.posShortLabel ?? getPosShortLabel(item.pos)}
                        </span>
                        {item.pos === 'verb' && item.verbShortLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#5B8DEF]">{item.verbShortLabel}</span>
                          </>
                        )}
                        {item.hasCase !== false && item.caseTag && item.caseTag !== 'nom_sg' && item.caseLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                item.sameCaseMatch ? 'text-[#C4B0FF]' : 'text-[#7E7E90]'
                              }
                            >
                              {item.caseLabel}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-mono-tabular ${
                            item.score >= 86
                              ? 'text-[#C4B0FF]'
                              : item.score >= 70
                                ? 'text-[#5B8DEF]'
                                : 'text-[#9A9AA8]'
                          }`}
                        >
                          {item.score}%
                        </span>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => onCopyWord(item.word)}
                        aria-label={`Copy ${item.word}`}
                        title="Copy"
                        className="rounded p-1.5 text-[#9A9AA8] hover:bg-[#2A2A38] hover:text-[#F4F4F6]"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onInsertWord(item.word)}
                        aria-label={`Insert ${item.word}`}
                        title="Insert"
                        className="rounded p-1.5 text-[#9875FF] hover:bg-[#9875FF]/15"
                      >
                        <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* === TAB 2: LINE ANALYSIS & RHYME SCHEME === */}
      {tab === 'analysis' && (
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 text-[13px]">
          <div>
            <h3 className="text-[12px] font-semibold text-[#9A9AA8]">Active Line</h3>
            <div className="mt-3 grid grid-cols-2 gap-3 border-b border-[#262632] pb-4">
              <div>
                <div className="text-[11px] text-[#6E6E7D]">Syllables</div>
                <div className="font-mono-tabular mt-0.5 text-[20px] font-semibold text-[#F4F4F6]">
                  {activeLineAnalysis.syllableCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#6E6E7D]">Words</div>
                <div className="font-mono-tabular mt-0.5 text-[20px] font-semibold text-[#F4F4F6]">
                  {activeLineAnalysis.wordCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#6E6E7D]">Ending word</div>
                <div className="mt-0.5 truncate font-medium text-[#F4F4F6]">
                  {activeLineAnalysis.endingWord || '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#6E6E7D]">Phonetic ending</div>
                <div className="font-mono-tabular mt-0.5 truncate text-[#C4B0FF]">
                  {activeLineAnalysis.phoneticWord
                    ? formatPhoneticDisplay(activeLineAnalysis.phoneticWord)
                    : '—'}
                </div>
              </div>
              {activeLineAnalysis.endingGrammar && (
                <div className="col-span-2">
                  <div className="text-[11px] text-[#6E6E7D]">Czech grammar</div>
                  <div className="mt-0.5 text-[12px] text-[#D2D2DC]">
                    {activeLineAnalysis.endingGrammar.summary}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Internal rhymes inside current line */}
          <div>
            <h3 className="text-[12px] font-semibold text-[#9A9AA8]">
              Internal Rhymes in Line
            </h3>
            {activeLineAnalysis.internalRhymes.length === 0 ? (
              <p className="mt-2 text-[12px] text-[#6E6E7D]">
                No strong internal rhyme pairs detected on this line yet.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {activeLineAnalysis.internalRhymes.map((pair, idx) => (
                  <li
                    key={`${pair.wordA}-${pair.wordB}-${idx}`}
                    className="flex items-center justify-between border-b border-[#20202B] py-1.5 text-[12px]"
                  >
                    <span className="text-[#F4F4F6]">
                      {pair.wordA} <span className="text-[#6E6E7D]">↔</span> {pair.wordB}
                    </span>
                    <span className="font-mono-tabular text-[#5B8DEF]">{pair.score}%</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Section rhyme scheme */}
          <div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-[12px] font-semibold text-[#9A9AA8]">
                Section Scheme ({activeSectionName})
              </h3>
              <span className="font-mono-tabular text-[13px] font-semibold text-[#9875FF]">
                {activeSectionScheme?.pattern || 'Empty'}
              </span>
            </div>

            {sectionRhymeGroups.length === 0 ? (
              <p className="mt-2 text-[12px] text-[#6E6E7D]">
                Write at least two lines with matching endings to map rhyme groups.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {sectionRhymeGroups.map((group) => (
                  <li key={group.id} className="flex items-start gap-2.5 text-[12px]">
                    <span
                      className="font-mono-tabular mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-semibold text-[#101014]"
                      style={{ backgroundColor: group.colorHex }}
                    >
                      {group.label}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[#F4F4F6]">
                        {(highlightWordsByGroupId[group.id] ?? []).join(' · ')}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#6E6E7D]">
                        {group.lineIds.length} lines
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* === TAB 3: VOCABULARY SEARCH === */}
      {tab === 'dictionary' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 space-y-2 border-b border-[#262632] p-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6E7D]"
                aria-hidden="true"
              />
              <label htmlFor="dict-search" className="sr-only">
                Search Czech dictionary
              </label>
              <input
                id="dict-search"
                type="search"
                value={dictQuery}
                onChange={(e) => setDictQuery(e.target.value)}
                placeholder="Word or phonetic spelling..."
                className="w-full rounded-md border border-[#2A2A38] bg-[#101014] py-1.5 pr-3 pl-8 text-[13px] text-[#F4F4F6] placeholder-[#6E6E7D] focus:border-[#9875FF] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <label htmlFor="dict-syllables" className="sr-only">
                Filter by syllables
              </label>
              <select
                id="dict-syllables"
                value={dictSyllables}
                onChange={(e) =>
                  setDictSyllables(
                    e.target.value === 'any' ? 'any' : Number(e.target.value)
                  )
                }
                className="rounded border border-[#2A2A38] bg-[#101014] px-2 py-1 text-[12px] text-[#D2D2DC] focus:border-[#9875FF] focus:outline-none"
              >
                <option value="any">Any syllables</option>
                <option value={1}>1 syllable</option>
                <option value={2}>2 syllables</option>
                <option value={3}>3 syllables</option>
                <option value={4}>4 syllables</option>
                <option value={5}>5 syllables</option>
                <option value={6}>6 syllables</option>
              </select>

              <label htmlFor="dict-pos" className="sr-only">
                Filter by part of speech
              </label>
              <select
                id="dict-pos"
                value={dictPos}
                onChange={(e) => {
                  const next = e.target.value as PartOfSpeech | 'all';
                  setDictPos(next);
                  if (next !== 'all' && next !== 'slang' && !posSupportsCase(next)) {
                    setDictCase('any');
                  }
                }}
                className="rounded border border-[#2A2A38] bg-[#101014] px-2 py-1 text-[12px] text-[#D2D2DC] focus:border-[#9875FF] focus:outline-none"
              >
                <option value="all">Všechny druhy</option>
                {ALL_POS_LIST.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="dict-case" className="sr-only">
                Filter by Czech grammatical case
              </label>
              <select
                id="dict-case"
                value={dictPosSupportsCase ? dictCase : 'any'}
                disabled={!dictPosSupportsCase}
                onChange={(e) => setDictCase(e.target.value as CzechCaseKey | 'any')}
                className="w-full rounded border border-[#2A2A38] bg-[#101014] px-2 py-1 text-[12px] text-[#D2D2DC] focus:border-[#9875FF] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="any">
                  {dictPosSupportsCase ? 'All 7 cases (sg & pl)' : 'Tento slovní druh nemá pád'}
                </option>
                <option value="nom_sg">1. pád j. č. (kdo, co)</option>
                <option value="gen_sg">2. pád j. č. (koho, čeho)</option>
                <option value="dat_sg">3. pád j. č. (komu, čemu)</option>
                <option value="acc_sg">4. pád j. č. (koho, co)</option>
                <option value="voc_sg">5. pád j. č. (oslovení)</option>
                <option value="loc_sg">6. pád j. č. (o kom, o čem)</option>
                <option value="ins_sg">7. pád j. č. (kým, čím)</option>
                <option value="nom_pl">1. pád mn. č. (kdo, co)</option>
                <option value="gen_pl">2. pád mn. č. (koho, čeho)</option>
                <option value="dat_pl">3. pád mn. č. (komu, čemu)</option>
                <option value="acc_pl">4. pád mn. č. (koho, co)</option>
                <option value="voc_pl">5. pád mn. č. (oslovení)</option>
                <option value="loc_pl">6. pád mn. č. (o kom, o čem)</option>
                <option value="ins_pl">7. pád mn. č. (kým, čím)</option>
              </select>
            </div>

            {/* Origin filter */}
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-[#6E6E7D]">Původ:</span>
              <div className="flex items-center gap-0.5 rounded bg-[#101014] p-0.5">
                {([
                  { id: 'all', label: 'Vše' },
                  { id: 'cs', label: 'Česky' },
                  { id: 'slang', label: 'Slang' },
                  { id: 'en', label: 'English' },
                ] as const).map((orig) => (
                  <button
                    key={orig.id}
                    type="button"
                    onClick={() => setDictOriginFilter(orig.id)}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                      dictOriginFilter === orig.id
                        ? 'bg-[#262638] text-[#F4F4F6]'
                        : 'text-[#8A8A9C] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {orig.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[#9A9AA8]">
              <input
                type="checkbox"
                checked={dictOnlySlang}
                onChange={(e) => setDictOnlySlang(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#9875FF]"
              />
              Pouze slang &amp; hovorová slova
            </label>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {dictResults.length === 0 ? (
              <div className="px-4 py-8 text-center text-[13px] text-[#9A9AA8]">
                Žádná slova neodpovídají zadaným filtrům.
              </div>
            ) : (
              <ul className="divide-y divide-[#20202B]">
                {dictResults.map((entry) => (
                  <li
                    key={entry.normalized}
                    className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#1D1D26]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setManualQuery(entry.word);
                        setTab('rhymes');
                      }}
                      className="min-w-0 flex-1 text-left"
                      title={`Find rhymes for "${entry.word}"`}
                    >
                      <div className="flex items-baseline gap-2">
                        <span className="truncate text-[13px] font-medium text-[#F4F4F6]">
                          {entry.word}
                        </span>
                        {entry.origin === 'en' && (
                          <span className="shrink-0 rounded border border-[#9875FF]/40 bg-[#9875FF]/20 px-1 py-0.2 text-[9px] font-semibold text-[#C4B0FF]">
                            EN
                          </span>
                        )}
                        {(entry.origin === 'slang' || entry.isSlang) && entry.origin !== 'en' && (
                          <span className="shrink-0 rounded border border-[#5B8DEF]/30 bg-[#5B8DEF]/15 px-1 py-0.2 text-[9px] font-medium text-[#7AA7FF]">
                            slang
                          </span>
                        )}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#9A9AA8]">
                        {formatPhoneticDisplay(entry.phonetic)} · {entry.syllables} syl ·{' '}
                        {getPosShortLabel(entry.pos)}
                        {entry.pos === 'verb' && entry.verbShortLabel ? ` · ${entry.verbShortLabel}` : ''}
                        {entry.hasCase && entry.isInflected && entry.caseLabel ? ` · ${entry.caseLabel}` : ''}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onInsertWord(entry.word)}
                      aria-label={`Insert ${entry.word}`}
                      className="rounded p-1.5 text-[#9875FF] hover:bg-[#9875FF]/15"
                    >
                      <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Quick add custom word */}
          <form
            onSubmit={handleQuickAddWord}
            className="flex shrink-0 items-center gap-1.5 border-t border-[#262632] p-2.5"
          >
            <label htmlFor="quick-add-word" className="sr-only">
              Add custom word to dictionary
            </label>
            <input
              id="quick-add-word"
              type="text"
              value={newWordDraft}
              onChange={(e) => setNewWordDraft(e.target.value)}
              placeholder="Add custom slang..."
              className="min-w-0 flex-1 rounded border border-[#2A2A38] bg-[#101014] px-2.5 py-1.5 text-[12px] text-[#F4F4F6] placeholder-[#6E6E7D] focus:border-[#9875FF] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Add word to custom lexicon"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#9875FF] text-[#101014] hover:bg-[#A78AFF]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </aside>
  );
}
