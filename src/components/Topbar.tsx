import { Bell, Menu, Moon, Search, Sun } from 'lucide-react';

interface TopbarProps {
  title: string;
  subtitle: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSidebar: () => void;
  isAdmin: boolean;
  pendingCount: number;
  onOpenPayments: () => void;
  onOpenSearch?: () => void;
}

export function Topbar({
  title,
  subtitle,
  theme,
  onToggleTheme,
  onOpenSidebar,
  isAdmin,
  pendingCount,
  onOpenPayments,
  onOpenSearch,
}: TopbarProps) {
  return (
    <header className="glass-header sticky top-0 z-30 flex items-center justify-between gap-4 px-4 sm:px-7 py-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="glass-btn lg:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            {isAdmin && (
              <>
                <span className="hidden sm:inline text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                  Console
                </span>
                <span
                  aria-hidden="true"
                  className="hidden sm:inline text-xs text-slate-300 dark:text-slate-600"
                >
                  /
                </span>
              </>
            )}
            <h1 className="font-display text-base sm:text-[17px] font-bold text-slate-900 dark:text-white truncate">
              {title}
            </h1>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 truncate">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isAdmin && onOpenSearch && (
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Quick search and navigation"
            className="glass-btn flex h-9 items-center gap-2 rounded-xl px-2.5 sm:px-3 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden md:inline">Search...</span>
            <kbd className="hidden md:inline rounded-md border border-slate-300/70 dark:border-slate-600/80 bg-white/70 dark:bg-slate-900/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              Ctrl K
            </kbd>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          aria-label="Toggle color theme"
          className="glass-btn flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 cursor-pointer"
        >
          {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={onOpenPayments}
            title={
              pendingCount > 0 ? `${pendingCount} pending payment verifications` : 'Payments'
            }
            aria-label="Pending payment verifications"
            className={`relative flex h-9 items-center gap-1.5 rounded-xl border px-2.5 transition-all duration-150 cursor-pointer whitespace-nowrap backdrop-blur-md ${
              pendingCount > 0
                ? 'border-amber-300/90 dark:border-amber-700/80 bg-amber-50/85 dark:bg-amber-950/55 text-amber-800 dark:text-amber-300 hover:bg-amber-100/90 dark:hover:bg-amber-950/80'
                : 'glass-btn text-slate-600 dark:text-slate-300'
            }`}
          >
            <Bell className="h-4 w-4 shrink-0" />
            {pendingCount > 0 && (
              <span className="text-xs font-mono font-bold tabular-nums">{pendingCount}</span>
            )}
          </button>
        )}
      </div>
    </header>
  );
}
