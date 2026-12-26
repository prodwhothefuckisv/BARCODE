import { DEFAULT_SECTION_NAMES, DEFAULT_SETTINGS, LyricSection, SongProject } from '../types/barcode';

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultSections(template: 'classic' | 'blank' = 'classic'): LyricSection[] {
  if (template === 'blank') {
    return [
      {
        id: createId('sec'),
        name: 'Verse 1',
        lines: [{ id: createId('ln'), text: '' }],
      },
    ];
  }
  return DEFAULT_SECTION_NAMES.map((name) => ({
    id: createId('sec'),
    name,
    lines: [
      { id: createId('ln'), text: '' },
      { id: createId('ln'), text: '' },
    ],
  }));
}

export function createEmptyProject(
  name: string,
  template: 'classic' | 'blank' = 'classic',
  manualBpm: number | null = null,
  manualKey: string | null = null
): SongProject {
  const now = new Date().toISOString();
  return {
    id: createId('proj'),
    name: name.trim() || 'Untitled Track',
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
    language: 'cs',
    sections: createDefaultSections(template),
    beat: null,
    loop: { enabled: false, start: 0, end: 0 },
    preferences: {
      rhymeHighlighting: DEFAULT_SETTINGS.defaultRhymeHighlighting,
      showSyllables: DEFAULT_SETTINGS.defaultShowSyllables,
      showBarNumbers: DEFAULT_SETTINGS.defaultShowBarNumbers,
      linesPerBar: DEFAULT_SETTINGS.defaultLinesPerBar,
      syllableWindow: DEFAULT_SETTINGS.defaultSyllableWindow,
    },
    notes: '',
    syncVersion: 1,
  };
}

/**
 * Deterministic Czech rap starter project so first-time users can immediately
 * experience phonetic rhyme highlighting, syllable counting, scheme detection,
 * and live Czech rhyme suggestions before uploading their own instrumental.
 */
export function createStarterProject(): SongProject {
  const now = new Date().toISOString();
  return {
    id: 'proj_starter_nocni_praha',
    name: 'Noční Praha',
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
    language: 'cs',
    sections: [
      {
        id: 'sec_intro',
        name: 'Intro',
        lines: [
          { id: 'ln_i1', text: 'Praha v noci svítí, žádnej stres' },
          { id: 'ln_i2', text: 'Píšu další řádky, další den' },
        ],
      },
      {
        id: 'sec_v1',
        name: 'Verse 1',
        lines: [
          { id: 'ln_v1_1', text: 'Makám po celej rok, leden únor kretén' },
          { id: 'ln_v1_2', text: 'Tvoje kariéra končí dřív než první refrén' },
          { id: 'ln_v1_3', text: 'Koukám kolem, skenuju ten místní terén' },
          { id: 'ln_v1_4', text: 'Mám to od přírody, jsem skutečnej fenomén' },
          { id: 'ln_v1_5', text: '' },
          { id: 'ln_v1_6', text: 'Celou noc jsem vzhůru, cítím chladnej beton' },
          { id: 'ln_v1_7', text: 'V ruce pevný pero, vedle mikrofon' },
          { id: 'ln_v1_8', text: 'Nechci prázdnou slávu, nechci jenom tón' },
          { id: 'ln_v1_9', text: 'Stavím vlastní cestu, vlastní stadion' },
        ],
      },
      {
        id: 'sec_chorus',
        name: 'Chorus',
        lines: [
          { id: 'ln_c1', text: 'Nemám čas, běží rok' },
          { id: 'ln_c2', text: 'Držím tempo, držím krok' },
          { id: 'ln_c3', text: 'Město spí, temná noc' },
          { id: 'ln_c4', text: 'Hudba má tu velkou moc' },
        ],
      },
      {
        id: 'sec_v2',
        name: 'Verse 2',
        lines: [
          { id: 'ln_v2_1', text: 'Hledám čistej plán, nechci stát jak stín' },
          { id: 'ln_v2_2', text: 'Slapuju to vpřed, v nádrži je plnej plyn' },
          { id: 'ln_v2_3', text: 'Nehraju si na nic, píšu ostrej rým' },
          { id: 'ln_v2_4', text: 'Za mnou stojí rodina a silnej tým' },
        ],
      },
      {
        id: 'sec_outro',
        name: 'Outro',
        lines: [{ id: 'ln_o1', text: 'Až se zhasnou světla, zůstává ten hlas' }],
      },
    ],
    beat: null,
    loop: { enabled: false, start: 0, end: 0 },
    preferences: {
      rhymeHighlighting: true,
      showSyllables: true,
      showBarNumbers: true,
      linesPerBar: 1,
      syllableWindow: 2,
    },
    notes: 'Dark boom-bap around 92 BPM, D minor. Upload an instrumental above to sync playback.',
    syncVersion: 1,
  };
}
