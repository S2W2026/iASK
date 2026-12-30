import { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  MessageCircle,
  MessageSquare,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { StudentSummary } from '../../types';
import { fmtDate, fmtPrice, sanitizeWhatsapp } from '../../lib/format';
import { downloadCSV } from '../../lib/storage';
import { Modal } from '../ui/Modal';
import { StatusLabel } from '../ui/StatusLabel';

interface StudentsViewProps {
  students: StudentSummary[];
  onDeleteStudent: (student: StudentSummary) => void;
  onMessageStudent: (student: StudentSummary) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function StudentsView({
  students,
  onDeleteStudent,
  onMessageStudent,
  onToast,
}: StudentsViewProps) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<StudentSummary | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.school.toLowerCase().includes(q),
    );
  }, [students, search]);

  const handleExport = () => {
    const header = [
      'Name',
      'Email',
      'Phone',
      'School',
      'Account',
      'Bookings',
      'Total Spent (UGX)',
      'Downloads',
    ];
    const rows = filtered.map((s) => [
      s.name,
      s.email,
      s.phone,
      s.school,
      s.hasAccount ? 'Registered' : 'Booking record',
      s.bookingCount,
      s.totalSpent,
      s.downloadsCount,
    ]);
    downloadCSV('iask-students.csv', [header, ...rows]);
    onToast('Students CSV exported', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Students Directory
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Manage registered students, view history, message directly, or remove student records.
          </p>
        </div>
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

      <div className="rounded-2xl glass-surface p-4">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or school..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl glass-surface py-16 px-6 text-center">
          <Users className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto mb-2.5" />
          <p className="text-base font-bold text-slate-900 dark:text-white">No students yet</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Student profiles appear automatically when students sign in or submit bookings.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl glass-surface">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">School</th>
                <th className="px-4 py-3 text-right">Bookings</th>
                <th className="px-4 py-3 text-right">Total Spent</th>
                <th className="px-4 py-3 text-right">Downloads</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {filtered.map((s) => {
                const waNumber = sanitizeWhatsapp(s.phone || '');
                const canMessage = Boolean(s.uid && s.hasAccount && !s.isCurrentAdmin);
                const canDelete = !s.isCurrentAdmin;
                return (
                  <tr
                    key={s.email}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {s.name}
                        {s.isCurrentAdmin ? (
                          <span className="ml-2 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                            (You · Admin)
                          </span>
                        ) : null}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{s.email}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {s.phone || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {s.school || '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                      {s.bookingCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums whitespace-nowrap">
                      UGX {fmtPrice(s.totalSpent)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {s.downloadsCount}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelected(s)}
                          title="View student profile"
                          aria-label={`View ${s.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {canMessage && (
                          <button
                            type="button"
                            onClick={() => onMessageStudent(s)}
                            title="Send in-app message"
                            aria-label={`Message ${s.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 cursor-pointer"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {waNumber && (
                          <a
                            href={`https://wa.me/${waNumber}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Message on WhatsApp"
                            aria-label={`Message ${s.name} on WhatsApp`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteStudent(s)}
                            title="Remove student"
                            aria-label={`Remove ${s.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:hover:border-red-800 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Student Profile"
        size="lg"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <div>
              {selected && !selected.isCurrentAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selected;
                    setSelected(null);
                    onDeleteStudent(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/60 px-3.5 py-2 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  Remove Student
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {selected && selected.uid && selected.hasAccount && !selected.isCurrentAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selected;
                    setSelected(null);
                    onMessageStudent(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  <MessageSquare className="h-4 w-4" />
                  Message
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        }
      >
        {selected && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              {selected.photoURL ? (
                <img
                  src={selected.photoURL}
                  alt={selected.name}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 shrink-0 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xl font-bold text-white">
                  {selected.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                  {selected.name}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                  {selected.email}
                </p>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                  {selected.phone || 'No phone saved'}
                  {selected.school ? ` · ${selected.school}` : ''}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5">
                <div className="text-xs text-slate-500 dark:text-slate-400">Bookings</div>
                <div className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {selected.bookingCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5">
                <div className="text-xs text-slate-500 dark:text-slate-400">Spent</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-indigo-600 dark:text-indigo-400 truncate">
                  UGX {fmtPrice(selected.totalSpent)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5">
                <div className="text-xs text-slate-500 dark:text-slate-400">Downloads</div>
                <div className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {selected.downloadsCount}
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                Booking History
              </h4>
              {selected.bookings.length === 0 ? (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  This student has created an account but has not submitted any bookings yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
                  {selected.bookings.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          #{b.bookingRef} · {b.level} <span className="capitalize">{b.type}</span>
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {fmtDate(b.date)} · {b.time}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-xs font-semibold tabular-nums">
                          UGX {fmtPrice(b.total)}
                        </span>
                        <StatusLabel status={b.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
