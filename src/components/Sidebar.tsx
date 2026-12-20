import {
  BookOpen,
  CalendarCheck,
  Users,
  BarChart3,
  Archive,
  Download,
  LogIn,
  LogOut,
  Cloud,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { MonthlyHabit, ViewId } from '../types/diary';

interface SidebarProps {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  currentMonthHabits: MonthlyHabit[];
  todayHabitsDone: number;
  onOpenBackup: () => void;
  user: User | null;
  authReady: boolean;
  syncState: 'local' | 'loading' | 'saving' | 'synced' | 'error';
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: ViewId; label: string; icon: typeof BookOpen }> = [
  { id: 'today', label: 'Daily diary', icon: BookOpen },
  { id: 'habit', label: 'Monthly habits', icon: CalendarCheck },
  { id: 'people', label: 'People', icon: Users },
  { id: 'weekly', label: 'Weekly review', icon: BarChart3 },
  { id: 'archive', label: 'Archive', icon: Archive },
];

export function Sidebar({
  activeView,
  onSelectView,
  currentMonthHabits,
  todayHabitsDone,
  onOpenBackup,
  user,
  authReady,
  syncState,
  onSignIn,
  onSignOut,
}: SidebarProps) {
  const syncLabel =
    syncState === 'loading'
      ? 'Loading...'
      : syncState === 'saving'
        ? 'Saving...'
        : syncState === 'error'
          ? 'Sync issue'
          : syncState === 'synced'
            ? 'Cloud saved'
            : 'Saved locally';

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-line bg-surface px-5 py-6 justify-between">
        <div className="space-y-8">
          <div className="px-2">
            <button
              type="button"
              onClick={() => onSelectView('today')}
              className="font-serif text-2xl font-medium tracking-tight text-ink whitespace-nowrap shrink-0 hover:text-spruce cursor-pointer"
            >
              Daybook
            </button>
          </div>

          <nav aria-label="Primary navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-spruce-soft text-spruce'
                      : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2 : 1.75} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-4">
          {/* Quiet monthly habits readout */}
          <div className="border-t border-line pt-4 px-2 space-y-1.5">
            <p className="text-xs text-ink-muted">Habits this month</p>
            <button
              type="button"
              onClick={() => onSelectView('habit')}
              className="text-left group cursor-pointer block w-full"
            >
              <p className="text-sm font-medium text-ink group-hover:text-spruce truncate">
                {currentMonthHabits.length === 0
                  ? 'Add a habit'
                  : currentMonthHabits.length === 1
                    ? currentMonthHabits[0].title
                    : `${currentMonthHabits.length} active habits`}
              </p>
              {currentMonthHabits.length > 0 && (
                <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
                  {todayHabitsDone}/{currentMonthHabits.length} done today
                </p>
              )}
            </button>
          </div>

          {/* Account & Cloud Sync */}
          <div className="border-t border-line pt-4 px-1 space-y-2">
            {authReady && user ? (
              <div className="space-y-2 px-1">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink truncate">
                    {user.displayName || user.email}
                  </p>
                  <p className="text-[11px] text-ink-muted inline-flex items-center gap-1 mt-0.5">
                    <Cloud className="w-3 h-3 shrink-0" />
                    <span>{syncLabel}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full flex items-center gap-2 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={!authReady}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-spruce text-white hover:bg-spruce-hover disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>Sign in with Google</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenBackup}
              className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>Data &amp; backup</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Header (compact single row, well within 15% sticky height) */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-3 px-4 h-13 bg-surface/95 backdrop-blur-sm border-b border-line">
        <button
          type="button"
          onClick={() => onSelectView('today')}
          className="font-serif text-xl font-medium tracking-tight text-ink whitespace-nowrap shrink-0"
        >
          Daybook
        </button>
        <div className="flex items-center gap-1.5 shrink-0">
          {authReady && user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-subtle whitespace-nowrap"
              title={`${user.displayName || user.email} · ${syncLabel}`}
            >
              <Cloud className="w-3.5 h-3.5 text-spruce" />
              <span>Sign out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={!authReady}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-spruce text-white hover:bg-spruce-hover disabled:opacity-50 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenBackup}
            className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-subtle"
            aria-label="Data and backup"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-line grid grid-cols-5 h-15"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          const shortLabel =
            item.id === 'today'
              ? 'Today'
              : item.id === 'habit'
                ? 'Habits'
                : item.id === 'weekly'
                  ? 'Weekly'
                  : item.label;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium whitespace-nowrap ${
                active ? 'text-spruce' : 'text-ink-muted'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2 : 1.75} />
              <span>{shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
