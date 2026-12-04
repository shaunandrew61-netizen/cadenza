import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioLines, RotateCcw } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import {
  DEFAULT_AUDIO_ENHANCEMENT,
  EQ_BANDS,
  EQ_PRESETS,
  NORMALIZATION_TARGETS,
  computeEqResponseCurveSvg,
  evaluateCompositeGainDbAtFreq,
  getNormalizationTargetLufs,
} from '../utils/audioEqualizer';
import { EqualizerPresetId, NormalizationTargetLevel } from '../types/music';

function formatSignedDb(val: number, includeUnit = false): string {
  const rounded = Math.abs(val) < 0.05 ? 0 : val;
  const prefix = rounded > 0 ? '+' : '';
  return `${prefix}${rounded.toFixed(1)}${includeUnit ? ' dB' : ''}`;
}

const SPECTRUM_BAR_COUNT = 28;
const SPECTRUM_FREQS = Array.from({ length: SPECTRUM_BAR_COUNT }, (_, idx) => {
  const t = idx / (SPECTRUM_BAR_COUNT - 1);
  const minLog = Math.log10(42);
  const maxLog = Math.log10(16500);
  return Math.pow(10, minLog + t * (maxLog - minLog));
});

export const EqualizerPanel: React.FC = () => {
  const {
    settings,
    updateAudioEnhancement,
    sampleAudioSpectrum,
    activeTrackLoudnessLufs,
    activeTrackNormalizationDb,
    isPlaying,
    currentTrack,
  } = usePlayer();

  const enhancement = settings.audioEnhancement;
  const [spectrumLevels, setSpectrumLevels] = useState<number[]>(() =>
    new Array(SPECTRUM_BAR_COUNT).fill(0)
  );
  const draggingBandRef = useRef<number | null>(null);

  const isModifiedFromDefault = useMemo(() => {
    if (enhancement.presetId !== 'flat') return true;
    if (enhancement.bassBoost !== 0 || enhancement.vocalClarity !== 0) return true;
    if (enhancement.preampDb !== 0) return true;
    return enhancement.bands.some((b) => b !== 0);
  }, [enhancement]);

  const activePresetDescription = useMemo(() => {
    if (!enhancement.enabled) {
      return 'Sound processing bypassed — playing uncolored source audio.';
    }
    if (enhancement.presetId === 'custom') {
      return 'Custom sound profile shaped manually.';
    }
    const found = EQ_PRESETS.find((p) => p.id === enhancement.presetId);
    return found ? found.description : 'Uncolored studio reference response';
  }, [enhancement.enabled, enhancement.presetId]);

  // Animate subtle frequency analyzer bars inside the response display when playing
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!isPlaying || !currentTrack || prefersReducedMotion) {
      setSpectrumLevels(new Array(SPECTRUM_BAR_COUNT).fill(0));
      return;
    }

    let rafId = 0;
    let lastTick = 0;

    const tick = (timestamp: number) => {
      if (timestamp - lastTick >= 55) {
        lastTick = timestamp;
        const realBins = sampleAudioSpectrum();

        if (realBins && realBins.length > 0) {
          const next = SPECTRUM_FREQS.map((_, i) => {
            const binIdx = Math.min(
              realBins.length - 1,
              Math.floor((i / SPECTRUM_BAR_COUNT) * (realBins.length * 0.78))
            );
            return Math.min(1, (realBins[binIdx] || 0) / 255);
          });
          setSpectrumLevels(next);
        } else {
          // Musical envelope weighted by active composite EQ curve for cross-origin streams
          const tSec = timestamp / 1000;
          const next = SPECTRUM_FREQS.map((freq, i) => {
            const gainDb = evaluateCompositeGainDbAtFreq(freq, enhancement);
            const eqWeight = Math.max(0.22, Math.min(1.45, 1 + gainDb / 18));
            const waveA = Math.sin(tSec * 4.1 + i * 0.55) * 0.5 + 0.5;
            const waveB = Math.sin(tSec * 6.7 - i * 0.37) * 0.5 + 0.5;
            const naturalRollOff = 1 - (i / SPECTRUM_BAR_COUNT) * 0.36;
            const raw = (0.18 + waveA * 0.36 + waveB * 0.24) * naturalRollOff * eqWeight;
            return Math.max(0.06, Math.min(0.92, raw));
          });
          setSpectrumLevels(next);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, currentTrack, enhancement, sampleAudioSpectrum]);

  const curveSvg = useMemo(
    () => computeEqResponseCurveSvg(600, 148, 38, 18, enhancement),
    [enhancement]
  );

  const handleSelectPreset = (presetId: Exclude<EqualizerPresetId, 'custom'>) => {
    const preset = EQ_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    updateAudioEnhancement({
      enabled: true,
      presetId: preset.id,
      bands: [...preset.bands] as [number, number, number, number, number, number],
    });
  };

  const setBandGain = useCallback(
    (bandIndex: number, rawDb: number) => {
      const snapped = Math.max(-12, Math.min(12, Math.round(rawDb * 2) / 2));
      const nextBands = [...enhancement.bands] as [
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      nextBands[bandIndex] = snapped;
      updateAudioEnhancement({
        enabled: true,
        presetId: 'custom',
        bands: nextBands,
      });
    },
    [enhancement.bands, updateAudioEnhancement]
  );

  const updateFaderFromPointer = (bandIndex: number, clientY: number, rect: DOMRect) => {
    const padPx = 12;
    const usableHeight = Math.max(1, rect.height - padPx * 2);
    const clampedY = Math.max(0, Math.min(usableHeight, clientY - rect.top - padPx));
    const ratio = 1 - clampedY / usableHeight; // 1 at top (+12dB), 0 at bottom (-12dB)
    const db = ratio * 24 - 12;
    setBandGain(bandIndex, db);
  };

  const handleResetAll = () => {
    updateAudioEnhancement({
      ...DEFAULT_AUDIO_ENHANCEMENT,
      enabled: enhancement.enabled,
      loudnessNormalization: enhancement.loudnessNormalization,
      normalizationTarget: enhancement.normalizationTarget,
      crossfadeEnabled: enhancement.crossfadeEnabled,
      crossfadeSeconds: enhancement.crossfadeSeconds,
    });
  };

  return (
    <section className="rounded-3xl bg-[#17132B] border border-white/[0.06] p-5 sm:p-6 space-y-6">
      {/* Header & Master Bypass Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <AudioLines className="w-4 h-4 text-[var(--primary)] shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-white">Equalizer & Sound Profile</h2>
            <p className="text-xs text-slate-400 mt-0.5">{activePresetDescription}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!isModifiedFromDefault}
            onClick={handleResetAll}
            className="min-h-[36px] px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/12 disabled:opacity-35 text-xs font-medium text-slate-200 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Flat Reset</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-label="Enable Equalizer and Audio Enhancements"
            aria-checked={enhancement.enabled}
            onClick={() => updateAudioEnhancement({ enabled: !enhancement.enabled })}
            className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 flex items-center ${
              enhancement.enabled ? 'bg-[var(--primary)] justify-end' : 'bg-white/12 justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
          </button>
        </div>
      </div>

      {/* Sound Profile Preset Selector */}
      <div
        role="radiogroup"
        aria-label="Sound profile presets"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
      >
        {EQ_PRESETS.map((preset) => {
          const active = enhancement.enabled && enhancement.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => handleSelectPreset(preset.id)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[var(--primary)] text-white font-semibold shadow-sm'
                  : 'bg-[#100D20] hover:bg-[#1A0B2E] text-slate-300 hover:text-white border border-white/[0.07]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}

        {enhancement.presetId === 'custom' && (
          <button
            type="button"
            role="radio"
            aria-checked={enhancement.enabled}
            onClick={() => updateAudioEnhancement({ enabled: true })}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              enhancement.enabled
                ? 'bg-[var(--primary)] text-white shadow-sm'
                : 'bg-[#100D20] text-slate-300 border border-white/[0.07]'
            }`}
          >
            Custom
          </button>
        )}
      </div>

      {/* Visual Frequency Response Curve + 6-Band Parametric/Graphic Console */}
      <div
        className={`rounded-2xl bg-[#100D20] border border-white/[0.07] p-4 sm:p-5 space-y-5 transition-opacity ${
          enhancement.enabled ? 'opacity-100' : 'opacity-55'
        }`}
      >
        {/* Logarithmic Frequency Response Graph */}
        <div className="w-full overflow-hidden">
          <svg
            viewBox="0 0 600 148"
            className="w-full h-32 sm:h-36 block select-none"
            aria-label="Frequency response curve"
          >
            <defs>
              <linearGradient id="velotune-eq-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.34" />
                <stop offset="50%" stopColor="var(--primary)" stopOpacity="0.08" />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.24" />
              </linearGradient>
            </defs>

            {/* Reference dB Grid Lines */}
            <line
              x1="38"
              y1="25"
              x2="584"
              y2="25"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />
            <line
              x1="38"
              y1={curveSvg.zeroY}
              x2="584"
              y2={curveSvg.zeroY}
              stroke="rgba(255,255,255,0.14)"
              strokeDasharray="3 4"
              strokeWidth="1"
            />
            <line
              x1="38"
              y1="123"
              x2="584"
              y2="123"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />

            {/* dB Scale Readouts */}
            <text
              x="4"
              y="29"
              fill="#64748b"
              fontSize="10"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              +12
            </text>
            <text
              x="4"
              y={curveSvg.zeroY + 3.5}
              fill="#94a3b8"
              fontSize="10"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              0dB
            </text>
            <text
              x="4"
              y="126"
              fill="#64748b"
              fontSize="10"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              -12
            </text>

            {/* Subtle Real-Time Spectrum Analyzer Bars */}
            {enhancement.enabled &&
              spectrumLevels.map((lvl, idx) => {
                if (lvl <= 0.01) return null;
                const barSlotW = (584 - 38) / SPECTRUM_BAR_COUNT;
                const barW = Math.max(4, barSlotW - 5);
                const x = 38 + idx * barSlotW + 2.5;
                const barH = Math.max(2, lvl * 96);
                const y = 128 - barH;
                return (
                  <rect
                    key={idx}
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx="2"
                    fill="var(--primary)"
                    fillOpacity="0.16"
                  />
                );
              })}

            {/* Composite Response Fill & Curve */}
            <path d={curveSvg.areaPath} fill="url(#velotune-eq-area)" />
            <path
              d={curveSvg.linePath}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Band Anchor Nodes */}
            {curveSvg.bandPoints.map((pt, idx) => (
              <g key={EQ_BANDS[idx].frequency}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="5.5"
                  fill="#080713"
                  stroke="var(--primary)"
                  strokeWidth="2.2"
                />
                <circle cx={pt.x} cy={pt.y} r="2" fill="#ffffff" />
              </g>
            ))}
          </svg>
        </div>

        {/* 6-Band Tactile Center-Zero Studio Faders */}
        <div className="grid grid-cols-6 gap-1 sm:gap-3 pt-1">
          {EQ_BANDS.map((band, idx) => {
            const gain = enhancement.bands[idx];
            const clampedGain = Math.max(-12, Math.min(12, gain));
            // SVG fader geometry: height 148, top pad 12, bottom pad 12 -> usable 124, center 74
            const centerY = 74;
            const thumbY = centerY - (clampedGain / 12) * 62;
            const fillY = Math.min(centerY, thumbY);
            const fillHeight = Math.max(1.5, Math.abs(thumbY - centerY));

            return (
              <div key={band.frequency} className="flex flex-col items-center select-none">
                <button
                  type="button"
                  title="Tap to reset band to 0 dB"
                  onClick={() => setBandGain(idx, 0)}
                  className={`font-mono tabular-nums text-[11px] font-medium px-1 py-0.5 rounded transition-colors ${
                    gain !== 0 ? 'text-white hover:text-[var(--primary)]' : 'text-slate-500'
                  }`}
                >
                  {formatSignedDb(gain)}
                </button>

                <div
                  role="slider"
                  tabIndex={0}
                  aria-label={`${band.label} equalizer band`}
                  aria-valuemin={-12}
                  aria-valuemax={12}
                  aria-valuenow={gain}
                  aria-valuetext={`${formatSignedDb(gain, true)} at ${band.label}`}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    draggingBandRef.current = idx;
                    updateFaderFromPointer(idx, e.clientY, e.currentTarget.getBoundingClientRect());
                  }}
                  onPointerMove={(e) => {
                    if (draggingBandRef.current !== idx) return;
                    updateFaderFromPointer(idx, e.clientY, e.currentTarget.getBoundingClientRect());
                  }}
                  onPointerUp={(e) => {
                    if (draggingBandRef.current === idx) {
                      draggingBandRef.current = null;
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
                      e.preventDefault();
                      setBandGain(idx, gain + 0.5);
                    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
                      e.preventDefault();
                      setBandGain(idx, gain - 0.5);
                    } else if (e.key === '0') {
                      e.preventDefault();
                      setBandGain(idx, 0);
                    } else if (e.key === 'Home') {
                      e.preventDefault();
                      setBandGain(idx, -12);
                    } else if (e.key === 'End') {
                      e.preventDefault();
                      setBandGain(idx, 12);
                    }
                  }}
                  className="w-full min-w-[44px] h-36 sm:h-40 flex items-center justify-center cursor-ns-resize touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded-xl"
                >
                  <svg viewBox="0 0 44 148" className="w-11 h-full overflow-visible">
                    {/* Subtle dB Tick Marks */}
                    {[12, 43, 74, 105, 136].map((tickY) => (
                      <line
                        key={tickY}
                        x1={tickY === 74 ? 9 : 13}
                        y1={tickY}
                        x2={tickY === 74 ? 35 : 31}
                        y2={tickY}
                        stroke={
                          tickY === 74 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.07)'
                        }
                        strokeWidth="1"
                      />
                    ))}

                    {/* Recessed Fader Slot */}
                    <rect
                      x="19.5"
                      y="12"
                      width="5"
                      height="124"
                      rx="2.5"
                      fill="rgba(255,255,255,0.09)"
                    />

                    {/* Bi-Directional Boost / Cut Bar from 0 dB Center */}
                    {Math.abs(clampedGain) > 0.05 && (
                      <rect
                        x="19.5"
                        y={fillY}
                        width="5"
                        height={fillHeight}
                        rx="2.5"
                        fill="var(--primary)"
                      />
                    )}

                    {/* Studio Fader Cap */}
                    <rect
                      x="10"
                      y={thumbY - 7}
                      width="24"
                      height="14"
                      rx="5"
                      fill="#f8fafc"
                      stroke="rgba(15,23,42,0.45)"
                      strokeWidth="1"
                    />
                    <line
                      x1="15"
                      y1={thumbY}
                      x2="29"
                      y2={thumbY}
                      stroke="#0f172a"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                <span className="mt-1 text-xs font-semibold text-slate-200 whitespace-nowrap">
                  {band.shortLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tone Shaping Controls */}
      <div className="pt-5 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-5">
        {/* Bass Boost */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-white">Bass Boost</p>
              <p className="text-xs text-slate-400">Deep 85 Hz low-end punch</p>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-200">
              {enhancement.bassBoost}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            aria-label="Bass Boost percentage"
            value={enhancement.bassBoost}
            onChange={(e) =>
              updateAudioEnhancement({
                enabled: true,
                bassBoost: Number(e.target.value),
              })
            }
            className="w-full h-1.5 rounded-full bg-white/12 accent-[var(--primary)] cursor-pointer"
          />
        </div>

        {/* Vocal Clarity */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-white">Vocal Clarity</p>
              <p className="text-xs text-slate-400">Harmonic vocal &amp; lyric presence</p>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-200">
              {enhancement.vocalClarity}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            aria-label="Vocal Clarity percentage"
            value={enhancement.vocalClarity}
            onChange={(e) =>
              updateAudioEnhancement({
                enabled: true,
                vocalClarity: Number(e.target.value),
              })
            }
            className="w-full h-1.5 rounded-full bg-white/12 accent-[var(--primary)] cursor-pointer"
          />
        </div>

        {/* Preamp Output Trim */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-white">Preamp Gain</p>
              <p className="text-xs text-slate-400">Master output headroom trim</p>
            </div>
            <button
              type="button"
              onClick={() => updateAudioEnhancement({ preampDb: 0 })}
              title="Tap to reset preamp to 0.0 dB"
              className="font-mono tabular-nums text-xs font-semibold text-slate-200 hover:text-[var(--primary)] transition-colors"
            >
              {formatSignedDb(enhancement.preampDb, true)}
            </button>
          </div>
          <input
            type="range"
            min={-6}
            max={6}
            step={0.5}
            aria-label="Preamp Gain in decibels"
            value={enhancement.preampDb}
            onChange={(e) =>
              updateAudioEnhancement({
                enabled: true,
                preampDb: Number(e.target.value),
              })
            }
            className="w-full h-1.5 rounded-full bg-white/12 accent-[var(--primary)] cursor-pointer"
          />
        </div>
      </div>

      {/* Normalize Audio Volume Across Queue */}
      <div className="pt-5 border-t border-white/[0.06] space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-white">Normalize Audio Volume</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Ensure a consistent volume level across all tracks in the queue by balancing loud and
              quiet masters.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="Normalize Audio Volume"
            aria-checked={enhancement.loudnessNormalization}
            onClick={() =>
              updateAudioEnhancement({
                loudnessNormalization: !enhancement.loudnessNormalization,
              })
            }
            className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 flex items-center ${
              enhancement.loudnessNormalization
                ? 'bg-[var(--primary)] justify-end'
                : 'bg-white/12 justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
          </button>
        </div>

        {enhancement.loudnessNormalization && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-300">Target Volume Level</p>
              <p className="text-xs text-slate-400 font-mono tabular-nums">
                <span>
                  Target {getNormalizationTargetLufs(enhancement.normalizationTarget)} LUFS
                </span>
                {currentTrack && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span>
                      Active track {formatSignedDb(activeTrackNormalizationDb, true)}
                      {activeTrackLoudnessLufs !== null
                        ? ` (${activeTrackLoudnessLufs.toFixed(1)} LUFS)`
                        : ''}
                    </span>
                  </>
                )}
              </p>
            </div>

            <div
              role="radiogroup"
              aria-label="Target volume level"
              className="inline-flex items-center gap-1 p-1 rounded-full bg-[#100D20] border border-white/[0.08] self-start"
            >
              {NORMALIZATION_TARGETS.map((target) => {
                const selected = enhancement.normalizationTarget === target.id;
                return (
                  <button
                    key={target.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    title={target.description}
                    onClick={() =>
                      updateAudioEnhancement({
                        normalizationTarget: target.id as NormalizationTargetLevel,
                      })
                    }
                    className={`min-h-[36px] px-3.5 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      selected
                        ? 'bg-[var(--primary)] text-white font-semibold shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {target.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500 leading-relaxed">
        Multi-band EQ sculpts offline audio files directly · Normalize Audio Volume and Preamp Gain
        apply across all tracks in your queue.
      </p>
    </section>
  );
};
