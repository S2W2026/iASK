import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Search,
  Settings,
  Store,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { AdminPage } from '../types';

interface SidebarProps {
  currentPage: AdminPage;
  onNavigate: (page: AdminPage) => void;
  open: boolean;
  onClose: () => void;
  isAdmin: boolean;
  pendingCount: number;
  unreadMessagesCount?: number;
  coursesCount: number;
  activeDiscountsCount: number;
  resourcesCount: number;
  userName: string;
  userEmail: string;
  userPhoto: string | null;
  onSignOut: () => void;
  onOpenSearch?: () => void;
}

export function Sidebar({
  currentPage,
  onNavigate,
  open,
  onClose,
  isAdmin,
  pendingCount,
  unreadMessagesCount = 0,
  coursesCount,
  activeDiscountsCount,
  resourcesCount,
  userName,
  userEmail,
  userPhoto,
  onSignOut,
  onOpenSearch,
}: SidebarProps) {
  const navBtn = (
    page: AdminPage,
    label: string,
    icon: React.ReactNode,
    count?: number,
    emphasis?: 'alert' | 'muted',
  ) => {
    const active = currentPage === page;

    return (
      <button
        key={page}
        type="button"
        onClick={() => {
          onNavigate(page);
          onClose();
        }}
        className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
          active
            ? 'bg-indigo-600 text-white'
            : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
        }`}
      >
        <span className="shrink-0 opacity-90">{icon}</span>
        <span className="truncate">{label}</span>
        {typeof count === 'number' && count > 0 && (
          <span
            className={`ml-auto font-mono text-[11px] font-semibold tabular-nums ${
              active
                ? 'text-indigo-100'
                : emphasis === 'alert'
                  ? 'text-amber-400'
                  : 'text-slate-500'
            }`}
          >
            {count}
          </span>
        )}
      </button>
    );
  };

  return (
    <>
      {open && (
        <div
          className="backdrop-enter fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-[2px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`glass-sidebar fixed top-0 left-0 bottom-0 z-50 w-[260px] flex flex-col transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 font-display text-lg font-extrabold italic text-white">
              i
            </div>
            <div className="min-w-0">
              <div className="font-display text-lg font-extrabold text-white leading-tight truncate">
                iAsk
              </div>
              <div className="text-[11px] font-medium text-slate-400 truncate">
                {isAdmin ? 'Admin Console' : 'Student Portal'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isAdmin && onOpenSearch && (
          <div className="px-3 pt-3.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSearch();
              }}
              className="w-full flex items-center gap-2.5 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-slate-400 hover:text-slate-200 hover:border-slate-700 transition-colors cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Quick find...</span>
              <span className="ml-auto font-mono text-[10px] text-slate-500">Ctrl K</span>
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5 custom-scrollbar">
          {isAdmin ? (
            <>
              <div>
                <div className="px-3 mb-1.5 text-[11px] font-semibold text-slate-500">
                  Operations
                </div>
                <div className="space-y-0.5">
                  {navBtn('dashboard', 'Dashboard', <LayoutDashboard className="h-4 w-4" />)}
                  {navBtn(
                    'bookings',
                    'Bookings',
                    <CalendarDays className="h-4 w-4" />,
                    pendingCount,
                    'alert',
                  )}
                  {navBtn(
                    'payments',
                    'Payments',
                    <CreditCard className="h-4 w-4" />,
                    pendingCount,
                    'alert',
                  )}
                  {navBtn('students', 'Students', <Users className="h-4 w-4" />)}
                  {navBtn(
                    'messages',
                    'Messages',
                    <MessageSquare className="h-4 w-4" />,
                    unreadMessagesCount,
                    'alert',
                  )}
                </div>
              </div>

              <div>
                <div className="px-3 mb-1.5 text-[11px] font-semibold text-slate-500">
                  Catalog
                </div>
                <div className="space-y-0.5">
                  {navBtn(
                    'courses',
                    'Courses',
                    <GraduationCap className="h-4 w-4" />,
                    coursesCount,
                    'muted',
                  )}
                  {navBtn('services', 'Services', <BookOpen className="h-4 w-4" />)}
                  {navBtn(
                    'discounts',
                    'Discounts',
                    <Tag className="h-4 w-4" />,
                    activeDiscountsCount,
                    'muted',
                  )}
                  {navBtn(
                    'resources',
                    'Resources',
                    <FileText className="h-4 w-4" />,
                    resourcesCount,
                    'muted',
                  )}
                </div>
              </div>

              <div>
                <div className="px-3 mb-1.5 text-[11px] font-semibold text-slate-500">
                  Insights & Portal
                </div>
                <div className="space-y-0.5">
                  {navBtn('reports', 'Reports', <BarChart3 className="h-4 w-4" />)}
                  {navBtn('settings', 'Settings', <Settings className="h-4 w-4" />)}
                  {navBtn('student-portal', 'Booking Portal', <Store className="h-4 w-4" />)}
                </div>
              </div>
            </>
          ) : (
            <div>
              <div className="px-3 mb-1.5 text-[11px] font-semibold text-slate-500">
                Consultations
              </div>
              <div className="space-y-0.5">
                {navBtn('student-portal', 'Student Portal', <Store className="h-4 w-4" />)}
              </div>
            </div>
          )}
        </nav>

        <div className="border-t border-slate-800/80 p-3.5">
          <div className="flex items-center gap-2.5 rounded-lg p-1.5">
            {userPhoto ? (
              <img
                src={userPhoto}
                alt={userName}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-full object-cover shrink-0 border border-slate-700"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
                {userName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white truncate">{userName}</div>
              <div className="text-[11px] text-slate-400 truncate" title={userEmail}>
                {userEmail || (isAdmin ? 'Administrator' : 'Student')}
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
