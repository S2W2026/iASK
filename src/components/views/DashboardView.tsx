import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  CreditCard,
  Database,
  Download,
  FileText,
  GraduationCap,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import Chart from 'chart.js/auto';
import { AdminPage, Booking, Course, StudyResource } from '../../types';
import { fmtDate, fmtPrice, timeAgo } from '../../lib/format';
import { StatusLabel } from '../ui/StatusLabel';

interface DashboardViewProps {
  adminName: string;
  theme: 'light' | 'dark';
  bookings: Booking[];
  courses: Course[];
  activeDiscountsCount: number;
  resources: StudyResource[];
  onExportBackup: () => void;
  onViewBookings: () => void;
  onNavigate: (page: AdminPage) => void;
  onApproveBooking: (booking: Booking) => void;
  onRejectBooking: (booking: Booking) => void;
  onSeedDefaults: () => void;
  onLoadSampleDb: () => void;
  hasSampleData: boolean;
  servicesCount: number;
  seeding: boolean;
}

export function DashboardView({
  adminName,
  theme,
  bookings,
  courses,
  activeDiscountsCount,
  resources,
  onExportBackup,
  onViewBookings,
  onNavigate,
  onApproveBooking,
  onRejectBooking,
  onSeedDefaults,
  onLoadSampleDb,
  hasSampleData,
  servicesCount,
  seeding,
}: DashboardViewProps) {
  const [chartRange, setChartRange] = useState<'7' | '30' | '90'>('30');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const confirmedBookings = useMemo(
    () => bookings.filter((b) => ['confirmed', 'completed'].includes(b.status)),
    [bookings],
  );
  const pendingBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.status === 'pending')
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [bookings],
  );
  const pendingRevenue = useMemo(
    () => pendingBookings.reduce((sum, b) => sum + (b.total || 0), 0),
    [pendingBookings],
  );
  const totalRevenue = useMemo(
    () => confirmedBookings.reduce((sum, b) => sum + (b.total || 0), 0),
    [confirmedBookings],
  );
  const totalStudents = useMemo(
    () => new Set(bookings.map((b) => b.userEmail)).size,
    [bookings],
  );
  const totalSchools = useMemo(
    () => new Set(bookings.map((b) => (b.userSchool || '').trim()).filter(Boolean)).size,
    [bookings],
  );
  const totalDownloads = useMemo(
    () => resources.reduce((sum, r) => sum + (r.downloadCount || 0), 0),
    [resources],
  );

  const upcomingSessions = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return bookings
      .filter((b) => b.date >= today && ['confirmed', 'pending'].includes(b.status))
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
      .slice(0, 5);
  }, [bookings]);

  const statusBreakdown = useMemo(() => {
    const total = Math.max(bookings.length, 1);
    const counts = {
      completed: bookings.filter((b) => b.status === 'completed').length,
      confirmed: bookings.filter((b) => b.status === 'confirmed').length,
      pending: bookings.filter((b) => b.status === 'pending').length,
      rejected: bookings.filter((b) => b.status === 'rejected').length,
      cancelled: bookings.filter((b) => b.status === 'cancelled').length,
    };
    return [
      { key: 'completed', label: 'Completed', count: counts.completed, pct: (counts.completed / total) * 100, bar: 'bg-indigo-600' },
      { key: 'confirmed', label: 'Confirmed', count: counts.confirmed, pct: (counts.confirmed / total) * 100, bar: 'bg-emerald-600' },
      { key: 'pending', label: 'Pending', count: counts.pending, pct: (counts.pending / total) * 100, bar: 'bg-amber-500' },
      { key: 'rejected', label: 'Rejected', count: counts.rejected, pct: (counts.rejected / total) * 100, bar: 'bg-red-500' },
      { key: 'cancelled', label: 'Cancelled', count: counts.cancelled, pct: (counts.cancelled / total) * 100, bar: 'bg-slate-400' },
    ];
  }, [bookings]);

  const recentActivity = useMemo(
    () =>
      bookings
        .slice()
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 6),
    [bookings],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const days = parseInt(chartRange, 10);
    const labels: string[] = [];
    const data: number[] = [];

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().split('T')[0];
      labels.push(d.toLocaleDateString('en', { month: 'short', day: 'numeric' }));
      const sum = confirmedBookings
        .filter((b) => b.date === ds)
        .reduce((acc, b) => acc + (b.total || 0), 0);
      data.push(sum);
    }

    const isDark = theme === 'dark';
    const tickColor = isDark ? '#94A3B8' : '#64748B';
    const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';

    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Confirmed Revenue',
            data,
            borderColor: '#4F46E5',
            backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : 'rgba(79,70,229,0.09)',
            fill: true,
            tension: 0.35,
            borderWidth: 2,
            pointRadius: 3,
            pointHoverRadius: 5,
            pointBackgroundColor: '#4F46E5',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `UGX ${Number(ctx.parsed.y || 0).toLocaleString('en-UG')}`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: gridColor },
            ticks: {
              color: tickColor,
              callback: (v) => `UGX ${Number(v) / 1000}k`,
            },
          },
          x: {
            grid: { display: false },
            ticks: {
              color: tickColor,
              maxTicksLimit: 8,
            },
          },
        },
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [confirmedBookings, chartRange, theme]);

  const statCard = (
    label: string,
    value: string | number,
    sub: string,
    icon: React.ReactNode,
    onClick?: () => void,
  ) => (
    <button
      type="button"
      onClick={onClick}
      className={`text-left rounded-2xl glass-surface p-5 transition-colors ${
        onClick
          ? 'hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer'
          : 'cursor-default'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
        <span className="text-slate-400 dark:text-slate-500">{icon}</span>
      </div>
      <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight truncate">
        {value}
      </div>
      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
        {sub}
      </div>
    </button>
  );

  return (
    <div className="space-y-6">
      {/* Welcome & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Dashboard Overview
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Welcome back, {adminName}. Live operations synced with Firestore.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {servicesCount === 0 && (
            <button
              type="button"
              onClick={onSeedDefaults}
              disabled={seeding}
              className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 px-3.5 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              {seeding ? 'Loading catalog...' : 'Load Defaults'}
            </button>
          )}
          {(!hasSampleData || courses.length === 0 || bookings.length === 0) && (
            <button
              type="button"
              onClick={onLoadSampleDb}
              disabled={seeding}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Database className="h-3.5 w-3.5" />
              {seeding ? 'Syncing dataset...' : 'Load Realistic Dataset'}
            </button>
          )}
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export Backup
          </button>
          <button
            type="button"
            onClick={onViewBookings}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Manage Bookings
          </button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCard(
          'Confirmed Revenue',
          `UGX ${fmtPrice(totalRevenue)}`,
          `From ${confirmedBookings.length} verified bookings`,
          <Wallet className="h-4 w-4" />,
          () => onNavigate('reports'),
        )}
        {statCard(
          'Pending Verification',
          pendingBookings.length,
          pendingRevenue > 0
            ? `UGX ${fmtPrice(pendingRevenue)} awaiting review`
            : 'All payments verified',
          <Clock className="h-4 w-4" />,
          () => onNavigate('payments'),
        )}
        {statCard(
          'Active Students',
          totalStudents,
          totalSchools > 0 ? `Across ${totalSchools} schools` : `${bookings.length} total bookings`,
          <Users className="h-4 w-4" />,
          () => onNavigate('students'),
        )}
        {statCard(
          'Catalog & Library',
          `${courses.length} / ${resources.length}`,
          `${servicesCount} services · ${activeDiscountsCount} promos · ${totalDownloads} downloads`,
          <FileText className="h-4 w-4" />,
          () => onNavigate('resources'),
        )}
      </div>

      {/* Action Needed: Pending Verification Queue */}
      {pendingBookings.length > 0 && (
        <section className="rounded-2xl glass-surface border-amber-300/60 dark:border-amber-700/50 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Pending Payment Verification ({pendingBookings.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Open queue
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {pendingBookings.slice(0, 3).map((b) => (
              <div
                key={b.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <span>{b.userName}</span>
                    <span className="font-mono text-xs font-normal text-slate-400">
                      #{b.bookingRef}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {b.paymentNetwork || 'Mobile Money'} · Tx:{' '}
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      {b.transactionId}
                    </span>{' '}
                    · {fmtDate(b.date)} at {b.time}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums mr-1">
                    UGX {fmtPrice(b.total)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onApproveBooking(b)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectBooking(b)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/60 px-2.5 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer whitespace-nowrap"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Revenue Chart + Status Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl glass-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Revenue Overview
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verified consultation and course earnings by session date
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-900 p-0.5">
              {(['7', '30', '90'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setChartRange(r)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                    chartRange === r
                      ? 'bg-white dark:bg-[#151B2B] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {r}d
                </button>
              ))}
            </div>
          </div>
          <div className="relative h-72">
            <canvas ref={canvasRef} />
          </div>
        </div>

        <div className="rounded-2xl glass-surface p-5 flex flex-col">
          <div className="pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Booking Pipeline
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {bookings.length} total bookings by status
            </p>
          </div>
          <div className="space-y-3.5 flex-1">
            {statusBreakdown.map((item) => (
              <div key={item.key}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {item.label}
                  </span>
                  <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {item.count} ({Math.round(item.pct)}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${item.bar}`}
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <GraduationCap className="h-3.5 w-3.5" />
              Courses
            </button>
            <button
              type="button"
              onClick={() => onNavigate('resources')}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              Resources
            </button>
          </div>
        </div>
      </div>

      {/* Upcoming Sessions + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl glass-surface p-5">
          <div className="flex items-center justify-between gap-3 pb-3.5 mb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Upcoming Sessions
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Next scheduled confirmed and pending consultations
              </p>
            </div>
            <button
              type="button"
              onClick={onViewBookings}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              View all
            </button>
          </div>
          {upcomingSessions.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No upcoming sessions scheduled yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {upcomingSessions.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onNavigate(b.status === 'pending' ? 'payments' : 'bookings')}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 rounded-lg px-1.5 -mx-1.5 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {b.userName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      {fmtDate(b.date)} · {b.time} · {b.level}{' '}
                      <span className="capitalize">{b.type}</span>
                    </div>
                  </div>
                  <StatusLabel status={b.status} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl glass-surface p-5">
          <div className="flex items-center justify-between gap-3 pb-3.5 mb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Recent Activity
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Latest student bookings submitted
              </p>
            </div>
          </div>

          {recentActivity.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Bookings submitted from the Student Portal appear here immediately.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {recentActivity.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onNavigate(b.status === 'pending' ? 'payments' : 'bookings')}
                  className="w-full py-3 flex items-center gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 rounded-lg px-1.5 -mx-1.5 transition-colors cursor-pointer"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold">
                    {(b.userName || '?').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {b.userName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      #{b.bookingRef} · {b.level} <span className="capitalize">{b.type}</span> ·{' '}
                      {timeAgo(b.createdAt)}
                    </div>
                  </div>
                  <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                    UGX {fmtPrice(b.total)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
