import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, Moon, Sun } from 'lucide-react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isQuotaError,
  testConnection,
} from './firebase';
import {
  AdminInvite,
  AdminPage,
  BookedSlot,
  Booking,
  ChatMessage,
  Conversation,
  Course,
  CourseModule,
  Discount,
  DiscountType,
  Entitlement,
  LevelType,
  PlatformSettings,
  ServiceItem,
  SessionType,
  StudentSummary,
  StudyResource,
  ToastMessage,
  UserProfile,
} from './types';
import { DEFAULT_SERVICES, DEFAULT_SETTINGS } from './lib/defaults';
import {
  REALISTIC_BOOKINGS,
  REALISTIC_COURSES,
  REALISTIC_DISCOUNTS,
  REALISTIC_RESOURCES,
  REALISTIC_SERVICES,
  SEED_PREFIX,
  buildValidPdfDataUrl,
  dateOffsetKampala,
} from './lib/seedData';
import {
  isDiscountActive,
  normalizeEmailKey,
  slotDocId,
  stripUndefined,
  tsToIso,
} from './lib/format';
import { chunkBase64, downloadJSON } from './lib/storage';
import { FloatingContact } from './components/FloatingContact';
import { LoginScreen } from './components/LoginScreen';
import { PUBLIC_PAGE_PATHS, PublicCatalog, PublicPage } from './components/PublicCatalog';
import { LiquidGlassBackdrop } from './components/landing/AnimatedBackgrounds';
import { RosaliaChat } from './components/RosaliaChat';
import { AdminCommandPalette } from './components/AdminCommandPalette';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { ToastContainer } from './components/ui/ToastContainer';
import { ConfirmDialog, ConfirmOptions } from './components/ui/ConfirmDialog';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { DashboardView } from './components/views/DashboardView';
import { BookingsView, WalkInBookingPayload } from './components/views/BookingsView';
import { PaymentsView } from './components/views/PaymentsView';
import { StudentsView } from './components/views/StudentsView';
import { MessagesView } from './components/views/MessagesView';
import { CoursesView } from './components/views/CoursesView';
import { ServicesView } from './components/views/ServicesView';
import { DiscountsView } from './components/views/DiscountsView';
import { ResourceSavePayload, ResourcesView } from './components/views/ResourcesView';
import { ReportsView } from './components/views/ReportsView';
import { SettingsView } from './components/views/SettingsView';
import {
  CreateBookingPayload,
  StudentPortalView,
  StudentTab,
} from './components/views/StudentPortalView';

const PAGE_TITLES: Record<AdminPage, string> = {
  dashboard: 'Dashboard',
  bookings: 'Bookings',
  payments: 'Payments',
  students: 'Students',
  messages: 'Messages',
  courses: 'Courses',
  services: 'Services',
  discounts: 'Discounts',
  resources: 'Resources',
  reports: 'Reports',
  settings: 'Settings',
  'student-portal': 'Booking Portal',
};

const ADMIN_ROUTE_PAGES: Record<string, AdminPage> = {
  '': 'dashboard',
  dashboard: 'dashboard',
  bookings: 'bookings',
  payments: 'payments',
  students: 'students',
  messages: 'messages',
  courses: 'courses',
  services: 'services',
  discounts: 'discounts',
  resources: 'resources',
  reports: 'reports',
  settings: 'settings',
};

function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

function pageFromAdminPath(pathname: string): AdminPage {
  const segment = pathname.replace(/^\/admin\/?/, '').split('/')[0] || '';
  return ADMIN_ROUTE_PAGES[segment] || 'dashboard';
}

function publicPageFromPath(pathname: string): PublicPage {
  const clean = pathname.replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/sessions':
      return 'sessions';
    case '/courses':
      return 'courses';
    case '/resources':
      return 'resources';
    case '/how-it-works':
      return 'how-it-works';
    default:
      return 'home';
  }
}

const STUDENT_TAB_PATHS: Record<StudentTab, string> = {
  book: '/',
  bookings: '/bookings',
  resources: '/resources',
  messages: '/messages',
  profile: '/profile',
};

function studentTabFromPath(pathname: string): StudentTab {
  const clean = pathname.replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/bookings':
      return 'bookings';
    case '/resources':
      return 'resources';
    case '/messages':
      return 'messages';
    case '/profile':
      return 'profile';
    default:
      return 'book';
  }
}

function IAskApp() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('iask-admin-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [currentPage, setCurrentPage] = useState<AdminPage>(() =>
    isAdminPath(window.location.pathname)
      ? pageFromAdminPath(window.location.pathname)
      : 'student-portal',
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const navigateUrl = useCallback((nextPath: string, replace = false) => {
    if (window.location.pathname !== nextPath) {
      if (replace) {
        window.history.replaceState(null, '', nextPath);
      } else {
        window.history.pushState(null, '', nextPath);
      }
    }
    setPathname(nextPath);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const next = window.location.pathname;
      setPathname(next);
      if (isAdminPath(next)) {
        setCurrentPage(pageFromAdminPath(next));
      } else {
        setCurrentPage('student-portal');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions;
    action: (input: string) => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [resources, setResources] = useState<StudyResource[]>([]);
  const [adminInvites, setAdminInvites] = useState<AdminInvite[]>([]);
  const [userProfiles, setUserProfiles] = useState<UserProfile[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedChatUid, setSelectedChatUid] = useState<string | null>(null);
  const [activeMessages, setActiveMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null);
  const [bookedSlots, setBookedSlots] = useState<BookedSlot[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);
  const [seeding, setSeeding] = useState(false);
  const [downloadCountsByEmail, setDownloadCountsByEmail] = useState<Record<string, number>>({});

  const toastTimersRef = useRef<number[]>([]);

  const toast = useCallback(
    (msg: string, type: ToastMessage['type'] = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, msg, type }]);
      const timer = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
      toastTimersRef.current.push(timer);
    },
    [],
  );

  useEffect(() => {
    return () => {
      toastTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('iask-admin-theme', theme);
  }, [theme]);

  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener + role verification
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setBookings([]);
        setDiscounts([]);
        setAdminInvites([]);
        setUserProfile(null);
        setEntitlement(null);
        setBookedSlots([]);
        setDownloadCountsByEmail({});
        setAuthReady(true);
        return;
      }

      let adminFlag =
        Boolean(nextUser.emailVerified) && nextUser.email === BOOTSTRAPPED_ADMIN_EMAIL;

      if (!adminFlag && nextUser.emailVerified) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
          adminFlag = adminSnap.exists();
        } catch {
          adminFlag = false;
        }
      }

      if (!adminFlag && nextUser.emailVerified && nextUser.email) {
        try {
          const inviteSnap = await getDoc(
            doc(db, 'adminInvites', normalizeEmailKey(nextUser.email)),
          );
          adminFlag = inviteSnap.exists();
        } catch {
          adminFlag = false;
        }
      }

      setIsAdmin(adminFlag);
      if (adminFlag) {
        if (isAdminPath(window.location.pathname)) {
          setCurrentPage(pageFromAdminPath(window.location.pathname));
        } else {
          navigateUrl('/admin', true);
          setCurrentPage('dashboard');
        }
      } else {
        if (isAdminPath(window.location.pathname)) {
          navigateUrl('/', true);
        }
        setCurrentPage('student-portal');
      }

      // Upsert user profile safely
      if (nextUser.emailVerified && nextUser.email) {
        try {
          await setDoc(
            doc(db, 'users', nextUser.uid),
            stripUndefined({
              uid: nextUser.uid,
              name: (nextUser.displayName || nextUser.email.split('@')[0] || 'User').slice(0, 120),
              email: nextUser.email.slice(0, 200),
              photoURL: nextUser.photoURL ? nextUser.photoURL.slice(0, 500) : '',
              updatedAt: serverTimestamp(),
            }),
            { merge: true },
          );
        } catch {
          // Non-blocking profile sync
        }
      }

      setAuthReady(true);
    });

    return unsub;
  }, [navigateUrl]);

  // Hard client-side guard: never let non-admin users stay on /admin
  useEffect(() => {
    if (!authReady || !user) return;
    if (!isAdmin && isAdminPath(pathname)) {
      navigateUrl('/', true);
      setCurrentPage('student-portal');
    }
  }, [authReady, user, isAdmin, pathname, navigateUrl]);

  // Global Ctrl+K / Cmd+K quick navigation for admins
  useEffect(() => {
    if (!isAdmin || !isAdminPath(pathname)) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isAdmin, pathname]);

  // Public catalog subscriptions for signed-out visitors
  useEffect(() => {
    if (!authReady || user) return;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'courses'), where('active', '==', true), limit(100)),
        (snap) => {
          setCourses(
            snap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                title: String(raw.title || ''),
                description: String(raw.description || ''),
                level: raw.level === 'UACE' ? 'UACE' : 'UCE',
                type: raw.type === 'theory' ? 'theory' : 'practical',
                price: Number(raw.price || 0),
                totalDuration: raw.totalDuration ? String(raw.totalDuration) : '',
                active: Boolean(raw.active),
                enrolledCount: Number(raw.enrolledCount || 0),
                modules: Array.isArray(raw.modules) ? (raw.modules as CourseModule[]) : [],
                createdAt: tsToIso(raw.createdAt),
                updatedAt: tsToIso(raw.updatedAt),
              };
            }),
          );
        },
        () => {
          // Keep empty catalog on transient failure
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'services'), where('active', '==', true), limit(100)),
        (snap) => {
          setServices(
            snap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                label: String(raw.label || ''),
                title: String(raw.title || ''),
                desc: String(raw.desc || ''),
                duration: String(raw.duration || ''),
                price: Number(raw.price || 0),
                level: raw.level === 'UACE' ? 'UACE' : 'UCE',
                type: raw.type === 'theory' ? 'theory' : 'practical',
                active: Boolean(raw.active),
                updatedAt: tsToIso(raw.updatedAt),
              };
            }),
          );
        },
        () => {
          // Keep empty catalog on transient failure
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'resources'), where('access', '==', 'public'), limit(100)),
        (snap) => {
          setResources(
            snap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                title: String(raw.title || ''),
                description: raw.description ? String(raw.description) : '',
                level: (raw.level || 'general') as StudyResource['level'],
                access: (raw.access || 'public') as StudyResource['access'],
                courseId: raw.courseId ? String(raw.courseId) : '',
                tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
                fileName: String(raw.fileName || 'resource.pdf'),
                fileType: String(raw.fileType || 'application/pdf'),
                size: Number(raw.size || 0),
                chunkCount: Number(raw.chunkCount || 0),
                downloadCount: Number(raw.downloadCount || 0),
                uploadedAt: tsToIso(raw.uploadedAt),
                updatedAt: tsToIso(raw.updatedAt),
              };
            }),
          );
        },
        () => {
          // Keep empty list on transient failure
        },
      ),
    );

    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'platform'));
        if (snap.exists()) {
          const raw = snap.data();
          setSettings({
            paymentNumbers: Array.isArray(raw.paymentNumbers)
              ? raw.paymentNumbers
              : DEFAULT_SETTINGS.paymentNumbers,
            whatsapp: String(raw.whatsapp || DEFAULT_SETTINGS.whatsapp),
            email: String(raw.email || DEFAULT_SETTINGS.email),
            businessName: String(raw.businessName || DEFAULT_SETTINGS.businessName),
            defaultDuration: Number(raw.defaultDuration || DEFAULT_SETTINGS.defaultDuration),
            autoConfirm: Boolean(raw.autoConfirm),
            updatedAt: tsToIso(raw.updatedAt),
          });
        }
      } catch {
        // Fallback to default contact display
      }
    })();

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user]);

  // Firestore real-time subscriptions gated on auth readiness
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;

    const unsubs: Array<() => void> = [];

    // Current user profile
    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            const raw = snap.data();
            setUserProfile({
              uid: String(raw.uid || uid),
              name: String(raw.name || ''),
              email: String(raw.email || ''),
              phone: raw.phone ? String(raw.phone) : '',
              school: raw.school ? String(raw.school) : '',
              photoURL: raw.photoURL ? String(raw.photoURL) : '',
              updatedAt: tsToIso(raw.updatedAt),
            });
          } else {
            setUserProfile(null);
          }
        },
        () => {
          // Non-blocking profile listener
        },
      ),
    );

    // Current user entitlements (paid & course PDF unlocks)
    unsubs.push(
      onSnapshot(
        doc(db, 'entitlements', uid),
        (snap) => {
          if (snap.exists()) {
            const raw = snap.data();
            setEntitlement({
              uid: String(raw.uid || uid),
              hasPaidAccess: Boolean(raw.hasPaidAccess),
              unlockedCourseIds: Array.isArray(raw.unlockedCourseIds)
                ? raw.unlockedCourseIds.map(String)
                : [],
              updatedAt: tsToIso(raw.updatedAt),
            });
          } else {
            setEntitlement(null);
          }
        },
        () => {
          setEntitlement(null);
        },
      ),
    );

    // Reserved & confirmed time slots (no PII)
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'slots'),
          where('status', 'in', ['reserved', 'confirmed']),
          limit(200),
        ),
        (snap) => {
          setBookedSlots(
            snap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                date: String(raw.date || ''),
                time: String(raw.time || ''),
                bookingId: String(raw.bookingId || ''),
                ownerId: String(raw.ownerId || ''),
                status: raw.status === 'confirmed' ? 'confirmed' : 'reserved',
                updatedAt: tsToIso(raw.updatedAt),
              };
            }),
          );
        },
        () => {
          // Non-blocking slot sync
        },
      ),
    );

    // Bookings (admin sees all, student sees own)
    const bookingsQ = isAdmin
      ? query(collection(db, 'bookings'), limit(200))
      : query(collection(db, 'bookings'), where('ownerId', '==', uid), limit(100));

    unsubs.push(
      onSnapshot(
        bookingsQ,
        (snap) => {
          const list: Booking[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              bookingRef: String(raw.bookingRef || ''),
              ownerId: String(raw.ownerId || ''),
              userName: String(raw.userName || ''),
              userEmail: String(raw.userEmail || ''),
              userPhone: String(raw.userPhone || ''),
              userSchool: raw.userSchool ? String(raw.userSchool) : '',
              level: raw.level === 'UACE' ? 'UACE' : 'UCE',
              type: raw.type === 'theory' ? 'theory' : 'practical',
              date: String(raw.date || ''),
              time: String(raw.time || ''),
              items: Array.isArray(raw.items) ? raw.items : [],
              subtotal: typeof raw.subtotal === 'number' ? raw.subtotal : undefined,
              discountCode: raw.discountCode ? String(raw.discountCode) : undefined,
              discountAmount: typeof raw.discountAmount === 'number' ? raw.discountAmount : undefined,
              total: Number(raw.total || 0),
              transactionId: String(raw.transactionId || ''),
              paymentNetwork: raw.paymentNetwork ? String(raw.paymentNetwork) : undefined,
              senderName: raw.senderName ? String(raw.senderName) : undefined,
              source: raw.source === 'walk-in' ? 'walk-in' : 'online',
              status: (raw.status || 'pending') as Booking['status'],
              rejectionReason: raw.rejectionReason ? String(raw.rejectionReason) : undefined,
              verifiedBy: raw.verifiedBy ? String(raw.verifiedBy) : undefined,
              verifiedAt: raw.verifiedAt ? tsToIso(raw.verifiedAt) : null,
              createdAt: tsToIso(raw.createdAt) || new Date().toISOString(),
              updatedAt: tsToIso(raw.updatedAt) || new Date().toISOString(),
            };
          });
          setBookings(list);
        },
        (error) => {
          if (isQuotaError(error)) {
            toast('Firestore free-tier quota exceeded. Resets midnight Pacific.', 'error');
            return;
          }
          handleFirestoreError(error, OperationType.LIST, 'bookings');
        },
      ),
    );

    // Courses
    const coursesQ = isAdmin
      ? query(collection(db, 'courses'), limit(100))
      : query(collection(db, 'courses'), where('active', '==', true), limit(100));

    unsubs.push(
      onSnapshot(
        coursesQ,
        (snap) => {
          setCourses(
            snap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                title: String(raw.title || ''),
                description: String(raw.description || ''),
                level: raw.level === 'UACE' ? 'UACE' : 'UCE',
                type: raw.type === 'theory' ? 'theory' : 'practical',
                price: Number(raw.price || 0),
                totalDuration: raw.totalDuration ? String(raw.totalDuration) : '',
                active: Boolean(raw.active),
                enrolledCount: Number(raw.enrolledCount || 0),
                modules: Array.isArray(raw.modules) ? (raw.modules as CourseModule[]) : [],
                createdAt: tsToIso(raw.createdAt),
                updatedAt: tsToIso(raw.updatedAt),
              };
            }),
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'courses'),
      ),
    );

    // Services
    const servicesQ = isAdmin
      ? query(collection(db, 'services'), limit(100))
      : query(collection(db, 'services'), where('active', '==', true), limit(100));

    unsubs.push(
      onSnapshot(
        servicesQ,
        (snap) => {
          setServices(
            snap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                label: String(raw.label || ''),
                title: String(raw.title || ''),
                desc: String(raw.desc || ''),
                duration: String(raw.duration || ''),
                price: Number(raw.price || 0),
                level: raw.level === 'UACE' ? 'UACE' : 'UCE',
                type: raw.type === 'theory' ? 'theory' : 'practical',
                active: Boolean(raw.active),
                updatedAt: tsToIso(raw.updatedAt),
              };
            }),
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'services'),
      ),
    );

    // Admin-only resources, discounts & admin invites
    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'resources'), limit(100)),
          (snap) => {
            setResources(
              snap.docs.map((d) => {
                const raw = d.data();
                return {
                  id: d.id,
                  title: String(raw.title || ''),
                  description: raw.description ? String(raw.description) : '',
                  level: (raw.level || 'general') as StudyResource['level'],
                  access: (raw.access || 'public') as StudyResource['access'],
                  courseId: raw.courseId ? String(raw.courseId) : '',
                  tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
                  fileName: String(raw.fileName || 'resource.pdf'),
                  fileType: String(raw.fileType || 'application/pdf'),
                  size: Number(raw.size || 0),
                  chunkCount: Number(raw.chunkCount || 0),
                  downloadCount: Number(raw.downloadCount || 0),
                  uploadedAt: tsToIso(raw.uploadedAt),
                  updatedAt: tsToIso(raw.updatedAt),
                };
              }),
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'resources'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'discounts'), limit(100)),
          (snap) => {
            setDiscounts(
              snap.docs.map((d) => {
                const raw = d.data();
                return {
                  id: d.id,
                  code: String(raw.code || d.id),
                  type: (raw.type === 'fixed' ? 'fixed' : 'percent') as DiscountType,
                  value: Number(raw.value || 0),
                  description: raw.description ? String(raw.description) : '',
                  minAmount: Number(raw.minAmount || 0),
                  startsAt: raw.startsAt ? String(raw.startsAt) : null,
                  expiresAt: raw.expiresAt ? String(raw.expiresAt) : null,
                  maxUses: typeof raw.maxUses === 'number' ? raw.maxUses : null,
                  maxUsesPerUser:
                    typeof raw.maxUsesPerUser === 'number' ? raw.maxUsesPerUser : 1,
                  usedCount: Number(raw.usedCount || 0),
                  active: Boolean(raw.active),
                  createdAt: tsToIso(raw.createdAt),
                  updatedAt: tsToIso(raw.updatedAt),
                };
              }),
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'discounts'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'adminInvites'), limit(50)),
          (snap) => {
            setAdminInvites(
              snap.docs.map((d) => {
                const raw = d.data();
                return {
                  id: d.id,
                  email: String(raw.email || ''),
                  name: String(raw.name || ''),
                  addedBy: String(raw.addedBy || ''),
                  createdAt: tsToIso(raw.createdAt),
                };
              }),
            );
          },
          () => {
            // Non-blocking invite list listener
          },
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(200)),
          (snap) => {
            setUserProfiles(
              snap.docs.map((d) => {
                const raw = d.data();
                return {
                  uid: String(raw.uid || d.id),
                  name: String(raw.name || ''),
                  email: String(raw.email || ''),
                  phone: raw.phone ? String(raw.phone) : '',
                  school: raw.school ? String(raw.school) : '',
                  photoURL: raw.photoURL ? String(raw.photoURL) : '',
                  updatedAt: tsToIso(raw.updatedAt),
                };
              }),
            );
          },
          () => {
            // Non-blocking user profiles listener
          },
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'conversations'), limit(100)),
          (snap) => {
            const list: Conversation[] = snap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                studentUid: String(raw.studentUid || d.id),
                studentName: String(raw.studentName || 'Student'),
                studentEmail: String(raw.studentEmail || ''),
                studentPhoto: raw.studentPhoto ? String(raw.studentPhoto) : undefined,
                lastMessage: String(raw.lastMessage || ''),
                lastSenderRole: raw.lastSenderRole === 'admin' ? 'admin' : 'student',
                lastMessageAt: tsToIso(raw.lastMessageAt),
                unreadByAdmin: Number(raw.unreadByAdmin || 0),
                unreadByStudent: Number(raw.unreadByStudent || 0),
                updatedAt: tsToIso(raw.updatedAt),
              };
            });
            list.sort((a, b) => (b.lastMessageAt || '').localeCompare(a.lastMessageAt || ''));
            setConversations(list);
          },
          () => {
            // Non-blocking conversations listener
          },
        ),
      );
    } else {
      // Student listens strictly to their own conversation document (no list query)
      unsubs.push(
        onSnapshot(
          doc(db, 'conversations', uid),
          (snap) => {
            if (!snap.exists()) {
              setConversations([]);
              return;
            }
            const raw = snap.data();
            setConversations([
              {
                id: snap.id,
                studentUid: String(raw.studentUid || uid),
                studentName: String(raw.studentName || ''),
                studentEmail: String(raw.studentEmail || ''),
                studentPhoto: raw.studentPhoto ? String(raw.studentPhoto) : undefined,
                lastMessage: String(raw.lastMessage || ''),
                lastSenderRole: raw.lastSenderRole === 'admin' ? 'admin' : 'student',
                lastMessageAt: tsToIso(raw.lastMessageAt),
                unreadByAdmin: Number(raw.unreadByAdmin || 0),
                unreadByStudent: Number(raw.unreadByStudent || 0),
                updatedAt: tsToIso(raw.updatedAt),
              },
            ]);
          },
          () => {
            setConversations([]);
          },
        ),
      );
    }

    // Platform settings (one-time read)
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'platform'));
        if (snap.exists()) {
          const raw = snap.data();
          setSettings({
            paymentNumbers: Array.isArray(raw.paymentNumbers)
              ? raw.paymentNumbers
              : DEFAULT_SETTINGS.paymentNumbers,
            whatsapp: String(raw.whatsapp || DEFAULT_SETTINGS.whatsapp),
            email: String(raw.email || DEFAULT_SETTINGS.email),
            businessName: String(raw.businessName || DEFAULT_SETTINGS.businessName),
            defaultDuration: Number(raw.defaultDuration || DEFAULT_SETTINGS.defaultDuration),
            autoConfirm: Boolean(raw.autoConfirm),
            updatedAt: tsToIso(raw.updatedAt),
          });
        }
      } catch (error) {
        if (isQuotaError(error)) {
          toast('Firestore quota exceeded.', 'error');
        }
      }
    })();

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user, isAdmin, toast]);

  // Student resources subscription combining public/students + unlocked paid + unlocked courses
  useEffect(() => {
    if (!authReady || !user || isAdmin) return;

    const mapDoc = (d: { id: string; data: () => Record<string, unknown> }): StudyResource => {
      const raw = d.data();
      return {
        id: d.id,
        title: String(raw.title || ''),
        description: raw.description ? String(raw.description) : '',
        level: (raw.level || 'general') as StudyResource['level'],
        access: (raw.access || 'public') as StudyResource['access'],
        courseId: raw.courseId ? String(raw.courseId) : '',
        tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
        fileName: String(raw.fileName || 'resource.pdf'),
        fileType: String(raw.fileType || 'application/pdf'),
        size: Number(raw.size || 0),
        chunkCount: Number(raw.chunkCount || 0),
        downloadCount: Number(raw.downloadCount || 0),
        uploadedAt: tsToIso(raw.uploadedAt),
        updatedAt: tsToIso(raw.updatedAt),
      };
    };

    const buckets: {
      base: StudyResource[];
      paid: StudyResource[];
      course: StudyResource[];
    } = { base: [], paid: [], course: [] };

    const flush = () => {
      const merged = new Map<string, StudyResource>();
      for (const r of [...buckets.base, ...buckets.paid, ...buckets.course]) {
        merged.set(r.id, r);
      }
      setResources(Array.from(merged.values()));
    };

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'resources'), where('access', 'in', ['public', 'students']), limit(100)),
        (snap) => {
          buckets.base = snap.docs.map(mapDoc);
          flush();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'resources'),
      ),
    );

    if (entitlement?.hasPaidAccess) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'resources'), where('access', '==', 'paid'), limit(100)),
          (snap) => {
            buckets.paid = snap.docs.map(mapDoc);
            flush();
          },
          () => {
            buckets.paid = [];
            flush();
          },
        ),
      );
    }

    const courseIds = (entitlement?.unlockedCourseIds || []).slice(0, 30);
    if (courseIds.length > 0) {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'resources'),
            where('access', '==', 'course'),
            where('courseId', 'in', courseIds),
            limit(100),
          ),
          (snap) => {
            buckets.course = snap.docs.map(mapDoc);
            flush();
          },
          () => {
            buckets.course = [];
            flush();
          },
        ),
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user, isAdmin, entitlement]);

  // Fetch download log counts when admin visits students tab
  useEffect(() => {
    if (!authReady || !isAdmin || currentPage !== 'students' || resources.length === 0) return;
    let active = true;
    void (async () => {
      const counts: Record<string, number> = {};
      for (const r of resources.slice(0, 25)) {
        try {
          const snap = await getDocs(
            query(collection(db, 'resources', r.id, 'downloads'), limit(100)),
          );
          snap.forEach((d) => {
            const email = String(d.data().email || '');
            if (email) counts[email] = (counts[email] || 0) + 1;
          });
        } catch {
          // ignore individual subcollection failures
        }
      }
      if (active) setDownloadCountsByEmail(counts);
    })();
    return () => {
      active = false;
    };
  }, [authReady, isAdmin, currentPage, resources]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      toast('Signed in with Google', 'success');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = () => {
    setConfirmState({
      options: {
        title: 'Sign out',
        message: 'Are you sure you want to sign out of your Google account?',
        confirmLabel: 'Sign out',
        tone: 'primary',
      },
      action: async () => {
        await signOut(auth);
        toast('Signed out', 'success');
      },
    });
  };

  const runConfirm = async (input: string) => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.action(input);
      setConfirmState(null);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Operation failed';
      toast(msg, 'error');
    } finally {
      setConfirmBusy(false);
    }
  };

  // Derived aggregates
  const pendingCount = useMemo(
    () => bookings.filter((b) => b.status === 'pending').length,
    [bookings],
  );
  const activeDiscountsCount = useMemo(
    () => discounts.filter((d) => isDiscountActive(d)).length,
    [discounts],
  );

  const activeChatThreadUid = useMemo(() => {
    if (!authReady || !user) return null;
    if (isAdmin && isAdminPath(pathname)) {
      return currentPage === 'messages' ? selectedChatUid : null;
    }
    return studentTabFromPath(pathname) === 'messages' ? user.uid : null;
  }, [authReady, user, isAdmin, pathname, currentPage, selectedChatUid]);

  // Listen to ordered messages for the actively open chat thread only
  useEffect(() => {
    if (!activeChatThreadUid || !user) {
      setActiveMessages([]);
      setMessagesLoading(false);
      return;
    }
    setMessagesLoading(true);
    const messagesQ = query(
      collection(db, 'conversations', activeChatThreadUid, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(150),
    );
    const unsub = onSnapshot(
      messagesQ,
      (snap) => {
        setActiveMessages(
          snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              senderId: String(raw.senderId || ''),
              senderName: String(raw.senderName || 'User'),
              senderRole: raw.senderRole === 'admin' ? 'admin' : 'student',
              text: String(raw.text || ''),
              createdAt: tsToIso(raw.createdAt),
            };
          }),
        );
        setMessagesLoading(false);
      },
      () => {
        setActiveMessages([]);
        setMessagesLoading(false);
      },
    );
    return () => unsub();
  }, [activeChatThreadUid, user]);

  // Clear unread counter only when viewing an active thread with unread messages > 0
  useEffect(() => {
    if (!activeChatThreadUid || !user) return;
    const conv = conversations.find((c) => c.studentUid === activeChatThreadUid);
    if (!conv) return;
    const viewingAsAdmin = isAdmin && isAdminPath(pathname) && currentPage === 'messages';
    if (viewingAsAdmin && conv.unreadByAdmin > 0) {
      updateDoc(doc(db, 'conversations', activeChatThreadUid), {
        unreadByAdmin: 0,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    } else if (!viewingAsAdmin && activeChatThreadUid === user.uid && conv.unreadByStudent > 0) {
      updateDoc(doc(db, 'conversations', activeChatThreadUid), {
        unreadByStudent: 0,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  }, [activeChatThreadUid, conversations, isAdmin, pathname, currentPage, user]);

  const unreadMessagesCount = useMemo(() => {
    if (!isAdmin) {
      const own = conversations.find((c) => c.studentUid === user?.uid);
      return own?.unreadByStudent || 0;
    }
    return conversations.reduce((sum, c) => sum + (c.unreadByAdmin || 0), 0);
  }, [conversations, isAdmin, user?.uid]);

  const adminEmailsSet = useMemo(() => {
    const set = new Set<string>([BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()]);
    adminInvites.forEach((inv) => {
      if (inv.email) set.add(inv.email.toLowerCase());
    });
    return set;
  }, [adminInvites]);

  const studentsList = useMemo<StudentSummary[]>(() => {
    const map: Record<string, StudentSummary> = {};
    const profileByEmail = new Map<string, UserProfile>();

    for (const p of userProfiles) {
      const emailKey = (p.email || '').trim().toLowerCase();
      if (!emailKey) continue;
      profileByEmail.set(emailKey, p);
      const isSelfOrAdmin =
        p.uid === user?.uid || adminEmailsSet.has(emailKey);
      map[emailKey] = {
        uid: p.uid,
        ownerIds: p.uid ? [p.uid] : [],
        hasAccount: true,
        photoURL: p.photoURL || undefined,
        isCurrentAdmin: isSelfOrAdmin,
        email: p.email,
        name: p.name || p.email.split('@')[0] || 'Student',
        phone: p.phone || '',
        school: p.school || '',
        bookings: [],
        bookingCount: 0,
        totalSpent: 0,
        downloadsCount: downloadCountsByEmail[p.email] || downloadCountsByEmail[emailKey] || 0,
      };
    }

    for (const b of bookings) {
      const emailKey = (b.userEmail || '').trim().toLowerCase();
      if (!emailKey) continue;
      if (!map[emailKey]) {
        const matchedProfile = profileByEmail.get(emailKey);
        const isSelfOrAdmin =
          (matchedProfile?.uid && matchedProfile.uid === user?.uid) ||
          adminEmailsSet.has(emailKey);
        map[emailKey] = {
          uid: matchedProfile?.uid,
          ownerIds: [],
          hasAccount: Boolean(matchedProfile),
          photoURL: matchedProfile?.photoURL || undefined,
          isCurrentAdmin: isSelfOrAdmin,
          email: b.userEmail,
          name: matchedProfile?.name || b.userName,
          phone: b.userPhone || matchedProfile?.phone || '',
          school: b.userSchool || matchedProfile?.school || '',
          bookings: [],
          bookingCount: 0,
          totalSpent: 0,
          downloadsCount: downloadCountsByEmail[b.userEmail] || downloadCountsByEmail[emailKey] || 0,
        };
      }
      const entry = map[emailKey];
      entry.bookings.push(b);
      entry.bookingCount += 1;
      if (b.ownerId) {
        const nextOwners = entry.ownerIds || [];
        if (!nextOwners.includes(b.ownerId)) {
          nextOwners.push(b.ownerId);
        }
        entry.ownerIds = nextOwners;
      }
      if (!entry.phone && b.userPhone) entry.phone = b.userPhone;
      if (!entry.school && b.userSchool) entry.school = b.userSchool;
      if (['confirmed', 'completed'].includes(b.status)) {
        entry.totalSpent += b.total;
      }
    }

    return Object.values(map).sort(
      (a, b) => b.totalSpent - a.totalSpent || b.bookingCount - a.bookingCount || a.name.localeCompare(b.name),
    );
  }, [bookings, userProfiles, downloadCountsByEmail, user?.uid, adminEmailsSet]);

  const adminName = user?.displayName || user?.email?.split('@')[0] || 'Administrator';
  const adminEmail = user?.email || '';

  const hasSampleData = useMemo(() => {
    const sampleDiscountCodes = new Set(REALISTIC_DISCOUNTS.map((d) => d.code));
    return (
      courses.some((c) => c.id.startsWith(SEED_PREFIX)) ||
      bookings.some((b) => b.id.startsWith(SEED_PREFIX)) ||
      resources.some((r) => r.id.startsWith(SEED_PREFIX)) ||
      discounts.some((d) => sampleDiscountCodes.has(d.code))
    );
  }, [courses, bookings, resources, discounts]);

  // ============ MUTATIONS ============
  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      for (const s of DEFAULT_SERVICES) {
        batch.set(doc(db, 'services', s.id), {
          label: s.label,
          title: s.title,
          desc: s.desc,
          duration: s.duration,
          price: s.price,
          level: s.level,
          type: s.type,
          active: true,
          updatedAt: serverTimestamp(),
        });
      }
      const settingsRef = doc(db, 'settings', 'platform');
      const settingsSnap = await getDoc(settingsRef).catch(() => null);
      if (!settingsSnap?.exists()) {
        batch.set(settingsRef, {
          ...DEFAULT_SETTINGS,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      toast('Loaded 9 default UCE & UACE services', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'services');
    } finally {
      setSeeding(false);
    }
  };

  const handleLoadSampleDatabase = async () => {
    if (!user || !isAdmin) return;
    setSeeding(true);
    try {
      const existingServiceIds = new Set(services.map((s) => s.id));
      const existingCourseIds = new Set(courses.map((c) => c.id));
      const existingDiscountCodes = new Set(discounts.map((d) => d.code));
      const existingResourceIds = new Set(resources.map((r) => r.id));
      const existingBookingIds = new Set(bookings.map((b) => b.id));

      const settingsRef = doc(db, 'settings', 'platform');
      const settingsSnap = await getDoc(settingsRef).catch(() => null);

      const batch1 = writeBatch(db);
      let addedServices = 0;
      let addedCourses = 0;
      let addedDiscounts = 0;
      let addedResources = 0;
      let addedBookings = 0;

      if (!settingsSnap?.exists()) {
        batch1.set(settingsRef, {
          ...DEFAULT_SETTINGS,
          updatedAt: serverTimestamp(),
        });
      }

      for (const s of REALISTIC_SERVICES) {
        if (!existingServiceIds.has(s.id)) {
          batch1.set(doc(db, 'services', s.id), {
            label: s.label,
            title: s.title,
            desc: s.desc,
            duration: s.duration,
            price: s.price,
            level: s.level,
            type: s.type,
            active: true,
            updatedAt: serverTimestamp(),
          });
          addedServices += 1;
        }
      }

      for (const c of REALISTIC_COURSES) {
        if (!existingCourseIds.has(c.id)) {
          batch1.set(doc(db, 'courses', c.id), {
            title: c.title,
            description: c.description,
            level: c.level,
            type: c.type,
            price: c.price,
            totalDuration: c.totalDuration,
            active: true,
            enrolledCount: c.enrolledCount,
            modules: c.modules,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          addedCourses += 1;
        }
      }

      for (const d of REALISTIC_DISCOUNTS) {
        if (!existingDiscountCodes.has(d.code)) {
          batch1.set(doc(db, 'discounts', d.code), {
            code: d.code,
            type: d.type,
            value: d.value,
            description: d.description,
            minAmount: d.minAmount,
            startsAt: d.startsAt,
            expiresAt: d.expiresAt,
            maxUses: d.maxUses,
            maxUsesPerUser: d.maxUsesPerUser,
            usedCount: d.usedCount,
            active: d.active,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          addedDiscounts += 1;
        }
      }

      const newResourceDownloads: Array<{ id: string; downloadCount: number }> = [];
      for (const r of REALISTIC_RESOURCES) {
        if (!existingResourceIds.has(r.id)) {
          const pdf = buildValidPdfDataUrl(
            r.pdfHeading,
            `${r.level === 'general' ? 'All Levels' : r.level} · ${r.access.toUpperCase()} Resource`,
            r.pdfLines,
          );
          const resRef = doc(db, 'resources', r.id);
          batch1.set(
            resRef,
            stripUndefined({
              title: r.title,
              description: r.description,
              level: r.level,
              access: r.access,
              courseId: r.courseId || '',
              tags: r.tags,
              fileName: r.fileName,
              fileType: 'application/pdf',
              size: pdf.byteSize,
              chunkCount: 1,
              downloadCount: 0,
              uploadedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }),
          );
          batch1.set(doc(db, 'resources', r.id, 'chunks', '0'), {
            index: 0,
            data: pdf.dataUrl,
          });
          newResourceDownloads.push({ id: r.id, downloadCount: r.downloadCount });
          addedResources += 1;
        }
      }

      for (const b of REALISTIC_BOOKINGS) {
        if (!existingBookingIds.has(b.id)) {
          const bookingDate = dateOffsetKampala(b.dayOffset);
          const isVerifiedStatus =
            b.status === 'confirmed' || b.status === 'completed' || b.status === 'rejected';

          batch1.set(
            doc(db, 'bookings', b.id),
            stripUndefined({
              bookingRef: b.bookingRef,
              ownerId: user.uid,
              userName: b.userName,
              userEmail: b.userEmail,
              userPhone: b.userPhone,
              userSchool: b.userSchool,
              level: b.level,
              type: b.type,
              date: bookingDate,
              time: b.time,
              items: b.items,
              subtotal: b.subtotal,
              discountCode: b.discountCode,
              discountAmount: b.discountAmount,
              total: b.total,
              transactionId: b.transactionId,
              paymentNetwork: b.paymentNetwork,
              senderName: b.senderName,
              source: b.source,
              status: b.status,
              rejectionReason: b.rejectionReason,
              verifiedBy: isVerifiedStatus ? adminName : undefined,
              verifiedAt: isVerifiedStatus ? serverTimestamp() : undefined,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }),
          );

          if (b.reserveSlot) {
            const slotRef = doc(db, 'slots', slotDocId(bookingDate, b.time));
            const slotSnap = await getDoc(slotRef).catch(() => null);
            if (!slotSnap?.exists()) {
              batch1.set(slotRef, {
                date: bookingDate,
                time: b.time,
                bookingId: b.id,
                ownerId: user.uid,
                status: b.status === 'confirmed' ? 'confirmed' : 'reserved',
                updatedAt: serverTimestamp(),
              });
            }
          }
          addedBookings += 1;
        }
      }

      const totalAdded =
        addedServices + addedCourses + addedDiscounts + addedResources + addedBookings;

      if (totalAdded === 0 && settingsSnap?.exists()) {
        toast('Realistic dataset is already loaded and synced', 'info');
        return;
      }

      await batch1.commit();

      // Firestore rules enforce downloadCount == 0 on resource create; apply realistic counts on update
      if (newResourceDownloads.length > 0) {
        const batch2 = writeBatch(db);
        for (const item of newResourceDownloads) {
          if (item.downloadCount > 0) {
            batch2.update(doc(db, 'resources', item.id), {
              downloadCount: item.downloadCount,
              updatedAt: serverTimestamp(),
            });
          }
        }
        await batch2.commit();
      }

      const parts: string[] = [];
      if (addedServices > 0) parts.push(`${addedServices} services`);
      if (addedCourses > 0) parts.push(`${addedCourses} courses`);
      if (addedDiscounts > 0) parts.push(`${addedDiscounts} promo codes`);
      if (addedResources > 0) parts.push(`${addedResources} PDFs`);
      if (addedBookings > 0) parts.push(`${addedBookings} bookings`);
      toast(`Synced realistic dataset: ${parts.join(', ')}`, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'sample-database');
    } finally {
      setSeeding(false);
    }
  };

  const handleClearSampleDatabase = () => {
    if (!user || !isAdmin) return;
    setConfirmState({
      options: {
        title: 'Clear sample dataset',
        message:
          'Remove sample courses, bookings, reserved sample slots, promo codes, and sample PDFs? Your live services, platform settings, and custom records will be kept.',
        confirmLabel: 'Clear Sample Data',
        tone: 'danger',
      },
      action: async () => {
        setSeeding(true);
        try {
          const sampleDiscountCodes = new Set(REALISTIC_DISCOUNTS.map((d) => d.code));
          const sampleBookingIds = new Set(
            bookings.filter((b) => b.id.startsWith(SEED_PREFIX)).map((b) => b.id),
          );
          const sampleCourseIds = courses
            .filter((c) => c.id.startsWith(SEED_PREFIX))
            .map((c) => c.id);
          const sampleResourceIds = resources
            .filter((r) => r.id.startsWith(SEED_PREFIX))
            .map((r) => r.id);
          const sampleDiscountsToDelete = discounts
            .filter((d) => sampleDiscountCodes.has(d.code))
            .map((d) => d.code);

          const batch = writeBatch(db);
          let deletedCount = 0;

          for (const id of sampleCourseIds) {
            batch.delete(doc(db, 'courses', id));
            deletedCount += 1;
          }
          for (const code of sampleDiscountsToDelete) {
            batch.delete(doc(db, 'discounts', code));
            deletedCount += 1;
          }
          for (const id of sampleBookingIds) {
            batch.delete(doc(db, 'bookings', id));
            deletedCount += 1;
          }
          for (const slot of bookedSlots) {
            if (sampleBookingIds.has(slot.bookingId)) {
              batch.delete(doc(db, 'slots', slot.id));
            }
          }
          for (const id of sampleResourceIds) {
            const chunksSnap = await getDocs(collection(db, 'resources', id, 'chunks')).catch(
              () => null,
            );
            chunksSnap?.docs.forEach((ch) => batch.delete(ch.ref));
            batch.delete(doc(db, 'resources', id));
            deletedCount += 1;
          }

          if (deletedCount === 0) {
            toast('No sample records found to remove', 'info');
            return;
          }

          await batch.commit();
          toast(`Cleared ${deletedCount} sample records from Firestore`, 'warning');
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, 'sample-database');
        } finally {
          setSeeding(false);
        }
      },
    });
  };

  const handleApproveBooking = (b: Booking) => {
    setConfirmState({
      options: {
        title: `Verify & approve #${b.bookingRef}`,
        message: `Confirm ${b.paymentNetwork || 'Mobile Money'} transaction ${b.transactionId} (${b.senderName || b.userName})? Paid PDFs and any booked course guides will unlock automatically.`,
        confirmLabel: 'Approve Payment',
        tone: 'primary',
      },
      action: async () => {
        try {
          const slotId = slotDocId(b.date, b.time);
          const slotRef = doc(db, 'slots', slotId);
          const slotSnap = await getDoc(slotRef).catch(() => null);

          let discSnap = null;
          let discRef = null;
          if (b.discountCode) {
            discRef = doc(db, 'discounts', b.discountCode);
            discSnap = await getDoc(discRef).catch(() => null);
          }

          let entSnap = null;
          const shouldGrantEntitlement = b.source !== 'walk-in' && Boolean(b.ownerId);
          const entRef = shouldGrantEntitlement ? doc(db, 'entitlements', b.ownerId) : null;
          if (entRef) {
            entSnap = await getDoc(entRef).catch(() => null);
          }

          const batch = writeBatch(db);
          batch.update(doc(db, 'bookings', b.id), {
            status: 'confirmed',
            verifiedBy: adminName,
            verifiedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          if (slotSnap?.exists() && slotSnap.data().bookingId === b.id) {
            batch.update(slotRef, {
              status: 'confirmed',
              updatedAt: serverTimestamp(),
            });
          }

          if (discRef && discSnap?.exists()) {
            batch.update(discRef, {
              usedCount: increment(1),
              updatedAt: serverTimestamp(),
            });
          }

          if (entRef) {
            const existingIds =
              entSnap?.exists() && Array.isArray(entSnap.data().unlockedCourseIds)
                ? (entSnap.data().unlockedCourseIds as unknown[]).map(String)
                : [];
            const bookedCourseIds = b.items
              .filter((item) => item.kind === 'course' && item.id)
              .map((item) => item.id);
            const mergedIds = Array.from(new Set([...existingIds, ...bookedCourseIds])).slice(
              0,
              50,
            );
            batch.set(entRef, {
              uid: b.ownerId,
              hasPaidAccess: true,
              unlockedCourseIds: mergedIds,
              updatedAt: serverTimestamp(),
            });
          }

          await batch.commit();
          toast(`Approved booking #${b.bookingRef}`, 'success');
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `bookings/${b.id}`);
        }
      },
    });
  };

  const handleRejectBooking = (b: Booking) => {
    setConfirmState({
      options: {
        title: `Reject booking #${b.bookingRef}`,
        message: `Provide an optional reason for rejecting ${b.userName}'s payment verification. This also reopens the booked time slot.`,
        confirmLabel: 'Reject Booking',
        tone: 'danger',
        inputLabel: 'Rejection reason (optional)',
        inputPlaceholder: 'e.g. Transaction ID not found in MoMo statement',
      },
      action: async (reason) => {
        try {
          const slotRef = doc(db, 'slots', slotDocId(b.date, b.time));
          const slotSnap = await getDoc(slotRef).catch(() => null);
          const batch = writeBatch(db);
          batch.update(doc(db, 'bookings', b.id), {
            status: 'rejected',
            rejectionReason: reason.trim().slice(0, 400),
            verifiedBy: adminName,
            verifiedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (slotSnap?.exists() && slotSnap.data().bookingId === b.id) {
            batch.delete(slotRef);
          }
          await batch.commit();
          toast(`Rejected booking #${b.bookingRef}`, 'warning');
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `bookings/${b.id}`);
        }
      },
    });
  };

  const handleCompleteBooking = async (b: Booking) => {
    try {
      await updateDoc(doc(db, 'bookings', b.id), {
        status: 'completed',
        updatedAt: serverTimestamp(),
      });
      toast(`Marked #${b.bookingRef} completed`, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${b.id}`);
    }
  };

  const handleCancelBooking = (b: Booking) => {
    setConfirmState({
      options: {
        title: `Cancel booking #${b.bookingRef}`,
        message: 'Cancel this pending consultation booking and reopen the time slot?',
        confirmLabel: 'Cancel Booking',
        tone: 'danger',
      },
      action: async () => {
        try {
          const slotRef = doc(db, 'slots', slotDocId(b.date, b.time));
          const slotSnap = await getDoc(slotRef).catch(() => null);
          const batch = writeBatch(db);
          batch.update(doc(db, 'bookings', b.id), {
            status: 'cancelled',
            updatedAt: serverTimestamp(),
          });
          if (slotSnap?.exists() && slotSnap.data().bookingId === b.id) {
            batch.delete(slotRef);
          }
          await batch.commit();
          toast('Booking cancelled', 'warning');
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `bookings/${b.id}`);
        }
      },
    });
  };

  const handleSaveCourse = async (
    payload: {
      title: string;
      description: string;
      level: LevelType;
      type: SessionType;
      price: number;
      totalDuration: string;
      active: boolean;
      modules: CourseModule[];
    },
    editingId?: string,
  ) => {
    try {
      if (editingId) {
        await updateDoc(doc(db, 'courses', editingId), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        toast('Course updated', 'success');
      } else {
        await addDoc(collection(db, 'courses'), {
          ...payload,
          enrolledCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        toast('Course created', 'success');
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'courses');
    }
  };

  const handleToggleCourseActive = async (c: Course) => {
    try {
      await updateDoc(doc(db, 'courses', c.id), {
        active: !c.active,
        updatedAt: serverTimestamp(),
      });
      toast(c.active ? 'Course paused' : 'Course activated', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `courses/${c.id}`);
    }
  };

  const handleDeleteCourse = (c: Course) => {
    setConfirmState({
      options: {
        title: 'Delete course',
        message: `Permanently delete "${c.title}"?`,
        confirmLabel: 'Delete',
        tone: 'danger',
      },
      action: async () => {
        try {
          await deleteDoc(doc(db, 'courses', c.id));
          toast('Course deleted', 'success');
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `courses/${c.id}`);
        }
      },
    });
  };

  const handleSaveService = async (
    payload: {
      label: string;
      title: string;
      desc: string;
      duration: string;
      price: number;
      level: LevelType;
      type: SessionType;
      active: boolean;
    },
    editingId?: string,
  ) => {
    try {
      if (editingId) {
        await updateDoc(doc(db, 'services', editingId), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        toast('Service updated', 'success');
      } else {
        const id = `${payload.level.toLowerCase()}-${payload.type[0]}${Date.now()}`;
        await setDoc(doc(db, 'services', id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        toast('Service created', 'success');
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'services');
    }
  };

  const handleDeleteService = (s: ServiceItem) => {
    setConfirmState({
      options: {
        title: 'Delete service',
        message: `Delete "${s.title}"?`,
        confirmLabel: 'Delete',
        tone: 'danger',
      },
      action: async () => {
        try {
          await deleteDoc(doc(db, 'services', s.id));
          toast('Service deleted', 'success');
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `services/${s.id}`);
        }
      },
    });
  };

  const handleSaveDiscount = async (
    payload: {
      code: string;
      type: DiscountType;
      value: number;
      description: string;
      minAmount: number;
      startsAt: string | null;
      expiresAt: string | null;
      maxUses: number | null;
      maxUsesPerUser: number;
      active: boolean;
    },
    isEdit: boolean,
  ) => {
    try {
      if (isEdit) {
        await updateDoc(doc(db, 'discounts', payload.code), {
          type: payload.type,
          value: payload.value,
          description: payload.description,
          minAmount: payload.minAmount,
          startsAt: payload.startsAt,
          expiresAt: payload.expiresAt,
          maxUses: payload.maxUses,
          maxUsesPerUser: payload.maxUsesPerUser,
          active: payload.active,
          updatedAt: serverTimestamp(),
        });
        toast('Discount updated', 'success');
      } else {
        await setDoc(doc(db, 'discounts', payload.code), {
          ...payload,
          usedCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        toast('Discount created', 'success');
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `discounts/${payload.code}`);
    }
  };

  const handleToggleDiscountActive = async (d: Discount) => {
    try {
      await updateDoc(doc(db, 'discounts', d.code), {
        active: !d.active,
        updatedAt: serverTimestamp(),
      });
      toast(d.active ? 'Discount deactivated' : 'Discount activated', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `discounts/${d.code}`);
    }
  };

  const handleDeleteDiscount = (d: Discount) => {
    setConfirmState({
      options: {
        title: 'Delete promo code',
        message: `Delete discount code "${d.code}"?`,
        confirmLabel: 'Delete',
        tone: 'danger',
      },
      action: async () => {
        try {
          await deleteDoc(doc(db, 'discounts', d.code));
          toast('Discount deleted', 'success');
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `discounts/${d.code}`);
        }
      },
    });
  };

  const handleSaveResource = async (
    payload: ResourceSavePayload,
    editing: StudyResource | null,
    onProgress?: (pct: number) => void,
  ) => {
    try {
      if (editing) {
        await updateDoc(doc(db, 'resources', editing.id), {
          title: payload.title,
          description: payload.description,
          level: payload.level,
          access: payload.access,
          courseId: payload.courseId,
          tags: payload.tags,
          updatedAt: serverTimestamp(),
        });
        toast('Resource updated', 'success');
        return;
      }

      if (!payload.fileData) return;
      const chunks = chunkBase64(payload.fileData);
      if (chunks.length > 12) {
        toast('PDF file is too large to store in chunks', 'error');
        return;
      }

      const resId = `r_${Date.now()}`;
      await setDoc(doc(db, 'resources', resId), {
        title: payload.title,
        description: payload.description,
        level: payload.level,
        access: payload.access,
        courseId: payload.courseId,
        tags: payload.tags,
        fileName: payload.fileName || 'document.pdf',
        fileType: 'application/pdf',
        size: payload.size || 0,
        chunkCount: chunks.length,
        downloadCount: 0,
        uploadedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      for (let i = 0; i < chunks.length; i++) {
        await setDoc(doc(db, 'resources', resId, 'chunks', String(i)), {
          index: i,
          data: chunks[i],
        });
        onProgress?.(Math.round(((i + 1) / chunks.length) * 100));
      }

      toast('PDF uploaded to Firestore', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'resources');
    }
  };

  const handleFetchFileData = async (r: StudyResource, logStudentDownload = false): Promise<string> => {
    try {
      const snap = await getDocs(
        query(collection(db, 'resources', r.id, 'chunks'), orderBy('index', 'asc')),
      );
      if (snap.empty) {
        throw new Error('No PDF chunks found.');
      }
      const dataUrl = snap.docs.map((d) => String(d.data().data || '')).join('');

      if (logStudentDownload && user) {
        try {
          await updateDoc(doc(db, 'resources', r.id), {
            downloadCount: increment(1),
          });
          await addDoc(collection(db, 'resources', r.id, 'downloads'), {
            userId: user.uid,
            email: user.email || '',
            userName: user.displayName || user.email || 'Student',
            resourceId: r.id,
            downloadedAt: serverTimestamp(),
          });
        } catch {
          // Non-blocking download count tracking
        }
      }

      return dataUrl;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `resources/${r.id}/chunks`);
    }
  };

  const handleDeleteResource = (r: StudyResource) => {
    setConfirmState({
      options: {
        title: 'Delete PDF resource',
        message: `Delete "${r.title}" and all stored PDF chunks?`,
        confirmLabel: 'Delete',
        tone: 'danger',
      },
      action: async () => {
        try {
          const chunksSnap = await getDocs(collection(db, 'resources', r.id, 'chunks'));
          const batch = writeBatch(db);
          chunksSnap.docs.forEach((d) => batch.delete(d.ref));
          batch.delete(doc(db, 'resources', r.id));
          await batch.commit();
          toast('Resource deleted', 'success');
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `resources/${r.id}`);
        }
      },
    });
  };

  const handleSaveSettings = async (next: PlatformSettings) => {
    try {
      await setDoc(doc(db, 'settings', 'platform'), {
        ...next,
        updatedAt: serverTimestamp(),
      });
      setSettings(next);
      toast('Settings saved to Firestore', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/platform');
    }
  };

  const handleLookupDiscount = async (code: string): Promise<Discount | null> => {
    const clean = code.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!clean) return null;
    try {
      const snap = await getDoc(doc(db, 'discounts', clean));
      if (!snap.exists()) return null;
      const raw = snap.data();
      return {
        id: snap.id,
        code: String(raw.code || snap.id),
        type: raw.type === 'fixed' ? 'fixed' : 'percent',
        value: Number(raw.value || 0),
        description: raw.description ? String(raw.description) : '',
        minAmount: Number(raw.minAmount || 0),
        startsAt: raw.startsAt ? String(raw.startsAt) : null,
        expiresAt: raw.expiresAt ? String(raw.expiresAt) : null,
        maxUses: typeof raw.maxUses === 'number' ? raw.maxUses : null,
        maxUsesPerUser: typeof raw.maxUsesPerUser === 'number' ? raw.maxUsesPerUser : 1,
        usedCount: Number(raw.usedCount || 0),
        active: Boolean(raw.active),
        createdAt: tsToIso(raw.createdAt),
        updatedAt: tsToIso(raw.updatedAt),
      };
    } catch {
      return null;
    }
  };

  const handleSaveProfile = async (phone: string, school: string) => {
    if (!user) return;
    try {
      await setDoc(
        doc(db, 'users', user.uid),
        stripUndefined({
          uid: user.uid,
          name: adminName.slice(0, 120),
          email: (user.email || '').slice(0, 200),
          phone: phone.trim().slice(0, 40),
          school: school.trim().slice(0, 160),
          photoURL: user.photoURL ? user.photoURL.slice(0, 500) : '',
          updatedAt: serverTimestamp(),
        }),
        { merge: true },
      );
      toast('Profile saved', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  const handleAddAdmin = async (email: string, name: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const key = normalizeEmailKey(cleanEmail);
    try {
      await setDoc(doc(db, 'adminInvites', key), {
        email: cleanEmail.slice(0, 200),
        name: name.trim().slice(0, 120),
        addedBy: (adminEmail || adminName).slice(0, 200),
        createdAt: serverTimestamp(),
      });
      toast(`Added ${cleanEmail} as an administrator`, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `adminInvites/${key}`);
    }
  };

  const handleRemoveAdmin = (invite: AdminInvite) => {
    setConfirmState({
      options: {
        title: 'Remove administrator',
        message: `Revoke admin console access for ${invite.name} (${invite.email})?`,
        confirmLabel: 'Remove Admin',
        tone: 'danger',
      },
      action: async () => {
        try {
          await deleteDoc(doc(db, 'adminInvites', invite.id));
          toast(`Removed ${invite.email}`, 'warning');
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `adminInvites/${invite.id}`);
        }
      },
    });
  };

  const handleCreateBooking = async (payload: CreateBookingPayload) => {
    if (!user) return;
    const sId = slotDocId(payload.date, payload.time);
    const slotRef = doc(db, 'slots', sId);
    const bookingRefDoc = doc(collection(db, 'bookings'));

    try {
      const existingSlot = await getDoc(slotRef).catch(() => null);
      if (existingSlot?.exists()) {
        toast('That time slot was just booked by another student. Please pick another slot.', 'error');
        return;
      }

      const batch = writeBatch(db);
      batch.set(
        bookingRefDoc,
        stripUndefined({
          ...payload,
          ownerId: user.uid,
          source: 'online',
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
      batch.set(slotRef, {
        date: payload.date,
        time: payload.time,
        bookingId: bookingRefDoc.id,
        ownerId: user.uid,
        status: 'reserved',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      if (
        (payload.userPhone && payload.userPhone !== (userProfile?.phone || '')) ||
        (payload.userSchool && payload.userSchool !== (userProfile?.school || ''))
      ) {
        await setDoc(
          doc(db, 'users', user.uid),
          stripUndefined({
            uid: user.uid,
            name: adminName.slice(0, 120),
            email: (user.email || payload.userEmail).slice(0, 200),
            phone: payload.userPhone.slice(0, 40),
            school: payload.userSchool.slice(0, 160),
            photoURL: user.photoURL ? user.photoURL.slice(0, 500) : '',
            updatedAt: serverTimestamp(),
          }),
          { merge: true },
        ).catch(() => {});
      }

      toast(`Booking #${payload.bookingRef} submitted for verification`, 'success');
    } catch (error) {
      const recheck = await getDoc(slotRef).catch(() => null);
      if (recheck?.exists()) {
        toast('That time slot was just booked by another student. Please pick another slot.', 'error');
        return;
      }
      handleFirestoreError(error, OperationType.CREATE, 'bookings');
    }
  };

  const handleCreateWalkInBooking = async (payload: WalkInBookingPayload) => {
    if (!user) return;
    const sId = slotDocId(payload.date, payload.time);
    const slotRef = doc(db, 'slots', sId);
    const bookingRefDoc = doc(collection(db, 'bookings'));

    try {
      const existingSlot = await getDoc(slotRef).catch(() => null);
      if (existingSlot?.exists()) {
        toast('That time slot is already booked. Pick another time slot.', 'error');
        return;
      }

      let discRef = null;
      let discSnap = null;
      if (payload.status === 'confirmed' && payload.discountCode) {
        discRef = doc(db, 'discounts', payload.discountCode);
        discSnap = await getDoc(discRef).catch(() => null);
      }

      const batch = writeBatch(db);
      batch.set(
        bookingRefDoc,
        stripUndefined({
          ...payload,
          ownerId: user.uid,
          source: 'walk-in',
          verifiedBy: payload.status === 'confirmed' ? adminName : undefined,
          verifiedAt: payload.status === 'confirmed' ? serverTimestamp() : undefined,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
      batch.set(slotRef, {
        date: payload.date,
        time: payload.time,
        bookingId: bookingRefDoc.id,
        ownerId: user.uid,
        status: payload.status === 'confirmed' ? 'confirmed' : 'reserved',
        updatedAt: serverTimestamp(),
      });
      if (discRef && discSnap?.exists()) {
        batch.update(discRef, {
          usedCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      toast(`Walk-in booking #${payload.bookingRef} created`, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'bookings');
    }
  };

  const handleSendChatMessage = async (
    targetStudent: {
      uid: string;
      name: string;
      email: string;
      photoURL?: string;
    },
    text: string,
  ) => {
    if (!user) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    const sendingAsAdmin = isAdmin && isAdminPath(pathname) && currentPage === 'messages';
    const senderRole: 'admin' | 'student' = sendingAsAdmin ? 'admin' : 'student';
    const convUid = sendingAsAdmin ? targetStudent.uid : user.uid;
    const convRef = doc(db, 'conversations', convUid);
    const msgRef = doc(collection(db, 'conversations', convUid, 'messages'));
    const preview = trimmed.slice(0, 400);

    try {
      const existingSnap = await getDoc(convRef).catch(() => null);
      const batch = writeBatch(db);
      if (existingSnap?.exists()) {
        batch.update(
          convRef,
          stripUndefined({
            studentName: (sendingAsAdmin ? targetStudent.name : adminName).slice(0, 120),
            studentPhoto: sendingAsAdmin
              ? targetStudent.photoURL?.slice(0, 500)
              : user.photoURL?.slice(0, 500),
            lastMessage: preview,
            lastSenderRole: senderRole,
            lastMessageAt: serverTimestamp(),
            unreadByAdmin: sendingAsAdmin ? 0 : increment(1),
            unreadByStudent: sendingAsAdmin ? increment(1) : 0,
            updatedAt: serverTimestamp(),
          }),
        );
      } else {
        batch.set(
          convRef,
          stripUndefined({
            studentUid: convUid,
            studentName: (sendingAsAdmin ? targetStudent.name : adminName).slice(0, 120),
            studentEmail: (sendingAsAdmin ? targetStudent.email : adminEmail || targetStudent.email).slice(0, 200),
            studentPhoto: sendingAsAdmin
              ? targetStudent.photoURL?.slice(0, 500)
              : user.photoURL?.slice(0, 500),
            lastMessage: preview,
            lastSenderRole: senderRole,
            lastMessageAt: serverTimestamp(),
            unreadByAdmin: sendingAsAdmin ? 0 : 1,
            unreadByStudent: sendingAsAdmin ? 1 : 0,
            updatedAt: serverTimestamp(),
          }),
        );
      }
      batch.set(msgRef, {
        senderId: user.uid,
        senderName: adminName.slice(0, 120),
        senderRole,
        text: trimmed.slice(0, 2000),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `conversations/${convUid}`);
      throw error;
    }
  };

  const deleteConversationDocs = async (convUid: string) => {
    const msgsSnap = await getDocs(
      query(collection(db, 'conversations', convUid, 'messages'), limit(300)),
    );
    const batch = writeBatch(db);
    msgsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'conversations', convUid));
    await batch.commit();
  };

  const handleDeleteConversation = (conv: Conversation) => {
    setConfirmState({
      options: {
        title: `Delete conversation with ${conv.studentName}?`,
        message: 'All messages in this chat thread will be permanently deleted.',
        confirmLabel: 'Delete Thread',
        tone: 'danger',
      },
      action: async () => {
        try {
          await deleteConversationDocs(conv.studentUid);
          if (selectedChatUid === conv.studentUid) {
            setSelectedChatUid(null);
          }
          toast('Conversation deleted', 'warning');
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `conversations/${conv.studentUid}`);
        }
      },
    });
  };

  const handleDeleteStudent = (student: StudentSummary) => {
    if (!user) return;
    if (student.isCurrentAdmin || (student.uid && student.uid === user.uid)) {
      toast('Administrator accounts cannot be removed from the Students directory.', 'error');
      return;
    }

    const matchingBookings = bookings.filter(
      (b) => b.userEmail.trim().toLowerCase() === student.email.trim().toLowerCase(),
    );
    const safeAccountUid =
      student.uid &&
      student.uid !== user.uid &&
      !adminEmailsSet.has(student.email.trim().toLowerCase())
        ? student.uid
        : null;

    const parts: string[] = [];
    if (matchingBookings.length > 0) {
      parts.push(
        `${matchingBookings.length} booking${matchingBookings.length === 1 ? '' : 's'} and linked time slots`,
      );
    }
    if (safeAccountUid) {
      parts.push('their student profile, PDF entitlements, and chat history');
    }

    setConfirmState({
      options: {
        title: `Remove ${student.name}?`,
        message: `This will permanently delete ${parts.length > 0 ? parts.join(' plus ') : 'this student record'} for ${student.email}. This action cannot be undone.`,
        confirmLabel: 'Remove Student',
        tone: 'danger',
      },
      action: async () => {
        try {
          const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

          // Remove linked booking docs and release any reserved/confirmed slots
          for (const b of matchingBookings) {
            ops.push((batch) => batch.delete(doc(db, 'bookings', b.id)));
            const slotRef = doc(db, 'slots', slotDocId(b.date, b.time));
            const slotSnap = await getDoc(slotRef).catch(() => null);
            if (slotSnap?.exists() && slotSnap.data().bookingId === b.id) {
              ops.push((batch) => batch.delete(slotRef));
            }
          }

          // Never touch admin UID or current user profile/entitlements/chat
          if (safeAccountUid) {
            ops.push((batch) => batch.delete(doc(db, 'users', safeAccountUid)));
            ops.push((batch) => batch.delete(doc(db, 'entitlements', safeAccountUid)));
            const convSnap = await getDoc(doc(db, 'conversations', safeAccountUid)).catch(() => null);
            if (convSnap?.exists()) {
              const msgsSnap = await getDocs(
                query(collection(db, 'conversations', safeAccountUid, 'messages'), limit(250)),
              ).catch(() => null);
              msgsSnap?.docs.forEach((d) => {
                ops.push((batch) => batch.delete(d.ref));
              });
              ops.push((batch) => batch.delete(doc(db, 'conversations', safeAccountUid)));
            }
          }

          // Commit in chunks safely below Firestore's 500-write batch limit
          const CHUNK = 400;
          for (let i = 0; i < ops.length; i += CHUNK) {
            const batch = writeBatch(db);
            ops.slice(i, i + CHUNK).forEach((apply) => apply(batch));
            await batch.commit();
          }

          if (safeAccountUid && selectedChatUid === safeAccountUid) {
            setSelectedChatUid(null);
          }

          toast(`Removed student ${student.name}`, 'warning');
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `students/${student.email}`);
        }
      },
    });
  };

  const handleMessageStudent = (student: StudentSummary) => {
    if (!student.uid) {
      toast('This student has no registered account to message in-app yet.', 'info');
      return;
    }
    setSelectedChatUid(student.uid);
    handleNavigatePage('messages');
  };

  const handleExportBackup = () => {
    downloadJSON(`iask-backup-${new Date().toISOString().split('T')[0]}.json`, {
      bookings,
      courses,
      services,
      discounts,
      resources: resources.map((r) => ({ ...r, fileData: '[stored in Firestore chunks]' })),
      settings,
      exportedAt: new Date().toISOString(),
    });
    toast('JSON backup exported', 'success');
  };

  const subtitle = useMemo(() => {
    switch (currentPage) {
      case 'dashboard':
        return 'Overview of your consultation platform';
      case 'bookings':
        return `${bookings.length} total bookings`;
      case 'payments':
        return `${pendingCount} pending verification`;
      case 'students':
        return `${studentsList.length} students`;
      case 'messages':
        return unreadMessagesCount > 0
          ? `${unreadMessagesCount} unread message${unreadMessagesCount === 1 ? '' : 's'}`
          : `${conversations.length} conversations`;
      case 'courses':
        return `${courses.length} courses`;
      case 'services':
        return `${services.length} consultation items`;
      case 'discounts':
        return `${activeDiscountsCount} active promo codes`;
      case 'resources':
        return `${resources.length} PDF files`;
      case 'reports':
        return 'Revenue and booking analytics';
      case 'settings':
        return 'Platform configuration';
      default:
        return 'Browse sessions, book consultations, and access PDFs';
    }
  }, [
    currentPage,
    bookings.length,
    pendingCount,
    studentsList.length,
    unreadMessagesCount,
    conversations.length,
    courses.length,
    services.length,
    activeDiscountsCount,
    resources.length,
  ]);

  const onAdminRoute = isAdminPath(pathname);

  const handleNavigatePage = (p: AdminPage) => {
    if (!isAdmin) {
      navigateUrl('/', true);
      setCurrentPage('student-portal');
      return;
    }
    setCurrentPage(p);
    if (p === 'student-portal') {
      navigateUrl('/');
    } else if (p === 'dashboard') {
      navigateUrl('/admin');
    } else {
      navigateUrl(`/admin/${p}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LiquidGlassBackdrop />
        <div className="glass-surface rounded-2xl px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-300 animate-fade-up">
          Loading iAsk...
        </div>
      </div>
    );
  }

  if (!user) {
    if (onAdminRoute) {
      return (
        <>
          <LiquidGlassBackdrop />
          <ToastContainer
            toasts={toasts}
            onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
          />
          <LoginScreen
            mode="admin"
            loading={authBusy}
            error={authError}
            onGoogleSignIn={handleGoogleSignIn}
          />
        </>
      );
    }

    return (
      <>
        <LiquidGlassBackdrop />
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
        <PublicCatalog
          activePage={publicPageFromPath(pathname)}
          onNavigate={(page) => {
            navigateUrl(PUBLIC_PAGE_PATHS[page]);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          courses={courses}
          services={services}
          publicResources={resources.filter((r) => r.access === 'public')}
          settings={settings}
          authLoading={authBusy}
          onGoogleSignIn={handleGoogleSignIn}
          onFetchPublicFile={(r) => handleFetchFileData(r, false)}
          onToast={toast}
        />
        <FloatingContact settings={settings} />
        <RosaliaChat settings={settings} />
      </>
    );
  }

  // Student-only view (and clean preview for admins visiting /)
  if (!isAdmin || !onAdminRoute) {
    const activeStudentTab = studentTabFromPath(pathname);
    return (
      <div className="min-h-screen flex flex-col">
        <LiquidGlassBackdrop />
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />

        <ConfirmDialog
          options={confirmState?.options ?? null}
          onCancel={() => setConfirmState(null)}
          onConfirm={runConfirm}
          busy={confirmBusy}
        />

        <header className="glass-header sticky top-0 z-30">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-7 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 font-display text-lg font-extrabold italic text-white shadow-sm shadow-indigo-600/25">
                i
              </div>
              <span className="font-display text-lg font-extrabold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                iAsk
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleNavigatePage('dashboard')}
                  className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Open Console
                </button>
              )}

              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                aria-label="Toggle color theme"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </button>

              <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={adminName}
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    {adminName.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="text-sm font-medium text-slate-700 dark:text-slate-200 max-w-[140px] truncate">
                  {adminName}
                </span>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-7 py-6">
          <StudentPortalView
            activeTab={activeStudentTab}
            onTabChange={(nextTab) => {
              navigateUrl(STUDENT_TAB_PATHS[nextTab]);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            userUid={user.uid}
            userName={adminName}
            userEmail={adminEmail}
            profile={userProfile}
            entitlement={entitlement}
            bookedSlots={bookedSlots}
            courses={courses}
            services={services}
            resources={resources}
            myBookings={isAdmin ? bookings.filter((b) => b.ownerId === user.uid) : bookings}
            settings={settings}
            conversation={conversations.find((c) => c.studentUid === user.uid) || null}
            messages={activeMessages}
            messagesLoading={messagesLoading}
            onSendMessage={handleSendChatMessage}
            onSaveProfile={handleSaveProfile}
            onLookupDiscount={handleLookupDiscount}
            onCreateBooking={handleCreateBooking}
            onCancelBooking={handleCancelBooking}
            onDownloadResource={(r) => handleFetchFileData(r, true)}
            onToast={toast}
          />
        </main>
        <FloatingContact settings={settings} />
        <RosaliaChat
          settings={settings}
          userName={adminName}
          getAuthToken={() => user.getIdToken()}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      <LiquidGlassBackdrop />
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      <ConfirmDialog
        options={confirmState?.options ?? null}
        onCancel={() => setConfirmState(null)}
        onConfirm={runConfirm}
        busy={confirmBusy}
      />

      <AdminCommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onNavigate={handleNavigatePage}
        bookings={bookings}
        courses={courses}
        services={services}
        resources={resources}
        discounts={discounts}
      />

      <Sidebar
        currentPage={currentPage}
        onNavigate={handleNavigatePage}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isAdmin={isAdmin}
        pendingCount={pendingCount}
        unreadMessagesCount={unreadMessagesCount}
        coursesCount={courses.length}
        activeDiscountsCount={activeDiscountsCount}
        resourcesCount={resources.length}
        userName={adminName}
        userEmail={adminEmail}
        userPhoto={user.photoURL}
        onSignOut={handleSignOut}
        onOpenSearch={() => setCmdOpen(true)}
      />

      <div className="flex-1 min-w-0 lg:pl-[260px] flex flex-col">
        <Topbar
          title={PAGE_TITLES[currentPage]}
          subtitle={subtitle}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          onOpenSidebar={() => setSidebarOpen(true)}
          isAdmin={isAdmin}
          pendingCount={pendingCount}
          onOpenPayments={() => handleNavigatePage('payments')}
          onOpenSearch={() => setCmdOpen(true)}
        />

        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-7 py-6">
          <div key={currentPage} className="page-enter">
          {currentPage === 'dashboard' && (
            <DashboardView
              adminName={adminName}
              theme={theme}
              bookings={bookings}
              courses={courses}
              activeDiscountsCount={activeDiscountsCount}
              resources={resources}
              onExportBackup={handleExportBackup}
              onViewBookings={() => handleNavigatePage('bookings')}
              onNavigate={handleNavigatePage}
              onApproveBooking={handleApproveBooking}
              onRejectBooking={handleRejectBooking}
              onSeedDefaults={handleSeedDefaults}
              onLoadSampleDb={handleLoadSampleDatabase}
              hasSampleData={hasSampleData}
              servicesCount={services.length}
              seeding={seeding}
            />
          )}

          {currentPage === 'bookings' && (
            <BookingsView
              bookings={bookings}
              courses={courses}
              services={services}
              bookedSlots={bookedSlots}
              onApprove={handleApproveBooking}
              onReject={handleRejectBooking}
              onComplete={handleCompleteBooking}
              onCreateWalkInBooking={handleCreateWalkInBooking}
              onToast={toast}
            />
          )}

          {currentPage === 'payments' && (
            <PaymentsView
              bookings={bookings}
              onApprove={handleApproveBooking}
              onReject={handleRejectBooking}
              onToast={toast}
            />
          )}

          {currentPage === 'students' && (
            <StudentsView
              students={studentsList}
              onDeleteStudent={handleDeleteStudent}
              onMessageStudent={handleMessageStudent}
              onToast={toast}
            />
          )}

          {currentPage === 'messages' && (
            <MessagesView
              mode="admin"
              currentUid={user.uid}
              conversations={conversations}
              selectedStudentUid={selectedChatUid}
              onSelectConversation={setSelectedChatUid}
              messages={activeMessages}
              messagesLoading={messagesLoading}
              students={studentsList}
              onSendMessage={handleSendChatMessage}
              onDeleteConversation={handleDeleteConversation}
              businessName={settings.businessName || 'iAsk Tutors'}
            />
          )}

          {currentPage === 'courses' && (
            <CoursesView
              courses={courses}
              onSave={handleSaveCourse}
              onToggleActive={handleToggleCourseActive}
              onDelete={handleDeleteCourse}
              onToast={toast}
            />
          )}

          {currentPage === 'services' && (
            <ServicesView
              services={services}
              onSave={handleSaveService}
              onDelete={handleDeleteService}
              onSeedDefaults={handleSeedDefaults}
              seeding={seeding}
              onToast={toast}
            />
          )}

          {currentPage === 'discounts' && (
            <DiscountsView
              discounts={discounts}
              onSave={handleSaveDiscount}
              onToggleActive={handleToggleDiscountActive}
              onDelete={handleDeleteDiscount}
              onToast={toast}
            />
          )}

          {currentPage === 'resources' && (
            <ResourcesView
              resources={resources}
              courses={courses}
              onSave={handleSaveResource}
              onDelete={handleDeleteResource}
              onFetchFileData={(r) => handleFetchFileData(r, false)}
              onToast={toast}
            />
          )}

          {currentPage === 'reports' && (
            <ReportsView bookings={bookings} theme={theme} onToast={toast} />
          )}

          {currentPage === 'settings' && (
            <SettingsView
              settings={settings}
              adminName={adminName}
              adminEmail={adminEmail}
              adminInvites={adminInvites}
              onSaveSettings={handleSaveSettings}
              onAddAdmin={handleAddAdmin}
              onRemoveAdmin={handleRemoveAdmin}
              onExportBackup={handleExportBackup}
              onLoadSampleDb={handleLoadSampleDatabase}
              onClearSampleDb={handleClearSampleDatabase}
              hasSampleData={hasSampleData}
              seeding={seeding}
              onToast={toast}
            />
          )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <IAskApp />
    </ErrorBoundary>
  );
}
