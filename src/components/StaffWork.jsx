'use client';

import { useT } from './I18nProvider';

export const LEAVE_TYPES = [['annual', 'Annual leave'], ['sick', 'Sick leave'], ['unpaid', 'Unpaid leave'], ['other', 'Other']];
export const LEAVE_LABEL = Object.fromEntries(LEAVE_TYPES);

const LEAVE_STATUS = {
  pending: ['Waiting', 'bg-yellow-500/15 text-yellow-300'],
  approved: ['Approved', 'bg-green-500/15 text-green-300'],
  rejected: ['Not approved', 'bg-red-500/15 text-red-300'],
  cancelled: ['Cancelled', 'bg-white/10 text-gray-400'],
};

export function LeaveStatus({ status }) {
  const t = useT();
  const [label, style] = LEAVE_STATUS[status] ?? [status, 'bg-white/10 text-gray-400'];
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${style}`}>{t(label)}</span>;
}

export const timeFmt = (value) => (value ? new Date(value).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '—');
export const dayFmt = (value) => new Date(value).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
export const hoursFmt = (minutes) => (minutes == null ? '—' : `${Math.floor(minutes / 60)}h ${minutes % 60}m`);

/** "2026-12" -> "December 2026" */
export const monthFmt = (month) => new Date(`${month}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

/** How a shift ended: still working, forgotten, or the time. */
export function ShiftEnd({ shift }) {
  const t = useT();
  if (shift.is_open) return <span className="text-green-300">{t('Working now')}</span>;
  if (shift.needs_review) return <span className="text-yellow-300">{t('Forgot to clock out')}</span>;
  return timeFmt(shift.clock_out_at);
}
