import { useMemo, useState } from 'react';
import { BookOpen, GraduationCap, Pause, Pencil, Play, Plus, Search, Trash2, X } from 'lucide-react';
import { Course, CourseModule, LevelType, SessionType } from '../../types';
import { fmtPrice } from '../../lib/format';
import { Modal } from '../ui/Modal';
import { StatusLabel } from '../ui/StatusLabel';

interface CoursePayload {
  title: string;
  description: string;
  level: LevelType;
  type: SessionType;
  price: number;
  totalDuration: string;
  active: boolean;
  modules: CourseModule[];
}

interface CoursesViewProps {
  courses: Course[];
  onSave: (payload: CoursePayload, editingId?: string) => Promise<void>;
  onToggleActive: (course: Course) => void;
  onDelete: (course: Course) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

const EMPTY_FORM: CoursePayload = {
  title: '',
  description: '',
  level: 'UCE',
  type: 'practical',
  price: 50000,
  totalDuration: '10 hours',
  active: true,
  modules: [],
};

export function CoursesView({
  courses,
  onSave,
  onToggleActive,
  onDelete,
  onToast,
}: CoursesViewProps) {
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [form, setForm] = useState<CoursePayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (q && !c.title.toLowerCase().includes(q) && !c.description.toLowerCase().includes(q)) {
        return false;
      }
      if (levelFilter && c.level !== levelFilter) return false;
      if (typeFilter && c.type !== typeFilter) return false;
      return true;
    });
  }, [courses, search, levelFilter, typeFilter]);

  const openModal = (course?: Course) => {
    if (course) {
      setEditing(course);
      setForm({
        title: course.title,
        description: course.description,
        level: course.level,
        type: course.type,
        price: course.price,
        totalDuration: course.totalDuration || '',
        active: course.active,
        modules: (course.modules || []).map((m) => ({ ...m })),
      });
    } else {
      setEditing(null);
      setForm({ ...EMPTY_FORM, modules: [] });
    }
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.title.trim() || !form.description.trim()) {
      onToast('Title and description are required', 'error');
      return;
    }
    if (form.price < 0) {
      onToast('Price cannot be negative', 'error');
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          ...form,
          title: form.title.trim().slice(0, 160),
          description: form.description.trim().slice(0, 2000),
          totalDuration: form.totalDuration.trim().slice(0, 60),
          modules: form.modules
            .slice(0, 30)
            .map((m) => ({
              title: m.title.trim().slice(0, 160) || 'Untitled module',
              description: m.description.trim().slice(0, 600),
            })),
        },
        editing?.id,
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Courses Management
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Create and organize structured UCE and UACE ICT consultation courses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Create Course
        </button>
      </div>

      <div className="rounded-2xl glass-surface p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          aria-label="Filter courses by level"
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <option value="">All Levels</option>
          <option value="UCE">UCE</option>
          <option value="UACE">UACE</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter courses by type"
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <option value="">All Types</option>
          <option value="practical">Practical</option>
          <option value="theory">Theory</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl glass-surface py-16 px-6 text-center">
          <GraduationCap className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto mb-2.5" />
          <p className="text-base font-bold text-slate-900 dark:text-white">No courses yet</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Publish your first multi-module course for students.
          </p>
          <button
            type="button"
            onClick={() => openModal()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Create Course
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="flex flex-col rounded-2xl glass-surface overflow-hidden"
            >
              <div
                className={`h-24 flex items-center justify-between px-5 text-white ${
                  c.level === 'UACE'
                    ? 'bg-slate-800 dark:bg-slate-900'
                    : 'bg-indigo-600 dark:bg-indigo-700'
                }`}
              >
                <div className="text-xs font-semibold text-white/90">
                  {c.level} · <span className="capitalize">{c.type}</span>
                </div>
                <BookOpen className="h-7 w-7 text-white/80" />
              </div>

              <div className="flex-1 flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                    {c.title}
                  </h3>
                  <StatusLabel status={c.active ? 'active' : 'inactive'} />
                </div>

                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 line-clamp-2 flex-1">
                  {c.description}
                </p>

                <div className="mt-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {c.modules?.length || 0} modules
                  {c.totalDuration ? ` · ${c.totalDuration}` : ''}
                  {` · ${c.enrolledCount || 0} enrolled`}
                </div>

                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="font-mono text-base font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                    UGX {fmtPrice(c.price)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openModal(c)}
                      title="Edit course"
                      aria-label={`Edit ${c.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleActive(c)}
                      title={c.active ? 'Pause course' : 'Activate course'}
                      aria-label={`${c.active ? 'Pause' : 'Activate'} ${c.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {c.active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(c)}
                      title="Delete course"
                      aria-label={`Delete ${c.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Course' : 'Create Course'}
        size="xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Update Course' : 'Create Course'}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Title
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. UACE Practical Networking Intensive"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Description
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Outline what students will learn..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Level
              </label>
              <select
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value as LevelType })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="UCE">UCE</option>
                <option value="UACE">UACE</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Type
              </label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as SessionType })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="practical">Practical</option>
                <option value="theory">Theory</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Price (UGX)
              </label>
              <input
                type="number"
                min={0}
                step={1000}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) || 0 })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Duration
              </label>
              <input
                type="text"
                value={form.totalDuration}
                onChange={(e) => setForm({ ...form, totalDuration: e.target.value })}
                placeholder="e.g. 10 hours"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                Active and visible to students
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Modules ({form.modules.length}/30)
              </h4>
              <button
                type="button"
                disabled={form.modules.length >= 30}
                onClick={() =>
                  setForm({ ...form, modules: [...form.modules, { title: '', description: '' }] })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Module
              </button>
            </div>

            <div className="space-y-3">
              {form.modules.map((mod, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5"
                >
                  <div className="flex items-center gap-2.5 mb-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-indigo-600 text-[11px] font-bold text-white tabular-nums">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={mod.title}
                      onChange={(e) => {
                        const next = form.modules.slice();
                        next[idx] = { ...next[idx], title: e.target.value };
                        setForm({ ...form, modules: next });
                      }}
                      placeholder="Module title"
                      className="flex-1 rounded border border-transparent focus:border-indigo-500 bg-transparent focus:bg-white dark:focus:bg-slate-950 px-2 py-1 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          modules: form.modules.filter((_, i) => i !== idx),
                        })
                      }
                      aria-label={`Remove module ${idx + 1}`}
                      className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={mod.description}
                    onChange={(e) => {
                      const next = form.modules.slice();
                      next[idx] = { ...next[idx], description: e.target.value };
                      setForm({ ...form, modules: next });
                    }}
                    placeholder="Module description..."
                    className="w-full rounded border border-transparent focus:border-indigo-500 bg-transparent focus:bg-white dark:focus:bg-slate-950 px-2 py-1 text-xs text-slate-600 dark:text-slate-300 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
