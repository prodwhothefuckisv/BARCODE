import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectBpmFromPcm,
  detectKeyFromPcm,
  extractWaveformPeaks,
} from './audioAnalysis';

function makeClickTrack(bpm: number, durationSec: number, sampleRate = 22050): Float32Array {
  const len = Math.floor(durationSec * sampleRate);
  const out = new Float32Array(len);
  const beatInterval = (60 / bpm) * sampleRate;

  for (let beat = 0; beat * beatInterval < len; beat++) {
    const start = Math.floor(beat * beatInterval);
    const pulseLen = Math.min(len - start, Math.floor(sampleRate * 0.09));
    for (let i = 0; i < pulseLen; i++) {
      // Punchy exponentially decaying 90Hz kick sine
      const t = i / sampleRate;
      const env = Math.exp(-t * 32);
      out[start + i] += Math.sin(2 * Math.PI * 90 * t) * env * 0.9;
    }
  }
  return out;
}

function makeChordSignal(freqs: number[], durationSec: number, sampleRate = 22050): Float32Array {
  const len = Math.floor(durationSec * sampleRate);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    let sum = 0;
    for (const f of freqs) {
      sum += Math.sin(2 * Math.PI * f * t);
    }
    out[i] = (sum / freqs.length) * 0.5;
  }
  return out;
}

test('extractWaveformPeaks normalizes real peaks and handles silence', () => {
  const silence = new Float32Array(4000);
  const silentPeaks = extractWaveformPeaks(silence, 20);
  assert.equal(silentPeaks.length, 20);
  assert.ok(silentPeaks.every((p) => p >= 0 && p <= 0.05));

  const track = makeClickTrack(100, 4, 11025);
  const peaks = extractWaveformPeaks(track, 60);
  assert.equal(peaks.length, 60);
  const maxPeak = Math.max(...peaks);
  assert.ok(maxPeak >= 0.98 && maxPeak <= 1.0);
});

test('detectBpmFromPcm accurately estimates 92 BPM and 128 BPM kick tracks', () => {
  const slow = makeClickTrack(92, 12, 22050);
  const resSlow = detectBpmFromPcm(slow, 22050);
  assert.ok(resSlow.bpm !== null, 'Expected BPM for 92 BPM click track');
  assert.ok(Math.abs(resSlow.bpm - 92) <= 2.5, `Expected ~92 BPM, got ${resSlow.bpm}`);

  const fast = makeClickTrack(128, 12, 22050);
  const resFast = detectBpmFromPcm(fast, 22050);
  assert.ok(resFast.bpm !== null, 'Expected BPM for 128 BPM click track');
  assert.ok(Math.abs(resFast.bpm - 128) <= 2.5, `Expected ~128 BPM, got ${resFast.bpm}`);
});

test('detectBpmFromPcm reports uncertainty honestly for too-short or silent audio', () => {
  const short = makeClickTrack(100, 1.0, 22050);
  const resShort = detectBpmFromPcm(short, 22050);
  assert.equal(resShort.bpm, null);
  assert.equal(resShort.confidence, 'low');

  const silence = new Float32Array(22050 * 6);
  const resSilence = detectBpmFromPcm(silence, 22050);
  assert.equal(resSilence.bpm, null);
});

test('detectKeyFromPcm identifies C major and A minor harmonic signals', () => {
  // Strong C major triad (C3, E3, G3, C4, G4)
  const cMajor = makeChordSignal([130.81, 164.81, 196.0, 261.63, 392.0], 3, 22050);
  const resC = detectKeyFromPcm(cMajor, 22050);
  assert.equal(resC.key, 'C major', `Expected C major, got ${resC.key}`);

  // Strong A minor triad + harmonic scale degrees (A2, C3, E3, A3, E4, F4)
  const aMinor = makeChordSignal([110.0, 130.81, 164.81, 220.0, 329.63, 349.23], 3, 22050);
  const resA = detectKeyFromPcm(aMinor, 22050);
  assert.equal(resA.key, 'A minor', `Expected A minor, got ${resA.key}`);
});
