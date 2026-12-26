import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Hash,
  Highlighter,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Redo2,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  LineRhymeHighlight,
  LyricSection,
  ProjectPreferences,
  SectionRhymeScheme,
  SongProject,
} from '../types/barcode';
import { countLineSyllables } from '../rhyme/czechPhonetics';
import {
  exportProjectAsJson,
  exportProjectAsMarkdown,
  exportProjectAsTxt,
} from '../utils/exportUtils';

interface LyricEditorProps {
  project: SongProject;
  activeSectionId: string;
  activeLineId: string;
  saveStatus: 'saved' | 'saving';
  canUndo: boolean;
  canRedo: boolean;
  highlightsByLineId: Record<string, LineRhymeHighlight>;
  schemesBySectionId: Record<string, SectionRhymeScheme>;
  onSelectLine: (sectionId: string, lineId: string) => void;
  onRenameProject: (name: string) => void;
  onUpdateLineText: (sectionId: string, lineId: string, text: string) => void;
  onAddLineAfter: (sectionId: string, afterLineId: string | null) => string;
  onInsertBlankLine: (sectionId: string, afterLineId: string) => void;
  onDeleteLine: (sectionId: string, lineId: string) => void;
  onMoveLine: (sectionId: string, lineId: string, direction: 'up' | 'down') => void;
  onAddSection: (name?: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onUpdatePreferences: (patch: Partial<ProjectPreferences>) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  registerInputRef: (lineId: string, el: HTMLInputElement | null) => void;
  showLeftPane: boolean;
  showRightPane: boolean;
  onToggleLeftPane: () => void;
  onToggleRightPane: () => void;
}

export function LyricEditor({
  project,
  activeSectionId,
  activeLineId,
  saveStatus,
  canUndo,
  canRedo,
  highlightsByLineId,
  schemesBySectionId,
  onSelectLine,
  onRenameProject,
  onUpdateLineText,
  onAddLineAfter,
  onInsertBlankLine,
  onDeleteLine,
  onMoveLine,
  onAddSection,
  onUndo,
  onRedo,
  onUpdatePreferences,
  onNotify,
  registerInputRef,
  showLeftPane,
  showRightPane,
  onToggleLeftPane,
  onToggleRightPane,
}: LyricEditorProps) {
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  const { rhymeHighlighting, showSyllables, showBarNumbers, linesPerBar } =
    project.preferences;

  const setRef = (lineId: string, el: HTMLInputElement | null) => {
    if (el) inputRefs.current.set(lineId, el);
    else inputRefs.current.delete(lineId);
    registerInputRef(lineId, el);
  };

  // Flat ordered list of lines for ArrowUp / ArrowDown navigation
  const flatLines: { sectionId: string; lineId: string }[] = [];
  for (const s of project.sections) {
    for (const l of s.lines) {
      flatLines.push({ sectionId: s.id, lineId: l.id });
    }
  }

  let runningNonEmpty = 0;
  let activeLineNumber = 1;
  const lineNumberMap = new Map<string, number>();
  for (const item of flatLines) {
    runningNonEmpty += 1;
    lineNumberMap.set(item.lineId, runningNonEmpty);
    if (item.lineId === activeLineId) activeLineNumber = runningNonEmpty;
  }

  const totalNonEmptyLines = project.sections.reduce(
    (sum, s) => sum + s.lines.filter((l) => l.text.trim().length > 0).length,
    0
  );
  const estimatedBars = Math.ceil(totalNonEmptyLines / Math.max(0.5, linesPerBar || 1));
  const activeSection =
    project.sections.find((s) => s.id === activeSectionId) ?? project.sections[0];
  const activeScheme = activeSection
    ? schemesBySectionId[activeSection.id]?.pattern ?? 'Empty'
    : 'Empty';

  const focusLine = (sectionId: string, lineId: string, atEnd = true) => {
    onSelectLine(sectionId, lineId);
    requestAnimationFrame(() => {
      const el = inputRefs.current.get(lineId);
      if (el) {
        el.focus();
        if (atEnd) {
          const len = el.value.length;
          el.setSelectionRange(len, len);
        }
      }
    });
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    section: LyricSection,
    lineIndex: number,
    lineId: string,
    text: string
  ) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const newLineId = onAddLineAfter(section.id, lineId);
      requestAnimationFrame(() => focusLine(section.id, newLineId, true));
      return;
    }

    if (e.key === 'ArrowUp') {
      const flatIdx = flatLines.findIndex((f) => f.lineId === lineId);
      if (flatIdx > 0) {
        e.preventDefault();
        const prev = flatLines[flatIdx - 1];
        focusLine(prev.sectionId, prev.lineId, true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      const flatIdx = flatLines.findIndex((f) => f.lineId === lineId);
      if (flatIdx >= 0 && flatIdx < flatLines.length - 1) {
        e.preventDefault();
        const next = flatLines[flatIdx + 1];
        focusLine(next.sectionId, next.lineId, true);
      }
      return;
    }

    if (e.key === 'Backspace' && text === '' && section.lines.length > 1) {
      e.preventDefault();
      const flatIdx = flatLines.findIndex((f) => f.lineId === lineId);
      onDeleteLine(section.id, lineId);
      if (flatIdx > 0) {
        const prev = flatLines[flatIdx - 1];
        requestAnimationFrame(() => focusLine(prev.sectionId, prev.lineId, true));
      } else if (lineIndex < section.lines.length - 1) {
        const next = section.lines[lineIndex + 1];
        requestAnimationFrame(() => focusLine(section.id, next.id, false));
      }
    }
  };

  // Running bar counter across non-empty lines
  let barCounter = 0;

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#101014]">
      {/* Editor toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#262632] px-3 py-2 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleLeftPane}
            aria-label={showLeftPane ? 'Hide sections panel' : 'Show sections panel'}
            title={showLeftPane ? 'Hide sections' : 'Show sections'}
            className="hidden shrink-0 rounded p-1.5 text-[#9A9AA8] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6] lg:inline-flex"
          >
            {showLeftPane ? (
              <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <label htmlFor="studio-project-title" className="sr-only">
            Project title
          </label>
          <input
            id="studio-project-title"
            type="text"
            value={project.name}
            onChange={(e) => onRenameProject(e.target.value)}
            className="min-w-[100px] max-w-[200px] truncate rounded bg-transparent px-1 py-0.5 text-[15px] font-semibold text-[#F4F4F6] hover:bg-[#1D1D26] focus:bg-[#1D1D26] focus:outline-none focus:ring-1 focus:ring-[#9875FF]"
          />
          <span className="shrink-0 text-[11px] text-[#6E6E7D]">
            {saveStatus === 'saving' ? 'Saving...' : 'Saved'}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo lyric edit"
            title="Undo (Ctrl+Z)"
            className="rounded p-1.5 text-[#9A9AA8] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6] disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo lyric edit"
            title="Redo (Ctrl+Shift+Z)"
            className="rounded p-1.5 text-[#9A9AA8] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6] disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <span className="mx-1 h-4 w-px bg-[#262632]" aria-hidden="true" />

          <button
            type="button"
            onClick={() =>
              onUpdatePreferences({ rhymeHighlighting: !rhymeHighlighting })
            }
            aria-pressed={rhymeHighlighting}
            title="Toggle rhyme ending highlights"
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[12px] font-medium transition-colors ${
              rhymeHighlighting
                ? 'bg-[#9875FF]/15 text-[#C4B0FF]'
                : 'text-[#9A9AA8] hover:bg-[#24242F] hover:text-[#F4F4F6]'
            }`}
          >
            <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Rhymes</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdatePreferences({ showSyllables: !showSyllables })}
            aria-pressed={showSyllables}
            title="Toggle syllable counter"
            className={`whitespace-nowrap rounded px-2 py-1 text-[12px] font-medium transition-colors ${
              showSyllables
                ? 'bg-[#262638] text-[#F4F4F6]'
                : 'text-[#9A9AA8] hover:bg-[#24242F] hover:text-[#F4F4F6]'
            }`}
          >
            Syl
          </button>

          <button
            type="button"
            onClick={() => onUpdatePreferences({ showBarNumbers: !showBarNumbers })}
            aria-pressed={showBarNumbers}
            title="Toggle bar numbers"
            className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded px-2 py-1 text-[12px] font-medium transition-colors ${
              showBarNumbers
                ? 'bg-[#262638] text-[#F4F4F6]'
                : 'text-[#9A9AA8] hover:bg-[#24242F] hover:text-[#F4F4F6]'
            }`}
          >
            <Hash className="h-3 w-3" aria-hidden="true" />
            <span className="hidden sm:inline">Bars</span>
          </button>

          <span className="mx-1 h-4 w-px bg-[#262632]" aria-hidden="true" />

          {/* Export dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((o) => !o)}
              aria-expanded={exportMenuOpen}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[12px] font-medium text-[#D2D2DC] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export
            </button>
            {exportMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setExportMenuOpen(false)}
                />
                <div className="absolute right-0 z-30 mt-1 w-44 rounded-md border border-[#2A2A38] bg-[#1C1C25] py-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      exportProjectAsTxt(project);
                      setExportMenuOpen(false);
                      onNotify(`Exported "${project.name}.txt"`, 'success');
                    }}
                    className="block w-full px-3 py-1.5 text-left text-[13px] text-[#F4F4F6] hover:bg-[#2A2A38]"
                  >
                    Plain Text (.txt)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportProjectAsMarkdown(project);
                      setExportMenuOpen(false);
                      onNotify(`Exported "${project.name}.md"`, 'success');
                    }}
                    className="block w-full px-3 py-1.5 text-left text-[13px] text-[#F4F4F6] hover:bg-[#2A2A38]"
                  >
                    Markdown (.md)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportProjectAsJson(project);
                      setExportMenuOpen(false);
                      onNotify(`Exported "${project.name}.barcode.json"`, 'success');
                    }}
                    className="block w-full px-3 py-1.5 text-left text-[13px] text-[#F4F4F6] hover:bg-[#2A2A38]"
                  >
                    Project Backup (.json)
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleRightPane}
            aria-label={showRightPane ? 'Hide rhyme engine panel' : 'Show rhyme engine panel'}
            title={showRightPane ? 'Hide rhymes' : 'Show rhymes'}
            className="ml-0.5 hidden shrink-0 rounded p-1.5 text-[#9A9AA8] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6] lg:inline-flex"
          >
            {showRightPane ? (
              <PanelRightClose className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Main scrollable lyric canvas */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-[760px] space-y-8">
          {project.sections.map((section) => {
            const scheme = schemesBySectionId[section.id];
            return (
              <section
                key={section.id}
                id={`section-${section.id}`}
                aria-label={`${section.name} lyrics`}
              >
                {/* Section header */}
                <div className="mb-2.5 flex items-baseline justify-between border-b border-[#20202B] pb-1.5">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="text-[13px] font-semibold tracking-wide text-[#9875FF]">
                      {section.name}
                    </h2>
                    {scheme && scheme.lineCount >= 2 && (
                      <span className="font-mono-tabular text-[11px] text-[#6E6E7D]">
                        {scheme.pattern}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const newId = onAddLineAfter(section.id, null);
                      requestAnimationFrame(() => focusLine(section.id, newId, true));
                    }}
                    className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-[#6E6E7D] transition-colors hover:text-[#F4F4F6]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Add line
                  </button>
                </div>

                {/* Lines */}
                <div className="space-y-0.5">
                  {section.lines.map((line, lineIdx) => {
                    const isActive = line.id === activeLineId;
                    const nonEmpty = line.text.trim().length > 0;
                    if (nonEmpty) barCounter += 1;
                    const estBar = nonEmpty
                      ? Math.ceil(barCounter / Math.max(0.5, linesPerBar || 1))
                      : null;
                    const syllables = showSyllables ? countLineSyllables(line.text) : 0;
                    const highlight = rhymeHighlighting
                      ? highlightsByLineId[line.id]
                      : undefined;

                    return (
                      <div
                        key={line.id}
                        className={`group flex items-center gap-2 rounded-md px-2 py-1 transition-colors ${
                          isActive ? 'bg-[#1A1A23]' : 'hover:bg-[#15151C]'
                        }`}
                      >
                        {/* Bar number */}
                        {showBarNumbers && (
                          <span className="font-mono-tabular w-4 shrink-0 select-none text-right text-[11px] text-[#555566] sm:w-6">
                            {estBar ?? ''}
                          </span>
                        )}

                        {/* Line input with exact phonetic rhyme highlight underlay */}
                        <div className="relative min-w-0 flex-1">
                          {highlight && (
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre py-1 text-[13.5px] leading-[1.55] font-normal text-transparent sm:text-[15px]"
                            >
                              <span>{line.text.slice(0, highlight.charStart)}</span>
                              <span
                                className="rounded-[3px] border-b"
                                style={{
                                  backgroundColor: `${highlight.colorHex}26`,
                                  borderColor: `${highlight.colorHex}99`,
                                }}
                              >
                                {line.text.slice(highlight.charStart, highlight.charEnd)}
                              </span>
                              <span>{line.text.slice(highlight.charEnd)}</span>
                            </div>
                          )}
                          <input
                            ref={(el) => setRef(line.id, el)}
                            type="text"
                            value={line.text}
                            spellCheck={false}
                            aria-label={`${section.name}, line ${lineIdx + 1}`}
                            placeholder={lineIdx === 0 ? 'Write a bar...' : ''}
                            onFocus={() => onSelectLine(section.id, line.id)}
                            onChange={(e) =>
                              onUpdateLineText(section.id, line.id, e.target.value)
                            }
                            onKeyDown={(e) =>
                              handleKeyDown(e, section, lineIdx, line.id, line.text)
                            }
                            className="relative z-10 w-full bg-transparent py-1 text-[13.5px] leading-[1.55] font-normal text-[#F4F4F6] placeholder-[#484857] focus:outline-none sm:text-[15px]"
                          />
                        </div>

                        {/* Syllable count */}
                        {showSyllables && (
                          <span
                            title="Exact Czech syllables"
                            className="font-mono-tabular w-7 shrink-0 select-none text-right text-[11px] text-[#6E6E7D]"
                          >
                            {syllables > 0 ? syllables : ''}
                          </span>
                        )}

                        {/* Row hover actions */}
                        <div className="hidden shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 sm:flex">
                          <button
                            type="button"
                            onClick={() => onMoveLine(section.id, line.id, 'up')}
                            disabled={lineIdx === 0}
                            aria-label="Move line up"
                            title="Move up"
                            className="rounded p-1 text-[#6E6E7D] hover:bg-[#262632] hover:text-[#F4F4F6] disabled:opacity-25"
                          >
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveLine(section.id, line.id, 'down')}
                            disabled={lineIdx === section.lines.length - 1}
                            aria-label="Move line down"
                            title="Move down"
                            className="rounded p-1 text-[#6E6E7D] hover:bg-[#262632] hover:text-[#F4F4F6] disabled:opacity-25"
                          >
                            <ArrowDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onInsertBlankLine(section.id, line.id)}
                            aria-label="Insert blank line below"
                            title="Insert blank line"
                            className="rounded p-1 text-[#6E6E7D] hover:bg-[#262632] hover:text-[#F4F4F6]"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteLine(section.id, line.id)}
                            disabled={section.lines.length <= 1}
                            aria-label="Delete line"
                            title="Delete line"
                            className="rounded p-1 text-[#6E6E7D] hover:bg-[#DC2626]/20 hover:text-[#F87171] disabled:opacity-25"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onAddSection()}
              className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-[#2E2E3D] px-3 py-1.5 text-[12px] font-medium text-[#9A9AA8] transition-colors hover:border-[#9875FF] hover:text-[#F4F4F6]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Section
            </button>
          </div>
        </div>
      </div>

      {/* Compact editor footer bar with real writing counts */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[#262632] bg-[#14141A] px-4 py-1.5 text-[11px] text-[#9A9AA8] sm:px-6">
        <div className="flex items-center gap-3">
          <span>
            Line <strong className="font-mono-tabular font-medium text-[#F4F4F6]">{activeLineNumber}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Section{' '}
            <strong className="font-medium text-[#F4F4F6]">
              {activeSection?.name ?? '—'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Scheme <strong className="font-mono-tabular font-medium text-[#C4B0FF]">{activeScheme}</strong>
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono-tabular">
          <span title="Estimated based on configured lines-per-bar ratio">
            ~{estimatedBars} bars
          </span>
          <span aria-hidden="true">·</span>
          <span>{totalNonEmptyLines} lines</span>
        </div>
      </div>
    </div>
  );
}
