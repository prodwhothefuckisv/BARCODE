import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  LexicalEntry,
  LoopRegion,
  LyricSection,
  PartOfSpeech,
  ProjectPreferences,
  SongProject,
} from '../types/barcode';
import { analyzeAudioBlob, validateAudioFile } from '../audio/audioAnalysis';
import {
  deleteAudioBlob,
  getAudioBlob,
  saveAudioBlob,
} from '../storage/db';
import { createId } from '../data/seedProject';
import { analyzeDocumentRhymes, analyzeLine } from '../rhyme/rhymeEngine';
import { WaveformPlayer } from './WaveformPlayer';
import { LyricEditor } from './LyricEditor';
import { RhymePanel } from './RhymePanel';

interface StudioViewProps {
  project: SongProject;
  settings: AppSettings;
  customLexicon: LexicalEntry[];
  saveStatus: 'saved' | 'saving';
  onChangeProject: (next: SongProject) => void;
  onAddCustomWord: (word: string, pos: PartOfSpeech) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type MobilePane = 'sections' | 'editor' | 'rhymes';

export function StudioView({
  project,
  settings,
  customLexicon,
  saveStatus,
  onChangeProject,
  onAddCustomWord,
  onNotify,
}: StudioViewProps) {
  // === Layout panes ===
  const [showLeftPane, setShowLeftPane] = useState(true);
  const [showRightPane, setShowRightPane] = useState(true);
  const [mobilePane, setMobilePane] = useState<MobilePane>('editor');

  // === Active selection ===
  const initialSec = project.sections[0];
  const initialLine = initialSec?.lines[0];
  const [activeSectionId, setActiveSectionId] = useState(initialSec?.id ?? '');
  const [activeLineId, setActiveLineId] = useState(initialLine?.id ?? '');

  // Ensure active IDs remain valid when switching projects
  useEffect(() => {
    const secExists = project.sections.some((s) => s.id === activeSectionId);
    const targetSec = secExists
      ? project.sections.find((s) => s.id === activeSectionId)!
      : project.sections[0];
    if (!targetSec) return;
    if (!secExists) setActiveSectionId(targetSec.id);
    const lineExists = targetSec.lines.some((l) => l.id === activeLineId);
    if (!lineExists && targetSec.lines[0]) {
      setActiveLineId(targetSec.lines[0].id);
    }
  }, [project.id, project.sections, activeSectionId, activeLineId]);

  // === Section editing UI ===
  const [renamingSecId, setRenamingSecId] = useState<string | null>(null);
  const [renameSecDraft, setRenameSecDraft] = useState('');
  const [newSectionName, setNewSectionName] = useState('');
  const [addingSection, setAddingSection] = useState(false);

  // === Undo / Redo history for lyrics ===
  const [past, setPast] = useState<LyricSection[][]>([]);
  const [future, setFuture] = useState<LyricSection[][]>([]);
  const lastPushRef = useRef<number>(0);

  // Reset history when project changes
  useEffect(() => {
    setPast([]);
    setFuture([]);
  }, [project.id]);

  const inputRefsMap = useRef<Map<string, HTMLInputElement>>(new Map());
  const registerInputRef = useCallback((lineId: string, el: HTMLInputElement | null) => {
    if (el) inputRefsMap.current.set(lineId, el);
    else inputRefsMap.current.delete(lineId);
  }, []);

  // === Persistent Audio Engine (never resets when lyrics change!) ===
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const loopRef = useRef<LoopRegion>(project.loop);
  loopRef.current = project.loop;

  const [audioReadyUrl, setAudioReadyUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(project.beat?.duration ?? 0);
  const [volume, setVolume] = useState(0.85);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Load stored audio blob when project or beat audioId changes
  const audioId = project.beat?.audioId ?? null;
  useEffect(() => {
    let cancelled = false;
    setAudioError(null);
    setIsPlaying(false);
    setCurrentTime(0);

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    if (!audioId) {
      setAudioReadyUrl(null);
      setDuration(0);
      return;
    }

    getAudioBlob(audioId)
      .then((blob) => {
        if (cancelled) return;
        if (!blob) {
          setAudioReadyUrl(null);
          return;
        }
        const url = URL.createObjectURL(blob);
        objectUrlRef.current = url;
        setAudioReadyUrl(url);
      })
      .catch(() => {
        if (!cancelled) {
          setAudioReadyUrl(null);
          setAudioError('Could not load saved audio from browser storage.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [audioId]);

  // Clean up object URL on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  // Keep volume & playbackRate synced without resetting source
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
  }, [playbackRate]);

  // Smooth playhead + sample-tight loop check via rAF only while playing
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const el = audioRef.current;
      if (el) {
        const lp = loopRef.current;
        if (lp.enabled && lp.end > lp.start + 0.3 && el.currentTime >= lp.end) {
          el.currentTime = lp.start;
        }
        setCurrentTime(el.currentTime);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const handleTogglePlay = useCallback(() => {
    const el = audioRef.current;
    if (!el || !audioReadyUrl) return;
    if (el.paused) {
      const lp = loopRef.current;
      if (lp.enabled && lp.end > lp.start && (el.currentTime < lp.start || el.currentTime >= lp.end)) {
        el.currentTime = lp.start;
      }
      el.play().catch(() => {
        setAudioError('Playback failed. Try interacting with the page or re-uploading the file.');
      });
    } else {
      el.pause();
    }
  }, [audioReadyUrl]);

  const handleStop = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    el.pause();
    el.currentTime = loopRef.current.enabled ? loopRef.current.start : 0;
    setCurrentTime(el.currentTime);
  }, []);

  const handleRestart = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    setCurrentTime(0);
  }, []);

  const handleSeek = useCallback((t: number) => {
    const el = audioRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(el.duration || t, t));
    el.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  // === Keyboard shortcuts (Space play/pause when not typing, Arrows seek when not typing, Undo/Redo) ===
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isTyping =
        tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (tag === 'INPUT' && (e.target as HTMLInputElement).id === 'manual-rhyme-search') {
          return;
        }
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if (isTyping) return;

      if (e.code === 'Space' && audioReadyUrl) {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowLeft' && audioReadyUrl) {
        e.preventDefault();
        handleSeek(currentTime - 5);
      } else if (e.key === 'ArrowRight' && audioReadyUrl) {
        e.preventDefault();
        handleSeek(currentTime + 5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // === Audio Upload / Replace / Remove ===
  const handleUploadFile = async (file: File) => {
    setAudioError(null);
    const validation = validateAudioFile(file);
    if (!validation.valid) {
      setAudioError(validation.error ?? 'Unsupported audio file.');
      onNotify(validation.error ?? 'Unsupported audio file.', 'error');
      return;
    }

    setIsAnalyzing(true);
    try {
      const analysis = await analyzeAudioBlob(file);
      const newAudioId = createId('aud');
      await saveAudioBlob(newAudioId, file);

      // Remove old blob if replacing
      if (project.beat?.audioId) {
        deleteAudioBlob(project.beat.audioId).catch(() => undefined);
      }

      onChangeProject({
        ...project,
        beat: {
          audioId: newAudioId,
          fileName: file.name,
          fileFormat: validation.format,
          fileSize: file.size,
          duration: analysis.duration,
          sampleRate: analysis.sampleRate,
          channels: analysis.channels,
          peaks: analysis.peaks,
          detectedBpm: analysis.detectedBpm,
          bpmConfidence: analysis.bpmConfidence,
          bpmNote: analysis.bpmNote,
          manualBpm: null,
          detectedKey: analysis.detectedKey,
          keyConfidence: analysis.keyConfidence,
          keyScore: analysis.keyScore,
          keyCandidates: analysis.keyCandidates,
          manualKey: null,
        },
        loop: { enabled: false, start: 0, end: Math.min(16, analysis.duration) },
      });

      const summary = [
        analysis.detectedBpm ? `${analysis.detectedBpm} BPM` : 'BPM uncertain',
        analysis.detectedKey ? analysis.detectedKey : null,
      ]
        .filter(Boolean)
        .join(' · ');
      onNotify(`Loaded "${file.name}" (${summary})`, 'success');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not decode this audio file. Make sure it is a valid MP3, WAV, or M4A.';
      setAudioError(msg);
      onNotify(msg, 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRemoveBeat = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (project.beat?.audioId) {
      deleteAudioBlob(project.beat.audioId).catch(() => undefined);
    }
    onChangeProject({
      ...project,
      beat: null,
      loop: { enabled: false, start: 0, end: 0 },
    });
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    onNotify('Beat removed. Your lyrics are untouched.', 'info');
  };

  // === Mutations with Undo/Redo ===
  const updateSections = (nextSections: LyricSection[], coalesce = false) => {
    const now = Date.now();
    if (!coalesce || now - lastPushRef.current > 900) {
      setPast((prev) => [...prev.slice(-39), project.sections]);
      lastPushRef.current = now;
    }
    setFuture([]);
    onChangeProject({ ...project, sections: nextSections });
  };

  const handleUndo = () => {
    setPast((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setFuture((f) => [project.sections, ...f.slice(0, 39)]);
      onChangeProject({ ...project, sections: previous });
      return prev.slice(0, -1);
    });
  };

  const handleRedo = () => {
    setFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      setPast((p) => [...p.slice(-39), project.sections]);
      onChangeProject({ ...project, sections: next });
      return prev.slice(1);
    });
  };

  const handleUpdateLineText = (sectionId: string, lineId: string, text: string) => {
    const next = project.sections.map((s) =>
      s.id !== sectionId
        ? s
        : { ...s, lines: s.lines.map((l) => (l.id === lineId ? { ...l, text } : l)) }
    );
    updateSections(next, true);
  };

  const handleAddLineAfter = (sectionId: string, afterLineId: string | null): string => {
    const newId = createId('ln');
    const next = project.sections.map((s) => {
      if (s.id !== sectionId) return s;
      const lines = [...s.lines];
      if (!afterLineId) {
        lines.push({ id: newId, text: '' });
      } else {
        const idx = lines.findIndex((l) => l.id === afterLineId);
        lines.splice(idx >= 0 ? idx + 1 : lines.length, 0, { id: newId, text: '' });
      }
      return { ...s, lines };
    });
    updateSections(next, false);
    return newId;
  };

  const handleInsertBlankLine = (sectionId: string, afterLineId: string) => {
    handleAddLineAfter(sectionId, afterLineId);
  };

  const handleDeleteLine = (sectionId: string, lineId: string) => {
    const next = project.sections.map((s) => {
      if (s.id !== sectionId || s.lines.length <= 1) return s;
      return { ...s, lines: s.lines.filter((l) => l.id !== lineId) };
    });
    updateSections(next, false);
  };

  const handleMoveLine = (sectionId: string, lineId: string, dir: 'up' | 'down') => {
    const next = project.sections.map((s) => {
      if (s.id !== sectionId) return s;
      const idx = s.lines.findIndex((l) => l.id === lineId);
      const target = dir === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || target < 0 || target >= s.lines.length) return s;
      const lines = [...s.lines];
      [lines[idx], lines[target]] = [lines[target], lines[idx]];
      return { ...s, lines };
    });
    updateSections(next, false);
  };

  const handleAddSection = (name?: string) => {
    const trimmed = name?.trim() || `Section ${project.sections.length + 1}`;
    const newSecId = createId('sec');
    const newLineId = createId('ln');
    updateSections(
      [...project.sections, { id: newSecId, name: trimmed, lines: [{ id: newLineId, text: '' }] }],
      false
    );
    setActiveSectionId(newSecId);
    setActiveLineId(newLineId);
    setAddingSection(false);
    setNewSectionName('');
  };

  const handleRenameSection = (secId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) {
      setRenamingSecId(null);
      return;
    }
    updateSections(
      project.sections.map((s) => (s.id === secId ? { ...s, name: trimmed } : s)),
      false
    );
    setRenamingSecId(null);
  };

  const handleMoveSection = (secId: string, dir: 'up' | 'down') => {
    const idx = project.sections.findIndex((s) => s.id === secId);
    const target = dir === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || target < 0 || target >= project.sections.length) return;
    const copy = [...project.sections];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    updateSections(copy, false);
  };

  const handleDeleteSection = (secId: string) => {
    if (project.sections.length <= 1) return;
    const filtered = project.sections.filter((s) => s.id !== secId);
    updateSections(filtered, false);
    if (activeSectionId === secId && filtered[0]) {
      setActiveSectionId(filtered[0].id);
      if (filtered[0].lines[0]) setActiveLineId(filtered[0].lines[0].id);
    }
  };

  const handleInsertWord = (word: string) => {
    const sec = project.sections.find((s) => s.id === activeSectionId) ?? project.sections[0];
    if (!sec) return;
    const line = sec.lines.find((l) => l.id === activeLineId) ?? sec.lines[0];
    if (!line) return;

    const inputEl = inputRefsMap.current.get(line.id);
    if (inputEl && typeof inputEl.selectionStart === 'number') {
      const start = inputEl.selectionStart;
      const end = inputEl.selectionEnd ?? start;
      const before = line.text.slice(0, start);
      const after = line.text.slice(end);
      const needsLeadSpace = before.length > 0 && !/\s$/.test(before);
      const needsTrailSpace = after.length > 0 && !/^\s/.test(after);
      const inserted = `${needsLeadSpace ? ' ' : ''}${word}${needsTrailSpace ? ' ' : ''}`;
      handleUpdateLineText(sec.id, line.id, before + inserted + after);
      requestAnimationFrame(() => {
        inputEl.focus();
        const pos = before.length + inserted.length;
        inputEl.setSelectionRange(pos, pos);
      });
    } else {
      const trimmed = line.text.trimEnd();
      const updated = trimmed ? `${trimmed} ${word}` : word;
      handleUpdateLineText(sec.id, line.id, updated);
    }
    onNotify(`Inserted "${word}"`, 'success');
  };

  const handleCopyWord = async (word: string) => {
    try {
      await navigator.clipboard.writeText(word);
      onNotify(`Copied "${word}"`, 'success');
    } catch {
      onNotify(`Copy unavailable — word: ${word}`, 'info');
    }
  };

  const handleUpdatePreferences = (patch: Partial<ProjectPreferences>) => {
    onChangeProject({
      ...project,
      preferences: { ...project.preferences, ...patch },
    });
  };

  // === Debounced live line text for Czech Rhyme Engine ===
  const activeSection =
    project.sections.find((s) => s.id === activeSectionId) ?? project.sections[0];
  const activeLine =
    activeSection?.lines.find((l) => l.id === activeLineId) ??
    activeSection?.lines[0];
  const rawActiveText = activeLine?.text ?? '';

  const [debouncedLineText, setDebouncedLineText] = useState(rawActiveText);
  useEffect(() => {
    if (settings.triggerMode === 'manual') return;
    if (settings.triggerMode === 'space_punct') {
      if (/\s$|[,.!?;:]$/.test(rawActiveText) || rawActiveText === '') {
        setDebouncedLineText(rawActiveText);
      }
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedLineText(rawActiveText);
    }, 180);
    return () => clearTimeout(timer);
  }, [rawActiveText, settings.triggerMode]);

  // Immediately sync when switching active line
  useEffect(() => {
    setDebouncedLineText(rawActiveText);
  }, [activeLineId]); // eslint-disable-line react-hooks/exhaustive-deps

  // === Document-level rhyme highlighting & scheme detection ===
  const { highlightsByLineId, groups, schemesBySectionId } = useMemo(
    () => analyzeDocumentRhymes(project.sections),
    [project.sections]
  );

  const activeLineAnalysis = useMemo(
    () => analyzeLine(debouncedLineText),
    [debouncedLineText]
  );

  const sectionRhymeGroups = useMemo(() => {
    if (!activeSection) return [];
    const secLineIds = new Set(activeSection.lines.map((l) => l.id));
    return groups.filter((g) => g.lineIds.some((id) => secLineIds.has(id)));
  }, [groups, activeSection]);

  const highlightWordsByGroupId = useMemo(() => {
    const map: Record<number, string[]> = {};
    for (const h of Object.values(highlightsByLineId)) {
      const list = map[h.groupId] ?? [];
      if (!list.includes(h.word)) list.push(h.word);
      map[h.groupId] = list;
    }
    return map;
  }, [highlightsByLineId]);

  const scrollToSection = (secId: string) => {
    setActiveSectionId(secId);
    const sec = project.sections.find((s) => s.id === secId);
    if (sec?.lines[0]) setActiveLineId(sec.lines[0].id);
    if (mobilePane !== 'editor') setMobilePane('editor');
    requestAnimationFrame(() => {
      document
        .getElementById(`section-${secId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <div className="flex h-[calc(100vh-88px)] min-h-0 flex-col bg-[#101014] md:h-[calc(100vh-56px)]">
      {/* Hidden persistent HTMLAudio element (keeps playback uninterrupted while editing) */}
      <audio
        ref={audioRef}
        src={audioReadyUrl ?? undefined}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          if (loopRef.current.enabled && loopRef.current.end > loopRef.current.start) {
            if (audioRef.current) {
              audioRef.current.currentTime = loopRef.current.start;
              audioRef.current.play().catch(() => undefined);
            }
          } else {
            setIsPlaying(false);
          }
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setDuration(el.duration);
          }
          el.volume = volume;
          el.playbackRate = playbackRate;
        }}
      />

      {/* TOP: Beat Upload, Metadata, Transport & Real Waveform */}
      <WaveformPlayer
        beat={project.beat}
        hasAudioBlob={Boolean(audioReadyUrl)}
        isAnalyzing={isAnalyzing}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        playbackRate={playbackRate}
        loop={project.loop}
        audioError={audioError}
        onUploadFile={handleUploadFile}
        onRemoveBeat={handleRemoveBeat}
        onTogglePlay={handleTogglePlay}
        onStop={handleStop}
        onRestart={handleRestart}
        onSeek={handleSeek}
        onVolumeChange={setVolume}
        onPlaybackRateChange={setPlaybackRate}
        onLoopChange={(next) => onChangeProject({ ...project, loop: next })}
        onUpdateBpm={(manualBpm) => {
          if (!project.beat) return;
          onChangeProject({ ...project, beat: { ...project.beat, manualBpm } });
        }}
        onUpdateKey={(manualKey) => {
          if (!project.beat) return;
          onChangeProject({ ...project, beat: { ...project.beat, manualKey } });
        }}
      />

      {/* Mobile pane switcher */}
      <div className="flex shrink-0 items-center border-b border-[#262632] bg-[#14141A] px-2 lg:hidden">
        {(
          [
            { id: 'sections', label: 'Sections' },
            { id: 'editor', label: 'Lyrics' },
            { id: 'rhymes', label: 'Rhymes' },
          ] as { id: MobilePane; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setMobilePane(item.id)}
            className={`relative flex-1 py-2.5 text-[13px] font-medium ${
              mobilePane === item.id ? 'text-[#F4F4F6]' : 'text-[#9A9AA8]'
            }`}
          >
            {item.label}
            {mobilePane === item.id && (
              <span className="absolute inset-x-4 bottom-0 h-[2px] bg-[#9875FF]" />
            )}
          </button>
        ))}
      </div>

      {/* THREE-PART DESKTOP WORKSPACE */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT PANE: Song structure & section navigation */}
        <aside
          aria-label="Song structure"
          className={`${
            mobilePane === 'sections' ? 'flex w-full' : 'hidden'
          } min-h-0 shrink-0 flex-col border-r border-[#262632] bg-[#14141A] lg:w-[230px] ${
            showLeftPane ? 'lg:flex' : 'lg:hidden'
          }`}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-[#262632] px-4 py-3">
            <span className="text-[12px] font-semibold tracking-wide text-[#9A9AA8]">
              Sections
            </span>
            <button
              type="button"
              onClick={() => setAddingSection((a) => !a)}
              aria-label="Add new song section"
              title="Add section"
              className="rounded p-1 text-[#9A9AA8] hover:bg-[#24242F] hover:text-[#F4F4F6]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {addingSection && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddSection(newSectionName);
              }}
              className="flex shrink-0 items-center gap-1.5 border-b border-[#262632] p-2.5"
            >
              <label htmlFor="new-section-input" className="sr-only">
                Section name
              </label>
              <input
                id="new-section-input"
                type="text"
                autoFocus
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setAddingSection(false);
                }}
                placeholder="e.g. Pre-Chorus"
                className="min-w-0 flex-1 rounded border border-[#9875FF] bg-[#101014] px-2 py-1 text-[12px] text-[#F4F4F6] placeholder-[#6E6E7D] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Confirm add section"
                className="rounded p-1 text-[#34D399] hover:bg-[#24242F]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>
          )}

          <nav className="min-h-0 flex-1 overflow-y-auto p-2" aria-label="Jump to section">
            <ul className="space-y-0.5">
              {project.sections.map((sec, idx) => {
                const isSelected = sec.id === activeSectionId;
                const nonEmpty = sec.lines.filter((l) => l.text.trim().length > 0).length;
                const scheme = schemesBySectionId[sec.id]?.pattern;
                const isRenaming = renamingSecId === sec.id;

                return (
                  <li
                    key={sec.id}
                    className={`group rounded-md px-2.5 py-2 transition-colors ${
                      isSelected ? 'bg-[#1F1F2B] text-[#F4F4F6]' : 'text-[#9A9AA8] hover:bg-[#1A1A23] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleRenameSection(sec.id, renameSecDraft);
                        }}
                        className="flex items-center gap-1"
                      >
                        <input
                          type="text"
                          autoFocus
                          aria-label="Rename section"
                          value={renameSecDraft}
                          onChange={(e) => setRenameSecDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setRenamingSecId(null);
                          }}
                          className="min-w-0 flex-1 rounded border border-[#9875FF] bg-[#101014] px-1.5 py-0.5 text-[12px] text-[#F4F4F6] focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Save section name"
                          className="rounded p-0.5 text-[#34D399]"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingSecId(null)}
                          aria-label="Cancel rename section"
                          className="rounded p-0.5 text-[#9A9AA8]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => scrollToSection(sec.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate text-[13px] font-medium">
                            {sec.name}
                          </div>
                          <div className="font-mono-tabular mt-0.5 flex items-center gap-1.5 text-[11px] text-[#6E6E7D]">
                            <span>
                              {nonEmpty} {nonEmpty === 1 ? 'line' : 'lines'}
                            </span>
                            {scheme && scheme !== 'Empty' && nonEmpty >= 2 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#9875FF]/90">{scheme}</span>
                              </>
                            )}
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                          <button
                            type="button"
                            onClick={() => handleMoveSection(sec.id, 'up')}
                            disabled={idx === 0}
                            aria-label={`Move ${sec.name} up`}
                            className="rounded p-0.5 text-[#6E6E7D] hover:text-[#F4F4F6] disabled:opacity-25"
                          >
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSection(sec.id, 'down')}
                            disabled={idx === project.sections.length - 1}
                            aria-label={`Move ${sec.name} down`}
                            className="rounded p-0.5 text-[#6E6E7D] hover:text-[#F4F4F6] disabled:opacity-25"
                          >
                            <ArrowDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingSecId(sec.id);
                              setRenameSecDraft(sec.name);
                            }}
                            aria-label={`Rename ${sec.name}`}
                            className="rounded p-0.5 text-[#6E6E7D] hover:text-[#F4F4F6]"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSection(sec.id)}
                            disabled={project.sections.length <= 1}
                            aria-label={`Delete ${sec.name}`}
                            className="rounded p-0.5 text-[#6E6E7D] hover:text-[#F87171] disabled:opacity-25"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Compact project notes */}
          <div className="shrink-0 border-t border-[#262632] p-3">
            <label
              htmlFor="studio-notes"
              className="block text-[11px] font-medium text-[#6E6E7D]"
            >
              Track notes
            </label>
            <textarea
              id="studio-notes"
              rows={3}
              value={project.notes}
              onChange={(e) => onChangeProject({ ...project, notes: e.target.value })}
              placeholder="Flow notes, mood, reference..."
              className="mt-1 w-full resize-none rounded border border-[#262632] bg-[#101014] px-2.5 py-1.5 text-[12px] text-[#D2D2DC] placeholder-[#555566] focus:border-[#9875FF] focus:outline-none"
            />
          </div>
        </aside>

        {/* CENTER PANE: Lyric Editor */}
        <div
          className={`${
            mobilePane === 'editor' ? 'flex' : 'hidden'
          } relative min-w-0 flex-1 flex-col lg:flex`}
        >
          <LyricEditor
            project={project}
            activeSectionId={activeSectionId}
            activeLineId={activeLineId}
            saveStatus={saveStatus}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
            highlightsByLineId={highlightsByLineId}
            schemesBySectionId={schemesBySectionId}
            onSelectLine={(secId, lnId) => {
              setActiveSectionId(secId);
              setActiveLineId(lnId);
            }}
            onRenameProject={(name) => onChangeProject({ ...project, name })}
            onUpdateLineText={handleUpdateLineText}
            onAddLineAfter={handleAddLineAfter}
            onInsertBlankLine={handleInsertBlankLine}
            onDeleteLine={handleDeleteLine}
            onMoveLine={handleMoveLine}
            onAddSection={handleAddSection}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onUpdatePreferences={handleUpdatePreferences}
            onNotify={onNotify}
            registerInputRef={registerInputRef}
            showLeftPane={showLeftPane}
            showRightPane={showRightPane}
            onToggleLeftPane={() => setShowLeftPane((v) => !v)}
            onToggleRightPane={() => setShowRightPane((v) => !v)}
          />
        </div>

        {/* RIGHT PANE: Live Czech Rhyme Engine */}
        <div
          className={`${
            mobilePane === 'rhymes' ? 'flex w-full' : 'hidden'
          } min-h-0 shrink-0 flex-col lg:w-[330px] xl:w-[360px] ${
            showRightPane ? 'lg:flex' : 'lg:hidden'
          }`}
        >
          <RhymePanel
            activeLineText={debouncedLineText}
            activeLineAnalysis={activeLineAnalysis}
            activeSectionName={activeSection?.name ?? ''}
            activeSectionScheme={
              activeSection ? schemesBySectionId[activeSection.id] ?? null : null
            }
            sectionRhymeGroups={sectionRhymeGroups}
            highlightWordsByGroupId={highlightWordsByGroupId}
            syllableWindow={project.preferences.syllableWindow}
            triggerMode={settings.triggerMode}
            customLexicon={customLexicon}
            onSyllableWindowChange={(w) =>
              handleUpdatePreferences({ syllableWindow: w })
            }
            onInsertWord={handleInsertWord}
            onCopyWord={handleCopyWord}
            onAddCustomWord={onAddCustomWord}
            manualQueryTrigger={null}
            onClearManualQueryTrigger={() => undefined}
          />
        </div>
      </div>
    </div>
  );
}
