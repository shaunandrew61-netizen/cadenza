import { sanitizeDisplayUrl } from './security';

export interface DynamicThemePalette {
  primaryHex: string;
  primaryRgb: string;
  accentRgba: string;
}

export interface AccentPresetOption {
  id: string;
  label: string;
  hex: string;
}

export const ACCENT_PRESETS: AccentPresetOption[] = [
  { id: 'sonara-purple', label: 'Velo Tune Purple', hex: '#8a2be2' },
  { id: 'neon-magenta', label: 'Neon Magenta', hex: '#d946ef' },
  { id: 'violet', label: 'Astral Violet', hex: '#7c3aed' },
  { id: 'cyan', label: 'Cyber Cyan', hex: '#06b6d4' },
  { id: 'amber', label: 'Solar Amber', hex: '#f59e0b' },
];

export function buildPaletteFromHex(hex: string): DynamicThemePalette {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return {
        primaryHex: `#${clean.toLowerCase()}`,
        primaryRgb: `${r}, ${g}, ${b}`,
        accentRgba: `rgba(${r}, ${g}, ${b}, 0.18)`,
      };
    }
  }
  return DEFAULT_PALETTE;
}

const DEFAULT_PALETTE: DynamicThemePalette = {
  primaryHex: '#8a2be2',
  primaryRgb: '138, 43, 226',
  accentRgba: 'rgba(138, 43, 226, 0.18)',
};

const FALLBACK_HUES = [271, 292, 258, 280, 196, 218, 322, 245];

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (h >= 0 && h < 60) {
    r1 = c;
    g1 = x;
  } else if (h >= 60 && h < 120) {
    r1 = x;
    g1 = c;
  } else if (h >= 120 && h < 180) {
    g1 = c;
    b1 = x;
  } else if (h >= 180 && h < 240) {
    g1 = x;
    b1 = c;
  } else if (h >= 240 && h < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rN = r / 255;
  const gN = g / 255;
  const bN = b / 255;
  const max = Math.max(rN, gN, bN);
  const min = Math.min(rN, gN, bN);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === rN) {
      h = ((gN - bN) / delta) % 6;
    } else if (max === gN) {
      h = (bN - rN) / delta + 2;
    } else {
      h = (rN - gN) / delta + 4;
    }
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return [h, s, l];
}

function buildPaletteFromHue(hue: number, sat = 0.78, light = 0.63): DynamicThemePalette {
  const [r, g, b] = hslToRgb(hue, sat, light);
  const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  return {
    primaryHex: hex,
    primaryRgb: `${r}, ${g}, ${b}`,
    accentRgba: `rgba(${r}, ${g}, ${b}, 0.16)`,
  };
}

function fallbackPaletteFromSeed(seed: string): DynamicThemePalette {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const hue = FALLBACK_HUES[Math.abs(hash) % FALLBACK_HUES.length];
  return buildPaletteFromHue(hue);
}

export function applyPaletteToDocument(palette: DynamicThemePalette): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--primary', palette.primaryHex);
  root.style.setProperty('--primary-rgb', palette.primaryRgb);
  root.style.setProperty('--accent', palette.accentRgba);
}

export async function extractPaletteFromArtwork(
  imageUrl: string | undefined,
  seedId: string
): Promise<DynamicThemePalette> {
  const safeUrl = sanitizeDisplayUrl(imageUrl, '', {
    allowRelative: true,
    allowSafeDataImage: true,
    allowBlob: true,
  });
  if (!safeUrl) {
    return DEFAULT_PALETTE;
  }

  const resolvedUrl = safeUrl.startsWith('https://')
    ? `/api/music/artwork?url=${encodeURIComponent(safeUrl)}`
    : safeUrl;

  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof Image === 'undefined'
  ) {
    return fallbackPaletteFromSeed(seedId);
  }

  return new Promise((resolve) => {
    try {
      const img = new Image();
      if (!resolvedUrl.startsWith('/')) {
        img.crossOrigin = 'anonymous';
      }
      img.referrerPolicy = 'no-referrer';

      const timeout = window.setTimeout(() => {
        resolve(fallbackPaletteFromSeed(seedId));
      }, 2500);

      img.onload = () => {
        window.clearTimeout(timeout);
      try {
        const canvas = document.createElement('canvas');
        const size = 24;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(fallbackPaletteFromSeed(seedId));
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        // Bucket into 12 hue bins weighted by vibrance
        const buckets = new Array(12).fill(0);
        const hueSums = new Array(12).fill(0);

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;

          const [h, s, l] = rgbToHsl(r, g, b);
          if (s < 0.18 || l < 0.12 || l > 0.88) continue;

          const bin = Math.floor(h / 30) % 12;
          const weight = s * (1 - Math.abs(l - 0.5));
          buckets[bin] += weight;
          hueSums[bin] += h * weight;
        }

        let bestBin = -1;
        let maxWeight = 0;
        for (let b = 0; b < 12; b++) {
          if (buckets[b] > maxWeight) {
            maxWeight = buckets[b];
            bestBin = b;
          }
        }

        if (bestBin === -1 || maxWeight <= 0.05) {
          resolve(fallbackPaletteFromSeed(seedId));
          return;
        }

        const avgHue = Math.round(hueSums[bestBin] / buckets[bestBin]) % 360;
        resolve(buildPaletteFromHue(avgHue, 0.78, 0.64));
      } catch {
        resolve(fallbackPaletteFromSeed(seedId));
      }
    };

    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(fallbackPaletteFromSeed(seedId));
    };

    img.src = resolvedUrl;
    } catch {
      resolve(fallbackPaletteFromSeed(seedId));
    }
  });
}
