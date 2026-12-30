import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Check,
  Download,
  Eye,
  FileText,
  GraduationCap,
  Save,
  ShoppingBag,
  Tag,
  Trash2,
  User,
} from 'lucide-react';
import {
  BookedSlot,
  Booking,
  BookingItem,
  ChatMessage,
  Conversation,
  Course,
  Discount,
  Entitlement,
  LevelType,
  PlatformSettings,
  ServiceItem,
  SessionType,
  StudyResource,
  UserProfile,
} from '../../types';
import { BOOKING_TIME_SLOTS, PAYMENT_NETWORKS } from '../../lib/defaults';
import {
  accessLabel,
  fmtDate,
  fmtPrice,
  fmtSize,
  generateBookingRef,
  isDiscountActive,
} from '../../lib/format';
import { dataUrlToBlobUrl, triggerFileDownload } from '../../lib/storage';
import { PdfViewerModal } from '../ui/PdfViewerModal';
import { StatusLabel } from '../ui/StatusLabel';
import { MessagesView } from './MessagesView';

export interface CreateBookingPayload {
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
}

export type StudentTab = 'book' | 'bookings' | 'resources' | 'messages' | 'profile';

interface StudentPortalViewProps {
  activeTab?: StudentTab;
  onTabChange?: (tab: StudentTab) => void;
  userUid: string;
  userName: string;
  userEmail: string;
  profile: UserProfile | null;
  entitlement: Entitlement | null;
  bookedSlots: BookedSlot[];
  courses: Course[];
  services: ServiceItem[];
  resources: StudyResource[];
  myBookings: Booking[];
  settings: PlatformSettings;
  conversation: Conversation | null;
  messages: ChatMessage[];
  messagesLoading?: boolean;
  onSendMessage: (
    targetStudent: {
      uid: string;
      name: string;
      email: string;
      photoURL?: string;
    },
    text: string,
  ) => Promise<void>;
  onSaveProfile: (phone: string, school: string) => Promise<void>;
  onLookupDiscount: (code: string) => Promise<Discount | null>;
  onCreateBooking: (payload: CreateBookingPayload) => Promise<void>;
  onCancelBooking: (booking: Booking) => void;
  onDownloadResource: (resource: StudyResource) => Promise<string>;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function StudentPortalView({
  activeTab,
  onTabChange,
  userUid,
  userName,
  userEmail,
  profile,
  entitlement,
  bookedSlots,
  courses,
  services,
  resources,
  myBookings,
  settings,
  conversation,
  messages,
  messagesLoading = false,
  onSendMessage,
  onSaveProfile,
  onLookupDiscount,
  onCreateBooking,
  onCancelBooking,
  onDownloadResource,
  onToast,
}: StudentPortalViewProps) {
  const [internalTab, setInternalTab] = useState<StudentTab>('book');
  const tab: StudentTab = activeTab ?? internalTab;
  const setTab = (next: StudentTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };
  const [level, setLevel] = useState<LevelType>('UCE');
  const [type, setType] = useState<SessionType>('practical');
  const [cart, setCart] = useState<BookingItem[]>([]);

  const [phone, setPhone] = useState(profile?.phone || '');
  const [school, setSchool] = useState(profile?.school || '');
  const [profileSaving, setProfileSaving] = useState(false);

  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [time, setTime] = useState(BOOKING_TIME_SLOTS[0]);

  const networkOptions = useMemo(() => {
    const fromSettings = settings.paymentNumbers.map((p) => p.network).filter(Boolean);
    const merged = Array.from(new Set([...fromSettings, ...PAYMENT_NETWORKS.filter((n) => !n.includes('Cash'))]));
    return merged.length > 0 ? merged : ['MTN MoMo', 'Airtel Money'];
  }, [settings.paymentNumbers]);

  const [paymentNetwork, setPaymentNetwork] = useState(networkOptions[0] || 'MTN MoMo');
  const [senderName, setSenderName] = useState(userName);
  const [transactionId, setTransactionId] = useState('');

  const [promoInput, setPromoInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<Discount | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [previewResource, setPreviewResource] = useState<StudyResource | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  useEffect(() => {
    if (profile?.phone && !phone) setPhone(profile.phone);
    if (profile?.school && !school) setSchool(profile.school);
  }, [profile]);

  const takenTimesForDate = useMemo(() => {
    const set = new Set<string>();
    bookedSlots
      .filter((s) => s.date === date && (s.status === 'reserved' || s.status === 'confirmed'))
      .forEach((s) => set.add(s.time));
    return set;
  }, [bookedSlots, date]);

  useEffect(() => {
    if (takenTimesForDate.has(time)) {
      const nextFree = BOOKING_TIME_SLOTS.find((slot) => !takenTimesForDate.has(slot));
      if (nextFree) setTime(nextFree);
    }
  }, [takenTimesForDate, time]);

  const activeCourses = useMemo(
    () => courses.filter((c) => c.active && c.level === level && c.type === type),
    [courses, level, type],
  );
  const activeServices = useMemo(
    () => services.filter((s) => s.active && s.level === level && s.type === type),
    [services, level, type],
  );

  const availableResources = useMemo(() => {
    const hasPaid = Boolean(entitlement?.hasPaidAccess);
    const unlockedIds = new Set(entitlement?.unlockedCourseIds || []);
    return resources.filter((r) => {
      if (r.access === 'public' || r.access === 'students') return true;
      if (r.access === 'paid') return hasPaid;
      if (r.access === 'course') return Boolean(r.courseId && unlockedIds.has(r.courseId));
      return false;
    });
  }, [resources, entitlement]);

  const subtotal = useMemo(() => cart.reduce((sum, i) => sum + i.price, 0), [cart]);
  const discountAmount = useMemo(() => {
    if (!appliedDiscount) return 0;
    if (subtotal < (appliedDiscount.minAmount || 0)) return 0;
    const raw =
      appliedDiscount.type === 'percent'
        ? Math.round((subtotal * appliedDiscount.value) / 100)
        : appliedDiscount.value;
    return Math.min(subtotal, raw);
  }, [appliedDiscount, subtotal]);
  const total = Math.max(0, subtotal - discountAmount);

  const toggleItem = (item: BookingItem) => {
    setCart((prev) =>
      prev.some((x) => x.id === item.id) ? prev.filter((x) => x.id !== item.id) : [...prev, item],
    );
  };

  const handleApplyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setPromoLoading(true);
    try {
      const found = await onLookupDiscount(code);
      if (!found || !isDiscountActive(found)) {
        setAppliedDiscount(null);
        onToast('Promo code is invalid or expired', 'error');
        return;
      }
      if (subtotal < (found.minAmount || 0)) {
        onToast(`Minimum order for ${found.code} is UGX ${fmtPrice(found.minAmount)}`, 'warning');
        return;
      }
      setAppliedDiscount(found);
      onToast(`Applied promo code ${found.code}`, 'success');
    } catch {
      onToast('Could not verify promo code', 'error');
    } finally {
      setPromoLoading(false);
    }
  };

  const handleSubmitBooking = async () => {
    if (cart.length === 0) {
      onToast('Select at least one course or service', 'error');
      return;
    }
    if (takenTimesForDate.has(time)) {
      onToast('That time slot is already booked. Pick another available slot.', 'error');
      return;
    }
    if (phone.trim().length < 5) {
      onToast('Enter a valid phone number', 'error');
      return;
    }
    if (!senderName.trim()) {
      onToast('Enter the Mobile Money sender name', 'error');
      return;
    }
    if (transactionId.trim().length < 3) {
      onToast('Enter your Mobile Money transaction ID', 'error');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      onToast('Choose a valid session date', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateBooking({
        bookingRef: generateBookingRef(),
        userName: userName.slice(0, 120),
        userEmail,
        userPhone: phone.trim().slice(0, 40),
        userSchool: school.trim().slice(0, 160),
        level,
        type,
        date,
        time,
        items: cart.slice(0, 20),
        subtotal,
        discountCode: appliedDiscount && discountAmount > 0 ? appliedDiscount.code : undefined,
        discountAmount: discountAmount > 0 ? discountAmount : undefined,
        total,
        transactionId: transactionId.trim().slice(0, 80),
        paymentNetwork: paymentNetwork.slice(0, 60),
        senderName: senderName.trim().slice(0, 120),
      });
      setCart([]);
      setTransactionId('');
      setAppliedDiscount(null);
      setPromoInput('');
      setTab('bookings');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfileClick = async () => {
    if (phone.trim() && phone.trim().length < 5) {
      onToast('Enter a valid phone number', 'error');
      return;
    }
    setProfileSaving(true);
    try {
      await onSaveProfile(phone.trim().slice(0, 40), school.trim().slice(0, 160));
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePreview = async (r: StudyResource) => {
    setPreviewResource(r);
    setPreviewLoading(true);
    setPreviewError(null);
    setPreviewDataUrl(null);
    try {
      const dataUrl = await onDownloadResource(r);
      setPreviewDataUrl(dataUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to open PDF resource.';
      setPreviewError(msg);
      onToast('Unable to open PDF resource', 'error');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownload = async (r: StudyResource) => {
    try {
      const dataUrl = await onDownloadResource(r);
      const blobUrl = dataUrlToBlobUrl(dataUrl);
      triggerFileDownload(blobUrl, r.fileName || `${r.title}.pdf`);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      onToast(`Downloaded ${r.title}`, 'success');
    } catch {
      onToast('Failed to download PDF', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          {settings.businessName || 'iAsk ICT Consultation'}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Reserve available UCE & UACE time slots, track payment verification, and access unlocked
          study guides.
        </p>
      </div>

      <div className="glass-segment inline-flex items-center gap-1 rounded-2xl p-1 overflow-x-auto max-w-full">
        {(
          [
            ['book', 'Book a Session'],
            ['bookings', `My Bookings (${myBookings.length})`],
            ['resources', `Study Resources (${availableResources.length})`],
            [
              'messages',
              conversation && conversation.unreadByStudent > 0
                ? `Messages (${conversation.unreadByStudent})`
                : 'Messages',
            ],
            ['profile', 'My Profile'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-all duration-150 ${
              tab === id
                ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div key={tab} className="page-enter">
      {tab === 'book' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Catalog selection */}
          <div className="lg:col-span-2 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-1">
                {(['UCE', 'UACE'] as LevelType[]).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => {
                      setLevel(lv);
                      setCart([]);
                      setAppliedDiscount(null);
                    }}
                    className={`rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer ${
                      level === lv
                        ? 'bg-white dark:bg-[#151B2B] text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lv}
                  </button>
                ))}
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-1">
                {(['practical', 'theory'] as SessionType[]).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => {
                      setType(tp);
                      setCart([]);
                      setAppliedDiscount(null);
                    }}
                    className={`rounded-md px-4 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                      type === tp
                        ? 'bg-white dark:bg-[#151B2B] text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tp}
                  </button>
                ))}
              </div>
            </div>

            {activeServices.length === 0 && activeCourses.length === 0 ? (
              <div className="rounded-2xl glass-surface py-14 px-6 text-center">
                <BookOpen className="h-8 w-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  No {level} {type} sessions published yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Switch level or type filters to view other sessions.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {activeServices.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Single-Session Topics
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeServices.map((s) => {
                        const selected = cart.some((x) => x.id === s.id);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() =>
                              toggleItem({
                                id: s.id,
                                title: s.title,
                                price: s.price,
                                kind: 'service',
                              })
                            }
                            className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                              selected
                                ? 'border-indigo-600 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151B2B] hover:border-indigo-300'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                                {s.label} · {s.duration}
                              </span>
                              {selected && (
                                <Check className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                              )}
                            </div>
                            <div className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                              {s.title}
                            </div>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                              {s.desc}
                            </p>
                            <div className="mt-3 font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                              UGX {fmtPrice(s.price)}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeCourses.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Full Courses
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeCourses.map((c) => {
                        const selected = cart.some((x) => x.id === c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              toggleItem({
                                id: c.id,
                                title: c.title,
                                price: c.price,
                                kind: 'course',
                              })
                            }
                            className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                              selected
                                ? 'border-indigo-600 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151B2B] hover:border-indigo-300'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                                <GraduationCap className="h-3.5 w-3.5" />
                                {c.modules.length} modules
                                {c.totalDuration ? ` · ${c.totalDuration}` : ''}
                              </span>
                              {selected && (
                                <Check className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                              )}
                            </div>
                            <div className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                              {c.title}
                            </div>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                              {c.description}
                            </p>
                            <div className="mt-3 font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                              UGX {fmtPrice(c.price)}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Checkout sidebar */}
          <div className="rounded-2xl glass-surface p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <ShoppingBag className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Booking Summary
              </h3>
            </div>

            {cart.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center">
                Select one or more sessions to reserve a slot.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {cart.map((item) => (
                  <div key={item.id} className="py-2 flex items-start justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {item.title}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono tabular-nums font-semibold">
                        UGX {fmtPrice(item.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleItem(item)}
                        aria-label={`Remove ${item.title}`}
                        className="text-slate-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Promo code */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="Promo code"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-8 pr-2.5 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyPromo}
                disabled={promoLoading || !promoInput.trim()}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {promoLoading ? '...' : 'Apply'}
              </button>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-1 text-sm">
              <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">UGX {fmtPrice(subtotal)}</span>
              </div>
              {discountAmount > 0 && appliedDiscount && (
                <div className="flex justify-between text-xs text-emerald-700 dark:text-emerald-400">
                  <span>Discount ({appliedDiscount.code})</span>
                  <span className="font-mono tabular-nums">-UGX {fmtPrice(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-slate-900 dark:text-white pt-1">
                <span>Total Due</span>
                <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                  UGX {fmtPrice(total)}
                </span>
              </div>
            </div>

            {/* Date & slot picker */}
            <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Session Date
                </label>
                <input
                  type="date"
                  value={date}
                  min={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    Available Time Slots
                  </label>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {BOOKING_TIME_SLOTS.filter((s) => !takenTimesForDate.has(s)).length} open
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {BOOKING_TIME_SLOTS.map((slot) => {
                    const taken = takenTimesForDate.has(slot);
                    const active = time === slot && !taken;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={taken}
                        onClick={() => setTime(slot)}
                        className={`rounded-lg border py-1.5 text-xs font-mono font-semibold tabular-nums transition-colors ${
                          taken
                            ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 line-through cursor-not-allowed'
                            : active
                              ? 'border-indigo-600 bg-indigo-600 text-white cursor-pointer'
                              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Mobile Money details */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3 text-xs space-y-1">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                Send Mobile Money payment to:
              </div>
              {settings.paymentNumbers.map((n, i) => (
                <div key={i} className="font-mono text-slate-700 dark:text-slate-300">
                  {n.value} · {n.network}
                </div>
              ))}
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Phone / WhatsApp
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="07XXXXXXXX"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  School (optional)
                </label>
                <input
                  type="text"
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                  placeholder="Your school name"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Network
                  </label>
                  <select
                    value={paymentNetwork}
                    onChange={(e) => setPaymentNetwork(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    {networkOptions.map((net) => (
                      <option key={net} value={net}>
                        {net}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Sender Name
                  </label>
                  <input
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Account holder name"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Mobile Money Transaction ID
                </label>
                <input
                  type="text"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="e.g. 24819204910"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSubmitBooking}
              disabled={submitting || cart.length === 0 || takenTimesForDate.has(time)}
              className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Reserving slot...' : 'Submit Booking'}
            </button>
          </div>
        </div>
      )}

      {tab === 'bookings' && (
        <div className="space-y-3">
          {myBookings.length === 0 ? (
            <div className="rounded-2xl glass-surface py-16 px-6 text-center">
              <CalendarDays className="h-8 w-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">No bookings yet</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Submit your first consultation request from Book a Session.
              </p>
            </div>
          ) : (
            myBookings.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl glass-surface p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-slate-500">
                      #{b.bookingRef}
                    </span>
                    <StatusLabel status={b.status} />
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                    {b.level} <span className="capitalize">{b.type}</span> ·{' '}
                    {b.items.map((i) => i.title).join(', ')}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {fmtDate(b.date)} at {b.time} · {b.paymentNetwork || 'Mobile Money'} · TX:{' '}
                    {b.transactionId}
                    {b.senderName ? ` · Sender: ${b.senderName}` : ''}
                  </div>
                  {b.rejectionReason && (
                    <div className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                      Reason: {b.rejectionReason}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-base font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                    UGX {fmtPrice(b.total)}
                  </span>
                  {b.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => onCancelBooking(b)}
                      className="rounded-lg border border-red-200 dark:border-red-900/60 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'resources' && (
        <div className="space-y-4">
          {entitlement?.hasPaidAccess ? (
            <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
              Paid study guides are unlocked for your account
              {entitlement.unlockedCourseIds.length > 0
                ? ` · ${entitlement.unlockedCourseIds.length} course pack${entitlement.unlockedCourseIds.length > 1 ? 's' : ''} unlocked`
                : ''}
            </div>
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Showing public and student study guides. Paid and course PDFs unlock automatically
              once a booking payment is verified.
            </div>
          )}

          {availableResources.length === 0 ? (
            <div className="rounded-2xl glass-surface py-16 px-6 text-center">
              <FileText className="h-8 w-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                No study resources available yet
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {availableResources.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl glass-surface p-5 flex flex-col"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-600 text-[11px] font-extrabold text-white">
                      PDF
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {r.title}
                      </h3>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {r.level} · {accessLabel(r.access)} · {fmtSize(r.size)}
                      </div>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 flex-1 line-clamp-2">
                    {r.description || r.fileName}
                  </p>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePreview(r)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(r)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'messages' && (
        <MessagesView
          mode="student"
          currentUid={userUid}
          conversations={conversation ? [conversation] : []}
          selectedStudentUid={userUid}
          onSelectConversation={() => {}}
          messages={messages}
          messagesLoading={messagesLoading}
          onSendMessage={onSendMessage}
          businessName={settings.businessName || 'iAsk Tutors'}
        />
      )}

      {tab === 'profile' && (
        <div className="max-w-lg rounded-2xl glass-surface p-6 space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-600 text-white">
              <User className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold text-slate-900 dark:text-white truncate">
                {userName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {userEmail}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Saved Phone / WhatsApp Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="07XXXXXXXX"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              School Name
            </label>
            <input
              type="text"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder="Enter your school"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <button
            type="button"
            onClick={handleSaveProfileClick}
            disabled={profileSaving}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {profileSaving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      )}
      </div>

      <PdfViewerModal
        open={Boolean(previewResource)}
        onClose={() => {
          setPreviewResource(null);
          setPreviewDataUrl(null);
          setPreviewError(null);
        }}
        title={previewResource?.title || 'PDF Preview'}
        fileName={previewResource?.fileName}
        fileSize={previewResource?.size}
        loading={previewLoading}
        dataUrl={previewDataUrl}
        error={previewError}
        onRetry={previewResource ? () => void handlePreview(previewResource) : undefined}
      />
    </div>
  );
}
