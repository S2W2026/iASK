import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutDashboard,
  MessageSquare,
  Search,
  Settings,
  Store,
  Tag,
  Users,
} from 'lucide-react';
import {
  AdminPage,
  Booking,
  Course,
  Discount,
  ServiceItem,
  StudyResource,
} from '../types';
import { fmtPrice } from '../lib/format';

interface CommandItem {
  id: string;
  group: 'Pages' | 'Bookings' | 'Courses' | 'Services' | 'Resources' | 'Promo Codes';
  title: string;
  subtitle: string;
  page: AdminPage;
  icon: React.ReactNode;
  keywords: string;
}

interface AdminCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (page: AdminPage) => void;
  bookings: Booking[];
  courses: Course[];
  services: ServiceItem[];
  resources: StudyResource[];
  discounts: Discount[];
}

const NAV_ITEMS: Array<{ page: AdminPage; title: string; subtitle: string; icon: React.ReactNode }> = [
  { page: 'dashboard', title: 'Dashboard', subtitle: 'Overview, KPIs & upcoming sessions', icon: <LayoutDashboard className="h-4 w-4" /> },
  { page: 'bookings', title: 'Bookings', subtitle: 'Manage sessions & walk-in bookings', icon: <CalendarDays className="h-4 w-4" /> },
  { page: 'payments', title: 'Payments', subtitle: 'Verify Mobile Money transactions', icon: <CreditCard className="h-4 w-4" /> },
  { page: 'students', title: 'Students', subtitle: 'Directory, spend totals & history', icon: <Users className="h-4 w-4" /> },
  { page: 'messages', title: 'Messages', subtitle: 'Inbuilt real-time chat with students', icon: <MessageSquare className="h-4 w-4" /> },
  { page: 'courses', title: 'Courses', subtitle: 'Multi-module UCE & UACE tracks', icon: <GraduationCap className="h-4 w-4" /> },
  { page: 'services', title: 'Services', subtitle: 'Single-session consultation items', icon: <BookOpen className="h-4 w-4" /> },
  { page: 'discounts', title: 'Discounts', subtitle: 'Promo codes & redemptions', icon: <Tag className="h-4 w-4" /> },
  { page: 'resources', title: 'Resources', subtitle: 'PDF library & access tiers', icon: <FileText className="h-4 w-4" /> },
  { page: 'reports', title: 'Reports', subtitle: 'Revenue trends & breakdowns', icon: <BarChart3 className="h-4 w-4" /> },
  { page: 'settings', title: 'Settings', subtitle: 'Payments, contacts, admins & data', icon: <Settings className="h-4 w-4" /> },
  { page: 'student-portal', title: 'Booking Portal', subtitle: 'Preview the student-facing experience', icon: <Store className="h-4 w-4" /> },
];

export function AdminCommandPalette({
  open,
  onClose,
  onNavigate,
  bookings,
  courses,
  services,
  resources,
  discounts,
}: AdminCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const out: CommandItem[] = [];

    for (const nav of NAV_ITEMS) {
      out.push({
        id: `nav-${nav.page}`,
        group: 'Pages',
        title: nav.title,
        subtitle: nav.subtitle,
        page: nav.page,
        icon: nav.icon,
        keywords: `${nav.title} ${nav.subtitle} ${nav.page}`.toLowerCase(),
      });
    }

    if (q) {
      for (const b of bookings.slice(0, 60)) {
        out.push({
          id: `bk-${b.id}`,
          group: 'Bookings',
          title: `#${b.bookingRef} · ${b.userName}`,
          subtitle: `${b.level} ${b.type} · UGX ${fmtPrice(b.total)} · ${b.status}`,
          page: b.status === 'pending' ? 'payments' : 'bookings',
          icon: <CalendarDays className="h-4 w-4" />,
          keywords: `${b.bookingRef} ${b.userName} ${b.userEmail} ${b.userSchool || ''} ${b.transactionId} ${b.senderName || ''}`.toLowerCase(),
        });
      }
      for (const c of courses) {
        out.push({
          id: `course-${c.id}`,
          group: 'Courses',
          title: c.title,
          subtitle: `${c.level} ${c.type} · UGX ${fmtPrice(c.price)}`,
          page: 'courses',
          icon: <GraduationCap className="h-4 w-4" />,
          keywords: `${c.title} ${c.description} ${c.level} ${c.type}`.toLowerCase(),
        });
      }
      for (const s of services) {
        out.push({
          id: `svc-${s.id}`,
          group: 'Services',
          title: s.title,
          subtitle: `${s.label} · ${s.level} ${s.type} · UGX ${fmtPrice(s.price)}`,
          page: 'services',
          icon: <BookOpen className="h-4 w-4" />,
          keywords: `${s.title} ${s.label} ${s.level} ${s.type}`.toLowerCase(),
        });
      }
      for (const r of resources) {
        out.push({
          id: `res-${r.id}`,
          group: 'Resources',
          title: r.title,
          subtitle: `${r.level} · ${r.access} · ${r.fileName}`,
          page: 'resources',
          icon: <FileText className="h-4 w-4" />,
          keywords: `${r.title} ${r.fileName} ${r.level} ${r.access} ${(r.tags || []).join(' ')}`.toLowerCase(),
        });
      }
      for (const d of discounts) {
        out.push({
          id: `disc-${d.code}`,
          group: 'Promo Codes',
          title: d.code,
          subtitle: `${d.type === 'percent' ? `${d.value}% off` : `UGX ${fmtPrice(d.value)} off`} · ${d.active ? 'Active' : 'Inactive'}`,
          page: 'discounts',
          icon: <Tag className="h-4 w-4" />,
          keywords: `${d.code} ${d.description || ''}`.toLowerCase(),
        });
      }
    }

    const filtered = q ? out.filter((item) => item.keywords.includes(q)) : out;
    return filtered.slice(0, 14);
  }, [query, bookings, courses, services, resources, discounts]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        onNavigate(items[activeIndex].page);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, items, activeIndex, onNavigate]);

  if (!open) return null;

  return (
    <div
      className="backdrop-enter fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 backdrop-blur-sm px-4 pt-[12vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation and search"
    >
      <div className="modal-enter glass-panel w-full max-w-xl rounded-3xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-300/50 dark:border-slate-700/60">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page or search bookings, courses, PDFs, codes..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400 cursor-pointer"
          >
            Esc
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 custom-scrollbar">
          {items.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching pages or records for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="space-y-0.5">
              {items.map((item, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onNavigate(item.page);
                      onClose();
                    }}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-100'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span
                      className={`shrink-0 ${
                        active
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">{item.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.group} · {item.subtitle}
                      </div>
                    </div>
                    <ArrowRight
                      className={`h-3.5 w-3.5 shrink-0 transition-opacity ${
                        active ? 'opacity-100 text-indigo-600 dark:text-indigo-400' : 'opacity-0'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50">
          <span>Use ↑ ↓ to navigate, Enter to open</span>
          <span className="font-mono">Ctrl K</span>
        </div>
      </div>
    </div>
  );
}
