import { useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, Download, Eye, MessageCircle, Plus, Search, X } from 'lucide-react';
import {
  BookedSlot,
  Booking,
  BookingItem,
  BookingStatus,
  Course,
  LevelType,
  ServiceItem,
  SessionType,
} from '../../types';
import { BOOKING_TIME_SLOTS, PAYMENT_NETWORKS } from '../../lib/defaults';
import {
  buildBookingWhatsAppUrl,
  fmtDate,
  fmtDateTime,
  fmtPrice,
  generateBookingRef,
  slotDocId,
} from '../../lib/format';
import { downloadCSV } from '../../lib/storage';
import { Modal } from '../ui/Modal';
import { StatusLabel } from '../ui/StatusLabel';

export interface WalkInBookingPayload {
  bookingRef: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  userSchool: string;
  level: LevelType;
  type: SessionType;
  date: string;
  time: string;
  items: BookingItem[];
  subtotal: number;
  discountCode?: string;
  discountAmount?: number;
  total: number;
  transactionId: string;
  paymentNetwork: string;
  senderName: string;
  status: 'pending' | 'confirmed';
}

interface BookingsViewProps {
  bookings: Booking[];
  courses: Course[];
  services: ServiceItem[];
  bookedSlots: BookedSlot[];
  onApprove: (booking: Booking) => void;
  onReject: (booking: Booking) => void;
  onComplete: (booking: Booking) => void;
  onCreateWalkInBooking: (payload: WalkInBookingPayload) => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function BookingsView({
  bookings,
  courses,
  services,
  bookedSlots,
  onApprove,
  onReject,
  onComplete,
  onCreateWalkInBooking,
  onToast,
}: BookingsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'session' | 'amount'>('newest');
  const [selected, setSelected] = useState<Booking | null>(null);

  // Walk-in modal state
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [wLevel, setWLevel] = useState<LevelType>('UCE');
  const [wType, setWType] = useState<SessionType>('practical');
  const [wDate, setWDate] = useState<string>(todayIso);
  const [wTime, setWTime] = useState<string>(BOOKING_TIME_SLOTS[0]);
  const [wSelectedKeys, setWSelectedKeys] = useState<string[]>([]);
  const [wName, setWName] = useState('');
  const [wEmail, setWEmail] = useState('');
  const [wPhone, setWPhone] = useState('');
  const [wSchool, setWSchool] = useState('');
  const [wNetwork, setWNetwork] = useState<string>('Cash / Walk-in');
  const [wSender, setWSender] = useState('');
  const [wTxId, setWTxId] = useState('');
  const [wDiscountCode, setWDiscountCode] = useState('');
  const [wDiscountAmount, setWDiscountAmount] = useState('');
  const [wStatus, setWStatus] = useState<'confirmed' | 'pending'>('confirmed');

  const takenSlotIds = useMemo(() => {
    const set = new Set<string>();
    for (const s of bookedSlots) {
      if (s.status === 'reserved' || s.status === 'confirmed') {
        set.add(s.id);
      }
    }
    return set;
  }, [bookedSlots]);

  const availableItems = useMemo(() => {
    const sItems = services
      .filter((s) => s.active && s.level === wLevel && s.type === wType)
      .map((s) => ({ key: `service:${s.id}`, id: s.id, title: s.title, price: s.price, kind: 'service' as const }));
    const cItems = courses
      .filter((c) => c.active && c.level === wLevel && c.type === wType)
      .map((c) => ({ key: `course:${c.id}`, id: c.id, title: c.title, price: c.price, kind: 'course' as const }));
    return [...sItems, ...cItems];
  }, [services, courses, wLevel, wType]);

  const selectedWalkInItems = useMemo<BookingItem[]>(() => {
    return availableItems
      .filter((item) => wSelectedKeys.includes(item.key))
      .map(({ id, title, price, kind }) => ({ id, title, price, kind }));
  }, [availableItems, wSelectedKeys]);

  const wSubtotal = useMemo(
    () => selectedWalkInItems.reduce((sum, i) => sum + i.price, 0),
    [selectedWalkInItems],
  );
  const wDiscountNum = Math.max(0, Number(wDiscountAmount) || 0);
  const wTotal = Math.max(0, wSubtotal - wDiscountNum);

  const openWalkIn = () => {
    const d = todayIso();
    setWLevel('UCE');
    setWType('practical');
    setWDate(d);
    const firstFree =
      BOOKING_TIME_SLOTS.find((t) => !takenSlotIds.has(slotDocId(d, t))) || BOOKING_TIME_SLOTS[0];
    setWTime(firstFree);
    setWSelectedKeys([]);
    setWName('');
    setWEmail('');
    setWPhone('');
    setWSchool('');
    setWNetwork('Cash / Walk-in');
    setWSender('');
    setWTxId('');
    setWDiscountCode('');
    setWDiscountAmount('');
    setWStatus('confirmed');
    setWalkInOpen(true);
  };

  const toggleWalkInItem = (key: string) => {
    setWSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleSubmitWalkIn = async () => {
    if (!wName.trim() || !wPhone.trim()) {
      onToast('Student name and phone number are required', 'error');
      return;
    }
    if (!wEmail.trim() || !wEmail.includes('@')) {
      onToast('Enter a valid student email address', 'error');
      return;
    }
    if (selectedWalkInItems.length === 0) {
      onToast('Select at least one service or course', 'error');
      return;
    }
    if (!wDate || !wTime) {
      onToast('Choose a session date and time slot', 'error');
      return;
    }
    if (takenSlotIds.has(slotDocId(wDate, wTime))) {
      onToast('Selected time slot is already booked. Pick another slot.', 'error');
      return;
    }

    const ref = generateBookingRef();
    const cleanTx =
      wTxId.trim() || (wNetwork === 'Cash / Walk-in' ? `CASH-${ref}` : '');
    if (cleanTx.length < 3) {
      onToast('Enter a Mobile Money transaction ID or choose Cash / Walk-in', 'error');
      return;
    }

    setCreating(true);
    try {
      const code = wDiscountCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      await onCreateWalkInBooking({
        bookingRef: ref,
        userName: wName.trim().slice(0, 120),
        userEmail: wEmail.trim().slice(0, 200),
        userPhone: wPhone.trim().slice(0, 40),
        userSchool: wSchool.trim().slice(0, 160),
        level: wLevel,
        type: wType,
        date: wDate,
        time: wTime,
        items: selectedWalkInItems,
        subtotal: wSubtotal,
        discountCode: code || undefined,
        discountAmount: code && wDiscountNum > 0 ? Math.min(wDiscountNum, wSubtotal) : undefined,
        total: wTotal,
        transactionId: cleanTx.slice(0, 80),
        paymentNetwork: wNetwork.slice(0, 60),
        senderName: (wSender.trim() || wName.trim()).slice(0, 120),
        status: wStatus,
      });
      setWalkInOpen(false);
    } finally {
      setCreating(false);
    }
  };

  const statusCounts = useMemo(() => {
    const counts = { all: bookings.length, pending: 0, confirmed: 0, completed: 0, rejected: 0 };
    for (const b of bookings) {
      if (b.status === 'pending') counts.pending += 1;
      else if (b.status === 'confirmed') counts.confirmed += 1;
      else if (b.status === 'completed') counts.completed += 1;
      else if (b.status === 'rejected') counts.rejected += 1;
    }
    return counts;
  }, [bookings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings
      .filter((b) => {
        if (q) {
          const hit =
            b.userName.toLowerCase().includes(q) ||
            b.userEmail.toLowerCase().includes(q) ||
            b.bookingRef.toLowerCase().includes(q) ||
            b.transactionId.toLowerCase().includes(q) ||
            (b.userSchool || '').toLowerCase().includes(q) ||
            (b.senderName || '').toLowerCase().includes(q) ||
            (b.paymentNetwork || '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (statusFilter && b.status !== statusFilter) return false;
        if (levelFilter && b.level !== levelFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'session') {
          return `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
        }
        if (sortBy === 'amount') {
          return (b.total || 0) - (a.total || 0);
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [bookings, search, statusFilter, levelFilter, sortBy]);

  const copyValue = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      onToast(`Copied ${label}`, 'success');
    } catch {
      onToast('Clipboard copy failed', 'error');
    }
  };

  const handleExport = () => {
    const header = [
      'Ref',
      'Source',
      'Date',
      'Time',
      'Student',
      'Email',
      'Phone',
      'School',
      'Level',
      'Type',
      'Amount (UGX)',
      'Network',
      'Sender',
      'Transaction ID',
      'Status',
    ];
    const rows = filtered.map((b) => [
      b.bookingRef,
      b.source || 'online',
      b.date,
      b.time,
      b.userName,
      b.userEmail,
      b.userPhone,
      b.userSchool || '',
      b.level,
      b.type,
      b.total,
      b.paymentNetwork || '',
      b.senderName || '',
      b.transactionId,
      b.status,
    ]);
    downloadCSV('iask-bookings.csv', [header, ...rows]);
    onToast('Bookings CSV exported', 'success');
  };

  const waKindForStatus = (status: BookingStatus): 'approved' | 'rejected' | 'followup' => {
    if (status === 'confirmed' || status === 'completed') return 'approved';
    if (status === 'rejected') return 'rejected';
    return 'followup';
  };

  const waLabelForStatus = (status: BookingStatus): string => {
    if (status === 'confirmed' || status === 'completed') return 'Send Approval';
    if (status === 'rejected') return 'Send Rejection';
    return 'WhatsApp';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Bookings Management
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Review, verify, create walk-ins, and send WhatsApp confirmations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openWalkIn}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            New Booking
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters & Status Tabs */}
      <div className="rounded-2xl glass-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
            {[
              { id: '', label: 'All', count: statusCounts.all },
              { id: 'pending', label: 'Pending', count: statusCounts.pending },
              { id: 'confirmed', label: 'Confirmed', count: statusCounts.confirmed },
              { id: 'completed', label: 'Completed', count: statusCounts.completed },
              { id: 'rejected', label: 'Rejected', count: statusCounts.rejected },
            ].map((tab) => (
              <button
                key={tab.id || 'all'}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-white dark:bg-[#151B2B] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}{' '}
                <span className="font-mono text-[11px] opacity-70 tabular-nums">{tab.count}</span>
              </button>
            ))}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {filtered.length} of {bookings.length}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, school, email, ref, sender, or transaction ID..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            aria-label="Filter by level"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="">All Levels</option>
            <option value="UCE">UCE</option>
            <option value="UACE">UACE</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'session' | 'amount')}
            aria-label="Sort bookings"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="newest">Sort: Newest</option>
            <option value="session">Sort: Session Date</option>
            <option value="amount">Sort: Highest Amount</option>
          </select>
          {(search || statusFilter || levelFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('');
                setLevelFilter('');
              }}
              className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl glass-surface py-16 px-6 text-center">
          <p className="text-base font-bold text-slate-800 dark:text-slate-100">
            No bookings found
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Try adjusting your filters or create a manual walk-in booking.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl glass-surface">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">Ref</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Track</th>
                <th className="px-4 py-3">Session</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {filtered.map((b) => {
                const waUrl = buildBookingWhatsAppUrl(
                  b.userPhone,
                  waKindForStatus(b.status),
                  {
                    userName: b.userName,
                    bookingRef: b.bookingRef,
                    date: b.date,
                    time: b.time,
                    total: b.total,
                    reason: b.rejectionReason,
                  },
                );
                return (
                  <tr
                    key={b.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-mono text-xs text-slate-700 dark:text-slate-200">
                        #{b.bookingRef}
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500 capitalize">
                        {b.source === 'walk-in' ? 'Walk-in' : 'Online'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {b.userName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {b.userEmail}
                        {b.paymentNetwork ? ` · ${b.paymentNetwork}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {b.level} · <span className="capitalize">{b.type}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                        {fmtDate(b.date)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {b.time}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                      UGX {fmtPrice(b.total)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel status={b.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={waLabelForStatus(b.status)}
                          aria-label={`${waLabelForStatus(b.status)} for ${b.bookingRef}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setSelected(b)}
                          title="View details"
                          aria-label={`View booking ${b.bookingRef}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {b.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => onComplete(b)}
                            title="Mark completed"
                            aria-label={`Mark booking ${b.bookingRef} completed`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-200 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {b.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onApprove(b)}
                              title="Approve payment"
                              aria-label={`Approve booking ${b.bookingRef}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onReject(b)}
                              title="Reject booking"
                              aria-label={`Reject booking ${b.bookingRef}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Booking Details"
        subtitle={
          selected
            ? `#${selected.bookingRef} · ${selected.source === 'walk-in' ? 'Walk-in' : 'Online'}`
            : undefined
        }
        size="lg"
        footer={
          selected && (
            <>
              <a
                href={buildBookingWhatsAppUrl(
                  selected.userPhone,
                  waKindForStatus(selected.status),
                  {
                    userName: selected.userName,
                    bookingRef: selected.bookingRef,
                    date: selected.date,
                    time: selected.time,
                    total: selected.total,
                    reason: selected.rejectionReason,
                  },
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70"
              >
                <MessageCircle className="h-4 w-4" />
                {waLabelForStatus(selected.status)}
              </a>
              {selected.status === 'pending' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onReject(selected);
                      setSelected(null);
                    }}
                    className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onApprove(selected);
                      setSelected(null);
                    }}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    Verify & Approve
                  </button>
                </>
              )}
              {selected.status === 'confirmed' && (
                <button
                  type="button"
                  onClick={() => {
                    onComplete(selected);
                    setSelected(null);
                  }}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  Mark Completed
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <StatusLabel status={selected.status} />
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {selected.source === 'walk-in' ? 'Walk-in booking' : 'Online booking'}
                </span>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Created {fmtDateTime(selected.createdAt)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Student
                </h4>
                <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Name</dt>
                    <dd className="font-semibold text-slate-900 dark:text-white text-right">
                      {selected.userName}
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Email</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200 text-right break-all">
                      {selected.userEmail}
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Phone</dt>
                    <dd className="font-mono text-xs text-slate-800 dark:text-slate-200 text-right">
                      {selected.userPhone}
                    </dd>
                  </div>
                  {selected.userSchool && (
                    <div className="py-2 flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">School</dt>
                      <dd className="text-slate-800 dark:text-slate-200 text-right">
                        {selected.userSchool}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Session & Payment
                </h4>
                <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Track</dt>
                    <dd className="font-semibold text-slate-900 dark:text-white">
                      {selected.level} · <span className="capitalize">{selected.type}</span>
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Date & Time</dt>
                    <dd className="tabular-nums text-slate-800 dark:text-slate-200">
                      {fmtDate(selected.date)} · {selected.time}
                    </dd>
                  </div>
                  {selected.paymentNetwork && (
                    <div className="py-2 flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Network</dt>
                      <dd className="font-medium text-slate-800 dark:text-slate-200 text-right">
                        {selected.paymentNetwork}
                      </dd>
                    </div>
                  )}
                  {selected.senderName && (
                    <div className="py-2 flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Sender Name</dt>
                      <dd className="font-medium text-slate-800 dark:text-slate-200 text-right">
                        {selected.senderName}
                      </dd>
                    </div>
                  )}
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Transaction ID</dt>
                    <dd className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-900 dark:text-white">
                      <span>{selected.transactionId}</span>
                      <button
                        type="button"
                        onClick={() => void copyValue(selected.transactionId, 'Transaction ID')}
                        aria-label="Copy transaction ID"
                        className="text-slate-400 hover:text-indigo-600 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </dd>
                  </div>
                  {selected.verifiedBy && (
                    <div className="py-2 flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Verified By</dt>
                      <dd className="text-slate-800 dark:text-slate-200">{selected.verifiedBy}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>

            {selected.rejectionReason && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-sm text-red-700 dark:text-red-300">
                <strong className="font-semibold">Rejection reason:</strong>{' '}
                {selected.rejectionReason}
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                Items Booked
              </h4>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 divide-y divide-slate-200 dark:divide-slate-800">
                {selected.items.map((item, idx) => (
                  <div
                    key={`${item.id}-${idx}`}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {item.title}
                      {item.kind === 'course' && (
                        <span className="ml-2 text-xs font-normal text-indigo-600 dark:text-indigo-400">
                          Course
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                      UGX {fmtPrice(item.price)}
                    </span>
                  </div>
                ))}
                {selected.discountCode && (selected.discountAmount || 0) > 0 && (
                  <div className="flex items-center justify-between gap-3 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-400">
                    <span>Discount ({selected.discountCode})</span>
                    <span className="font-mono tabular-nums">
                      -UGX {fmtPrice(selected.discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-bold text-slate-900 dark:text-white">
                  <span>Total</span>
                  <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                    UGX {fmtPrice(selected.total)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Manual Walk-in Booking Modal */}
      <Modal
        open={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        title="New Walk-In Booking"
        subtitle="Reserve a slot and log an in-person or phone booking."
        size="xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setWalkInOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmitWalkIn}
              disabled={creating}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {creating ? 'Creating...' : 'Create Booking'}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          {/* Track & Schedule */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Level
              </label>
              <select
                value={wLevel}
                onChange={(e) => {
                  setWLevel(e.target.value as LevelType);
                  setWSelectedKeys([]);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="UCE">UCE</option>
                <option value="UACE">UACE</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Session Type
              </label>
              <select
                value={wType}
                onChange={(e) => {
                  setWType(e.target.value as SessionType);
                  setWSelectedKeys([]);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="practical">Practical</option>
                <option value="theory">Theory</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Session Date
              </label>
              <input
                type="date"
                value={wDate}
                onChange={(e) => setWDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
              Time Slot
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {BOOKING_TIME_SLOTS.map((slot) => {
                const taken = Boolean(wDate && takenSlotIds.has(slotDocId(wDate, slot)));
                const active = wTime === slot && !taken;
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={taken}
                    onClick={() => setWTime(slot)}
                    className={`rounded-lg border px-2 py-2 text-xs font-mono font-semibold transition-colors ${
                      taken
                        ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 dark:text-slate-600 line-through cursor-not-allowed'
                        : active
                          ? 'border-indigo-600 bg-indigo-600 text-white cursor-pointer'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Items Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
              Services & Courses ({wLevel} {wType})
            </label>
            {availableItems.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                No active services or courses for {wLevel} {wType}.
              </p>
            ) : (
              <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {availableItems.map((item) => {
                  const checked = wSelectedKeys.includes(item.key);
                  return (
                    <label
                      key={item.key}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleWalkInItem(item.key)}
                          className="h-4 w-4 accent-indigo-600"
                        />
                        <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                          {item.title}
                        </span>
                        <span className="text-xs text-slate-400 shrink-0 capitalize">
                          {item.kind}
                        </span>
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                        UGX {fmtPrice(item.price)}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Student Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Student Name
              </label>
              <input
                type="text"
                value={wName}
                onChange={(e) => setWName(e.target.value)}
                placeholder="Full name"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={wEmail}
                onChange={(e) => setWEmail(e.target.value)}
                placeholder="student@example.com"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Phone / WhatsApp
              </label>
              <input
                type="text"
                value={wPhone}
                onChange={(e) => setWPhone(e.target.value)}
                placeholder="07XXXXXXXX"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                School (optional)
              </label>
              <input
                type="text"
                value={wSchool}
                onChange={(e) => setWSchool(e.target.value)}
                placeholder="e.g. Makerere College"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Payment Details */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Payment Network
              </label>
              <select
                value={wNetwork}
                onChange={(e) => setWNetwork(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                {PAYMENT_NETWORKS.map((net) => (
                  <option key={net} value={net}>
                    {net}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Sender Name
              </label>
              <input
                type="text"
                value={wSender}
                onChange={(e) => setWSender(e.target.value)}
                placeholder={wName || 'Account holder name'}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Transaction ID / Ref
              </label>
              <input
                type="text"
                value={wTxId}
                onChange={(e) => setWTxId(e.target.value)}
                placeholder={
                  wNetwork === 'Cash / Walk-in' ? 'Auto-generated if blank' : 'e.g. MP241218.1234'
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Promo Code (optional)
              </label>
              <input
                type="text"
                value={wDiscountCode}
                onChange={(e) => setWDiscountCode(e.target.value.toUpperCase())}
                placeholder="e.g. SAVE10"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Discount Amount (UGX)
              </label>
              <input
                type="number"
                min={0}
                value={wDiscountAmount}
                onChange={(e) => setWDiscountAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Initial Status
              </label>
              <select
                value={wStatus}
                onChange={(e) => setWStatus(e.target.value as 'confirmed' | 'pending')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="confirmed">Confirmed (Paid)</option>
                <option value="pending">Pending Verification</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-4 py-3 text-sm">
            <span className="text-slate-600 dark:text-slate-400">
              {selectedWalkInItems.length} item{selectedWalkInItems.length === 1 ? '' : 's'} selected
            </span>
            <span className="font-mono text-base font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
              Total: UGX {fmtPrice(wTotal)}
            </span>
          </div>
        </div>
      </Modal>
    </div>
  );
}
