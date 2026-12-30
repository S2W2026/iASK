import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Mail,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { PlatformSettings } from '../types';
import { sanitizeWhatsapp } from '../lib/format';
import { WhatsAppLogo } from './FloatingContact';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface RosaliaChatProps {
  settings: PlatformSettings;
  userName?: string;
  getAuthToken?: () => Promise<string | null>;
}

const GUEST_STARTER_PROMPTS = [
  'What sessions, courses, and prices do you offer?',
  'Which Mobile Money numbers do you accept?',
  'What free PDF study guides are available?',
];

const STUDENT_STARTER_PROMPTS = [
  'Check the status of my bookings',
  'Which time slots are open tomorrow?',
  'Which PDF study guides are unlocked for me?',
];

function renderPlainMessage(text: string) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed break-words">
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return <div key={idx} className="h-1" />;
        const isBullet = /^[-*•]\s+/.test(line);
        const content = isBullet ? line.replace(/^[-*•]\s+/, '') : line;
        // Render **bold** segments safely as React elements without innerHTML
        const parts = content.split(/(\*\*[^*]+\*\*)/g).map((part, i) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={i} className="font-semibold">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <span key={i}>{part}</span>;
        });
        if (isBullet) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1 w-1 rounded-full bg-current opacity-60 shrink-0" />
              <span>{parts}</span>
            </div>
          );
        }
        return <p key={idx}>{parts}</p>;
      })}
    </div>
  );
}

export function RosaliaChat({ settings, userName, getAuthToken }: RosaliaChatProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isSignedIn = Boolean(getAuthToken);
  const starterPrompts = isSignedIn ? STUDENT_STARTER_PROMPTS : GUEST_STARTER_PROMPTS;

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [open]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy, error]);

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || busy) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setBusy(true);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (getAuthToken) {
        const token = await getAuthToken().catch(() => null);
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
      }

      const response = await fetch('/api/rosalia', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages: nextHistory.slice(-14).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!response.ok || !payload.reply) {
        setError(payload.error || 'Rosalia could not reply right now. Please try again.');
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: payload.reply!,
        },
      ]);
    } catch {
      setError('Network error reaching Rosalia. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const waDigits = sanitizeWhatsapp(settings.whatsapp || '');
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent('Hello iAsk, I would like to speak with a tutor.')}`
    : '';
  const mailHref = settings.email?.trim()
    ? `mailto:${settings.email.trim()}?subject=${encodeURIComponent(`Inquiry - ${settings.businessName || 'iAsk'}`)}`
    : '';

  return (
    <>
      {/* Floating launcher */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Rosalia AI assistant"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-900/20 hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <Sparkles className="h-4 w-4" />
          <span>Ask Rosalia</span>
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div
          role="dialog"
          aria-label="Rosalia AI Assistant"
          className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 sm:w-[390px] max-h-[82vh] h-[560px] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#151B2B] shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                  Rosalia
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {isSignedIn
                    ? 'Synced with catalog & your bookings'
                    : 'Synced with live iAsk catalog'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setError(null);
                  }}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close chat"
                aria-label="Close Rosalia chat"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
            {messages.length === 0 ? (
              <div className="space-y-4 py-2">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {userName ? `Hi ${userName.split(' ')[0]}, I'm Rosalia.` : "Hi, I'm Rosalia."}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {isSignedIn
                      ? 'I stay synced with live courses, prices, Mobile Money numbers, open slots, your bookings, and your unlocked PDFs.'
                      : 'I stay synced with live courses, prices, Mobile Money numbers, and free PDF guides. Ask me anything about iAsk or ICT.'}
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Try asking
                  </p>
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${
                      m.role === 'user'
                        ? 'bg-indigo-600 text-white rounded-br-sm'
                        : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    {renderPlainMessage(m.content)}
                  </div>
                </div>
              ))
            )}

            {busy && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                  Rosalia is thinking...
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3 py-2.5 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* Composer */}
          <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151B2B] p-3 space-y-2">
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Rosalia anything..."
                maxLength={1500}
                disabled={busy}
                className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send message"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>

            {(waHref || mailHref) && (
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-0.5">
                <span>AI answers may need review</span>
                <div className="flex items-center gap-2.5">
                  {mailHref && (
                    <a
                      href={mailHref}
                      title="Email us"
                      aria-label="Send us an email"
                      className="text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400"
                    >
                      <Mail className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Chat on WhatsApp"
                      aria-label="Chat on WhatsApp"
                      className="text-[#25D366] hover:opacity-80"
                    >
                      <WhatsAppLogo className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
