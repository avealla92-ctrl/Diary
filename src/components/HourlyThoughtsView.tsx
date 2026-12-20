import { useMemo, useRef, useState } from 'react';
import { addDays, format, parseISO, subDays } from 'date-fns';
import { ChevronLeft, ChevronRight, Clock, Moon } from 'lucide-react';
import { DayEntry } from '../types/diary';
import { toDateKey } from '../data/seedData';
import { useLanguage } from '../i18n/LanguageContext';

interface HourlyThoughtsViewProps {
  dateKey: string;
  entry: DayEntry;
  onChangeDate: (dateKey: string) => void;
  onUpdateEntry: (updater: (current: DayEntry) => DayEntry) => void;
}

const DAY_HOURS = Array.from({ length: 18 }, (_, i) => String(i + 6).padStart(2, '0')); // 06..23
const NIGHT_HOURS = Array.from({ length: 6 }, (_, i) => String(i).padStart(2, '0')); // 00..05

export function HourlyThoughtsView({
  dateKey,
  entry,
  onChangeDate,
  onUpdateEntry,
}: HourlyThoughtsViewProps) {
  const { dateLocale, isRu } = useLanguage();
  const parsedDate = parseISO(dateKey);
  const todayKey = toDateKey(new Date());
  const isToday = dateKey === todayKey;
  const nowHourKey = String(new Date().getHours()).padStart(2, '0');

  const thoughtsMap = entry.hourlyThoughts ?? {};

  const [showNightHours, setShowNightHours] = useState<boolean>(() => {
    const h = new Date().getHours();
    return h < 6 || NIGHT_HOURS.some((nh) => (thoughtsMap[nh] ?? '').trim().length > 0);
  });

  const textareaRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());

  const visibleHours = useMemo(
    () => (showNightHours ? [...NIGHT_HOURS, ...DAY_HOURS] : DAY_HOURS),
    [showNightHours]
  );

  const filledHoursCount = useMemo(
    () => Object.values(thoughtsMap).filter((t) => typeof t === 'string' && t.trim().length > 0).length,
    [thoughtsMap]
  );

  const totalWords = useMemo(() => {
    return Object.values(thoughtsMap).reduce((sum, text) => {
      if (typeof text !== 'string') return sum;
      const words = text.trim().split(/\s+/).filter(Boolean);
      return sum + words.length;
    }, 0);
  }, [thoughtsMap]);

  const handleChangeThought = (hourKey: string, value: string) => {
    onUpdateEntry((curr) => {
      const nextMap = { ...(curr.hourlyThoughts ?? {}) };
      if (!value) {
        delete nextMap[hourKey];
      } else {
        nextMap[hourKey] = value;
      }
      return { ...curr, hourlyThoughts: nextMap };
    });
  };

  const handleJumpToNow = () => {
    const h = new Date().getHours();
    if (h < 6 && !showNightHours) {
      setShowNightHours(true);
    }
    window.setTimeout(() => {
      const el = textareaRefs.current.get(nowHourKey);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
    }, 50);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-line">
        <div>
          <p className="text-xs text-ink-muted font-mono tabular-nums">
            {format(parsedDate, 'EEEE', { locale: dateLocale })}
            {isToday ? (isRu ? ' · Сегодня' : ' · Today') : ''}
            {' · '}
            {isRu ? `${filledHoursCount} ч заполнено` : `${filledHoursCount}h written`}
          </p>
          <h1 className="font-serif text-[38px] sm:text-[44px] font-semibold tracking-[-0.02em] text-ink mt-1 leading-[1.08]">
            {isRu ? 'Почасовка мыслей' : 'Hourly thoughts'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isToday && (
            <button
              type="button"
              onClick={handleJumpToNow}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium paper-card text-ink-secondary hover:text-spruce cursor-pointer whitespace-nowrap"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{nowHourKey}:00</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowNightHours((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer whitespace-nowrap ${
              showNightHours
                ? 'bg-spruce-soft border-spruce/30 text-spruce'
                : 'paper-card text-ink-secondary hover:text-ink'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>{showNightHours ? (isRu ? '24 часа' : '24 hours') : '06:00–23:00'}</span>
          </button>

          <div className="flex items-center paper-card rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => onChangeDate(toDateKey(subDays(parsedDate, 1)))}
              className="p-2 rounded-md text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
              aria-label={isRu ? 'Предыдущий день' : 'Previous day'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={dateKey}
              onChange={(e) => e.target.value && onChangeDate(e.target.value)}
              className="text-xs font-mono tabular-nums text-ink px-2 py-1 bg-transparent border-0 focus:outline-none cursor-pointer"
              aria-label={isRu ? 'Выбрать дату' : 'Select date'}
            />
            <button
              type="button"
              onClick={() => onChangeDate(toDateKey(addDays(parsedDate, 1)))}
              className="p-2 rounded-md text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
              aria-label={isRu ? 'Следующий день' : 'Next day'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {!isToday && (
            <button
              type="button"
              onClick={() => onChangeDate(todayKey)}
              className="px-3.5 py-2 rounded-lg text-xs font-medium bg-surface border border-line text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
            >
              {isRu ? 'Сегодня' : 'Today'}
            </button>
          )}
        </div>
      </div>

      {/* Quiet Summary Strip */}
      <section className="grid grid-cols-2 paper-card rounded-2xl divide-x divide-line overflow-hidden">
        <div className="p-5 sm:px-6 space-y-1">
          <p className="text-xs text-ink-muted">{isRu ? 'Часов с записями' : 'Hours written'}</p>
          <p className="text-2xl font-mono font-medium tabular-nums text-ink">
            {filledHoursCount}
            <span className="text-sm text-ink-muted"> / {visibleHours.length}</span>
          </p>
        </div>
        <div className="p-5 sm:px-6 space-y-1">
          <p className="text-xs text-ink-muted">{isRu ? 'Записано слов' : 'Words captured'}</p>
          <p className="text-2xl font-mono font-medium tabular-nums text-spruce">{totalWords}</p>
        </div>
      </section>

      {/* Hourly Lined Paper Rows */}
      <section className="paper-card rounded-2xl divide-y divide-line overflow-hidden">
        {visibleHours.map((hourKey) => {
          const text = thoughtsMap[hourKey] ?? '';
          const isCurrent = isToday && nowHourKey === hourKey;

          return (
            <div
              key={hourKey}
              className={`flex items-start gap-4 p-4 sm:px-6 ${
                isCurrent ? 'bg-spruce-soft/30' : ''
              }`}
            >
              <label
                htmlFor={`thought-hour-${hourKey}`}
                className={`w-16 shrink-0 pt-2 text-sm font-mono tabular-nums cursor-pointer ${
                  isCurrent ? 'text-spruce font-semibold' : 'text-ink-muted'
                }`}
              >
                {hourKey}:00
              </label>

              <textarea
                id={`thought-hour-${hourKey}`}
                ref={(el) => {
                  if (el) textareaRefs.current.set(hourKey, el);
                  else textareaRefs.current.delete(hourKey);
                }}
                rows={Math.max(2, Math.min(8, Math.ceil((text.length + 1) / 85)))}
                value={text}
                onChange={(e) => handleChangeThought(hourKey, e.target.value)}
                placeholder={
                  isRu
                    ? 'Какие мысли были в этот час?'
                    : 'What thoughts crossed your mind this hour?'
                }
                className="flex-1 min-w-0 text-sm leading-relaxed text-ink placeholder:text-ink-muted/60 bg-transparent py-1.5 outline-none resize-y"
              />
            </div>
          );
        })}
      </section>
    </div>
  );
}
