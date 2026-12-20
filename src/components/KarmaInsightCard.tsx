import { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { KarmaBlockId, KarmaInsight } from '../data/vedicInsights';
import { useLanguage } from '../i18n/LanguageContext';

interface KarmaInsightCardProps {
  blockId: KarmaBlockId | null;
  insight: KarmaInsight | null;
  onNextInsight: () => void;
  onClose: () => void;
}

const AUTO_DISMISS_MS = 10000;

export function KarmaInsightCard({
  blockId,
  insight,
  onNextInsight,
  onClose,
}: KarmaInsightCardProps) {
  const { isRu } = useLanguage();
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(1);

  useEffect(() => {
    if (!insight) return;
    setProgress(1);
    setPaused(false);
  }, [insight]);

  useEffect(() => {
    if (!insight || paused) return;
    const stepMs = 100;
    const decrement = stepMs / AUTO_DISMISS_MS;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev - decrement;
        if (next <= 0) {
          window.clearInterval(timer);
          onClose();
          return 0;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [insight, paused, onClose]);

  if (!insight || !blockId) return null;

  const isFullDay = blockId === 'dayComplete';

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="fixed z-40 left-4 right-4 bottom-20 lg:left-auto lg:right-8 lg:bottom-8 lg:w-[400px] paper-float rounded-2xl overflow-hidden animate-[karmaSlideIn_220ms_cubic-bezier(0.16,1,0.3,1)]"
    >
      <div className="p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-xs text-spruce font-medium">
              {isFullDay
                ? isRu
                  ? 'Итог дня'
                  : 'Day summary'
                : isRu
                  ? 'Блок завершён'
                  : 'Block complete'}{' '}
              · {insight.concept}
            </p>
            <h3 className="font-serif text-[22px] font-semibold text-ink leading-snug">
              {insight.blockTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isRu ? 'Закрыть подсказку' : 'Dismiss insight'}
            className="p-1 rounded-md text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-ink-secondary leading-relaxed">{insight.phrase}</p>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-line">
          <span className="text-xs text-ink-muted truncate">{insight.source}</span>
          <button
            type="button"
            onClick={onNextInsight}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-spruce hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>{isRu ? 'Другой инсайт' : 'Another insight'}</span>
          </button>
        </div>
      </div>

      {/* Auto-dismiss hairline bar */}
      <div className="h-0.5 bg-surface-subtle w-full">
        <div
          className="h-full bg-spruce origin-left"
          style={{ transform: `scaleX(${Math.max(0, progress)})` }}
        />
      </div>
    </div>
  );
}
