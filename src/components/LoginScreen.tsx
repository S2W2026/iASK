import { BookOpen, CreditCard, FileText, ShieldCheck } from 'lucide-react';

interface LoginScreenProps {
  mode: 'student' | 'admin';
  loading: boolean;
  error: string | null;
  onGoogleSignIn: () => void;
}

export function LoginScreen({ mode, loading, error, onGoogleSignIn }: LoginScreenProps) {
  const isAdminMode = mode === 'admin';

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="page-enter glass-panel w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 rounded-3xl overflow-hidden">
        {/* Left brand panel */}
        <div className="hidden lg:flex flex-col justify-between bg-slate-900/90 dark:bg-slate-950/80 backdrop-blur-xl text-white p-10">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 font-display text-xl font-extrabold italic text-white">
                i
              </div>
              <span className="font-display text-2xl font-extrabold tracking-tight">iAsk</span>
            </div>

            <h1 className="mt-10 text-3xl font-bold leading-tight tracking-tight text-balance">
              {isAdminMode
                ? 'Management Console'
                : 'UCE & UACE ICT Consultation Portal'}
            </h1>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-sm">
              {isAdminMode
                ? 'Sign in with an authorized administrator Google account to manage bookings, payments, courses, and resources.'
                : 'Book focused practical and theory ICT consultations, apply promo codes, track your bookings, and download study guides.'}
            </p>
          </div>

          <div className="space-y-4 pt-8 border-t border-slate-800">
            <div className="flex items-center gap-3 text-sm text-slate-300">
              <CreditCard className="h-4 w-4 text-indigo-400 shrink-0" />
              <span>
                {isAdminMode
                  ? 'Mobile Money transaction verification workflow'
                  : 'Simple Mobile Money booking confirmation'}
              </span>
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-300">
              <BookOpen className="h-4 w-4 text-indigo-400 shrink-0" />
              <span>Structured UCE & UACE courses and sessions</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-300">
              <FileText className="h-4 w-4 text-indigo-400 shrink-0" />
              <span>
                {isAdminMode
                  ? 'Manage PDF study resources in Firebase'
                  : 'Access PDF revision guides and practical notes'}
              </span>
            </div>
          </div>
        </div>

        {/* Right sign-in panel */}
        <div className="flex flex-col justify-center p-8 sm:p-10">
          <div className="flex lg:hidden items-center gap-2.5 mb-8">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 font-display text-lg font-extrabold italic text-white">
              i
            </div>
            <span className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
              iAsk
            </span>
          </div>

          <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-2">
            {isAdminMode ? 'Restricted Access' : 'Student Access'}
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {isAdminMode ? 'Admin Sign In' : 'Sign in to continue'}
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {isAdminMode
              ? 'Use your authorized Google account to open the iAsk management panel.'
              : 'Use your Google account to browse sessions, submit bookings, and download study resources.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={loading}
            className="mt-7 flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer shadow-xs"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
          </button>

          <div className="mt-6 flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
            <span>
              {isAdminMode
                ? 'Protected by Google Sign-In and Firebase Security Rules.'
                : 'Your bookings and account details are secured with Google Sign-In.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
