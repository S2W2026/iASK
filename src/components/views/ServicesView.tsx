import { useState } from 'react';
import { BookOpen, Clock, Pencil, Plus, Trash2 } from 'lucide-react';
import { LevelType, ServiceItem, SessionType } from '../../types';
import { fmtPrice } from '../../lib/format';
import { Modal } from '../ui/Modal';

interface ServicePayload {
  label: string;
  title: string;
  desc: string;
  duration: string;
  price: number;
  level: LevelType;
  type: SessionType;
  active: boolean;
}

interface ServicesViewProps {
  services: ServiceItem[];
  onSave: (payload: ServicePayload, editingId?: string) => Promise<void>;
  onDelete: (item: ServiceItem) => void;
  onSeedDefaults: () => void;
  seeding: boolean;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function ServicesView({
  services,
  onSave,
  onDelete,
  onSeedDefaults,
  seeding,
  onToast,
}: ServicesViewProps) {
  const [level, setLevel] = useState<LevelType>('UCE');
  const [type, setType] = useState<SessionType>('practical');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ServicePayload>({
    label: 'Item 1',
    title: '',
    desc: '',
    duration: '1.5 hrs',
    price: 25000,
    level: 'UCE',
    type: 'practical',
    active: true,
  });

  const currentItems = services.filter((s) => s.level === level && s.type === type);

  const openModal = (item?: ServiceItem) => {
    if (item) {
      setEditing(item);
      setForm({
        label: item.label,
        title: item.title,
        desc: item.desc,
        duration: item.duration,
        price: item.price,
        level: item.level,
        type: item.type,
        active: item.active,
      });
    } else {
      setEditing(null);
      setForm({
        label: `Item ${currentItems.length + 1}`,
        title: '',
        desc: '',
        duration: '1.5 hrs',
        price: 25000,
        level,
        type,
        active: true,
      });
    }
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.label.trim() || !form.title.trim()) {
      onToast('Label and title are required', 'error');
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          ...form,
          label: form.label.trim().slice(0, 40),
          title: form.title.trim().slice(0, 160),
          desc: form.desc.trim().slice(0, 1500),
          duration: form.duration.trim().slice(0, 60) || '1 hr',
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
            Individual Services
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Manage single-session consultation topics for UCE and UACE.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {services.length === 0 && (
            <button
              type="button"
              onClick={onSeedDefaults}
              disabled={seeding}
              className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 px-4 py-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 cursor-pointer whitespace-nowrap"
            >
              {seeding ? 'Loading...' : 'Load Defaults (9)'}
            </button>
          )}
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Service
          </button>
        </div>
      </div>

      {/* Segmented filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-1">
          {(['UCE', 'UACE'] as LevelType[]).map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => setLevel(lv)}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                level === lv
                  ? 'bg-white dark:bg-[#151B2B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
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
              onClick={() => setType(tp)}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                type === tp
                  ? 'bg-white dark:bg-[#151B2B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tp}
            </button>
          ))}
        </div>
      </div>

      {currentItems.length === 0 ? (
        <div className="rounded-2xl glass-surface py-16 px-6 text-center">
          <BookOpen className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto mb-2.5" />
          <p className="text-base font-bold text-slate-900 dark:text-white">
            No {level} {type} items yet
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Add a consultation item or load the default UCE/UACE catalog.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {currentItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-col rounded-2xl glass-surface p-5"
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {item.label} · {item.level} <span className="capitalize">{item.type}</span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openModal(item)}
                    title="Edit service"
                    aria-label={`Edit ${item.title}`}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item)}
                    title="Delete service"
                    aria-label={`Delete ${item.title}`}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                {item.title}
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 line-clamp-3 flex-1">
                {item.desc}
              </p>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Clock className="h-3.5 w-3.5" />
                  {item.duration}
                </span>
                <span className="font-mono text-base font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                  UGX {fmtPrice(item.price)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Service' : 'Add Service'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Update' : 'Create'}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Label
            </label>
            <input
              type="text"
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              placeholder="e.g. Item 1"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Duration
            </label>
            <input
              type="text"
              value={form.duration}
              onChange={(e) => setForm({ ...form, duration: e.target.value })}
              placeholder="e.g. 1.5 hrs"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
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
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Title
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Consultation topic title"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              value={form.desc}
              onChange={(e) => setForm({ ...form, desc: e.target.value })}
              placeholder="Brief overview of what is covered..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div className="sm:col-span-2">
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
        </div>
      </Modal>
    </div>
  );
}
