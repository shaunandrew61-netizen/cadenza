import {
  AudioEnhancementSettings,
  EqualizerPresetId,
  NormalizationTargetLevel,
} from '../types/music';

export interface EqBandDefinition {
  index: 0 | 1 | 2 | 3 | 4 | 5;
  frequency: number;
  label: string;
  shortLabel: string;
  filterType: BiquadFilterType;
  q: number;
}

export const EQ_BANDS: readonly EqBandDefinition[] = [
  { index: 0, frequency: 60, label: '60 Hz', shortLabel: '60', filterType: 'lowshelf', q: 0.75 },
  { index: 1, frequency: 150, label: '150 Hz', shortLabel: '150', filterType: 'peaking', q: 1.1 },
  { index: 2, frequency: 400, label: '400 Hz', shortLabel: '400', filterType: 'peaking', q: 1.1 },
  { index: 3, frequency: 1000, label: '1 kHz', shortLabel: '1k', filterType: 'peaking', q: 1.1 },
  { index: 4, frequency: 2400, label: '2.4 kHz', shortLabel: '2.4k', filterType: 'peaking', q: 1.1 },
  { index: 5, frequency: 15000, label: '15 kHz', shortLabel: '15k', filterType: 'highshelf', q: 0.75 },
];

export interface EqPresetDefinition {
  id: Exclude<EqualizerPresetId, 'custom'>;
  label: string;
  description: string;
  bands: [number, number, number, number, number, number];
}

export const EQ_PRESETS: readonly EqPresetDefinition[] = [
  {
    id: 'flat',
    label: 'Flat',
    description: 'Uncolored studio reference response',
    bands: [0, 0, 0, 0, 0, 0],
  },
  {
    id: 'bass-boost',
    label: 'Bass Boost',
    description: 'Deep low-end punch with clean mids',
    bands: [6.5, 5.0, 1.0, 0, 0.5, 1.0],
  },
  {
    id: 'rnb',
    label: 'R&B & Soul',
    description: 'Warm sub-bass and silky vocal highs',
    bands: [5.0, 3.5, -1.0, 1.0, 2.5, 3.0],
  },
  {
    id: 'electronic',
    label: 'Electronic',
    description: 'Extended sub weight and crisp synth air',
    bands: [5.5, 4.0, -1.5, 0, 2.5, 5.0],
  },
  {
    id: 'vocal',
    label: 'Vocal',
    description: 'Forward lead vocals and lyric presence',
    bands: [-1.5, -1.0, 1.5, 4.5, 5.0, 2.0],
  },
  {
    id: 'acoustic',
    label: 'Acoustic',
    description: 'Natural string warmth and room detail',
    bands: [2.5, 2.0, 0.5, 2.0, 3.5, 4.0],
  },
  {
    id: 'rock',
    label: 'Rock',
    description: 'Driving kick drums and guitar bite',
    bands: [4.5, 3.0, -1.5, 1.5, 3.5, 4.5],
  },
  {
    id: 'late-night',
    label: 'Late Night',
    description: 'Full low-volume warmth with softened highs',
    bands: [3.5, 2.0, 0.5, 2.0, 1.0, -2.5],
  },
];

export interface NormalizationTargetDefinition {
  id: NormalizationTargetLevel;
  label: string;
  targetLufs: number;
  description: string;
}

export const NORMALIZATION_TARGETS: readonly NormalizationTargetDefinition[] = [
  {
    id: 'quiet',
    label: 'Quiet',
    targetLufs: -17,
    description: 'Gentle headroom for relaxed or late-night listening',
  },
  {
    id: 'normal',
    label: 'Normal',
    targetLufs: -14,
    description: 'Balanced studio streaming reference across all genres',
  },
  {
    id: 'loud',
    label: 'Loud',
    targetLufs: -11,
    description: 'Fuller perceived loudness for bustling environments',
  },
];

export function getNormalizationTargetLufs(target: NormalizationTargetLevel): number {
  const found = NORMALIZATION_TARGETS.find((item) => item.id === target);
  return found ? found.targetLufs : -14;
}

export const DEFAULT_AUDIO_ENHANCEMENT: AudioEnhancementSettings = {
  enabled: true,
  presetId: 'flat',
  bands: [0, 0, 0, 0, 0, 0],
  bassBoost: 0,
  vocalClarity: 0,
  preampDb: 0,
  loudnessNormalization: false,
  normalizationTarget: 'normal',
  crossfadeEnabled: false,
  crossfadeSeconds: 0,
};

export function sanitizeAudioEnhancement(raw: unknown): AudioEnhancementSettings {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_AUDIO_ENHANCEMENT;
  }

  const record = raw as Record<string, unknown>;
  const validPresetIds = new Set<string>([
    ...EQ_PRESETS.map((p) => p.id),
    'custom',
  ]);

  const rawBands = Array.isArray(record.bands) ? record.bands : DEFAULT_AUDIO_ENHANCEMENT.bands;
  const bands: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 6; i++) {
    const val = Number(rawBands[i]);
    bands[i] = Number.isFinite(val) ? Math.max(-12, Math.min(12, Math.round(val * 2) / 2)) : 0;
  }

  const clampNum = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  };

  const normTarget: NormalizationTargetLevel =
    record.normalizationTarget === 'quiet' ||
    record.normalizationTarget === 'normal' ||
    record.normalizationTarget === 'loud'
      ? record.normalizationTarget
      : 'normal';

  const presetCandidate = typeof record.presetId === 'string' ? record.presetId : '';

  return {
    enabled: typeof record.enabled === 'boolean' ? record.enabled : DEFAULT_AUDIO_ENHANCEMENT.enabled,
    presetId: validPresetIds.has(presetCandidate)
      ? (presetCandidate as EqualizerPresetId)
      : DEFAULT_AUDIO_ENHANCEMENT.presetId,
    bands,
    bassBoost: Math.round(clampNum(record.bassBoost, 0, 100, 0)),
    vocalClarity: Math.round(clampNum(record.vocalClarity, 0, 100, 0)),
    preampDb: Math.round(clampNum(record.preampDb, -6, 6, 0) * 2) / 2,
    loudnessNormalization:
      typeof record.loudnessNormalization === 'boolean' ? record.loudnessNormalization : false,
    normalizationTarget: normTarget,
    crossfadeEnabled:
      typeof record.crossfadeEnabled === 'boolean'
        ? record.crossfadeEnabled && clampNum(record.crossfadeSeconds, 0, 10, 0) > 0
        : false,
    crossfadeSeconds: Math.round(clampNum(record.crossfadeSeconds, 0, 10, 0)),
  };
}

/**
 * Evaluates composite EQ + enhancement gain (in dB) at an arbitrary frequency in Hz
 * so we can render an accurate, smooth logarithmic frequency response curve.
 */
export function evaluateCompositeGainDbAtFreq(
  freq: number,
  enhancement: AudioEnhancementSettings
): number {
  if (!enhancement.enabled) return 0;

  const logF = Math.log10(freq);
  let totalDb = 0;

  // 1. 6-band EQ contribution
  for (let i = 0; i < EQ_BANDS.length; i++) {
    const band = EQ_BANDS[i];
    const gain = enhancement.bands[i];
    if (gain === 0) continue;

    const logCenter = Math.log10(band.frequency);
    const deltaOctaves = (logF - logCenter) / Math.log10(2);

    if (band.filterType === 'lowshelf') {
      // Smooth sigmoid low-shelf transition
      const weight = 1 / (1 + Math.exp(deltaOctaves * 2.6));
      totalDb += gain * weight;
    } else if (band.filterType === 'highshelf') {
      // Smooth sigmoid high-shelf transition
      const weight = 1 / (1 + Math.exp(-deltaOctaves * 2.4));
      totalDb += gain * weight;
    } else {
      // Bell / peaking filter in log-frequency space
      const bandwidthOct = 1.05;
      const weight = Math.exp(-Math.pow(deltaOctaves / bandwidthOct, 2));
      totalDb += gain * weight;
    }
  }

  // 2. Bass Boost low-shelf contribution (centered ~85 Hz, up to +6.5 dB)
  if (enhancement.bassBoost > 0) {
    const boostDb = (enhancement.bassBoost / 100) * 6.5;
    const deltaOct = (logF - Math.log10(85)) / Math.log10(2);
    const weight = 1 / (1 + Math.exp(deltaOct * 2.4));
    totalDb += boostDb * weight;
  }

  // 3. Vocal Clarity presence bell contribution (centered ~2.8 kHz, up to +4.8 dB)
  if (enhancement.vocalClarity > 0) {
    const clarityDb = (enhancement.vocalClarity / 100) * 4.8;
    const deltaOct = (logF - Math.log10(2800)) / Math.log10(2);
    const weight = Math.exp(-Math.pow(deltaOct / 0.95, 2));
    totalDb += clarityDb * weight;
  }

  return Math.max(-14, Math.min(14, totalDb));
}

export interface EqCurveGeometry {
  linePath: string;
  areaPath: string;
  bandPoints: { x: number; y: number; gainDb: number }[];
  zeroY: number;
}

export function computeEqResponseCurveSvg(
  width: number,
  height: number,
  paddingX: number,
  paddingY: number,
  enhancement: AudioEnhancementSettings
): EqCurveGeometry {
  const minLogF = Math.log10(35);
  const maxLogF = Math.log10(18000);
  const innerW = width - paddingX * 2;
  const innerH = height - paddingY * 2;
  const zeroY = paddingY + innerH / 2;
  const maxRangeDb = 14;

  const dbToY = (db: number) => {
    const clamped = Math.max(-maxRangeDb, Math.min(maxRangeDb, db));
    return zeroY - (clamped / maxRangeDb) * (innerH / 2);
  };

  const sampleCount = 72;
  const coords: { x: number; y: number }[] = [];

  for (let i = 0; i < sampleCount; i++) {
    const t = i / (sampleCount - 1);
    const logF = minLogF + t * (maxLogF - minLogF);
    const freq = Math.pow(10, logF);
    const gainDb = evaluateCompositeGainDbAtFreq(freq, enhancement);
    coords.push({
      x: paddingX + t * innerW,
      y: dbToY(gainDb),
    });
  }

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const first = coords[0];
  const last = coords[coords.length - 1];
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${zeroY.toFixed(1)} L ${first.x.toFixed(
    1
  )} ${zeroY.toFixed(1)} Z`;

  const bandPoints = EQ_BANDS.map((band, idx) => {
    const logBand = Math.log10(band.frequency);
    const t = Math.max(0, Math.min(1, (logBand - minLogF) / (maxLogF - minLogF)));
    const x = paddingX + t * innerW;
    const compositeAtBand = evaluateCompositeGainDbAtFreq(band.frequency, enhancement);
    return {
      x,
      y: dbToY(compositeAtBand),
      gainDb: enhancement.enabled ? enhancement.bands[idx] : 0,
    };
  });

  return { linePath, areaPath, bandPoints, zeroY };
}

/**
 * Computes exact per-track ReplayGain adjustment (in dB) relative to the selected target LUFS.
 * Used directly by the Web Audio DSP graph for local files and scaled for streamed tracks.
 */
export function computeTrackNormalizationGainDb(
  measuredLufs: number | null | undefined,
  enhancement: AudioEnhancementSettings
): number {
  if (!enhancement.loudnessNormalization) return 0;

  const targetLufs = getNormalizationTargetLufs(enhancement.normalizationTarget);
  const effectiveSourceLufs =
    typeof measuredLufs === 'number' && Number.isFinite(measuredLufs)
      ? measuredLufs
      : -13.5;

  const rawDeltaDb = targetLufs - effectiveSourceLufs;
  return Math.max(-9.5, Math.min(7.5, Math.round(rawDeltaDb * 10) / 10));
}

/**
 * Computes effective 0-100 volume for the cross-origin YouTube IFrame player,
 * incorporating per-track Normalize Audio Volume (ReplayGain LUFS matching) and Preamp dB trim.
 */
export function computeEffectiveStreamVolume(
  baseVolume: number,
  enhancement: AudioEnhancementSettings,
  measuredLufs?: number | null
): number {
  if (baseVolume <= 0) return 0;

  let linear = baseVolume / 100;

  // Apply per-track Normalize Audio Volume independently of 6-band EQ bypass
  if (enhancement.loudnessNormalization) {
    const rawDeltaDb = computeTrackNormalizationGainDb(measuredLufs, enhancement);
    // Reserve -1.2 dB headroom ceiling so quiet masters (+dB) can be lifted cleanly without pegging 100%
    const streamDeltaDb = Math.max(-7.0, Math.min(6.0, rawDeltaDb * 0.68 - 1.2));
    linear = Math.pow(linear, 0.9) * Math.pow(10, streamDeltaDb / 20);
  }

  // Apply Preamp Gain when Equalizer & Sound Profile processing is active
  if (enhancement.enabled && enhancement.preampDb !== 0) {
    linear *= Math.pow(10, enhancement.preampDb / 20);
  }

  return Math.max(0, Math.min(100, Math.round(linear * 100)));
}
