export type ActiveView = 'dashboard' | 'studio' | 'projects' | 'settings';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type CzechCaseKey =
  | 'nom_sg'
  | 'gen_sg'
  | 'dat_sg'
  | 'acc_sg'
  | 'voc_sg'
  | 'loc_sg'
  | 'ins_sg'
  | 'nom_pl'
  | 'gen_pl'
  | 'dat_pl'
  | 'acc_pl'
  | 'voc_pl'
  | 'loc_pl'
  | 'ins_pl';

export interface CzechCaseInfo {
  caseKey: CzechCaseKey;
  cases: CzechCaseKey[];
  caseNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  number: 'sg' | 'pl';
  label: string; // e.g. '7. pád mn. č.'
  shortLabel: string; // e.g. '7. mn.'
  question: string; // e.g. 'kým, čím'
  isColloquial: boolean;
}

export type RhymeCategory =
  | 'exact'
  | 'near'
  | 'multisyllabic'
  | 'phrase'
  | 'internal'
  | 'slang'
  | 'sameCase';

export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adj'
  | 'adv'
  | 'pron'
  | 'num'
  | 'prep'
  | 'conj'
  | 'part'
  | 'interj'
  | 'phrase'
  | 'slang';

export type FlexionType = 'declinable' | 'conjugable' | 'indeclinable';

export type VerbFormKind =
  | 'infinitive'
  | 'present'
  | 'past'
  | 'imperative'
  | 'conditional'
  | 'unknown';

export interface VerbFormInfo {
  form: VerbFormKind;
  label: string; // e.g. '1. os. j. č. · přít. čas'
  shortLabel: string; // e.g. 'přít.' | 'min.' | 'inf.' | 'rozk.' | 'podm.'
  person?: 1 | 2 | 3;
  number?: 'sg' | 'pl';
}

export type WordOrigin = 'cs' | 'en' | 'slang';

export interface CzechGrammarInfo {
  pos: PartOfSpeech;
  posLabel: string; // e.g. 'Podstatné jméno', 'Sloveso', 'Příslovce'
  posShortLabel: string; // e.g. 'podst. jm.', 'sloveso', 'příslovce'
  flexionType: FlexionType;
  hasCase: boolean;
  caseInfo: CzechCaseInfo | null;
  verbInfo: VerbFormInfo | null;
  summary: string; // e.g. 'Podstatné jméno · 7. pád mn. č. (kým, čím)' or 'Sloveso · 1. os. j. č. přít. čas (nemá pád)'
  origin?: WordOrigin;
  isContextual?: boolean;
  majkaLemma?: string;
  majkaTag?: string;
}

export type TriggerMode = 'auto' | 'space_punct' | 'manual';

export interface LyricLine {
  id: string;
  text: string;
}

export interface LyricSection {
  id: string;
  name: string;
  lines: LyricLine[];
}

export interface BeatMetadata {
  audioId: string;
  fileName: string;
  fileFormat: string;
  fileSize: number;
  duration: number; // seconds
  sampleRate: number;
  channels: number;
  peaks: number[]; // normalized 0..1 waveform peaks
  detectedBpm: number | null;
  bpmConfidence: ConfidenceLevel | null;
  bpmNote: string | null;
  manualBpm: number | null;
  detectedKey: string | null;
  keyConfidence: ConfidenceLevel | null;
  keyScore: number | null;
  keyCandidates: { key: string; score: number }[];
  manualKey: string | null;
}

export interface LoopRegion {
  enabled: boolean;
  start: number; // seconds
  end: number; // seconds
}

export interface ProjectPreferences {
  rhymeHighlighting: boolean;
  showSyllables: boolean;
  showBarNumbers: boolean;
  linesPerBar: number;
  syllableWindow: 1 | 2 | 3 | 4;
}

export interface SongProject {
  id: string;
  name: string;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  lastOpenedAt: string; // ISO
  language: 'cs';
  sections: LyricSection[];
  beat: BeatMetadata | null;
  loop: LoopRegion;
  preferences: ProjectPreferences;
  notes: string;
  /** Ready for future cloud synchronization */
  syncVersion: number;
}

export interface AppSettings {
  defaultRhymeHighlighting: boolean;
  defaultShowSyllables: boolean;
  defaultShowBarNumbers: boolean;
  defaultSyllableWindow: 1 | 2 | 3 | 4;
  defaultLinesPerBar: number;
  triggerMode: TriggerMode;
  autoSaveDelayMs: number;
}

export interface LexicalEntry {
  word: string;
  normalized: string;
  lemma?: string;
  pos: PartOfSpeech;
  phonetic: string;
  syllables: number;
  vowelTail: string;
  isPhrase?: boolean;
  isSlang?: boolean;
  isCustom?: boolean;
  frequency?: number; // 1 (rare) .. 5 (very common)
  caseTag?: CzechCaseKey;
  cases?: CzechCaseKey[];
  caseLabel?: string;
  isInflected?: boolean;
  isColloquial?: boolean;
  hasCase?: boolean;
  verbLabel?: string;
  verbShortLabel?: string;
  origin?: WordOrigin;
}

export interface RhymeSuggestion {
  word: string;
  category: RhymeCategory;
  score: number; // 0..100 phonetic similarity
  syllables: number;
  matchedSyllables: number;
  phonetic: string;
  pos: PartOfSpeech;
  posShortLabel?: string;
  origin?: WordOrigin;
  isPhrase: boolean;
  isSlang: boolean;
  isCustom: boolean;
  matchLabel: string;
  hasCase?: boolean;
  caseTag?: CzechCaseKey;
  cases?: CzechCaseKey[];
  caseLabel?: string;
  verbShortLabel?: string;
  isColloquial?: boolean;
  sameCaseMatch?: boolean;
  samePosMatch?: boolean;
}

export interface RhymeGroup {
  id: number;
  colorHex: string;
  label: string; // 'A', 'B', 'C', ...
  vowelKey: string;
  lineIds: string[];
}

export interface LineRhymeHighlight {
  lineId: string;
  sectionId: string;
  word: string;
  charStart: number;
  charEnd: number;
  groupId: number;
  label: string;
  colorHex: string;
  phoneticTail: string;
}

export interface LineAnalysis {
  text: string;
  wordCount: number;
  syllableCount: number;
  endingWord: string;
  endingPhrase: string;
  phoneticWord: string;
  phoneticTail: string;
  internalRhymes: { wordA: string; wordB: string; score: number }[];
  endingGrammar?: CzechGrammarInfo;
}

export interface SectionRhymeScheme {
  sectionId: string;
  pattern: string; // e.g. 'AABB', 'ABAB', 'Free'
  rawLetters: string[];
  lineCount: number;
}

export interface AudioAnalysisResult {
  duration: number;
  sampleRate: number;
  channels: number;
  peaks: number[];
  detectedBpm: number | null;
  bpmConfidence: ConfidenceLevel;
  bpmNote: string;
  detectedKey: string | null;
  keyConfidence: ConfidenceLevel;
  keyScore: number;
  keyCandidates: { key: string; score: number }[];
}

export const MUSICAL_KEYS: string[] = [
  'C major', 'C minor',
  'C# major', 'C# minor',
  'D major', 'D minor',
  'Eb major', 'Eb minor',
  'E major', 'E minor',
  'F major', 'F minor',
  'F# major', 'F# minor',
  'G major', 'G minor',
  'Ab major', 'Ab minor',
  'A major', 'A minor',
  'Bb major', 'Bb minor',
  'B major', 'B minor',
];

export const DEFAULT_SECTION_NAMES = [
  'Intro',
  'Verse 1',
  'Chorus',
  'Verse 2',
  'Bridge',
  'Outro',
];

export const RHYME_COLORS: string[] = [
  '#9875FF', // Electric purple
  '#5B8DEF', // Studio blue
  '#38BDF8', // Cyan sky
  '#F59E0B', // Warm amber
  '#F472B6', // Muted rose
  '#34D399', // Mint emerald
  '#FB7185', // Coral
  '#A78BFA', // Soft violet
];

export const DEFAULT_SETTINGS: AppSettings = {
  defaultRhymeHighlighting: true,
  defaultShowSyllables: true,
  defaultShowBarNumbers: true,
  defaultSyllableWindow: 2,
  defaultLinesPerBar: 1,
  triggerMode: 'auto',
  autoSaveDelayMs: 350,
};
