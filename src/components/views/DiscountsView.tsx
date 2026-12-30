import { useMemo, useState } from 'react';
import { Copy, Pause, Pencil, Play, Plus, Shuffle, Tag, Trash2 } from 'lucide-react';
import { Discount, DiscountType } from '../../types';
import {
  fmtDate,
  fmtPrice,
  generateRandomCode,
  getDiscountStatus,
  isDiscountActive,
  isDiscountExpired,
} from '../../lib/format';
import { Modal } from '../ui/Modal';
import { StatusLabel } from '../ui/StatusLabel';

interface DiscountPayload {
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
}

interface DiscountsViewProps {
  discounts: Discount[];
  onSave: (payload: DiscountPayload, isEdit: boolean) => Promise<void>;
  onToggleActive: (discount: Discount) => void;
  onDelete: (discount: Discount) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

const EMPTY_FORM: DiscountPayload = {
  code: '',
  type: 'percent',
  value: 10,
  description: '',
  minAmount: 0,
  startsAt: '',
  expiresAt: '',
  maxUses: null,
  maxUsesPerUser: 1,
  active: true,
};

export function DiscountsView({
  discounts,
  onSave,
  onToggleActive,
  onDelete,
  onToast,
}: DiscountsViewProps) {
  const [filter, setFilter] = useState<'all' | 'active' | 'expired'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Discount | null>(null);
  const [form, setForm] = useState<DiscountPayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    if (filter === 'active') return discounts.filter((d) => isDiscountActive(d));
    if (filter === 'expired') return discounts.filter((d) => isDiscountExpired(d));
    return discounts;
  }, [discounts, filter]);

  const openModal = (d?: Discount) => {
    if (d) {
      setEditing(d);
      setForm({
        code: d.code,
        type: d.type,
        value: d.value,
        description: d.description || '',
        minAmount: d.minAmount || 0,
        startsAt: d.startsAt ? d.startsAt.split('T')[0] : '',
        expiresAt: d.expiresAt ? d.expiresAt.split('T')[0] : '',
        maxUses: d.maxUses ?? null,
        maxUsesPerUser: d.maxUsesPerUser ?? 1,
        active: d.active,
      });
    } else {
      setEditing(null);
      setForm({ ...EMPTY_FORM });
    }
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    const cleanCode = form.code.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 2) {
      onToast('Code must be at least 2 alphanumeric characters', 'error');
      return;
    }
    if (form.value <= 0) {
      onToast('Discount value must be greater than 0', 'error');
      return;
    }
    if (form.type === 'percent' && form.value > 100) {
      onToast('Percentage discount cannot exceed 100%', 'error');
      return;
    }
    if (!editing && discounts.some((d) => d.code === cleanCode)) {
      onToast('That promo code already exists', 'error');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          ...form,
          code: cleanCode,
          description: form.description.trim().slice(0, 400),
          minAmount: Math.max(0, Number(form.minAmount) || 0),
          startsAt: form.startsAt ? new Date(`${form.startsAt}T00:00:00`).toISOString() : null,
          expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null,
          maxUses: form.maxUses && form.maxUses > 0 ? form.maxUses : null,
          maxUsesPerUser: Math.max(0, Number(form.maxUsesPerUser) || 0),
        },
        Boolean(editing),
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      onToast(`Copied ${code}`, 'success');
    } catch {
      onToast('Clipboard copy failed', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Discounts & Promo Codes
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Create percentage or fixed UGX promo codes verified at student checkout.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Create Discount
        </button>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        {(['all', 'active', 'expired'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-4 py-2 text-sm font-semibold border-b-2 capitalize transition-colors cursor-pointer ${
              filter === tab
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {tab}
            {tab === 'all' && <span className="ml-1.5 font-mono text-xs">({discounts.length})</span>}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl glass-surface py-16 px-6 text-center">
          <Tag className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto mb-2.5" />
          <p className="text-base font-bold text-slate-900 dark:text-white">No promo codes yet</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Offer seasonal or school discounts with tracked redemptions.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((d) => (
            <div
              key={d.id}
              className={`rounded-2xl glass-surface p-5 flex flex-col ${
                !d.active ? 'opacity-70' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <code className="rounded bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-mono text-sm font-bold tracking-wider text-indigo-600 dark:text-indigo-400">
                  {d.code}
                </code>
                <StatusLabel status={getDiscountStatus(d)} />
              </div>

              <div className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {d.type === 'percent' ? `${d.value}% OFF` : `UGX ${fmtPrice(d.value)} OFF`}
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 flex-1">
                {d.description || 'Consultation discount code'}
              </p>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Uses</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {d.usedCount || 0} / {d.maxUses || 'Unlimited'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Min. Amount</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    UGX {fmtPrice(d.minAmount)}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-slate-500 dark:text-slate-400">Expires</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    {d.expiresAt ? fmtDate(d.expiresAt) : 'Never'}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openModal(d)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => copyCode(d.code)}
                  title="Copy code"
                  aria-label={`Copy ${d.code}`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleActive(d)}
                  title={d.active ? 'Deactivate' : 'Activate'}
                  aria-label={`${d.active ? 'Deactivate' : 'Activate'} ${d.code}`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {d.active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(d)}
                  title="Delete"
                  aria-label={`Delete ${d.code}`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Discount' : 'Create Discount'}
        size="lg"
        footer={
          <>
            {!editing && (
              <button
                type="button"
                onClick={() => setForm({ ...form, code: generateRandomCode() })}
                className="mr-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Generate Code
              </button>
            )}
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
              Promo Code
            </label>
            <input
              type="text"
              value={form.code}
              disabled={Boolean(editing)}
              onChange={(e) =>
                setForm({
                  ...form,
                  code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                })
              }
              placeholder="e.g. SAVE20"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono font-bold tracking-wider text-slate-900 dark:text-white disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Discount Type
            </label>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as DiscountType })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="percent">Percentage (%)</option>
              <option value="fixed">Fixed Amount (UGX)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Value
            </label>
            <input
              type="number"
              min={1}
              value={form.value}
              onChange={(e) => setForm({ ...form, value: Number(e.target.value) || 0 })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Minimum Order (UGX)
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              value={form.minAmount}
              onChange={(e) => setForm({ ...form, minAmount: Number(e.target.value) || 0 })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Start Date
            </label>
            <input
              type="date"
              value={form.startsAt || ''}
              onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Expiry Date
            </label>
            <input
              type="date"
              value={form.expiresAt || ''}
              onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Max Total Uses (blank = unlimited)
            </label>
            <input
              type="number"
              min={0}
              value={form.maxUses ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  maxUses: e.target.value === '' ? null : Math.max(0, Number(e.target.value)),
                })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Max Uses per Student
            </label>
            <input
              type="number"
              min={0}
              value={form.maxUsesPerUser}
              onChange={(e) => setForm({ ...form, maxUsesPerUser: Number(e.target.value) || 0 })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Description
            </label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="e.g. Back to school ICT consultation discount"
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
              Active immediately
            </label>
          </div>
        </div>
      </Modal>
    </div>
  );
}
