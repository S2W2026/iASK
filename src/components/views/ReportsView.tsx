import { useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import Chart from 'chart.js/auto';
import { Booking } from '../../types';
import { fmtPrice } from '../../lib/format';
import { downloadCSV } from '../../lib/storage';

interface ReportsViewProps {
  bookings: Booking[];
  theme: 'light' | 'dark';
  onToast?: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function ReportsView({ bookings, theme, onToast }: ReportsViewProps) {
  const [range, setRange] = useState<'7' | '30' | '90' | 'all'>('30');
  const revCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lvlCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const revChartRef = useRef<Chart | null>(null);
  const lvlChartRef = useRef<Chart | null>(null);

  const periodBookings = useMemo(() => {
    if (range === 'all') return bookings;
    const days = parseInt(range, 10);
    const cutoff = Date.now() - days * 86_400_000;
    return bookings.filter((b) => {
      const t = new Date(b.createdAt).getTime();
      const d = new Date(`${b.date}T00:00:00`).getTime();
      return t >= cutoff || d >= cutoff;
    });
  }, [bookings, range]);

  const confirmed = useMemo(
    () => periodBookings.filter((b) => ['confirmed', 'completed'].includes(b.status)),
    [periodBookings],
  );

  const revenue = useMemo(
    () => confirmed.reduce((sum, b) => sum + (b.total || 0), 0),
    [confirmed],
  );

  const avgBooking = confirmed.length > 0 ? Math.round(revenue / confirmed.length) : 0;
  const completionRate =
    periodBookings.length > 0
      ? Math.round(
          (periodBookings.filter((b) => b.status === 'completed').length / periodBookings.length) *
            100,
        )
      : 0;

  const networkBreakdown = useMemo(() => {
    const map = new Map<string, { label: string; count: number; total: number }>();
    for (const b of confirmed) {
      const key = (b.paymentNetwork || 'Mobile Money').trim();
      const entry = map.get(key) || { label: key, count: 0, total: 0 };
      entry.count += 1;
      entry.total += b.total || 0;
      map.set(key, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [confirmed]);

  const topItems = useMemo(() => {
    const map = new Map<string, { title: string; kind: string; count: number; total: number }>();
    for (const b of confirmed) {
      for (const item of b.items || []) {
        const key = `${item.kind}:${item.title}`;
        const entry = map.get(key) || {
          title: item.title,
          kind: item.kind === 'course' ? 'Course' : 'Session',
          count: 0,
          total: 0,
        };
        entry.count += 1;
        entry.total += item.price || 0;
        map.set(key, entry);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total).slice(0, 8);
  }, [confirmed]);

  const practicalCount = useMemo(
    () => periodBookings.filter((b) => b.type === 'practical').length,
    [periodBookings],
  );
  const theoryCount = useMemo(
    () => periodBookings.filter((b) => b.type === 'theory').length,
    [periodBookings],
  );

  const handleExportCsv = () => {
    const header = ['Date', 'Ref', 'Student', 'Level', 'Type', 'Network', 'Status', 'Total (UGX)'];
    const rows = periodBookings.map((b) => [
      b.date,
      b.bookingRef,
      b.userName,
      b.level,
      b.type,
      b.paymentNetwork || '',
      b.status,
      b.total,
    ]);
    downloadCSV(`iask-report-${range}.csv`, [header, ...rows]);
    onToast?.('Report CSV exported', 'success');
  };

  useEffect(() => {
    const isDark = theme === 'dark';
    const tickColor = isDark ? '#94A3B8' : '#64748B';
    const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';
    const days = range === 'all' ? 90 : parseInt(range, 10);

    if (revCanvasRef.current) {
      if (revChartRef.current) revChartRef.current.destroy();
      const labels: string[] = [];
      const data: number[] = [];
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const ds = d.toISOString().split('T')[0];
        labels.push(d.toLocaleDateString('en', { month: 'short', day: 'numeric' }));
        data.push(
          confirmed
            .filter((b) => b.date === ds)
            .reduce((acc, b) => acc + (b.total || 0), 0),
        );
      }

      revChartRef.current = new Chart(revCanvasRef.current, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Revenue (UGX)',
              data,
              backgroundColor: 'rgba(79, 70, 229, 0.8)',
              borderRadius: 4,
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
    }

    if (lvlCanvasRef.current) {
      if (lvlChartRef.current) lvlChartRef.current.destroy();
      const uceCount = periodBookings.filter((b) => b.level === 'UCE').length;
      const uaceCount = periodBookings.filter((b) => b.level === 'UACE').length;

      lvlChartRef.current = new Chart(lvlCanvasRef.current, {
        type: 'doughnut',
        data: {
          labels: ['UCE', 'UACE'],
          datasets: [
            {
              data: [uceCount, uaceCount],
              backgroundColor: ['#4F46E5', '#06B6D4'],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '66%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: tickColor, padding: 16 },
            },
          },
        },
      });
    }

    return () => {
      if (revChartRef.current) {
        revChartRef.current.destroy();
        revChartRef.current = null;
      }
      if (lvlChartRef.current) {
        lvlChartRef.current.destroy();
        lvlChartRef.current = null;
      }
    };
  }, [confirmed, periodBookings, range, theme]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Reports & Analytics
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Track revenue trends, payment channels, and top-performing tracks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-900 p-0.5">
            {[
              { id: '7', label: '7d' },
              { id: '30', label: '30d' },
              { id: '90', label: '90d' },
              { id: 'all', label: 'All' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRange(item.id as '7' | '30' | '90' | 'all')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  range === item.id
                    ? 'bg-white dark:bg-[#151B2B] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={periodBookings.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl glass-surface p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Period Revenue
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums truncate">
            UGX {fmtPrice(revenue)}
          </div>
        </div>
        <div className="rounded-2xl glass-surface p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Bookings Split
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {periodBookings.length}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {practicalCount} practical · {theoryCount} theory
          </div>
        </div>
        <div className="rounded-2xl glass-surface p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Average Booking Value
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums truncate">
            UGX {fmtPrice(avgBooking)}
          </div>
        </div>
        <div className="rounded-2xl glass-surface p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Completion Rate
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
            {completionRate}%
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl glass-surface p-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
            Revenue Trend
          </h3>
          <div className="relative h-72">
            <canvas ref={revCanvasRef} />
          </div>
        </div>

        <div className="rounded-2xl glass-surface p-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
            Bookings by Level
          </h3>
          <div className="relative h-72 flex items-center justify-center">
            {periodBookings.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No bookings in selected range.
              </p>
            ) : (
              <canvas ref={lvlCanvasRef} />
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-2xl glass-surface p-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
            Payment Channels
          </h3>
          {networkBreakdown.length === 0 ? (
            <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
              No verified payments in selected range.
            </p>
          ) : (
            <div className="space-y-4">
              {networkBreakdown.map((net) => {
                const pct = revenue > 0 ? (net.total / revenue) * 100 : 0;
                return (
                  <div key={net.label}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {net.label}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {net.count} · UGX {fmtPrice(net.total)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 rounded-2xl glass-surface overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Top Courses & Services
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ranked by verified item revenue
            </p>
          </div>
          {topItems.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No verified line items in selected range.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="px-5 py-2.5">Item</th>
                    <th className="px-4 py-2.5">Kind</th>
                    <th className="px-4 py-2.5 text-right">Bookings</th>
                    <th className="px-5 py-2.5 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                  {topItems.map((item) => (
                    <tr key={`${item.kind}-${item.title}`}>
                      <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-slate-100 truncate max-w-[280px]">
                        {item.title}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.kind}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {item.count}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                        UGX {fmtPrice(item.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
