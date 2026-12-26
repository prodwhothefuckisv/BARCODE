import { FormEvent, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { AppSettings, LexicalEntry, PartOfSpeech, TriggerMode } from '../types/barcode';
import { getCoreLexicon } from '../rhyme/czechLexicon';
import { ConfirmModal } from './ConfirmModal';

interface SettingsViewProps {
  settings: AppSettings;
  customLexicon: LexicalEntry[];
  onUpdateSettings: (next: AppSettings) => void;
  onAddCustomWord: (word: string, pos: PartOfSpeech) => void;
  onRemoveCustomWord: (normalized: string) => void;
  onClearAllData: () => void;
}

export function SettingsView({
  settings,
  customLexicon,
  onUpdateSettings,
  onAddCustomWord,
  onRemoveCustomWord,
  onClearAllData,
}: SettingsViewProps) {
  const [newWord, setNewWord] = useState('');
  const [newPos, setNewPos] = useState<PartOfSpeech>('slang');
  const [confirmClear, setConfirmClear] = useState(false);

  const coreCount = getCoreLexicon().length;

  const handleAddWord = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newWord.trim();
    if (!trimmed) return;
    onAddCustomWord(trimmed, newPos);
    setNewWord('');
  };

  return (
    <main className="mx-auto w-full max-w-[820px] px-4 py-8 sm:px-6 sm:py-10">
      <div className="border-b border-[#262632] pb-6">
        <h1 className="text-[24px] font-bold tracking-[-0.02em] text-[#F4F4F6]">
          Settings
        </h1>
        <p className="mt-1 text-[13px] text-[#9A9AA8]">
          Defaults for new projects, Czech rhyme engine behavior, and local storage.
        </p>
      </div>

      {/* Editor & Rhyme defaults */}
      <section className="border-b border-[#262632] py-8">
        <h2 className="text-[15px] font-semibold text-[#F4F4F6]">
          Editor &amp; Rhyme Engine
        </h2>
        <div className="mt-5 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-medium text-[#F4F4F6]">
                Highlight rhyming endings
              </div>
              <div className="text-[12px] text-[#9A9AA8]">
                Color matching phonetic endings across lines inside each section.
              </div>
            </div>
            <input
              type="checkbox"
              aria-label="Highlight rhyming endings by default"
              checked={settings.defaultRhymeHighlighting}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultRhymeHighlighting: e.target.checked,
                })
              }
              className="h-4 w-4 accent-[#9875FF]"
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-medium text-[#F4F4F6]">
                Show syllable counters
              </div>
              <div className="text-[12px] text-[#9A9AA8]">
                Display exact Czech syllable counts beside each lyric line.
              </div>
            </div>
            <input
              type="checkbox"
              aria-label="Show syllable counters by default"
              checked={settings.defaultShowSyllables}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultShowSyllables: e.target.checked,
                })
              }
              className="h-4 w-4 accent-[#9875FF]"
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-medium text-[#F4F4F6]">
                Show bar numbering
              </div>
              <div className="text-[12px] text-[#9A9AA8]">
                Estimated bar numbers shown on the left margin of the editor.
              </div>
            </div>
            <input
              type="checkbox"
              aria-label="Show bar numbering by default"
              checked={settings.defaultShowBarNumbers}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultShowBarNumbers: e.target.checked,
                })
              }
              className="h-4 w-4 accent-[#9875FF]"
            />
          </div>

          <div className="grid grid-cols-1 gap-5 pt-2 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-window"
                className="block text-[13px] font-medium text-[#D2D2DC]"
              >
                Default syllable comparison window
              </label>
              <select
                id="settings-window"
                value={settings.defaultSyllableWindow}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    defaultSyllableWindow: Number(e.target.value) as 1 | 2 | 3 | 4,
                  })
                }
                className="mt-1.5 w-full rounded-md border border-[#2A2A38] bg-[#16161C] px-3 py-2 text-[13px] text-[#F4F4F6] focus:border-[#9875FF] focus:outline-none"
              >
                <option value={1}>1 syllable (punchy end rhymes)</option>
                <option value={2}>2 syllables (balanced default)</option>
                <option value={3}>3 syllables (multisyllabic)</option>
                <option value={4}>4 syllables (extended patterns)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="settings-trigger"
                className="block text-[13px] font-medium text-[#D2D2DC]"
              >
                Live suggestion trigger
              </label>
              <select
                id="settings-trigger"
                value={settings.triggerMode}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    triggerMode: e.target.value as TriggerMode,
                  })
                }
                className="mt-1.5 w-full rounded-md border border-[#2A2A38] bg-[#16161C] px-3 py-2 text-[13px] text-[#F4F4F6] focus:border-[#9875FF] focus:outline-none"
              >
                <option value="auto">Automatic (debounced while typing)</option>
                <option value="space_punct">On space, punctuation, or line change</option>
                <option value="manual">Manual lookup only</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Extensible Custom Czech Dictionary */}
      <section className="border-b border-[#262632] py-8">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[15px] font-semibold text-[#F4F4F6]">
            Custom Czech Lexicon
          </h2>
          <span className="font-mono-tabular text-[12px] text-[#9A9AA8]">
            {coreCount} core · {customLexicon.length} custom
          </span>
        </div>
        <p className="mt-1.5 text-[13px] text-[#9A9AA8]">
          Extend the offline phonetic Czech dictionary with your own slang, names, or
          multiword expressions. Entries are indexed immediately with automatic G2P
          transcription.
        </p>

        <form onSubmit={handleAddWord} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <label htmlFor="custom-word-input" className="sr-only">
            New Czech word or phrase
          </label>
          <input
            id="custom-word-input"
            type="text"
            value={newWord}
            onChange={(e) => setNewWord(e.target.value)}
            placeholder="Add word or phrase (e.g. sídliště, jedu nonstop)"
            className="flex-1 rounded-md border border-[#2A2A38] bg-[#16161C] px-3 py-2 text-[13px] text-[#F4F4F6] placeholder-[#6E6E7D] focus:border-[#9875FF] focus:outline-none"
          />
          <label htmlFor="custom-word-pos" className="sr-only">
            Word type
          </label>
          <select
            id="custom-word-pos"
            value={newPos}
            onChange={(e) => setNewPos(e.target.value as PartOfSpeech)}
            className="rounded-md border border-[#2A2A38] bg-[#16161C] px-3 py-2 text-[13px] text-[#F4F4F6] focus:border-[#9875FF] focus:outline-none"
          >
            <option value="slang">Slang</option>
            <option value="noun">Noun</option>
            <option value="verb">Verb</option>
            <option value="adj">Adjective</option>
            <option value="phrase">Phrase</option>
          </select>
          <button
            type="submit"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-[#9875FF] px-4 py-2 text-[13px] font-semibold text-[#101014] hover:bg-[#A78AFF]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Entry
          </button>
        </form>

        {customLexicon.length > 0 && (
          <div className="mt-4 divide-y divide-[#262632] rounded-md border border-[#262632] bg-[#16161C]">
            {customLexicon.map((entry) => (
              <div
                key={entry.normalized}
                className="flex items-center justify-between gap-4 px-4 py-2.5 text-[13px]"
              >
                <div className="min-w-0">
                  <span className="font-medium text-[#F4F4F6]">{entry.word}</span>
                  <span className="mx-2 text-[#6E6E7D]">·</span>
                  <span className="font-mono-tabular text-[12px] text-[#9A9AA8]">
                    /{entry.phonetic}/
                  </span>
                  <span className="mx-2 text-[#6E6E7D]">·</span>
                  <span className="font-mono-tabular text-[12px] text-[#9A9AA8]">
                    {entry.syllables} syl
                  </span>
                  <span className="mx-2 text-[#6E6E7D]">·</span>
                  <span className="text-[12px] text-[#9A9AA8]">{entry.pos}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveCustomWord(entry.normalized)}
                  aria-label={`Remove ${entry.word}`}
                  className="rounded p-1 text-[#9A9AA8] hover:bg-[#DC2626]/20 hover:text-[#F87171]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Local Storage / Danger Zone */}
      <section className="py-8">
        <h2 className="text-[15px] font-semibold text-[#F4F4F6]">Local Data</h2>
        <p className="mt-1.5 text-[13px] text-[#9A9AA8]">
          All projects, uploaded instrumentals, and custom dictionary entries live only in
          this browser via IndexedDB. No external APIs or cloud accounts are used.
        </p>
        <button
          type="button"
          onClick={() => setConfirmClear(true)}
          className="mt-4 rounded-md border border-[#DC2626]/50 px-4 py-2 text-[13px] font-medium text-[#F87171] transition-colors hover:bg-[#DC2626]/15"
        >
          Clear All Local Data
        </button>
      </section>

      <ConfirmModal
        open={confirmClear}
        title="Clear all local data?"
        description="This will remove every project, uploaded audio file, custom word, and preference stored in IndexedDB. Export backups first if needed."
        confirmLabel="Clear Everything"
        destructive
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false);
          onClearAllData();
        }}
      />
    </main>
  );
}
