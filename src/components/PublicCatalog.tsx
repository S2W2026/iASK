import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  Clock,
  Compass,
  Download,
  Eye,
  FileDown,
  FileText,
  GraduationCap,
  Mail,
  Menu,
  Moon,
  Search,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import {
  Course,
  LevelType,
  PlatformSettings,
  ServiceItem,
  SessionType,
  StudyResource,
} from '../types';
import { fmtPrice, fmtSize, sanitizeWhatsapp } from '../lib/format';
import { dataUrlToBlobUrl, triggerFileDownload } from '../lib/storage';
import { Modal } from './ui/Modal';
import { PdfViewerModal } from './ui/PdfViewerModal';
import { WhatsAppLogo } from './FloatingContact';
import { IctHeroGraphic } from './landing/IctHeroGraphic';
import { CtaSignalRings, HeroBackdropGrid } from './landing/AnimatedBackgrounds';

export type PublicPage = 'home' | 'sessions' | 'courses' | 'resources' | 'how-it-works';

export const PUBLIC_PAGE_PATHS: Record<PublicPage, string> = {
  home: '/',
  sessions: '/sessions',
  courses: '/courses',
  resources: '/resources',
  'how-it-works': '/how-it-works',
};

interface PublicCatalogProps {
  activePage: PublicPage;
  onNavigate: (page: PublicPage) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  courses: Course[];
  services: ServiceItem[];
  publicResources: StudyResource[];
  settings: PlatformSettings;
  authLoading: boolean;
  onGoogleSignIn: () => void;
  onFetchPublicFile: (resource: StudyResource) => Promise<string>;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

const NAV_ITEMS: Array<{ id: PublicPage; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'sessions', label: 'Sessions' },
  { id: 'courses', label: 'Courses' },
  { id: 'resources', label: 'Resources' },
  { id: 'how-it-works', label: 'How It Works' },
];

const CURRICULUM_TOPICS = [
  'Hardware Assembly',
  'Operating Systems',
  'Spreadsheets & Formulas',
  'Database Design & SQL',
  'Presentation Graphics',
  'LAN & Subnetting',
  'Programming Logic',
  'Algorithms & Flowcharts',
  'Systems Analysis',
  'Web Design Basics',
  'Cyber Safety & Ethics',
  'Past Paper Walkthroughs',
];

const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    title: 'Choose a UCE or UACE track',
    desc: 'Browse focused single-session topics or full multi-module courses across hands-on practical labs and theory papers.',
    Icon: Compass,
  },
  {
    number: '02',
    title: 'Reserve a live time slot',
    desc: 'Sign in with Google, pick an open date and time with double-booking protection, and submit your Mobile Money reference.',
    Icon: CalendarCheck,
  },
  {
    number: '03',
    title: 'Study with unlocked PDFs',
    desc: 'Once payment is verified, linked course guides and paid revision notes unlock immediately inside your student library.',
    Icon: FileDown,
  },
];

const FAQS = [
  {
    q: 'How do I confirm my consultation booking?',
    a: 'Sign in with Google, select your topics or courses, choose an open slot, send payment via Mobile Money, and enter the transaction ID. Your slot is reserved immediately while the payment is verified.',
  },
  {
    q: 'Can I preview study guides before signing in?',
    a: 'Yes. Every public guide on the Resources page opens directly in our built-in PDF viewer on desktop and mobile, and can be downloaded without an account.',
  },
  {
    q: 'What is the difference between sessions and courses?',
    a: 'Single-session topics target one specific practical or theory exam area. Full courses bundle structured multi-module walkthroughs with linked revision PDFs unlocked upon verification.',
  },
  {
    q: 'Can two students accidentally book the same slot?',
    a: 'No. Time slots are tracked in real time so once a slot is reserved or confirmed, it is automatically disabled for other students.',
  },
];

export function PublicCatalog({
  activePage,
  onNavigate,
  theme,
  onToggleTheme,
  courses,
  services,
  publicResources,
  settings,
  authLoading,
  onGoogleSignIn,
  onFetchPublicFile,
  onToast,
}: PublicCatalogProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [level, setLevel] = useState<LevelType>('UCE');
  const [type, setType] = useState<SessionType>('practical');
  const [sessionSearch, setSessionSearch] = useState('');
  const [courseSearch, setCourseSearch] = useState('');
  const [resourceLevel, setResourceLevel] = useState<'all' | 'UCE' | 'UACE' | 'general'>('all');
  const [resourceSearch, setResourceSearch] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  const [previewResource, setPreviewResource] = useState<StudyResource | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);
  const activeCourses = useMemo(() => courses.filter((c) => c.active), [courses]);

  const visibleServices = useMemo(() => {
    const q = sessionSearch.trim().toLowerCase();
    return activeServices.filter((s) => {
      if (s.level !== level || s.type !== type) return false;
      if (!q) return true;
      return `${s.title} ${s.desc} ${s.label}`.toLowerCase().includes(q);
    });
  }, [activeServices, level, type, sessionSearch]);

  const visibleCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return activeCourses.filter((c) => {
      if (c.level !== level || c.type !== type) return false;
      if (!q) return true;
      return `${c.title} ${c.description} ${c.modules.map((m) => m.title).join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [activeCourses, level, type, courseSearch]);

  const visibleResources = useMemo(() => {
    const q = resourceSearch.trim().toLowerCase();
    return publicResources.filter((r) => {
      if (resourceLevel !== 'all' && r.level !== resourceLevel) return false;
      if (!q) return true;
      return `${r.title} ${r.description || ''} ${r.fileName} ${(r.tags || []).join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [publicResources, resourceLevel, resourceSearch]);

  const handleNavClick = (page: PublicPage) => {
    setMobileMenuOpen(false);
    onNavigate(page);
  };

  const handlePreview = async (r: StudyResource) => {
    setPreviewResource(r);
    setPreviewLoading(true);
    setPreviewError(null);
    setPreviewDataUrl(null);
    try {
      const dataUrl = await onFetchPublicFile(r);
      setPreviewDataUrl(dataUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load PDF preview.';
      setPreviewError(msg);
      onToast('Could not open preview', 'error');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownload = async (r: StudyResource) => {
    try {
      const dataUrl = await onFetchPublicFile(r);
      const url = dataUrlToBlobUrl(dataUrl);
      triggerFileDownload(url, r.fileName || `${r.title}.pdf`);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      onToast('Could not download PDF', 'error');
    }
  };

  const renderLevelTypeFilters = () => (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="glass-segment inline-flex rounded-xl p-1">
        {(['UCE', 'UACE'] as LevelType[]).map((lv) => (
          <button
            key={lv}
            type="button"
            onClick={() => setLevel(lv)}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold cursor-pointer transition-all duration-150 whitespace-nowrap ${
              level === lv
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {lv}
          </button>
        ))}
      </div>

      <div className="glass-segment inline-flex rounded-xl p-1">
        {(['practical', 'theory'] as SessionType[]).map((tp) => (
          <button
            key={tp}
            type="button"
            onClick={() => setType(tp)}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold capitalize cursor-pointer transition-all duration-150 whitespace-nowrap ${
              type === tp
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {tp}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col text-slate-900 dark:text-slate-100">
      {/* Strict 3-zone Liquid Glass Top Bar Contract */}
      <header className="glass-header sticky top-0 z-30">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href={PUBLIC_PAGE_PATHS.home}
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('home');
            }}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            iAsk
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1.5 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activePage === item.id;
              return (
                <a
                  key={item.id}
                  href={PUBLIC_PAGE_PATHS[item.id]}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item.id);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3 py-1.5 rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-indigo-600/12 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={authLoading}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm shadow-indigo-600/25 transition-all duration-150 hover:-translate-y-0.5 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {authLoading ? 'Signing in...' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="glass-btn md:hidden flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile frosted navigation drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden page-enter border-t border-slate-200/60 dark:border-slate-800/60 px-5 py-3 space-y-1 bg-white/85 dark:bg-[#0B1120]/90 backdrop-blur-xl"
          >
            {NAV_ITEMS.map((item) => {
              const active = activePage === item.id;
              return (
                <a
                  key={item.id}
                  href={PUBLIC_PAGE_PATHS[item.id]}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item.id);
                  }}
                  className={`block rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-indigo-600/12 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        )}
      </header>

      <main className="flex-1">
        <div key={activePage} className="page-enter">
          {/* ==================== PAGE: HOME ==================== */}
          {activePage === 'home' && (
            <>
              <section className="relative overflow-hidden">
                <HeroBackdropGrid />
                <div className="relative max-w-[1200px] mx-auto px-5 sm:px-8 pt-12 pb-14 sm:pt-16 sm:pb-16">
                  <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-8 lg:gap-12">
                    <div className="lg:col-span-6 flex flex-col justify-center">
                      <p className="text-xs font-semibold tracking-wide text-indigo-700 dark:text-indigo-400">
                        {settings.businessName || 'iAsk ICT Consultation'}
                      </p>
                      <h1 className="mt-3 font-display text-[clamp(2.25rem,4.1vw,3.5rem)] font-bold tracking-tight text-slate-900 dark:text-white text-balance leading-[1.06]">
                        Focused UCE &amp; UACE ICT exam consultations
                      </h1>
                      <p className="mt-5 text-base sm:text-lg text-slate-700 dark:text-slate-300 leading-relaxed max-w-[52ch]">
                        Explore hands-on practical labs, full multi-module courses, and free PDF
                        study guides across dedicated pages before reserving your slot.
                      </p>

                      <div className="mt-8 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={onGoogleSignIn}
                          disabled={authLoading}
                          className="group inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 shadow-lg shadow-indigo-600/25 transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                        >
                          <span>{authLoading ? 'Signing in...' : 'Book a Session'}</span>
                          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleNavClick('sessions')}
                          className="glass-btn inline-flex items-center rounded-xl px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
                        >
                          Browse Sessions
                        </button>
                      </div>

                      <div className="mt-8 pt-6 border-t border-slate-300/60 dark:border-slate-700/50 grid grid-cols-3 gap-4 max-w-md tabular-nums">
                        <div>
                          <div className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                            {activeServices.length}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">Topics</div>
                        </div>
                        <div>
                          <div className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                            {activeCourses.length}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">Courses</div>
                        </div>
                        <div>
                          <div className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                            {publicResources.length}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">Free PDFs</div>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-6">
                      <IctHeroGraphic
                        servicesCount={activeServices.length}
                        coursesCount={activeCourses.length}
                        guidesCount={publicResources.length}
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* Smooth frosted syllabus marquee */}
              <div
                className="marquee-wrapper overflow-hidden border-y border-white/60 dark:border-slate-800/70 bg-white/45 dark:bg-slate-900/40 backdrop-blur-md py-3.5"
                aria-label="Covered UCE and UACE ICT syllabus topics"
              >
                <div className="animate-marquee flex w-max items-center gap-8 pr-8 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
                  {[...CURRICULUM_TOPICS, ...CURRICULUM_TOPICS].map((topic, idx) => (
                    <span
                      key={`${topic}-${idx}`}
                      className="inline-flex items-center gap-8 whitespace-nowrap"
                    >
                      <span>{topic}</span>
                      <span
                        className="h-1 w-1 rounded-full bg-indigo-500/60"
                        aria-hidden="true"
                      />
                    </span>
                  ))}
                </div>
              </div>

              {/* Dedicated Page Gateway Cards */}
              <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14">
                <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                      Explore by section
                    </h2>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      Jump straight into the dedicated page you need.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNavClick('how-it-works')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    How booking works
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {[
                    {
                      page: 'sessions' as PublicPage,
                      title: 'Single-Session Topics',
                      desc: 'Targeted practical lab walkthroughs and theory revision sessions filtered by UCE or UACE.',
                      meta: `${activeServices.length} active topics`,
                      Icon: BookOpen,
                      accent: 'bg-indigo-500/14 text-indigo-700 dark:text-indigo-300',
                    },
                    {
                      page: 'courses' as PublicPage,
                      title: 'Full Courses',
                      desc: 'Structured multi-module revision tracks complete with linked PDF study packs after approval.',
                      meta: `${activeCourses.length} published courses`,
                      Icon: GraduationCap,
                      accent: 'bg-sky-500/14 text-sky-700 dark:text-sky-300',
                    },
                    {
                      page: 'resources' as PublicPage,
                      title: 'Free Study Guides',
                      desc: 'Preview crisp PDF revision notes directly in the built-in viewer or download for offline study.',
                      meta: `${publicResources.length} free PDF guides`,
                      Icon: FileText,
                      accent: 'bg-teal-500/14 text-teal-700 dark:text-teal-300',
                    },
                  ].map(({ page, title, desc, meta, Icon, accent }, idx) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => handleNavClick(page)}
                      className="glass-card animate-fade-up group text-left rounded-2xl p-6 flex flex-col cursor-pointer"
                      style={{ animationDelay: `${idx * 70}ms` }}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`flex h-11 w-11 items-center justify-center rounded-2xl ${accent}`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <ArrowUpRight className="h-4 w-4 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-600 dark:group-hover:text-indigo-400" />
                      </div>
                      <h3 className="mt-5 font-display text-lg font-bold text-slate-900 dark:text-white">
                        {title}
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed flex-1">
                        {desc}
                      </p>
                      <div className="mt-5 pt-3.5 border-t border-slate-300/40 dark:border-slate-700/45 text-xs font-semibold text-indigo-700 dark:text-indigo-400 tabular-nums">
                        {meta}
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {/* ==================== PAGE: SESSIONS ==================== */}
          {activePage === 'sessions' && (
            <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-14">
              <div className="glass-panel rounded-3xl p-6 sm:p-8 mb-8">
                <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                  Single-Session Catalog
                </p>
                <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                  <div className="max-w-xl">
                    <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                      Single-Session Topics
                    </h1>
                    <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
                      Pick a focused {level} {type} session, review what is covered, and sign in to
                      reserve an open time slot.
                    </p>
                  </div>
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                    {visibleServices.length} matching {visibleServices.length === 1 ? 'topic' : 'topics'}
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-slate-300/50 dark:border-slate-700/50 flex flex-wrap items-center justify-between gap-4">
                  {renderLevelTypeFilters()}
                  <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={sessionSearch}
                      onChange={(e) => setSessionSearch(e.target.value)}
                      placeholder="Search topics..."
                      aria-label="Search single-session topics"
                      className="w-full rounded-xl border border-slate-300/70 dark:border-slate-700/70 bg-white/75 dark:bg-slate-900/60 backdrop-blur-md pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {visibleServices.length === 0 ? (
                <div className="glass-surface rounded-3xl py-16 px-6 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-500/10 animate-float-slow">
                    <BookOpen className="h-6 w-6 text-slate-500 dark:text-slate-400" />
                  </div>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    No {level} {type} sessions match your search.
                  </p>
                </div>
              ) : (
                <div
                  key={`svc-${level}-${type}-${sessionSearch}`}
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
                >
                  {visibleServices.map((s, idx) => (
                    <div
                      key={s.id}
                      className="glass-card animate-fade-up flex flex-col rounded-2xl p-6"
                      style={{ animationDelay: `${Math.min(idx * 50, 300)}ms` }}
                    >
                      <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        {s.label} · {s.level} · <span className="capitalize">{s.type}</span>
                      </div>
                      <h2 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                        {s.title}
                      </h2>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 line-clamp-3 flex-1 leading-relaxed">
                        {s.desc}
                      </p>
                      <div className="mt-5 pt-4 border-t border-slate-300/40 dark:border-slate-700/45 flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                          <Clock className="h-3.5 w-3.5" />
                          {s.duration}
                        </span>
                        <span className="font-mono text-sm font-bold text-indigo-700 dark:text-indigo-400 tabular-nums">
                          UGX {fmtPrice(s.price)}
                        </span>
                      </div>
                      <div className="mt-4 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedService(s)}
                          className="glass-btn flex-1 rounded-xl py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={onGoogleSignIn}
                          className="flex-1 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
                        >
                          Book Slot
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ==================== PAGE: COURSES ==================== */}
          {activePage === 'courses' && (
            <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-14">
              <div className="glass-panel rounded-3xl p-6 sm:p-8 mb-8">
                <p className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                  Full Curriculum Tracks
                </p>
                <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                  <div className="max-w-xl">
                    <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                      Full Courses
                    </h1>
                    <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
                      Multi-module {level} {type} tracks with linked revision PDFs unlocked once
                      your payment is verified.
                    </p>
                  </div>
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                    {visibleCourses.length} matching {visibleCourses.length === 1 ? 'course' : 'courses'}
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-slate-300/50 dark:border-slate-700/50 flex flex-wrap items-center justify-between gap-4">
                  {renderLevelTypeFilters()}
                  <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={courseSearch}
                      onChange={(e) => setCourseSearch(e.target.value)}
                      placeholder="Search courses or modules..."
                      aria-label="Search full courses"
                      className="w-full rounded-xl border border-slate-300/70 dark:border-slate-700/70 bg-white/75 dark:bg-slate-900/60 backdrop-blur-md pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {visibleCourses.length === 0 ? (
                <div className="glass-surface rounded-3xl py-16 px-6 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-500/10 animate-float-reverse">
                    <GraduationCap className="h-6 w-6 text-slate-500 dark:text-slate-400" />
                  </div>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    No {level} {type} full courses match your search.
                  </p>
                </div>
              ) : (
                <div
                  key={`crs-${level}-${type}-${courseSearch}`}
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
                >
                  {visibleCourses.map((c, idx) => (
                    <div
                      key={c.id}
                      className="glass-card animate-fade-up flex flex-col rounded-2xl p-6"
                      style={{ animationDelay: `${Math.min(idx * 50, 300)}ms` }}
                    >
                      <div className="text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
                        {c.level} · <span className="capitalize">{c.type}</span> · {c.modules.length}{' '}
                        {c.modules.length === 1 ? 'module' : 'modules'}
                        {c.totalDuration ? ` · ${c.totalDuration}` : ''}
                      </div>
                      <h2 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                        {c.title}
                      </h2>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 line-clamp-3 flex-1 leading-relaxed">
                        {c.description}
                      </p>
                      <div className="mt-5 pt-4 border-t border-slate-300/40 dark:border-slate-700/45 flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold text-indigo-700 dark:text-indigo-400 tabular-nums">
                          UGX {fmtPrice(c.price)}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {c.enrolledCount || 0} enrolled
                        </span>
                      </div>
                      <div className="mt-4 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedCourse(c)}
                          className="glass-btn flex-1 rounded-xl py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                        >
                          View Syllabus
                        </button>
                        <button
                          type="button"
                          onClick={onGoogleSignIn}
                          className="flex-1 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
                        >
                          Enroll Now
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ==================== PAGE: RESOURCES ==================== */}
          {activePage === 'resources' && (
            <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-14">
              <div className="glass-panel rounded-3xl p-6 sm:p-8 mb-8">
                <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                  Public PDF Library
                </p>
                <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                  <div className="max-w-xl">
                    <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                      Free Study Guides
                    </h1>
                    <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
                      Open guides right inside our canvas PDF viewer on any device or download them
                      for offline exam revision.
                    </p>
                  </div>
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                    {visibleResources.length} free {visibleResources.length === 1 ? 'guide' : 'guides'}
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-slate-300/50 dark:border-slate-700/50 flex flex-wrap items-center justify-between gap-4">
                  <div className="glass-segment inline-flex rounded-xl p-1 flex-wrap">
                    {(
                      [
                        ['all', 'All'],
                        ['UCE', 'UCE'],
                        ['UACE', 'UACE'],
                        ['general', 'General'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setResourceLevel(id)}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-all duration-150 whitespace-nowrap ${
                          resourceLevel === id
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={resourceSearch}
                      onChange={(e) => setResourceSearch(e.target.value)}
                      placeholder="Search PDF guides..."
                      aria-label="Search free study guides"
                      className="w-full rounded-xl border border-slate-300/70 dark:border-slate-700/70 bg-white/75 dark:bg-slate-900/60 backdrop-blur-md pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {visibleResources.length === 0 ? (
                <div className="glass-surface rounded-3xl py-16 px-6 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-500/10 animate-float-slow">
                    <FileText className="h-6 w-6 text-slate-500 dark:text-slate-400" />
                  </div>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    No public PDF guides match your filter.
                  </p>
                </div>
              ) : (
                <div
                  key={`res-${resourceLevel}-${resourceSearch}`}
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
                >
                  {visibleResources.map((r, idx) => (
                    <div
                      key={r.id}
                      className="glass-card animate-fade-up rounded-2xl p-6 flex flex-col"
                      style={{ animationDelay: `${Math.min(idx * 50, 300)}ms` }}
                    >
                      <div className="text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
                        {r.level === 'general' ? 'General' : r.level} · PDF · {fmtSize(r.size)}
                      </div>
                      <h2 className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
                        {r.title}
                      </h2>
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 line-clamp-2 flex-1">
                        {r.description || r.fileName}
                      </p>
                      <div className="mt-5 pt-4 border-t border-slate-300/40 dark:border-slate-700/45 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handlePreview(r)}
                          className="glass-btn flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownload(r)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ==================== PAGE: HOW IT WORKS ==================== */}
          {activePage === 'how-it-works' && (
            <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-14 space-y-10">
              <div>
                <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                  Booking Process
                </p>
                <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                  How booking works
                </h1>
                <p className="mt-2 text-base text-slate-600 dark:text-slate-400 max-w-2xl">
                  Reserve an ICT consultation slot in three quick steps with transparent Mobile
                  Money verification and automatic study guide unlocking.
                </p>
              </div>

              <div className="relative">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 900 24"
                  fill="none"
                  className="hidden md:block pointer-events-none absolute top-[44px] left-[16%] right-[16%] w-[68%] h-6 text-indigo-400/50 dark:text-indigo-400/40"
                  preserveAspectRatio="none"
                >
                  <line
                    x1="0"
                    y1="12"
                    x2="900"
                    y2="12"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeDasharray="6 10"
                    className="animate-dash-march"
                  />
                </svg>

                <div className="relative grid grid-cols-1 md:grid-cols-3 gap-5">
                  {HOW_IT_WORKS_STEPS.map(({ number, title, desc, Icon }, idx) => (
                    <div
                      key={number}
                      className="glass-card animate-fade-up rounded-2xl p-6"
                      style={{ animationDelay: `${idx * 70}ms` }}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/14 text-indigo-700 dark:text-indigo-300">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                          {number}
                        </span>
                      </div>
                      <h2 className="mt-5 font-display text-lg font-bold text-slate-900 dark:text-white">
                        {title}
                      </h2>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Payment details + FAQ split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/14 text-teal-700 dark:text-teal-300">
                      <Smartphone className="h-4 w-4" />
                    </span>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      Accepted Payment Lines
                    </h2>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    When you submit a booking, send fees to one of these registered accounts and
                    enter your transaction reference.
                  </p>
                  <div className="divide-y divide-slate-300/45 dark:divide-slate-700/45">
                    {settings.paymentNumbers.map((p, idx) => (
                      <div key={`${p.network}-${idx}`} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">
                            {p.network}
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-400 tabular-nums shrink-0">
                          {p.value}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 flex flex-wrap gap-2">
                    {settings.email && (
                      <a
                        href={`mailto:${settings.email.trim()}`}
                        className="glass-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Email Us
                      </a>
                    )}
                    {sanitizeWhatsapp(settings.whatsapp || '') && (
                      <a
                        href={`https://wa.me/${sanitizeWhatsapp(settings.whatsapp)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1FB857] transition-colors"
                      >
                        <WhatsAppLogo className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-7 glass-panel rounded-3xl p-6">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
                    Frequently Asked Questions
                  </h2>
                  <div className="divide-y divide-slate-300/45 dark:divide-slate-700/45">
                    {FAQS.map((item, idx) => {
                      const isOpen = openFaq === idx;
                      return (
                        <div key={item.q} className="py-3">
                          <button
                            type="button"
                            onClick={() => setOpenFaq(isOpen ? null : idx)}
                            aria-expanded={isOpen}
                            className="w-full flex items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 dark:text-white cursor-pointer"
                          >
                            <span>{item.q}</span>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {isOpen && (
                            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed animate-fade-up">
                              {item.a}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Liquid glass CTA band */}
              <div className="glass-panel relative overflow-hidden rounded-3xl px-6 py-12 text-center">
                <CtaSignalRings />
                <div className="relative z-10 max-w-xl mx-auto">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                    Ready to reserve your ICT session?
                  </h2>
                  <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400">
                    Sign in with Google to pick an open time slot and keep all your verified study
                    guides in one place.
                  </p>
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    disabled={authLoading}
                    className="mt-6 group inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 shadow-lg shadow-indigo-600/25 transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-60 cursor-pointer"
                  >
                    <span>{authLoading ? 'Signing in...' : 'Sign In & Reserve a Slot'}</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Quiet frosted footer */}
      <footer className="glass-header border-t border-b-0 mt-auto">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {settings.businessName || 'iAsk ICT Consultation'}
            </span>
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={PUBLIC_PAGE_PATHS[item.id]}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item.id);
                }}
                className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap"
              >
                {item.label}
              </a>
            ))}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              aria-label="Toggle color theme"
              className="glass-btn flex h-8 w-8 items-center justify-center rounded-full text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            </button>
            {settings.email && (
              <a
                href={`mailto:${settings.email.trim()}`}
                title="Email us"
                aria-label="Send us an email"
                className="glass-btn flex h-8 w-8 items-center justify-center rounded-full text-slate-700 dark:text-slate-200"
              >
                <Mail className="h-3.5 w-3.5" />
              </a>
            )}
            {sanitizeWhatsapp(settings.whatsapp || '') && (
              <a
                href={`https://wa.me/${sanitizeWhatsapp(settings.whatsapp)}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Chat on WhatsApp"
                aria-label="Chat on WhatsApp"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#25D366] text-white hover:bg-[#1FB857] transition-colors"
              >
                <WhatsAppLogo className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </footer>

      {/* Session Detail Modal */}
      <Modal
        open={Boolean(selectedService)}
        onClose={() => setSelectedService(null)}
        title={selectedService?.title || 'Session Details'}
        subtitle={
          selectedService
            ? `${selectedService.label} · ${selectedService.level} · ${selectedService.type}`
            : undefined
        }
        footer={
          selectedService && (
            <>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="glass-btn rounded-xl px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedService(null);
                  onGoogleSignIn();
                }}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                Sign In to Book · UGX {fmtPrice(selectedService.price)}
              </button>
            </>
          )
        }
      >
        {selectedService && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {selectedService.desc}
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-700/60 text-sm">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Duration</div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {selectedService.duration}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Fee</div>
                <div className="font-mono font-bold text-indigo-700 dark:text-indigo-400 tabular-nums mt-0.5">
                  UGX {fmtPrice(selectedService.price)}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Course Syllabus Modal */}
      <Modal
        open={Boolean(selectedCourse)}
        onClose={() => setSelectedCourse(null)}
        title={selectedCourse?.title || 'Course Syllabus'}
        subtitle={
          selectedCourse
            ? `${selectedCourse.level} · ${selectedCourse.type} · ${selectedCourse.modules.length} modules`
            : undefined
        }
        size="lg"
        footer={
          selectedCourse && (
            <>
              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                className="glass-btn rounded-xl px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCourse(null);
                  onGoogleSignIn();
                }}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                Enroll · UGX {fmtPrice(selectedCourse.price)}
              </button>
            </>
          )
        }
      >
        {selectedCourse && (
          <div className="space-y-5">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {selectedCourse.description}
            </p>
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Course Modules
              </div>
              {selectedCourse.modules.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Module breakdown will be shared during your first session.
                </p>
              ) : (
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-800 overflow-hidden">
                  {selectedCourse.modules.map((m, idx) => (
                    <div
                      key={`${m.title}-${idx}`}
                      className="px-4 py-3 flex items-start justify-between gap-4 bg-white/50 dark:bg-slate-900/40"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {String(idx + 1).padStart(2, '0')}. {m.title}
                        </div>
                        {m.description && (
                          <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            {m.description}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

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
