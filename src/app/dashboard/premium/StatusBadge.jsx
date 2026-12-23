'use client';

import { useT } from '../../../components/I18nProvider';

const STYLES = {
  premium: ['Premium', 'bg-green-500/15 text-green-300'],
  trial: ['Free trial', 'bg-amber-500/15 text-amber-300'],
  ended: ['Ended', 'bg-white/10 text-gray-300'],
  none: ['Never had it', 'bg-white/10 text-gray-300'],
  succeeded: ['Paid', 'bg-green-500/15 text-green-300'],
  pending: ['Pending', 'bg-amber-500/15 text-amber-300'],
  failed: ['Failed', 'bg-red-500/15 text-red-300'],
  refunded: ['Refunded', 'bg-white/10 text-gray-300'],
};

/** A member's Premium state, or the state of one purchase. */
export function StatusBadge({ status }) {
  const t = useT();
  const [label, style] = STYLES[status] || [status, 'bg-white/10 text-gray-300'];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs ${style}`}>{t(label)}</span>;
}
