import { AudioAnalysisResult, ConfidenceLevel } from '../types/barcode';

/**
 * Pure TypeScript audio DSP analysis:
 * - Real waveform peak extraction from decoded PCM samples
 * - Tempo (BPM) detection via onset energy flux + autocorrelation
 * - Musical key estimation via Goertzel chromagram + Krumhansl-Schmuckler profiles
 *
 * Works completely offline with zero external APIs.
 * Testable in Node without Web Audio DOM globals.
 */

const PITCH_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

// Krumhansl-Kessler tonal hierarchy profiles
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

/**
 * Extract normalized waveform peaks (0..1) from mono PCM samples.
 */
export function extractWaveformPeaks(samples: Float32Array, numPeaks = 280): number[] {
  if (samples.length === 0 || numPeaks <= 0) return [];
  const blockSize = Math.max(1, Math.floor(samples.length / numPeaks));
  const raw: number[] = new Array(numPeaks).fill(0);
  let maxVal = 0;

  for (let i = 0; i < numPeaks; i++) {
    const start = i * blockSize;
    const end = Math.min(samples.length, start + blockSize);
    if (start >= samples.length) break;

    let sumSq = 0;
    let peak = 0;
    for (let j = start; j < end; j++) {
      const v = Math.abs(samples[j]);
      if (v > peak) peak = v;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    // Blend peak & RMS for a balanced DAW-style waveform display
    const blended = peak * 0.58 + rms * 0.42;
    raw[i] = blended;
    if (blended > maxVal) maxVal = blended;
  }

  if (maxVal <= 1e-6) {
    return raw.map(() => 0.02);
  }
  return raw.map((v) => Math.max(0.03, Math.min(1, Number((v / maxVal).toFixed(3)))));
}

/**
 * Detect BPM using energy onset flux envelope + autocorrelation.
 * Returns null with an explanatory note when audio is too short, quiet, or ambiguous.
 */
export function detectBpmFromPcm(
  samples: Float32Array,
  sampleRate: number
): { bpm: number | null; confidence: ConfidenceLevel; note: string } {
  const duration = samples.length / sampleRate;
  if (duration < 2.5) {
    return {
      bpm: null,
      confidence: 'low',
      note: 'Audio clip is too short for reliable tempo detection. Enter BPM manually.',
    };
  }

  // Analyze up to 75 seconds from the most active portion (skipping very quiet intro if long)
  const maxSamples = Math.min(samples.length, Math.floor(sampleRate * 75));
  let offset = 0;
  if (samples.length > maxSamples && duration > 90) {
    offset = Math.floor(sampleRate * 15);
  }
  const endIdx = Math.min(samples.length, offset + maxSamples);
  const segLen = endIdx - offset;

  // Compute hop/window in samples (~10ms hop, ~20ms window)
  const hopSize = Math.max(64, Math.floor(sampleRate * 0.01));
  const envLen = Math.floor(segLen / hopSize);
  if (envLen < 120) {
    return {
      bpm: null,
      confidence: 'low',
      note: 'Insufficient rhythmic frames detected. Enter BPM manually.',
    };
  }

  const env = new Float32Array(envLen);
  let totalEnergy = 0;
  let prevEnergy = 0;

  // Simple 1-pole low-pass emphasizing kick/percussion energy (~300 Hz corner)
  const dt = 1 / sampleRate;
  const rc = 1 / (2 * Math.PI * 300);
  const alpha = dt / (rc + dt);
  let lp = 0;

  for (let frame = 0; frame < envLen; frame++) {
    const start = offset + frame * hopSize;
    const end = Math.min(endIdx, start + hopSize);
    let eLow = 0;
    let eFull = 0;
    for (let i = start; i < end; i++) {
      const s = samples[i];
      lp += alpha * (s - lp);
      eLow += lp * lp;
      eFull += s * s;
    }
    const rms = Math.sqrt((eLow * 0.65 + eFull * 0.35) / Math.max(1, end - start));
    totalEnergy += rms;
    const flux = Math.max(0, rms - prevEnergy);
    env[frame] = flux;
    prevEnergy = rms;
  }

  const meanEnergy = totalEnergy / envLen;
  if (meanEnergy < 0.002) {
    return {
      bpm: null,
      confidence: 'low',
      note: 'Audio level is too quiet to detect tempo reliably.',
    };
  }

  // Subtract mean & normalize onset envelope
  let envMean = 0;
  for (let i = 0; i < envLen; i++) envMean += env[i];
  envMean /= envLen;

  let envVar = 0;
  for (let i = 0; i < envLen; i++) {
    const d = env[i] - envMean;
    envVar += d * d;
  }
  const envStd = Math.sqrt(envVar / envLen);
  if (envStd < 1e-5) {
    return {
      bpm: null,
      confidence: 'low',
      note: 'No strong rhythmic transients found. Enter BPM manually.',
    };
  }

  const frameRate = sampleRate / hopSize;
  const minBpm = 65;
  const maxBpm = 185;
  const minLag = Math.max(2, Math.floor((60 * frameRate) / maxBpm));
  const maxLag = Math.min(Math.floor(envLen / 2), Math.ceil((60 * frameRate) / minBpm));

  if (maxLag <= minLag) {
    return {
      bpm: null,
      confidence: 'low',
      note: 'Clip duration too short to measure beat intervals.',
    };
  }

  // Compute autocorrelation across tempo lags
  const rawCorr = new Float32Array(maxLag + 1);
  let meanCorr = 0;
  let corrCount = 0;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    const limit = envLen - lag;
    for (let i = 0; i < limit; i++) {
      sum += (env[i] - envMean) * (env[i + lag] - envMean);
    }
    const c = sum / (limit * envVar / envLen);
    rawCorr[lag] = c;
    meanCorr += c;
    corrCount += 1;
  }
  meanCorr /= Math.max(1, corrCount);

  // Score each lag with harmonic reinforcement (0.5x, 2x) + subtle rap-range prior
  let bestLag = minLag;
  let bestWeighted = -Infinity;
  let bestRaw = -Infinity;
  let secondBest = -Infinity;

  for (let lag = minLag; lag <= maxLag; lag++) {
    const bpm = (60 * frameRate) / lag;
    // Slight preference for typical hip-hop / pop / electronic tempos (~112 BPM center)
    const prior = 1 + 0.14 * Math.exp(-Math.pow((bpm - 110) / 48, 2));
    const doubleLag = lag * 2;
    const halfLag = Math.round(lag / 2);

    let harmonicBoost = rawCorr[lag];
    if (doubleLag <= maxLag) harmonicBoost += Math.max(0, rawCorr[doubleLag]) * 0.3;
    if (halfLag >= minLag) harmonicBoost += Math.max(0, rawCorr[halfLag]) * 0.15;

    const weighted = harmonicBoost * prior;
    if (weighted > bestWeighted) {
      if (Math.abs(lag - bestLag) > 3) {
        secondBest = Math.max(secondBest, bestWeighted);
      }
      bestWeighted = weighted;
      bestRaw = rawCorr[lag];
      bestLag = lag;
    } else if (Math.abs(lag - bestLag) > 3 && weighted > secondBest) {
      secondBest = weighted;
    }
  }

  // Parabolic interpolation around bestLag for decimal BPM precision
  let refinedLag = bestLag;
  if (bestLag > minLag && bestLag < maxLag) {
    const y0 = rawCorr[bestLag - 1];
    const y1 = rawCorr[bestLag];
    const y2 = rawCorr[bestLag + 1];
    const denom = 2 * (y0 - 2 * y1 + y2);
    if (Math.abs(denom) > 1e-6) {
      const delta = (y0 - y2) / denom;
      if (Math.abs(delta) < 1) {
        refinedLag = bestLag + delta;
      }
    }
  }

  const bpm = Math.round(((60 * frameRate) / refinedLag) * 10) / 10;
  const prominence = bestRaw - meanCorr;
  const ratio = secondBest > 0 ? bestWeighted / secondBest : 2;

  let confidence: ConfidenceLevel;
  let note: string;
  if (bestRaw >= 0.32 && prominence >= 0.25 && ratio >= 1.16) {
    confidence = 'high';
    note = 'Strong rhythmic pulse detected.';
  } else if (bestRaw >= 0.16 && prominence >= 0.12) {
    confidence = 'medium';
    note = `Estimated tempo — may be half/double time (${(bpm / 2).toFixed(0)} or ${(bpm * 2).toFixed(0)} BPM).`;
  } else {
    confidence = 'low';
    note = 'Uncertain tempo estimate. Verify or enter BPM manually.';
  }

  return { bpm, confidence, note };
}

/** Goertzel algorithm power for a single target frequency on a windowed segment */
function goertzelPower(samples: Float32Array, start: number, len: number, sampleRate: number, freq: number): number {
  const omega = (2 * Math.PI * freq) / sampleRate;
  const coeff = 2 * Math.cos(omega);
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;

  for (let i = 0; i < len; i++) {
    // Hann window reduces spectral leakage across semitones
    const win = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (len - 1)));
    s0 = samples[start + i] * win + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }

  return Math.max(0, s1 * s1 + s2 * s2 - coeff * s1 * s2);
}

function pearsonCorrelation(x: number[], y: number[]): number {
  const n = x.length;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < n; i++) {
    mx += x[i];
    my += y[i];
  }
  mx /= n;
  my /= n;

  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = x[i] - mx;
    const b = y[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const denom = Math.sqrt(dx * dy);
  return denom > 1e-8 ? num / denom : 0;
}

/**
 * Estimate musical key via Goertzel chromagram (C2–B5) + Krumhansl-Schmuckler profiles.
 */
export function detectKeyFromPcm(
  samples: Float32Array,
  sampleRate: number
): {
  key: string | null;
  confidence: ConfidenceLevel;
  score: number;
  candidates: { key: string; score: number }[];
} {
  const windowLen = Math.min(samples.length, Math.max(2048, Math.floor(sampleRate * 0.28)));
  if (windowLen < 1024 || samples.length < 1024) {
    return { key: null, confidence: 'low', score: 0, candidates: [] };
  }

  // Analyze up to 18 evenly distributed windows for speed & harmonic coverage
  const numWindows = Math.min(18, Math.max(1, Math.floor(samples.length / windowLen)));
  const chroma = new Array<number>(12).fill(0);

  for (let w = 0; w < numWindows; w++) {
    const start = Math.floor(((samples.length - windowLen) * w) / Math.max(1, numWindows - 1));
    // Check energy to ignore pure silence frames
    let energy = 0;
    for (let i = 0; i < windowLen; i += 8) {
      energy += samples[start + i] * samples[start + i];
    }
    if (energy < 1e-5) continue;

    // MIDI 36 (C2, ~65 Hz) through MIDI 83 (B5, ~988 Hz)
    for (let midi = 36; midi <= 83; midi++) {
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      if (freq >= sampleRate * 0.45) continue;
      const p = goertzelPower(samples, start, windowLen, sampleRate, freq);
      // Slight octave weighting emphasizing bass & harmonic core (C3-C5)
      const weight = midi >= 48 && midi <= 72 ? 1.0 : 0.72;
      chroma[midi % 12] += Math.sqrt(p) * weight;
    }
  }

  const maxChroma = Math.max(...chroma);
  if (maxChroma <= 1e-6) {
    return { key: null, confidence: 'low', score: 0, candidates: [] };
  }
  const normChroma = chroma.map((v) => v / maxChroma);

  const scored: { key: string; corr: number }[] = [];
  for (let root = 0; root < 12; root++) {
    const rotated = normChroma.map((_, idx) => normChroma[(idx + root) % 12]);
    const majCorr = pearsonCorrelation(rotated, MAJOR_PROFILE);
    const minCorr = pearsonCorrelation(rotated, MINOR_PROFILE);
    scored.push({ key: `${PITCH_NAMES[root]} major`, corr: majCorr });
    scored.push({ key: `${PITCH_NAMES[root]} minor`, corr: minCorr });
  }

  scored.sort((a, b) => b.corr - a.corr);

  const best = scored[0];
  const second = scored[1];
  const gap = best.corr - second.corr;

  let confidence: ConfidenceLevel;
  if (best.corr >= 0.72 && gap >= 0.1) {
    confidence = 'high';
  } else if (best.corr >= 0.5 && gap >= 0.04) {
    confidence = 'medium';
  } else {
    confidence = 'low';
  }

  const toPct = (c: number) => Math.round(Math.max(0, Math.min(100, (c + 1) * 50)));

  return {
    key: best.key,
    confidence,
    score: toPct(best.corr),
    candidates: scored.slice(0, 3).map((s) => ({ key: s.key, score: toPct(s.corr) })),
  };
}

/** Mix an AudioBuffer down to mono Float32Array */
function mixToMono(audioBuffer: AudioBuffer): Float32Array {
  const numChannels = audioBuffer.numberOfChannels;
  const len = audioBuffer.length;
  if (numChannels === 1) {
    return audioBuffer.getChannelData(0);
  }
  const mono = new Float32Array(len);
  for (let ch = 0; ch < numChannels; ch++) {
    const data = audioBuffer.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      mono[i] += data[i] / numChannels;
    }
  }
  return mono;
}

/**
 * Decode an uploaded audio Blob via Web Audio API and extract waveform peaks,
 * estimated BPM, and estimated musical key.
 */
export async function analyzeAudioBlob(blob: Blob): Promise<AudioAnalysisResult> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Your browser does not support Web Audio decoding.');
  }

  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const mono = mixToMono(audioBuffer);
    const peaks = extractWaveformPeaks(mono, 300);
    const bpmResult = detectBpmFromPcm(mono, audioBuffer.sampleRate);
    const keyResult = detectKeyFromPcm(mono, audioBuffer.sampleRate);

    return {
      duration: audioBuffer.duration,
      sampleRate: audioBuffer.sampleRate,
      channels: audioBuffer.numberOfChannels,
      peaks,
      detectedBpm: bpmResult.bpm,
      bpmConfidence: bpmResult.confidence,
      bpmNote: bpmResult.note,
      detectedKey: keyResult.key,
      keyConfidence: keyResult.confidence,
      keyScore: keyResult.score,
      keyCandidates: keyResult.candidates,
    };
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

/** Format seconds as M:SS */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/** Format seconds as M:SS.d for precise loop boundaries */
export function formatTimePrecise(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00.0';
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${mins}:${whole.toString().padStart(2, '0')}.${tenths}`;
}

/** Validate uploaded audio file type */
export function validateAudioFile(file: File): { valid: boolean; format: string; error?: string } {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const allowedExts = new Set(['mp3', 'wav', 'm4a', 'ogg', 'flac', 'aac']);
  const allowedMimes = [
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/x-wav',
    'audio/wave',
    'audio/mp4',
    'audio/x-m4a',
    'audio/m4a',
    'audio/aac',
    'audio/ogg',
    'audio/flac',
  ];

  const hasValidExt = allowedExts.has(ext);
  const hasValidMime = file.type ? allowedMimes.includes(file.type.toLowerCase()) : false;

  if (!hasValidExt && !hasValidMime) {
    return {
      valid: false,
      format: ext.toUpperCase() || 'UNKNOWN',
      error: `Unsupported file format (.${ext || 'unknown'}). Upload an MP3, WAV, or M4A instrumental.`,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      format: ext.toUpperCase() || 'AUDIO',
      error: 'The selected file is empty.',
    };
  }

  if (file.size > 150 * 1024 * 1024) {
    return {
      valid: false,
      format: ext.toUpperCase() || 'AUDIO',
      error: 'File exceeds the 150 MB local storage limit.',
    };
  }

  return {
    valid: true,
    format: ext ? ext.toUpperCase() : file.type.split('/')[1]?.toUpperCase() || 'AUDIO',
  };
}
