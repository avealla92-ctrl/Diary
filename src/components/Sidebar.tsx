import {
  Archive,
  BarChart3,
  BookOpen,
  CalendarCheck,
  Cloud,
  HardDrive,
  HeartPulse,
  MessageSquareText,
  Moon,
  Palette,
  Save,
  Smartphone,
  Sun,
  Users,
} from 'lucide-react';
import { MonthlyHabit, ViewId } from '../types/diary';
import { StorageMode } from '../utils/fileStorage';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../context/ThemeContext';

interface SidebarProps {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  currentMonthHabits: MonthlyHabit[];
  todayHabitsDone: number;
  storageMode: StorageMode;
  connectedFileName: string | null;
  filePermissionNeeded: boolean;
  cloudUserEmail: string | null;
  cloudSyncing: boolean;
  onOpenBackup: () => void;
  onOpenPalette: () => void;
}

const NAV_ITEMS: Array<{
  id: ViewId;
  labelEn: string;
  labelRu: string;
  shortEn: string;
  shortRu: string;
  icon: typeof BookOpen;
}> = [
  { id: 'today', labelEn: 'Daily diary', labelRu: 'Дневник дня', shortEn: 'Today', shortRu: 'День', icon: BookOpen },
  { id: 'feelings', labelEn: 'Hourly feelings', labelRu: 'Почасовка чувств', shortEn: 'Feelings', shortRu: 'Чувства', icon: HeartPulse },
  { id: 'thoughts', labelEn: 'Hourly thoughts', labelRu: 'Почасовка мыслей', shortEn: 'Thoughts', shortRu: 'Мысли', icon: MessageSquareText },
  { id: 'habit', labelEn: 'Monthly habits', labelRu: 'Привычки месяца', shortEn: 'Habits', shortRu: 'Привычки', icon: CalendarCheck },
  { id: 'people', labelEn: 'People', labelRu: 'Люди', shortEn: 'People', shortRu: 'Люди', icon: Users },
  { id: 'weekly', labelEn: 'Weekly review', labelRu: 'Итоги недели', shortEn: 'Weekly', shortRu: 'Неделя', icon: BarChart3 },
  { id: 'archive', labelEn: 'Archive', labelRu: 'Архив', shortEn: 'Archive', shortRu: 'Архив', icon: Archive },
];

export function Sidebar({
  activeView,
  onSelectView,
  currentMonthHabits,
  todayHabitsDone,
  storageMode,
  connectedFileName,
  filePermissionNeeded,
  cloudUserEmail,
  cloudSyncing,
  onOpenBackup,
  onOpenPalette,
}: SidebarProps) {
  const { lang, setLang, isRu } = useLanguage();
  const { isDark, toggleTheme } = useTheme();

  const langToggle = (
    <div
      className="inline-flex items-center rounded-xl border border-line bg-surface-subtle p-0.5 text-[11px] font-mono font-medium shrink-0"
      role="group"
      aria-label={isRu ? 'Язык интерфейса' : 'Interface language'}
    >
      <button
        type="button"
        onClick={() => setLang('ru')}
        className={`px-2 py-1 rounded-[9px] cursor-pointer whitespace-nowrap shrink-0 ${
          lang === 'ru'
            ? 'bg-surface text-spruce shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
            : 'text-ink-muted hover:text-ink'
        }`}
      >
        RU
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-2 py-1 rounded-[9px] cursor-pointer whitespace-nowrap shrink-0 ${
          lang === 'en'
            ? 'bg-surface text-spruce shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
            : 'text-ink-muted hover:text-ink'
        }`}
      >
        EN
      </button>
    </div>
  );

  const themeToggle = (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={
        isDark
          ? isRu
            ? 'Включить светлую тему'
            : 'Switch to light theme'
          : isRu
            ? 'Включить тёмную тему'
            : 'Switch to dark theme'
      }
      title={
        isDark
          ? isRu
            ? 'Светлая тема'
            : 'Light mode'
          : isRu
            ? 'Тёмная тема'
            : 'Dark mode'
      }
      className="p-2 rounded-xl border border-line bg-surface-subtle text-ink-secondary hover:text-ink hover:bg-surface-hover cursor-pointer shrink-0"
    >
      {isDark ? <Sun className="w-3.5 h-3.5" strokeWidth={1.8} /> : <Moon className="w-3.5 h-3.5" strokeWidth={1.8} />}
    </button>
  );

  const paletteButton = (
    <button
      type="button"
      onClick={onOpenPalette}
      aria-label={isRu ? 'Настроить цвета' : 'Customize colors'}
      title={isRu ? 'Цветовая палитра' : 'Color palette'}
      className="p-2 rounded-xl border border-line bg-surface-subtle text-ink-secondary hover:text-spruce hover:bg-surface-hover cursor-pointer shrink-0"
    >
      <Palette className="w-3.5 h-3.5" strokeWidth={1.8} />
    </button>
  );

  const saveButton = (
    <button
      type="button"
      onClick={onOpenBackup}
      aria-label={isRu ? 'Сохранение, облако и резервная копия' : 'Save, cloud sync, and backup'}
      title={
        cloudUserEmail
          ? isRu
            ? `Облако: ${cloudUserEmail}`
            : `Cloud: ${cloudUserEmail}`
          : isRu
            ? 'Сохранение и облако'
            : 'Storage & cloud'
      }
      className={`p-2 rounded-xl border border-line bg-surface-subtle hover:bg-surface-hover cursor-pointer shrink-0 ${
        filePermissionNeeded
          ? 'text-rose-muted'
          : cloudUserEmail
            ? 'text-spruce'
            : 'text-ink-secondary hover:text-spruce'
      }`}
    >
      <Save className="w-3.5 h-3.5" strokeWidth={1.8} />
    </button>
  );

  return (
    <>
      {/* Desktop Floating Spatial Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[264px] lg:shrink-0 lg:sticky lg:top-4 lg:my-4 lg:ml-4 lg:h-[calc(100vh-2rem)] rounded-[24px] paper-dock px-4 py-6 justify-between">
        <div className="space-y-6">
          <div className="px-2 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onSelectView('today')}
                className="font-serif text-[28px] font-semibold leading-none tracking-[-0.015em] text-ink whitespace-nowrap shrink-0 hover:text-spruce cursor-pointer"
              >
                Daybook
              </button>
              {saveButton}
            </div>
            <div className="flex items-center justify-between gap-2">
              {langToggle}
              <div className="flex items-center gap-1.5">
                {paletteButton}
                {themeToggle}
              </div>
            </div>
          </div>

          <nav aria-label={isRu ? 'Основная навигация' : 'Primary navigation'} className="space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-spruce-soft text-spruce'
                      : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                  }`}
                >
                  <Icon
                    className={`w-[17px] h-[17px] shrink-0 ${active ? 'text-spruce' : 'text-ink-muted'}`}
                    strokeWidth={active ? 2 : 1.65}
                  />
                  <span>{isRu ? item.labelRu : item.labelEn}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3.5">
          {/* Quiet monthly habits readout */}
          <div className="border-t border-line pt-4 px-2.5 space-y-1.5">
            <p className="text-[11px] text-ink-muted">
              {isRu ? 'Привычки месяца' : 'Habits this month'}
            </p>
            <button
              type="button"
              onClick={() => onSelectView('habit')}
              className="text-left group cursor-pointer block w-full"
            >
              <p className="text-[13px] font-medium text-ink group-hover:text-spruce truncate">
                {currentMonthHabits.length === 0
                  ? isRu
                    ? 'Добавить привычку'
                    : 'Add a habit'
                  : currentMonthHabits.length === 1
                    ? currentMonthHabits[0].title
                    : isRu
                      ? `${currentMonthHabits.length} активных`
                      : `${currentMonthHabits.length} active habits`}
              </p>
              {currentMonthHabits.length > 0 && (
                <p className="text-[11px] text-ink-muted mt-0.5 font-mono tabular-nums">
                  {isRu
                    ? `${todayHabitsDone}/${currentMonthHabits.length} сегодня`
                    : `${todayHabitsDone}/${currentMonthHabits.length} done today`}
                </p>
              )}
            </button>
          </div>

          {/* Quiet storage / cloud status */}
          <div className="border-t border-line pt-3.5 px-1">
            <button
              type="button"
              onClick={onOpenBackup}
              className="px-2 py-1.5 rounded-xl text-[11px] text-ink-muted hover:text-ink hover:bg-surface-subtle inline-flex items-center gap-1.5 w-full text-left cursor-pointer"
            >
              {cloudUserEmail ? (
                <>
                  <Cloud className="w-3.5 h-3.5 shrink-0 text-spruce" strokeWidth={1.75} />
                  <span className="truncate">
                    {cloudSyncing
                      ? isRu
                        ? 'Синхронизация…'
                        : 'Syncing…'
                      : cloudUserEmail}
                  </span>
                </>
              ) : storageMode === 'file' && connectedFileName ? (
                <>
                  <HardDrive
                    className={`w-3.5 h-3.5 shrink-0 ${filePermissionNeeded ? 'text-rose-muted' : 'text-spruce'}`}
                    strokeWidth={1.75}
                  />
                  <span className="truncate">
                    {filePermissionNeeded
                      ? isRu
                        ? 'Подтвердить файл'
                        : 'Reconnect file'
                      : connectedFileName}
                  </span>
                </>
              ) : (
                <>
                  <Smartphone className="w-3.5 h-3.5 shrink-0 text-spruce" strokeWidth={1.75} />
                  <span className="truncate">{isRu ? 'На этом устройстве' : 'On this device'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Frosted Header (<= 7% viewport) */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-4 h-12 bg-[var(--db-surface-glass)] backdrop-blur-xl border-b border-line">
        <button
          type="button"
          onClick={() => onSelectView('today')}
          className="font-serif text-[23px] font-semibold leading-none tracking-[-0.015em] text-ink whitespace-nowrap shrink-0"
        >
          Daybook
        </button>
        <div className="flex items-center gap-1.5 shrink-0">
          {saveButton}
          {paletteButton}
          {themeToggle}
          {langToggle}
        </div>
      </header>

      {/* Mobile Bottom Dock (<= 8% viewport) */}
      <nav
        aria-label={isRu ? 'Мобильная навигация' : 'Mobile navigation'}
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--db-surface-glass)] backdrop-blur-xl border-t border-line flex items-stretch overflow-x-auto h-14 px-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`flex-1 min-w-[60px] flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium whitespace-nowrap ${
                active ? 'text-spruce' : 'text-ink-muted'
              }`}
            >
              <span
                className={`p-1 rounded-lg transition-colors ${
                  active ? 'bg-spruce-soft' : ''
                }`}
              >
                <Icon className="w-[17px] h-[17px] shrink-0" strokeWidth={active ? 2 : 1.65} />
              </span>
              <span>{isRu ? item.shortRu : item.shortEn}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
