import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { enUS, ru } from 'date-fns/locale';
import type { Locale } from 'date-fns';
import { Language } from '../types/diary';
import { InteractionChannel, MoodImpact, MoodScore, TaskPriority, TimeOfDay } from '../types/diary';

const LANG_KEY = 'daybook_language_v1';

function loadInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'ru') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'ru';
}

interface LanguageContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  toggleLang: () => void;
  dateLocale: Locale;
  isRu: boolean;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'ru',
  setLang: () => {},
  toggleLang: () => {},
  dateLocale: ru,
  isRu: true,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(loadInitialLanguage);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === LANG_KEY && (e.newValue === 'en' || e.newValue === 'ru')) {
        setLangState(e.newValue);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setLang = (next: Language) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'ru' ? 'en' : 'ru'));

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        dateLocale: lang === 'ru' ? ru : enUS,
        isRu: lang === 'ru',
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function localizeMood(mood: MoodScore | number | null, lang: Language): string {
  if (mood === null) return lang === 'ru' ? 'Не отмечено' : 'Not logged';
  const rounded = Math.round(mood);
  if (lang === 'ru') {
    switch (rounded) {
      case 1:
        return 'Тяжело';
      case 2:
        return 'Низко';
      case 3:
        return 'Ровно';
      case 4:
        return 'Хорошо';
      case 5:
        return 'Отлично';
      default:
        return 'Ровно';
    }
  }
  switch (rounded) {
    case 1:
      return 'Rough';
    case 2:
      return 'Low';
    case 3:
      return 'Steady';
    case 4:
      return 'Good';
    case 5:
      return 'Great';
    default:
      return 'Steady';
  }
}

export function localizeImpact(impact: MoodImpact | number, lang: Language): string {
  if (lang === 'ru') {
    if (impact >= 1.25) return 'Вдохновляет';
    if (impact >= 0.35) return 'Заряжает';
    if (impact <= -1.25) return 'Выматывает';
    if (impact <= -0.35) return 'Напряжённо';
    return 'Нейтрально';
  }
  if (impact >= 1.25) return 'Uplifting';
  if (impact >= 0.35) return 'Energizing';
  if (impact <= -1.25) return 'Draining';
  if (impact <= -0.35) return 'Tense';
  return 'Neutral';
}

export function localizeChannel(channel: InteractionChannel, lang: Language): string {
  if (lang === 'en') return channel;
  switch (channel) {
    case 'In person':
      return 'Лично';
    case 'Call':
      return 'Звонок';
    case 'Video':
      return 'Видео';
    case 'Message':
      return 'Сообщение';
    case 'Email':
      return 'Почта';
  }
}

export function localizeTimeSlot(slot: TimeOfDay, lang: Language): string {
  if (lang === 'en') {
    switch (slot) {
      case 'anytime':
        return 'Anytime';
      case 'morning':
        return 'Morning';
      case 'afternoon':
        return 'Afternoon';
      case 'evening':
        return 'Evening';
    }
  }
  switch (slot) {
    case 'anytime':
      return 'Любое время';
    case 'morning':
      return 'Утро';
    case 'afternoon':
      return 'День';
    case 'evening':
      return 'Вечер';
  }
}

export function localizePriority(priority: TaskPriority, lang: Language): string {
  if (lang === 'en') {
    switch (priority) {
      case 'high':
        return 'High';
      case 'medium':
        return 'Medium';
      case 'low':
        return 'Low';
    }
  }
  switch (priority) {
    case 'high':
      return 'Высокий';
    case 'medium':
      return 'Средний';
    case 'low':
      return 'Низкий';
  }
}

export function localizeDuration(minutes: number, lang: Language): string {
  if (lang === 'ru') {
    if (minutes < 60) return `${minutes} мин`;
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins === 0 ? `${hrs} ч` : `${hrs} ч ${mins} мин`;
  }
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}
