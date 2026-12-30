import { Timestamp } from 'firebase/firestore';
import { Discount, ResourceAccess } from '../types';

export function tsToIso(value: unknown): string {
  if (!value) return '';
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value) {
    const secs = Number((value as { seconds: number }).seconds);
    if (!Number.isNaN(secs)) {
      return new Date(secs * 1000).toISOString();
    }
  }
  if (typeof value === 'string') return value;
  return '';
}

export function fmtPrice(amount: number | undefined | null): string {
  return (amount || 0).toLocaleString('en-UG');
}

export function fmtSize(bytes: number | undefined | null): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i++;
  }
  return `${val.toFixed(i > 0 ? 1 : 0)} ${units[i]}`;
}

export function fmtDate(d: string | undefined | null): string {
  if (!d) return '—';
  try {
    const date = d.length === 10 ? new Date(`${d}T00:00:00`) : new Date(d);
    if (Number.isNaN(date.getTime())) return d;
    return date.toLocaleDateString('en-UG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return d;
  }
}

export function fmtDateTime(d: string | undefined | null): string {
  if (!d) return '—';
  try {
    const date = new Date(d);
    if (Number.isNaN(date.getTime())) return d;
    return date.toLocaleString('en-UG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d;
  }
}

export function timeAgo(dateStr: string | undefined | null): string {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  if (Number.isNaN(diff)) return '';
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return fmtDate(dateStr);
}

export function accessLabel(access: ResourceAccess): string {
  const labels: Record<ResourceAccess, string> = {
    public: 'Public',
    students: 'Students',
    paid: 'Paid',
    course: 'Course',
  };
  return labels[access] || access;
}

export function isDiscountExpired(d: Discount): boolean {
  return Boolean(d.expiresAt && new Date(d.expiresAt).getTime() < Date.now());
}

export function isDiscountActive(d: Discount): boolean {
  if (!d.active) return false;
  const now = Date.now();
  if (d.startsAt && new Date(d.startsAt).getTime() > now) return false;
  if (d.expiresAt && new Date(d.expiresAt).getTime() < now) return false;
  if (d.maxUses && d.maxUses > 0 && (d.usedCount || 0) >= d.maxUses) return false;
  return true;
}

export function getDiscountStatus(d: Discount): string {
  if (!d.active) return 'Inactive';
  if (isDiscountExpired(d)) return 'Expired';
  if (d.maxUses && d.maxUses > 0 && (d.usedCount || 0) >= d.maxUses) return 'Max Uses';
  if (d.startsAt && new Date(d.startsAt).getTime() > Date.now()) return 'Scheduled';
  return 'Active';
}

export function sanitizeWhatsapp(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function generateRandomCode(): string {
  const prefixes = ['SAVE', 'GET', 'ICT', 'IASK', 'STUDY', 'PASS', 'EXAM'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const num = Math.floor(Math.random() * 900 + 100);
  const c1 = String.fromCharCode(65 + Math.floor(Math.random() * 26));
  const c2 = String.fromCharCode(65 + Math.floor(Math.random() * 26));
  return `${prefix}${num}${c1}${c2}`;
}

export function generateBookingRef(): string {
  const now = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
  return `IA-${now}${rand}`;
}

export function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const result: Partial<T> = {};
  for (const key of Object.keys(obj) as Array<keyof T>) {
    if (obj[key] !== undefined) {
      result[key] = obj[key];
    }
  }
  return result;
}

export function normalizeEmailKey(email: string): string {
  return email.trim().toLowerCase().replace(/@/g, '_at_').replace(/\./g, '_dot_');
}

export function slotDocId(date: string, time: string): string {
  return `${date}_${time.replace(/:/g, '')}`;
}

export function buildBookingWhatsAppUrl(
  phone: string,
  kind: 'approved' | 'rejected' | 'followup',
  details: {
    userName: string;
    bookingRef: string;
    date: string;
    time: string;
    total: number;
    reason?: string;
  },
): string {
  const num = sanitizeWhatsapp(phone);
  let text = '';
  if (kind === 'approved') {
    text = `Hello ${details.userName}, your iAsk consultation booking #${details.bookingRef} has been confirmed! Session: ${fmtDate(details.date)} at ${details.time}. Amount verified: UGX ${fmtPrice(details.total)}. Paid study guides are now unlocked in your portal.`;
  } else if (kind === 'rejected') {
    const reasonLine = details.reason ? ` Reason: ${details.reason}.` : '';
    text = `Hello ${details.userName}, we could not verify payment for your iAsk booking #${details.bookingRef} (${fmtDate(details.date)} at ${details.time}).${reasonLine} Please reply with the correct Mobile Money transaction ID.`;
  } else {
    text = `Hello ${details.userName}, regarding your iAsk booking #${details.bookingRef} (${fmtDate(details.date)} at ${details.time}).`;
  }
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}
