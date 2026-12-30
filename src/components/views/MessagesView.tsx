import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  MessageSquare,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { ChatMessage, Conversation, StudentSummary } from '../../types';
import { fmtDateTime, timeAgo } from '../../lib/format';

const MAX_MESSAGE_LEN = 2000;

interface MessagesViewProps {
  mode: 'admin' | 'student';
  currentUid: string;
  conversations: Conversation[];
  selectedStudentUid: string | null;
  onSelectConversation: (studentUid: string | null) => void;
  messages: ChatMessage[];
  messagesLoading?: boolean;
  students?: StudentSummary[];
  onSendMessage: (
    targetStudent: {
      uid: string;
      name: string;
      email: string;
      photoURL?: string;
    },
    text: string,
  ) => Promise<void>;
  onDeleteConversation?: (conv: Conversation) => void;
  businessName?: string;
}

const STUDENT_QUICK_STARTERS = [
  'Hello! I need help with my booking payment verification.',
  'Hi, could you confirm which UCE/UACE session slot is best for me?',
  'Hello! I have a question about accessing my unlocked PDF guides.',
];

export function MessagesView({
  mode,
  currentUid,
  conversations,
  selectedStudentUid,
  onSelectConversation,
  messages,
  messagesLoading = false,
  students = [],
  onSendMessage,
  onDeleteConversation,
  businessName = 'iAsk Tutors',
}: MessagesViewProps) {
  const [search, setSearch] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [pendingTarget, setPendingTarget] = useState<{
    uid: string;
    name: string;
    email: string;
    photoURL?: string;
  } | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const activeConv = useMemo(
    () => conversations.find((c) => c.studentUid === selectedStudentUid) || null,
    [conversations, selectedStudentUid],
  );

  // Resolve active student metadata in admin mode (either existing thread or newly picked student)
  const activeTarget = useMemo(() => {
    if (mode === 'student') {
      return {
        uid: currentUid,
        name: businessName,
        email: 'Direct tutor & admin support',
      };
    }
    if (activeConv) {
      return {
        uid: activeConv.studentUid,
        name: activeConv.studentName,
        email: activeConv.studentEmail,
        photoURL: activeConv.studentPhoto,
      };
    }
    if (pendingTarget && pendingTarget.uid === selectedStudentUid) {
      return pendingTarget;
    }
    if (selectedStudentUid) {
      const match = students.find((s) => s.uid === selectedStudentUid);
      if (match && match.uid) {
        return {
          uid: match.uid,
          name: match.name,
          email: match.email,
          photoURL: match.photoURL,
        };
      }
    }
    return null;
  }, [mode, currentUid, businessName, activeConv, pendingTarget, selectedStudentUid, students]);

  const filteredConvs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.studentName.toLowerCase().includes(q) ||
        c.studentEmail.toLowerCase().includes(q) ||
        c.lastMessage.toLowerCase().includes(q),
    );
  }, [conversations, search]);

  const pickableStudents = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (!s.uid || s.isCurrentAdmin || !s.hasAccount) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.school.toLowerCase().includes(q)
      );
    });
  }, [students, pickerQuery]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, selectedStudentUid]);

  useEffect(() => {
    setSendError(null);
  }, [selectedStudentUid]);

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? draft).trim();
    if (!text || !activeTarget || sending) return;
    if (text.length > MAX_MESSAGE_LEN) {
      setSendError(`Message must be ${MAX_MESSAGE_LEN} characters or fewer.`);
      return;
    }
    setSending(true);
    setSendError(null);
    try {
      await onSendMessage(activeTarget, text);
      if (overrideText === undefined) {
        setDraft('');
      }
      setPendingTarget(null);
      inputRef.current?.focus();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send message. Please try again.';
      setSendError(msg);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const startChatWithStudent = (s: StudentSummary) => {
    if (!s.uid) return;
    setPendingTarget({
      uid: s.uid,
      name: s.name,
      email: s.email,
      photoURL: s.photoURL,
    });
    onSelectConversation(s.uid);
    setPickerOpen(false);
    setPickerQuery('');
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  const renderMessageStream = () => (
    <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3 custom-scrollbar min-h-[260px]">
      {messagesLoading ? (
        <div className="h-full flex items-center justify-center py-12 text-xs text-slate-500 dark:text-slate-400">
          Loading conversation...
        </div>
      ) : messages.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
          <MessageSquare className="h-8 w-8 text-slate-300 dark:text-slate-600 mb-2.5" />
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {mode === 'student' ? `Chat directly with ${businessName}` : 'No messages yet'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm">
            {mode === 'student'
              ? 'Messages sync in real time with our tutors and admin team. Ask about bookings, payment checks, or study guides.'
              : 'Send the first message below to start this real-time conversation.'}
          </p>
          {mode === 'student' && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 max-w-lg">
              {STUDENT_QUICK_STARTERS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => void handleSend(starter)}
                  disabled={sending}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors cursor-pointer text-left"
                >
                  {starter}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        messages.map((m) => {
          const isMine =
            mode === 'admin' ? m.senderRole === 'admin' : m.senderId === currentUid;
          return (
            <div
              key={m.id}
              className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words shadow-xs ${
                  isMine
                    ? 'bg-indigo-600 text-white rounded-br-sm'
                    : 'bg-white/85 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                }`}
              >
                {!isMine && (
                  <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 mb-0.5">
                    {m.senderRole === 'admin' ? `${m.senderName} · Support` : m.senderName}
                  </div>
                )}
                {m.text}
              </div>
              <span
                className="mt-1 px-1 text-[10px] text-slate-400 dark:text-slate-500 tabular-nums"
                title={fmtDateTime(m.createdAt)}
              >
                {isMine && mode === 'admin' ? `${m.senderName} · ` : ''}
                {m.createdAt ? timeAgo(m.createdAt) : 'sending...'}
              </span>
            </div>
          );
        })
      )}
      <div ref={bottomRef} />
    </div>
  );

  const renderComposer = () => (
    <div className="border-t border-slate-200/70 dark:border-slate-700/70 p-3 sm:p-4 bg-white/40 dark:bg-slate-900/35">
      {sendError && (
        <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/90 dark:bg-red-950/50 px-3 py-2 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="flex-1">{sendError}</span>
          <button
            type="button"
            onClick={() => setSendError(null)}
            className="text-red-500 hover:text-red-700 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <textarea
          ref={inputRef}
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={MAX_MESSAGE_LEN}
          placeholder={
            mode === 'student'
              ? 'Write a message to iAsk tutors...'
              : 'Write a reply...'
          }
          className="flex-1 resize-none rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white/85 dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none max-h-32"
        />
        <button
          type="button"
          onClick={() => void handleSend()}
          disabled={sending || !draft.trim()}
          aria-label="Send message"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-45 transition-colors cursor-pointer"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">{sending ? 'Sending' : 'Send'}</span>
        </button>
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
        <span>Enter to send · Shift+Enter for new line</span>
        {draft.length > 1600 && (
          <span className="font-mono tabular-nums">
            {draft.length}/{MAX_MESSAGE_LEN}
          </span>
        )}
      </div>
    </div>
  );

  // Student single-thread view
  if (mode === 'student') {
    return (
      <div className="glass-surface rounded-2xl overflow-hidden flex flex-col h-[calc(100vh-280px)] min-h-[460px] max-h-[700px]">
        <div className="flex items-center gap-3 px-5 py-3.5 border-b border-slate-200/70 dark:border-slate-700/70 bg-white/45 dark:bg-slate-900/35">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 font-display text-base font-extrabold italic text-white">
            i
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {businessName} Support
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Direct messaging with tutors and administrators
            </p>
          </div>
        </div>
        {renderMessageStream()}
        {renderComposer()}
      </div>
    );
  }

  // Admin split inbox view
  const totalUnread = conversations.reduce((sum, c) => sum + (c.unreadByAdmin || 0), 0);
  const showingThreadMobile = Boolean(activeTarget);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Messages
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            Real-time student inbox · {conversations.length}{' '}
            {conversations.length === 1 ? 'thread' : 'threads'}
            {totalUnread > 0 ? ` · ${totalUnread} unread` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          className="inline-flex items-center gap-2 self-start sm:self-auto rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Message
        </button>
      </div>

      {pickerOpen && (
        <div className="glass-surface rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Start a conversation with a registered student
            </h3>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close student picker"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
              placeholder="Search student accounts by name, email, or school..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/75 dark:bg-slate-900/75 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          {pickableStudents.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center">
              No registered student accounts match your search. Students appear here once they sign
              in.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto custom-scrollbar">
              {pickableStudents.map((s) => (
                <button
                  key={s.uid}
                  type="button"
                  onClick={() => startChatWithStudent(s)}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/60 dark:bg-slate-900/50 px-3 py-2 text-left hover:border-indigo-400 transition-colors cursor-pointer"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    {s.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {s.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {s.email}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="glass-surface rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-[320px_1fr] h-[calc(100vh-250px)] min-h-[500px] max-h-[760px]">
        {/* Conversation list */}
        <div
          className={`flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200/70 dark:border-slate-700/70 min-h-0 ${
            showingThreadMobile ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b border-slate-200/70 dark:border-slate-700/70">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search threads..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/75 dark:bg-slate-900/75 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-200/50 dark:divide-slate-800/70 custom-scrollbar">
            {filteredConvs.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <MessageSquare className="h-7 w-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  No conversations yet
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Click New Message or wait for a student to reach out.
                </p>
              </div>
            ) : (
              filteredConvs.map((c) => {
                const active = c.studentUid === selectedStudentUid;
                const unread = c.unreadByAdmin || 0;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setPendingTarget(null);
                      onSelectConversation(c.studentUid);
                    }}
                    className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-50/90 dark:bg-indigo-950/50'
                        : 'hover:bg-white/60 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    {c.studentPhoto ? (
                      <img
                        src={c.studentPhoto}
                        alt={c.studentName}
                        referrerPolicy="no-referrer"
                        className="h-9 w-9 shrink-0 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                        {c.studentName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-sm truncate ${
                            unread > 0
                              ? 'font-bold text-slate-900 dark:text-white'
                              : 'font-semibold text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {c.studentName}
                        </span>
                        <span className="shrink-0 text-[10px] text-slate-400 tabular-nums">
                          {timeAgo(c.lastMessageAt)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <span
                          className={`text-xs truncate ${
                            unread > 0
                              ? 'font-medium text-slate-700 dark:text-slate-200'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {c.lastSenderRole === 'admin' ? 'You: ' : ''}
                          {c.lastMessage || 'New thread'}
                        </span>
                        {unread > 0 && (
                          <span className="shrink-0 font-mono text-[11px] font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active thread */}
        <div className={`flex flex-col min-h-0 ${showingThreadMobile ? 'flex' : 'hidden lg:flex'}`}>
          {!activeTarget ? (
            <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
              <MessageSquare className="h-10 w-10 text-slate-300 dark:text-slate-600 mb-3" />
              <p className="text-base font-bold text-slate-900 dark:text-white">
                Select a conversation
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-sm">
                Choose a student thread from the left or start a new message to chat in real time.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-slate-200/70 dark:border-slate-700/70 bg-white/45 dark:bg-slate-900/35">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingTarget(null);
                      onSelectConversation(null);
                    }}
                    className="lg:hidden flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  {activeTarget.photoURL ? (
                    <img
                      src={activeTarget.photoURL}
                      alt={activeTarget.name}
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 shrink-0 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      {activeTarget.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {activeTarget.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {activeTarget.email}
                    </p>
                  </div>
                </div>

                {activeConv && onDeleteConversation && (
                  <button
                    type="button"
                    onClick={() => onDeleteConversation(activeConv)}
                    title="Delete conversation"
                    aria-label={`Delete conversation with ${activeTarget.name}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:border-red-300 hover:text-red-600 dark:hover:border-red-800 dark:hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              {renderMessageStream()}
              {renderComposer()}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
