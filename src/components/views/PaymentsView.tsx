import { useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, MessageCircle, Search, X } from 'lucide-react';
import { Booking } from '../../types';
import { buildBookingWhatsAppUrl, fmtDate, fmtPrice, timeAgo } from '../../lib/format';
import { StatusLabel } from '../ui/StatusLabel';

interface PaymentsViewProps {
  bookings: Booking[];
  onApprove: (booking: Booking) => void;
  onReject: (booking: Booking) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function PaymentsView({ bookings, onApprove, onReject, onToast }: PaymentsViewProps) {
  const [tab, setTab] = useState<'pending' | 'verified' | 'all'>('pending');
  const [search, setSearch] = useState('');

  const matchSearch = (b: Booking, q: string) => {
    if (!q) return true;
    return (
      b.userName.toLowerCase().includes(q) ||
      b.userEmail.toLowerCase().includes(q) ||
      b.bookingRef.toLowerCase().includes(q) ||
      b.transactionId.toLowerCase().includes(q) ||
      (b.senderName || '').toLowerCase().includes(q) ||
      (b.paymentNetwork || '').toLowerCase().includes(q)
    );
  };

  const q = search.trim().toLowerCase();

  const pendingAll = useMemo(() => bookings.filter((b) => b.status === 'pending'), [bookings]);
  const verifiedAll = useMemo(
    () => bookings.filter((b) => ['confirmed', 'completed'].includes(b.status)),
    [bookings],
  );
  const rejectedCount = useMemo(
    () => bookings.filter((b) => b.status === 'rejected').length,
    [bookings],
  );
  const pendingTotal = useMemo(
    () => pendingAll.reduce((sum, b) => sum + (b.total || 0), 0),
    [pendingAll],
  );
  const verifiedTotal = useMemo(
    () => verifiedAll.reduce((sum, b) => sum + (b.total || 0), 0),
    [verifiedAll],
  );

  const pending = useMemo(
    () =>
      pendingAll
        .filter((b) => matchSearch(b, q))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [pendingAll, q],
  );

  const verified = useMemo(
    () =>
      verifiedAll
        .filter((b) => matchSearch(b, q))
        .sort(
          (a, b) =>
            new Date(b.verifiedAt || b.createdAt).getTime() -
            new Date(a.verifiedAt || a.createdAt).getTime(),
        ),
    [verifiedAll, q],
  );

  const allFiltered = useMemo(
    () =>
      bookings
        .filter((b) => matchSearch(b, q))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [bookings, q],
  );

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onToast(`Copied ${label}`, 'success');
    } catch {
      onToast('Clipboard copy failed', 'error');
    }
  };

  const tabBtn = (id: 'pending' | 'verified' | 'all', label: string, count: number) => (
    <button
      type="button"
      onClick={() => setTab(id)}
      className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
        tab === id
          ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
          : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
      }`}
    >
      {label}{' '}
      <span className="ml-1 text-xs font-mono tabular-nums opacity-75">({count})</span>
    </button>
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Payment Verification
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Review Mobile Money network, sender name, and transaction ID before confirming bookings.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl glass-surface p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Awaiting Verification
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">
            UGX {fmtPrice(pendingTotal)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {pendingAll.length} pending transactions
          </div>
        </div>
        <div className="rounded-2xl glass-surface p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Verified Collections
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            UGX {fmtPrice(verifiedTotal)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {verifiedAll.length} confirmed & completed
          </div>
        </div>
        <div className="rounded-2xl glass-surface p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Rejected Claims
          </div>
          <div className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums">
            {rejectedCount}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Out of {bookings.length} total transactions
          </div>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabBtn('pending', 'Pending', pendingAll.length)}
          {tabBtn('verified', 'Verified', verifiedAll.length)}
          {tabBtn('all', 'All Transactions', bookings.length)}
        </div>
        <div className="relative w-full sm:w-72 pb-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-[9px] pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tx ID, sender, ref..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {tab === 'pending' && (
        <>
          {pending.length === 0 ? (
            <div className="rounded-2xl glass-surface py-16 px-6 text-center">
              <CheckCircle2 className="h-9 w-9 text-emerald-600 dark:text-emerald-400 mx-auto mb-2.5" />
              <p className="text-base font-bold text-slate-900 dark:text-white">All caught up</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {q
                  ? 'No pending transactions match your search.'
                  : 'No pending Mobile Money transactions require verification.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {pending.map((b) => {
                const waHref = buildBookingWhatsAppUrl(b.userPhone, 'followup', {
                  userName: b.userName,
                  bookingRef: b.bookingRef,
                  date: b.date,
                  time: b.time,
                  total: b.total,
                });
                return (
                  <div
                    key={b.id}
                    className="rounded-2xl glass-surface p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-base font-bold text-slate-900 dark:text-white">
                          {b.userName} · {b.level} <span className="capitalize">{b.type}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono">#{b.bookingRef}</span>
                          <span aria-hidden="true">·</span>
                          <span>{b.userEmail}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{b.userPhone}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {fmtDate(b.date)} at {b.time}
                          </span>
                        </div>
                      </div>
                      <div className="font-mono text-base font-bold text-amber-700 dark:text-amber-300 tabular-nums whitespace-nowrap">
                        UGX {fmtPrice(b.total)}
                      </div>
                    </div>

                    <div className="mt-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 text-sm space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">Network: </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {b.paymentNetwork || 'Mobile Money'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">Sender: </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {b.senderName || b.userName}
                          </span>
                        </div>
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-slate-500 dark:text-slate-400">Transaction ID:</span>
                          <span className="font-mono font-semibold text-slate-900 dark:text-white">
                            {b.transactionId}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(b.transactionId, 'Transaction ID')}
                            title="Copy transaction ID"
                            aria-label={`Copy transaction ID ${b.transactionId}`}
                            className="flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:text-indigo-600 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-semibold">Items:</span>{' '}
                        {b.items.map((i) => i.title).join(', ')}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onApprove(b)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Verify & Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onReject(b)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Contact on WhatsApp
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'verified' && (
        <div className="overflow-x-auto rounded-2xl glass-surface">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Network & Sender</th>
                <th className="px-4 py-3">Transaction ID</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Verified</th>
                <th className="px-4 py-3 text-right">Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {verified.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    No verified payments match your filter.
                  </td>
                </tr>
              ) : (
                verified.map((b) => {
                  const waHref = buildBookingWhatsAppUrl(b.userPhone, 'approved', {
                    userName: b.userName,
                    bookingRef: b.bookingRef,
                    date: b.date,
                    time: b.time,
                    total: b.total,
                  });
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {fmtDate(b.date)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {b.userName}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {b.paymentNetwork || 'Mobile Money'}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {b.senderName || b.userName}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {b.transactionId}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        UGX {fmtPrice(b.total)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-500 dark:text-slate-400">
                        {b.verifiedAt ? timeAgo(b.verifiedAt) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Send Approval
                        </a>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'all' && (
        <div className="overflow-x-auto rounded-2xl glass-surface">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Ref</th>
                <th className="px-4 py-3">Network & Sender</th>
                <th className="px-4 py-3">Transaction ID</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">WhatsApp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {allFiltered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                    No transactions match your search.
                  </td>
                </tr>
              ) : (
                allFiltered.map((b) => {
                  const kind =
                    b.status === 'confirmed' || b.status === 'completed'
                      ? 'approved'
                      : b.status === 'rejected'
                        ? 'rejected'
                        : 'followup';
                  const waHref = buildBookingWhatsAppUrl(b.userPhone, kind, {
                    userName: b.userName,
                    bookingRef: b.bookingRef,
                    date: b.date,
                    time: b.time,
                    total: b.total,
                    reason: b.rejectionReason,
                  });
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {fmtDate(b.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {b.userName}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">
                        #{b.bookingRef}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {b.paymentNetwork || 'Mobile Money'}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {b.senderName || b.userName}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {b.transactionId}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                        UGX {fmtPrice(b.total)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusLabel status={b.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          {kind === 'approved'
                            ? 'Approval'
                            : kind === 'rejected'
                              ? 'Rejection'
                              : 'Contact'}
                        </a>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
