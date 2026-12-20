import { useEffect } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { PALETTE_PRESETS, useTheme } from '../context/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';

interface PaletteModalProps {
  open: boolean;
  onClose: () => void;
}

export function PaletteModal({ open, onClose }: PaletteModalProps) {
  const { isRu } = useLanguage();
  const { effectiveColors, hasCustomPalette, updatePalette, applyPreset, resetPalette, palette } =
    useTheme();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isPresetActive = (p: (typeof PALETTE_PRESETS)[number]) =>
    effectiveColors.canvas.toLowerCase() === p.canvas.toLowerCase() &&
    effectiveColors.surface.toLowerCase() === p.surface.toLowerCase() &&
    effectiveColors.ink.toLowerCase() === p.ink.toLowerCase() &&
    effectiveColors.accent.toLowerCase() === p.accent.toLowerCase();

  const pickers: Array<{
    key: 'canvas' | 'surface' | 'ink' | 'accent';
    labelRu: string;
    labelEn: string;
    hintRu: string;
    hintEn: string;
    value: string;
  }> = [
    {
      key: 'canvas',
      labelRu: 'Фон',
      labelEn: 'Background',
      hintRu: 'Основной фон страницы',
      hintEn: 'Main page backdrop',
      value: effectiveColors.canvas,
    },
    {
      key: 'surface',
      labelRu: 'Блоки',
      labelEn: 'Blocks',
      hintRu: 'Карточки, панель и поля',
      hintEn: 'Cards, rail, and panels',
      value: effectiveColors.surface,
    },
    {
      key: 'ink',
      labelRu: 'Текст',
      labelEn: 'Text',
      hintRu: 'Заголовки и основной текст',
      hintEn: 'Headings and body copy',
      value: effectiveColors.ink,
    },
    {
      key: 'accent',
      labelRu: 'Акцент',
      labelEn: 'Accent',
      hintRu: 'Кнопки, активные пункты и графики',
      hintEn: 'Buttons, active states, and charts',
      value: effectiveColors.accent,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[4px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="palette-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] paper-float rounded-2xl overflow-hidden flex flex-col animate-[karmaSlideIn_180ms_cubic-bezier(0.16,1,0.3,1)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-line flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2
              id="palette-title"
              className="font-serif text-[26px] font-semibold tracking-[-0.015em] text-ink leading-tight"
            >
              {isRu ? 'Цветовая палитра' : 'Color palette'}
            </h2>
            <p className="text-xs text-ink-muted mt-1">
              {isRu
                ? 'Настройте цвета фона, блоков и текста — сохраняется на этом устройстве'
                : 'Customize background, block, and text colors — saved on this device'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isRu ? 'Закрыть' : 'Close'}
            className="p-1.5 rounded-xl text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-6">
          {/* Live Preview */}
          <div
            className="rounded-xl p-4 border border-line"
            style={{ backgroundColor: effectiveColors.canvas }}
          >
            <div
              className="rounded-lg p-3.5 border border-line flex items-center justify-between gap-3"
              style={{ backgroundColor: effectiveColors.surface }}
            >
              <div className="min-w-0">
                <p
                  className="font-serif text-lg font-semibold leading-tight truncate"
                  style={{ color: effectiveColors.ink }}
                >
                  {isRu ? 'Пример блока дневника' : 'Sample diary block'}
                </p>
                <p
                  className="text-xs mt-0.5 truncate"
                  style={{ color: effectiveColors.inkSecondary }}
                >
                  {isRu ? 'Спокойный контраст для чтения' : 'Balanced contrast for calm reading'}
                </p>
              </div>
              <span
                className="px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0"
                style={{
                  backgroundColor: effectiveColors.accent,
                  color: 'var(--db-on-spruce)',
                }}
              >
                {isRu ? 'Готово' : 'Done'}
              </span>
            </div>
          </div>

          {/* Ready-made Presets */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-ink">
              {isRu ? 'Готовые палитры' : 'Curated palettes'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PALETTE_PRESETS.map((preset) => {
                const active = isPresetActive(preset);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`text-left p-2.5 rounded-xl border cursor-pointer space-y-2 ${
                      active
                        ? 'border-spruce bg-spruce-soft/45'
                        : 'border-line bg-surface-subtle/50 hover:border-line-strong'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.canvas }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.surface }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.ink }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.accent }}
                      />
                    </div>
                    <p className="text-xs font-medium text-ink truncate">
                      {isRu ? preset.nameRu : preset.nameEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Color Pickers */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-ink">
              {isRu ? 'Выбрать свои цвета' : 'Pick custom colors'}
            </p>
            <div className="divide-y divide-line border-t border-b border-line">
              {pickers.map((item) => {
                const isCustom = Boolean(palette[item.key]);
                return (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-4 py-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink flex items-center gap-2">
                        <span>{isRu ? item.labelRu : item.labelEn}</span>
                        {isCustom && (
                          <span className="text-[11px] font-normal text-spruce">
                            {isRu ? 'свой' : 'custom'}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {isRu ? item.hintRu : item.hintEn}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-ink-secondary uppercase">
                        {item.value}
                      </span>
                      <input
                        type="color"
                        value={item.value}
                        onChange={(e) => updatePalette({ [item.key]: e.target.value })}
                        className="w-9 h-9 rounded-lg border border-line bg-transparent p-0.5 cursor-pointer"
                        aria-label={isRu ? item.labelRu : item.labelEn}
                      />
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-line flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            disabled={!hasCustomPalette}
            onClick={resetPalette}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isRu ? 'Сбросить цвета' : 'Reset defaults'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-spruce text-on-spruce text-sm font-semibold hover:bg-spruce-hover cursor-pointer"
          >
            <Check className="w-4 h-4" strokeWidth={2.25} />
            <span>{isRu ? 'Готово' : 'Done'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
