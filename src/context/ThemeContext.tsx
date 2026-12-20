import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';

export type ThemeMode = 'light' | 'dark';

export interface CustomPalette {
  canvas?: string;
  surface?: string;
  ink?: string;
  accent?: string;
}

export interface PalettePreset {
  id: string;
  mode: ThemeMode;
  nameRu: string;
  nameEn: string;
  canvas: string;
  surface: string;
  ink: string;
  accent: string;
}

export const PALETTE_PRESETS: PalettePreset[] = [
  {
    id: 'mineral',
    mode: 'light',
    nameRu: 'Минерал',
    nameEn: 'Mineral',
    canvas: '#EEF2F0',
    surface: '#FFFFFF',
    ink: '#111917',
    accent: '#0F5A4C',
  },
  {
    id: 'obsidian',
    mode: 'dark',
    nameRu: 'Обсидиан',
    nameEn: 'Obsidian',
    canvas: '#0B100F',
    surface: '#121A18',
    ink: '#EAF0EE',
    accent: '#5BC0A9',
  },
  {
    id: 'linen',
    mode: 'light',
    nameRu: 'Лён и камень',
    nameEn: 'Linen & stone',
    canvas: '#F2EFEA',
    surface: '#FCFBF8',
    ink: '#241F1A',
    accent: '#5C6344',
  },
  {
    id: 'sage',
    mode: 'light',
    nameRu: 'Шалфей',
    nameEn: 'Soft sage',
    canvas: '#E7EFE9',
    surface: '#FBFDFB',
    ink: '#18261E',
    accent: '#2D6A4F',
  },
  {
    id: 'mist',
    mode: 'light',
    nameRu: 'Туман',
    nameEn: 'Quiet mist',
    canvas: '#EEF0F6',
    surface: '#FFFFFF',
    ink: '#191C2B',
    accent: '#43538A',
  },
  {
    id: 'blush',
    mode: 'light',
    nameRu: 'Фарфор',
    nameEn: 'Porcelain',
    canvas: '#F6EFEF',
    surface: '#FFFCFC',
    ink: '#281C1E',
    accent: '#9A4E5A',
  },
  {
    id: 'espresso',
    mode: 'dark',
    nameRu: 'Эспрессо',
    nameEn: 'Espresso',
    canvas: '#14110F',
    surface: '#1E1916',
    ink: '#F2EAE3',
    accent: '#D4A373',
  },
  {
    id: 'midnight',
    mode: 'dark',
    nameRu: 'Ночной индиго',
    nameEn: 'Midnight',
    canvas: '#0E1118',
    surface: '#161B26',
    ink: '#E7ECF5',
    accent: '#829DF0',
  },
];

const THEME_STORAGE_KEY = 'daybook_theme_v1';
const PALETTE_STORAGE_KEY = 'daybook_custom_palette_v1';

interface EffectiveColors {
  canvas: string;
  surface: string;
  ink: string;
  inkSecondary: string;
  inkMuted: string;
  accent: string;
  grid: string;
  barMuted: string;
  cursor: string;
}

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  palette: CustomPalette;
  hasCustomPalette: boolean;
  effectiveColors: EffectiveColors;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  updatePalette: (patch: Partial<CustomPalette>) => void;
  applyPreset: (preset: PalettePreset) => void;
  resetPalette: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function isValidHex(value: unknown): value is string {
  return typeof value === 'string' && HEX_RE.test(value);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(a: string, b: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(r1 + (r2 - r1) * w, g1 + (g2 - g1) * w, b1 + (b2 - b1) * w);
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function loadInitialPalette(): CustomPalette {
  try {
    const raw = localStorage.getItem(PALETTE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: CustomPalette = {};
    if (isValidHex(parsed.canvas)) clean.canvas = parsed.canvas;
    if (isValidHex(parsed.surface)) clean.surface = parsed.surface;
    if (isValidHex(parsed.ink)) clean.ink = parsed.ink;
    if (isValidHex(parsed.accent)) clean.accent = parsed.accent;
    return clean;
  } catch {
    return {};
  }
}

const CUSTOM_CSS_VARS = [
  '--db-canvas',
  '--db-canvas-tint',
  '--db-canvas-tint-2',
  '--db-surface',
  '--db-surface-glass',
  '--db-surface-subtle',
  '--db-surface-hover',
  '--db-line',
  '--db-line-strong',
  '--db-ink',
  '--db-ink-secondary',
  '--db-ink-muted',
  '--db-spruce',
  '--db-spruce-hover',
  '--db-spruce-soft',
  '--db-on-spruce',
  '--db-chart-grid',
  '--db-chart-axis',
  '--db-chart-bar-muted',
  '--db-chart-cursor',
];

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(loadInitialTheme);
  const [palette, setPalette] = useState<CustomPalette>(loadInitialPalette);

  const basePreset = theme === 'dark' ? PALETTE_PRESETS[1] : PALETTE_PRESETS[0];

  const effectiveCanvas = palette.canvas ?? basePreset.canvas;
  const effectiveSurface = palette.surface ?? basePreset.surface;
  const effectiveInk = palette.ink ?? basePreset.ink;
  const effectiveAccent = palette.accent ?? basePreset.accent;

  const isSurfaceDark = relativeLuminance(effectiveSurface) < 0.22;
  const effectiveInkSecondary = mixHex(effectiveInk, effectiveSurface, 0.28);
  const effectiveInkMuted = mixHex(effectiveInk, effectiveSurface, 0.48);
  const hasCustomPalette = Boolean(
    palette.canvas || palette.surface || palette.ink || palette.accent
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }

    try {
      if (hasCustomPalette) {
        localStorage.setItem(PALETTE_STORAGE_KEY, JSON.stringify(palette));
      } else {
        localStorage.removeItem(PALETTE_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }

    // Clear inline vars first so base :root / .dark defaults stay spotless
    CUSTOM_CSS_VARS.forEach((v) => root.style.removeProperty(v));

    if (hasCustomPalette) {
      const darkSurface = relativeLuminance(effectiveSurface) < 0.22;
      const darkCanvas = relativeLuminance(effectiveCanvas) < 0.22;
      const subtleTarget = darkSurface ? '#FFFFFF' : '#000000';
      const surfaceSubtle = mixHex(effectiveSurface, subtleTarget, darkSurface ? 0.05 : 0.038);
      const surfaceHover = mixHex(effectiveSurface, subtleTarget, darkSurface ? 0.1 : 0.075);
      const accentHover = mixHex(
        effectiveAccent,
        relativeLuminance(effectiveAccent) > 0.45 ? '#FFFFFF' : '#000000',
        0.16
      );
      const onAccent = relativeLuminance(effectiveAccent) > 0.42 ? '#0B1210' : '#FFFFFF';
      const lineAlpha = darkSurface ? 0.11 : 0.095;
      const lineStrongAlpha = darkSurface ? 0.21 : 0.18;

      root.style.setProperty('--db-canvas', effectiveCanvas);
      root.style.setProperty('--db-canvas-tint', rgba(effectiveAccent, darkCanvas ? 0.12 : 0.065));
      root.style.setProperty('--db-canvas-tint-2', rgba(effectiveInk, darkCanvas ? 0.06 : 0.04));
      root.style.setProperty('--db-surface', effectiveSurface);
      root.style.setProperty('--db-surface-glass', rgba(effectiveSurface, 0.8));
      root.style.setProperty('--db-surface-subtle', surfaceSubtle);
      root.style.setProperty('--db-surface-hover', surfaceHover);
      root.style.setProperty('--db-line', rgba(effectiveInk, lineAlpha));
      root.style.setProperty('--db-line-strong', rgba(effectiveInk, lineStrongAlpha));
      root.style.setProperty('--db-ink', effectiveInk);
      root.style.setProperty('--db-ink-secondary', effectiveInkSecondary);
      root.style.setProperty('--db-ink-muted', effectiveInkMuted);
      root.style.setProperty('--db-spruce', effectiveAccent);
      root.style.setProperty('--db-spruce-hover', accentHover);
      root.style.setProperty('--db-spruce-soft', rgba(effectiveAccent, darkSurface ? 0.18 : 0.11));
      root.style.setProperty('--db-on-spruce', onAccent);
      root.style.setProperty('--db-chart-grid', rgba(effectiveInk, 0.09));
      root.style.setProperty('--db-chart-axis', effectiveInkMuted);
      root.style.setProperty('--db-chart-bar-muted', mixHex(effectiveSurface, effectiveInk, 0.14));
      root.style.setProperty('--db-chart-cursor', rgba(effectiveAccent, 0.08));
    }

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', effectiveCanvas);
    }
  }, [
    theme,
    palette,
    hasCustomPalette,
    effectiveCanvas,
    effectiveSurface,
    effectiveInk,
    effectiveInkSecondary,
    effectiveInkMuted,
    effectiveAccent,
  ]);

  const setTheme = (next: ThemeMode) => {
    setThemeState(next);
    setPalette({});
  };

  const toggleTheme = () => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
    setPalette({});
  };

  const updatePalette = (patch: Partial<CustomPalette>) => {
    setPalette((prev) => {
      const next = { ...prev, ...patch };
      if (next.surface && isValidHex(next.surface)) {
        // Keep base .dark class aligned with surface brightness for smooth browser chrome & scrollbars
        const dark = relativeLuminance(next.surface) < 0.22;
        setThemeState(dark ? 'dark' : 'light');
      }
      return next;
    });
  };

  const applyPreset = (preset: PalettePreset) => {
    setThemeState(preset.mode);
    if (preset.id === 'mineral' || preset.id === 'obsidian') {
      setPalette({});
    } else {
      setPalette({
        canvas: preset.canvas,
        surface: preset.surface,
        ink: preset.ink,
        accent: preset.accent,
      });
    }
  };

  const resetPalette = () => {
    setPalette({});
  };

  const effectiveColors = useMemo<EffectiveColors>(
    () => ({
      canvas: effectiveCanvas,
      surface: effectiveSurface,
      ink: effectiveInk,
      inkSecondary: effectiveInkSecondary,
      inkMuted: effectiveInkMuted,
      accent: effectiveAccent,
      grid: rgba(effectiveInk, 0.09),
      barMuted: mixHex(effectiveSurface, effectiveInk, 0.14),
      cursor: rgba(effectiveAccent, 0.08),
    }),
    [effectiveCanvas, effectiveSurface, effectiveInk, effectiveInkSecondary, effectiveInkMuted, effectiveAccent]
  );

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: isSurfaceDark,
        palette,
        hasCustomPalette,
        effectiveColors,
        setTheme,
        toggleTheme,
        updatePalette,
        applyPreset,
        resetPalette,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
