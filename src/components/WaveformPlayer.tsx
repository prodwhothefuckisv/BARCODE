import { DragEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BeatMetadata, LoopRegion, MUSICAL_KEYS } from '../types/barcode';
import { formatTime, formatTimePrecise } from '../audio/audioAnalysis';
import { ConfirmModal } from './ConfirmModal';

interface WaveformPlayerProps {
  beat: BeatMetadata | null;
  hasAudioBlob: boolean;
  isAnalyzing: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playbackRate: number;
  loop: LoopRegion;
  audioError: string | null;
  onUploadFile: (file: File) => void;
  onRemoveBeat: () => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onRestart: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onPlaybackRateChange: (rate: number) => void;
  onLoopChange: (next: LoopRegion) => void;
  onUpdateBpm: (manualBpm: number | null) => void;
  onUpdateKey: (manualKey: string | null) => void;
}

export function WaveformPlayer({
  beat,
  hasAudioBlob,
  isAnalyzing,
  isPlaying,
  currentTime,
  duration,
  volume,
  playbackRate,
  loop,
  audioError,
  onUploadFile,
  onRemoveBeat,
  onTogglePlay,
  onStop,
  onRestart,
  onSeek,
  onVolumeChange,
  onPlaybackRateChange,
  onLoopChange,
  onUpdateBpm,
  onUpdateKey,
}: WaveformPlayerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [bpmEditing, setBpmEditing] = useState(false);
  const [bpmDraft, setBpmDraft] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [muted, setMuted] = useState(false);
  const prevVolumeRef = useRef(volume || 0.85);
  const dragModeRef = useRef<'none' | 'seek' | 'loopStart' | 'loopEnd'>('none');

  const effectiveDuration = duration > 0 ? duration : beat?.duration ?? 0;
  const effectiveBpm = beat?.manualBpm ?? beat?.detectedBpm ?? null;
  const effectiveKey = beat?.manualKey ?? beat?.detectedKey ?? null;

  // Draw real decoded PCM waveform on canvas
  const drawWaveform = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const peaks = beat?.peaks ?? [];
    const rect = container.getBoundingClientRect();
    const width = Math.max(100, Math.floor(rect.width));
    const height = Math.max(44, Math.floor(rect.height));
    const dpr = window.devicePixelRatio || 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const midY = height / 2;
    const progressRatio = effectiveDuration > 0 ? Math.min(1, Math.max(0, currentTime / effectiveDuration)) : 0;

    // Loop region shading
    if (loop.enabled && effectiveDuration > 0 && loop.end > loop.start) {
      const lx = (loop.start / effectiveDuration) * width;
      const rx = (loop.end / effectiveDuration) * width;
      ctx.fillStyle = 'rgba(152, 117, 255, 0.14)';
      ctx.fillRect(lx, 0, Math.max(2, rx - lx), height);

      // Subtle boundary lines
      ctx.fillStyle = '#9875FF';
      ctx.fillRect(lx, 0, 2, height);
      ctx.fillRect(rx - 2, 0, 2, height);
    }

    // Center zero hairline
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, midY, width, 1);

    if (peaks.length > 0) {
      const barStep = width / peaks.length;
      const barW = Math.max(1.5, Math.min(3.5, barStep * 0.68));
      const maxAmp = height * 0.44;

      for (let i = 0; i < peaks.length; i++) {
        const x = i * barStep;
        const barRatio = x / width;
        const amp = Math.max(2, peaks[i] * maxAmp);
        const insideLoop =
          loop.enabled &&
          effectiveDuration > 0 &&
          loop.end > loop.start &&
          barRatio >= loop.start / effectiveDuration &&
          barRatio <= loop.end / effectiveDuration;

        if (barRatio <= progressRatio) {
          ctx.fillStyle = '#9875FF';
        } else if (insideLoop) {
          ctx.fillStyle = '#6E8AE6';
        } else {
          ctx.fillStyle = '#383848';
        }
        ctx.fillRect(x, midY - amp, barW, amp * 2);
      }
    }

    // Playhead
    if (effectiveDuration > 0) {
      const px = progressRatio * width;
      ctx.fillStyle = '#F4F4F6';
      ctx.fillRect(Math.max(0, Math.min(width - 2, px - 1)), 0, 2, height);
    }
  }, [beat?.peaks, currentTime, effectiveDuration, loop]);

  useEffect(() => {
    drawWaveform();
  }, [drawWaveform]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => drawWaveform());
    ro.observe(container);
    return () => ro.disconnect();
  }, [drawWaveform]);

  // Pointer interactions for seeking and dragging loop boundaries
  const timeFromClientX = (clientX: number): number => {
    const container = containerRef.current;
    if (!container || effectiveDuration <= 0) return 0;
    const rect = container.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
    return ratio * effectiveDuration;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (effectiveDuration <= 0 || !hasAudioBlob) return;
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;

    if (loop.enabled && loop.end > loop.start) {
      const startX = (loop.start / effectiveDuration) * rect.width;
      const endX = (loop.end / effectiveDuration) * rect.width;
      if (Math.abs(x - startX) <= 10) {
        dragModeRef.current = 'loopStart';
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
      if (Math.abs(x - endX) <= 10) {
        dragModeRef.current = 'loopEnd';
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    dragModeRef.current = 'seek';
    e.currentTarget.setPointerCapture(e.pointerId);
    onSeek(timeFromClientX(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragModeRef.current === 'none' || effectiveDuration <= 0) return;
    const t = timeFromClientX(e.clientX);
    if (dragModeRef.current === 'seek') {
      onSeek(t);
    } else if (dragModeRef.current === 'loopStart') {
      const clamped = Math.min(t, Math.max(0, loop.end - 0.5));
      onLoopChange({ ...loop, start: clamped });
    } else if (dragModeRef.current === 'loopEnd') {
      const clamped = Math.max(t, Math.min(effectiveDuration, loop.start + 0.5));
      onLoopChange({ ...loop, end: clamped });
    }
  };

  const handlePointerUp = () => {
    dragModeRef.current = 'none';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  const commitBpm = () => {
    setBpmEditing(false);
    const cleaned = bpmDraft.trim().replace(',', '.');
    if (!cleaned) {
      onUpdateBpm(null);
      return;
    }
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed) && parsed >= 30 && parsed <= 300) {
      onUpdateBpm(Math.round(parsed * 10) / 10);
    }
  };

  const toggleMute = () => {
    if (muted || volume === 0) {
      setMuted(false);
      onVolumeChange(prevVolumeRef.current || 0.85);
    } else {
      prevVolumeRef.current = volume;
      setMuted(true);
      onVolumeChange(0);
    }
  };

  const handleSetLoopIn = () => {
    const start = currentTime;
    const end = loop.end > start + 0.5 ? loop.end : Math.min(effectiveDuration, start + 8);
    onLoopChange({ enabled: true, start, end });
  };

  const handleSetLoopOut = () => {
    const end = Math.max(0.5, currentTime);
    const start = loop.start < end - 0.5 ? loop.start : Math.max(0, end - 8);
    onLoopChange({ enabled: true, start, end });
  };

  const handleToggleLoop = () => {
    if (loop.enabled) {
      onLoopChange({ ...loop, enabled: false });
    } else {
      const start = loop.start >= 0 && loop.end > loop.start + 0.5 ? loop.start : 0;
      const end =
        loop.end > start + 0.5 && loop.end <= effectiveDuration
          ? loop.end
          : Math.min(effectiveDuration, start + Math.min(16, effectiveDuration || 16));
      onLoopChange({ enabled: true, start, end });
    }
  };

  return (
    <section
      aria-label="Beat player and audio controls"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingOver(true);
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={handleDrop}
      className={`border-b border-[#262632] bg-[#14141A] px-4 py-3 transition-colors sm:px-5 ${
        isDraggingOver ? 'ring-2 ring-inset ring-[#9875FF] bg-[#9875FF]/10' : ''
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".mp3,.wav,.m4a,.ogg,.flac,.aac,audio/*"
        className="hidden"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadFile(file);
          e.target.value = '';
        }}
      />

      {!beat ? (
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-[#343446] bg-[#1D1D26] px-3.5 py-2 text-[13px] font-medium text-[#F4F4F6] transition-colors hover:border-[#9875FF] hover:bg-[#24242F] disabled:opacity-60"
            >
              {isAnalyzing ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#9875FF]" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4 text-[#9875FF]" aria-hidden="true" />
              )}
              {isAnalyzing ? 'Analyzing audio...' : 'Upload Beat'}
            </button>
            <div className="text-[13px] text-[#9A9AA8]">
              Drop MP3, WAV, or M4A here — runs real BPM, key, and waveform analysis locally.
            </div>
          </div>
          {audioError && (
            <p role="alert" className="text-[12px] text-[#F87171]">
              {audioError}
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Top row: Transport + Metadata + File actions */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            {/* Transport buttons */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePlay}
                disabled={!hasAudioBlob}
                aria-label={isPlaying ? 'Pause instrumental' : 'Play instrumental'}
                title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#9875FF] text-[#101014] transition-colors hover:bg-[#A78AFF] disabled:opacity-40"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4 translate-x-[0.5px] fill-current" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={onStop}
                disabled={!hasAudioBlob}
                aria-label="Stop instrumental"
                title="Stop"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#9A9AA8] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6] disabled:opacity-40"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onRestart}
                disabled={!hasAudioBlob}
                aria-label="Restart from beginning"
                title="Restart"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#9A9AA8] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6] disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <div className="font-mono-tabular ml-2 whitespace-nowrap text-[13px] text-[#F4F4F6]">
                {formatTime(currentTime)}
                <span className="text-[#6E6E7D]"> / {formatTime(effectiveDuration)}</span>
              </div>
            </div>

            {/* Beat metadata: Filename, Format, BPM, Key */}
            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px]">
              <div className="flex min-w-0 items-center gap-2">
                <span className="max-w-[180px] truncate font-medium text-[#F4F4F6]">
                  {beat.fileName}
                </span>
                <span className="font-mono-tabular text-[#6E6E7D]">
                  {beat.fileFormat}
                </span>
              </div>

              {/* BPM control (supports decimal manual override) */}
              <div className="flex items-center gap-1.5">
                <span className="text-[#6E6E7D]">BPM</span>
                {bpmEditing ? (
                  <input
                    type="text"
                    inputMode="decimal"
                    value={bpmDraft}
                    autoFocus
                    aria-label="Manual BPM value"
                    onChange={(e) => setBpmDraft(e.target.value)}
                    onBlur={commitBpm}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitBpm();
                      if (e.key === 'Escape') setBpmEditing(false);
                    }}
                    className="font-mono-tabular w-16 rounded border border-[#9875FF] bg-[#101014] px-1.5 py-0.5 text-[12px] text-[#F4F4F6] focus:outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setBpmDraft(effectiveBpm ? String(effectiveBpm) : '');
                      setBpmEditing(true);
                    }}
                    title={
                      beat.manualBpm
                        ? `Manual BPM override (detected: ${beat.detectedBpm ?? 'none'}). Click to edit.`
                        : beat.bpmNote ?? 'Click to override BPM manually'
                    }
                    className="font-mono-tabular rounded px-1.5 py-0.5 text-[12px] font-semibold text-[#F4F4F6] transition-colors hover:bg-[#24242F] hover:text-[#9875FF]"
                  >
                    {effectiveBpm ? effectiveBpm.toFixed(effectiveBpm % 1 === 0 ? 0 : 1) : 'Set'}
                  </button>
                )}
                {beat.manualBpm ? (
                  <span className="text-[11px] text-[#5B8DEF]">manual</span>
                ) : beat.bpmConfidence === 'low' ? (
                  <span className="text-[11px] text-[#F59E0B]" title={beat.bpmNote ?? undefined}>
                    low conf.
                  </span>
                ) : beat.bpmConfidence === 'medium' ? (
                  <span className="text-[11px] text-[#9A9AA8]" title={beat.bpmNote ?? undefined}>
                    est.
                  </span>
                ) : null}
              </div>

              {/* Musical Key selector */}
              <div className="flex items-center gap-1.5">
                <label htmlFor="beat-key-select" className="text-[#6E6E7D]">
                  Key
                </label>
                <select
                  id="beat-key-select"
                  value={effectiveKey ?? ''}
                  onChange={(e) => onUpdateKey(e.target.value || null)}
                  title={
                    beat.keyCandidates.length > 0
                      ? `Top estimates: ${beat.keyCandidates.map((c) => `${c.key} (${c.score}%)`).join(', ')}`
                      : 'Select musical key'
                  }
                  className="rounded border border-transparent bg-transparent py-0.5 pr-1 text-[12px] font-semibold text-[#F4F4F6] hover:border-[#2E2E3D] hover:bg-[#1D1D26] focus:border-[#9875FF] focus:outline-none"
                >
                  <option value="" className="bg-[#16161C]">
                    Unknown
                  </option>
                  {MUSICAL_KEYS.map((k) => (
                    <option key={k} value={k} className="bg-[#16161C]">
                      {k}
                    </option>
                  ))}
                </select>
                {beat.manualKey ? (
                  <span className="text-[11px] text-[#5B8DEF]">manual</span>
                ) : beat.keyConfidence === 'low' ? (
                  <span className="text-[11px] text-[#F59E0B]">low conf.</span>
                ) : beat.keyScore ? (
                  <span className="font-mono-tabular text-[11px] text-[#6E6E7D]">
                    {beat.keyScore}%
                  </span>
                ) : null}
              </div>
            </div>

            {/* Secondary controls: Loop, Volume, Speed, Replace, Remove */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 border-r border-[#262632] pr-2">
                <button
                  type="button"
                  onClick={handleToggleLoop}
                  disabled={!hasAudioBlob}
                  aria-pressed={loop.enabled}
                  title="Toggle loop region"
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[12px] font-medium transition-colors ${
                    loop.enabled
                      ? 'bg-[#9875FF]/20 text-[#C4B0FF]'
                      : 'text-[#9A9AA8] hover:bg-[#24242F] hover:text-[#F4F4F6]'
                  }`}
                >
                  <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                  Loop
                </button>
                <button
                  type="button"
                  onClick={handleSetLoopIn}
                  disabled={!hasAudioBlob}
                  title="Set loop start at playhead"
                  className="font-mono-tabular rounded px-1.5 py-1 text-[11px] text-[#9A9AA8] hover:bg-[#24242F] hover:text-[#F4F4F6] disabled:opacity-40"
                >
                  In
                </button>
                <button
                  type="button"
                  onClick={handleSetLoopOut}
                  disabled={!hasAudioBlob}
                  title="Set loop end at playhead"
                  className="font-mono-tabular rounded px-1.5 py-1 text-[11px] text-[#9A9AA8] hover:bg-[#24242F] hover:text-[#F4F4F6] disabled:opacity-40"
                >
                  Out
                </button>
              </div>

              {/* Speed */}
              <label htmlFor="playback-rate" className="sr-only">
                Playback speed
              </label>
              <select
                id="playback-rate"
                value={playbackRate}
                onChange={(e) => onPlaybackRateChange(Number(e.target.value))}
                className="font-mono-tabular rounded bg-transparent px-1.5 py-1 text-[12px] text-[#9A9AA8] hover:bg-[#24242F] hover:text-[#F4F4F6] focus:outline-none"
                title="Playback speed"
              >
                <option value={0.5} className="bg-[#16161C]">0.5x</option>
                <option value={0.75} className="bg-[#16161C]">0.75x</option>
                <option value={0.9} className="bg-[#16161C]">0.9x</option>
                <option value={1} className="bg-[#16161C]">1.0x</option>
                <option value={1.15} className="bg-[#16161C]">1.15x</option>
                <option value={1.25} className="bg-[#16161C]">1.25x</option>
                <option value={1.5} className="bg-[#16161C]">1.5x</option>
              </select>

              {/* Volume */}
              <div className="hidden items-center gap-1.5 sm:flex">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted || volume === 0 ? 'Unmute audio' : 'Mute audio'}
                  className="rounded p-1 text-[#9A9AA8] hover:text-[#F4F4F6]"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={volume}
                  aria-label="Playback volume"
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setMuted(v === 0);
                    onVolumeChange(v);
                  }}
                  className="studio-range w-16"
                />
              </div>

              {/* Replace / Remove */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isAnalyzing}
                title="Replace instrumental (keeps lyrics)"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[12px] text-[#9A9AA8] hover:bg-[#24242F] hover:text-[#F4F4F6]"
              >
                {isAnalyzing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#9875FF]" aria-hidden="true" />
                ) : (
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Replace
              </button>
              <button
                type="button"
                onClick={() => setConfirmRemove(true)}
                aria-label="Remove instrumental"
                title="Remove beat"
                className="rounded p-1.5 text-[#9A9AA8] hover:bg-[#DC2626]/20 hover:text-[#F87171]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Real waveform canvas */}
          <div className="flex items-center gap-3">
            <div
              ref={containerRef}
              className="relative h-12 flex-1 overflow-hidden rounded-md border border-[#262632] bg-[#101014]"
            >
              {hasAudioBlob ? (
                <canvas
                  ref={canvasRef}
                  data-testid="waveform-canvas"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="h-full w-full cursor-pointer touch-none"
                />
              ) : (
                <div className="flex h-full items-center justify-between px-3 text-[12px] text-[#F59E0B]">
                  <span>
                    Audio file unavailable in this browser (lyrics preserved). Re-upload to
                    restore playback.
                  </span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="shrink-0 font-medium underline hover:text-white"
                  >
                    Re-upload
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Loop range readout or error */}
          {(loop.enabled && loop.end > loop.start) || audioError ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              {loop.enabled && loop.end > loop.start ? (
                <span className="font-mono-tabular text-[#C4B0FF]">
                  Loop region: {formatTimePrecise(loop.start)} → {formatTimePrecise(loop.end)} (
                  {(loop.end - loop.start).toFixed(1)}s) · Drag edges on waveform to adjust
                </span>
              ) : (
                <span />
              )}
              {audioError && (
                <span role="alert" className="text-[#F87171]">
                  {audioError}
                </span>
              )}
            </div>
          ) : null}
        </div>
      )}

      <ConfirmModal
        open={confirmRemove}
        title="Remove instrumental?"
        description="This detaches and deletes the audio file from this project. Your lyrics, sections, and notes will be preserved."
        confirmLabel="Remove Beat"
        destructive
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          onRemoveBeat();
        }}
      />
    </section>
  );
}
