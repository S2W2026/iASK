import { useEffect, useState } from 'react';
import { Database, Download, Plus, Save, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import { AdminInvite, PlatformSettings } from '../../types';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../firebase';
import { fmtDate } from '../../lib/format';

interface SettingsViewProps {
  settings: PlatformSettings;
  adminName: string;
  adminEmail: string;
  adminInvites: AdminInvite[];
  onSaveSettings: (next: PlatformSettings) => Promise<void>;
  onAddAdmin: (email: string, name: string) => Promise<void>;
  onRemoveAdmin: (invite: AdminInvite) => void;
  onExportBackup: () => void;
  onLoadSampleDb: () => void;
  onClearSampleDb: () => void;
  hasSampleData: boolean;
  seeding: boolean;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function SettingsView({
  settings,
  adminName,
  adminEmail,
  adminInvites,
  onSaveSettings,
  onAddAdmin,
  onRemoveAdmin,
  onExportBackup,
  onLoadSampleDb,
  onClearSampleDb,
  hasSampleData,
  seeding,
  onToast,
}: SettingsViewProps) {
  const [form, setForm] = useState<PlatformSettings>(settings);
  const [saving, setSaving] = useState(false);

  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);

  useEffect(() => {
    setForm({
      ...settings,
      paymentNumbers: settings.paymentNumbers.map((p) => ({ ...p })),
    });
  }, [settings]);

  const handleSave = async () => {
    const cleanNums = form.paymentNumbers
      .map((p) => ({ value: p.value.trim(), network: p.network.trim() }))
      .filter((p) => p.value.length > 0);
    if (cleanNums.length === 0) {
      onToast('At least one payment number is required', 'error');
      return;
    }
    if (!form.businessName.trim() || !form.email.trim()) {
      onToast('Business name and email are required', 'error');
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings({
        paymentNumbers: cleanNums.slice(0, 10),
        whatsapp: form.whatsapp.trim().slice(0, 40),
        email: form.email.trim().slice(0, 200),
        businessName: form.businessName.trim().slice(0, 120),
        defaultDuration: Math.min(480, Math.max(15, Number(form.defaultDuration) || 90)),
        autoConfirm: Boolean(form.autoConfirm),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleInviteAdmin = async () => {
    const cleanEmail = newAdminEmail.trim().toLowerCase();
    const cleanName = newAdminName.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      onToast('Enter a valid Google email address', 'error');
      return;
    }
    if (!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(cleanEmail)) {
      onToast('Email must only contain standard letters, numbers, dots, underscores, or hyphens', 'error');
      return;
    }
    if (cleanEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      onToast('That email is already the primary administrator', 'info');
      return;
    }
    if (!cleanName) {
      onToast('Enter the administrator name', 'error');
      return;
    }

    setAddingAdmin(true);
    try {
      await onAddAdmin(cleanEmail, cleanName.slice(0, 120));
      setNewAdminEmail('');
      setNewAdminName('');
    } finally {
      setAddingAdmin(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Settings
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Configure Mobile Money numbers, contact details, booking defaults, and admin team.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-5">
          <div className="rounded-2xl glass-surface p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
              Payment Numbers
            </h3>
            <div className="space-y-2.5">
              {form.paymentNumbers.map((num, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={num.value}
                    onChange={(e) => {
                      const next = form.paymentNumbers.slice();
                      next[idx] = { ...next[idx], value: e.target.value };
                      setForm({ ...form, paymentNumbers: next });
                    }}
                    placeholder="07XXXXXXXX"
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={num.network}
                    onChange={(e) => {
                      const next = form.paymentNumbers.slice();
                      next[idx] = { ...next[idx], network: e.target.value };
                      setForm({ ...form, paymentNumbers: next });
                    }}
                    placeholder="Network (e.g. MTN MoMo)"
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (form.paymentNumbers.length <= 1) {
                        onToast('Keep at least one payment number', 'error');
                        return;
                      }
                      setForm({
                        ...form,
                        paymentNumbers: form.paymentNumbers.filter((_, i) => i !== idx),
                      });
                    }}
                    aria-label="Remove payment number"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              disabled={form.paymentNumbers.length >= 10}
              onClick={() =>
                setForm({
                  ...form,
                  paymentNumbers: [...form.paymentNumbers, { value: '', network: '' }],
                })
              }
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Number
            </button>
          </div>

          <div className="rounded-2xl glass-surface p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Contact Information
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Business Name
              </label>
              <input
                type="text"
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                WhatsApp Number
              </label>
              <input
                type="text"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Support Email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="rounded-2xl glass-surface p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Booking Defaults
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Default Session Duration (minutes)
              </label>
              <input
                type="number"
                min={15}
                max={480}
                step={15}
                value={form.defaultDuration}
                onChange={(e) =>
                  setForm({ ...form, defaultDuration: Number(e.target.value) || 90 })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Payment Verification Mode
              </label>
              <select
                value={form.autoConfirm ? 'auto' : 'manual'}
                onChange={(e) => setForm({ ...form, autoConfirm: e.target.value === 'auto' })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="manual">Manual verification by admin</option>
                <option value="auto">Flag as priority review</option>
              </select>
            </div>
          </div>

          {/* Admin Team Management */}
          <div className="rounded-2xl glass-surface p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Admin Team
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Grant or revoke admin console access by Google email address. Invited accounts receive
              access the next time they sign in at <span className="font-mono">/admin</span>.
            </p>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm bg-slate-50/70 dark:bg-slate-900/40">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-white truncate">
                    Primary Administrator
                  </div>
                  <div className="font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                    {BOOTSTRAPPED_ADMIN_EMAIL}
                  </div>
                </div>
                <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 shrink-0">
                  Protected
                </span>
              </div>

              {adminInvites.map((invite) => (
                <div
                  key={invite.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">
                      {invite.name}
                    </div>
                    <div className="font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                      {invite.email}
                      {invite.createdAt ? ` · Added ${fmtDate(invite.createdAt)}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveAdmin(invite)}
                    title={`Remove ${invite.email}`}
                    aria-label={`Remove admin ${invite.email}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <input
                type="text"
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder="Full name"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
              <input
                type="email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="colleague@gmail.com"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={handleInviteAdmin}
              disabled={addingAdmin}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {addingAdmin ? 'Adding...' : 'Add Admin'}
            </button>
          </div>

          <div className="rounded-2xl glass-surface p-5">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Current Session
              </h3>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 text-sm space-y-1.5">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Name: </span>
                <span className="font-semibold text-slate-900 dark:text-white">{adminName}</span>
              </div>
              <div className="break-all">
                <span className="text-slate-500 dark:text-slate-400">Google Email: </span>
                <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                  {adminEmail}
                </span>
              </div>
              <p className="pt-2 text-xs text-slate-500 dark:text-slate-400">
                Authentication is managed through Google Sign-In and enforced by Firebase Security
                Rules.
              </p>
            </div>
          </div>

          <div className="rounded-2xl glass-surface p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Database &amp; Sample Data
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Populate Firestore with realistic UCE &amp; UACE services, 4 multi-module courses, 4
              promo codes, 5 readable PDF study guides, 10 student bookings across Ugandan schools,
              and upcoming reserved time slots. All public pages, admin charts, Student Portal, and
              Rosalia sync live automatically. Existing settings and custom records are never
              overwritten.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onLoadSampleDb}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Database className="h-3.5 w-3.5" />
                {seeding ? 'Syncing Firestore...' : 'Load Realistic Dataset'}
              </button>
              {hasSampleData && (
                <button
                  type="button"
                  onClick={onClearSampleDb}
                  disabled={seeding}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear Sample Data
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
