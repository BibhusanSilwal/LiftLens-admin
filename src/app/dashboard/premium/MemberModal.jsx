'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { ErrorNote, FormField, inputClass, Modal, SubmitButton } from '../../../components/Modal';
import { Button } from '../../../components/ui/Button';
import { SkeletonLines } from '../../../components/Skeleton';
import { useT } from '../../../components/I18nProvider';
import { apiFetch } from '../../lib/api';
import { formatDate, formatMoney, useIdempotencyKey } from '../../lib/gym-api';
import { errorMessage, useApiData } from '../../lib/use-gym-data';
import { StatusBadge } from './StatusBadge';

const SOURCES = { trial: 'Free trial', purchase: 'Bought', manual: 'Given by LiftLens' };

function GiveForm({ member, onDone }) {
  const t = useT();
  const key = useIdempotencyKey();
  const [months, setMonths] = useState('1');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await apiFetch(`/api/platform/premium/members/${member.id}/grants`, {
        method: 'POST',
        body: JSON.stringify({ months: Number(months), reason }),
        headers: { 'Idempotency-Key': key.get() },
      });
      key.settle();
      setReason('');
      toast.success(t('Premium given to {name}', { name: member.name }));
      onDone(data);
    } catch (e) {
      key.settle(e);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-white/10 p-4">
      <h3 className="font-medium">{t('Give Premium')}</h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-[7rem_1fr]">
        <FormField label={t('Months')}>
          <input type="number" min={1} max={24} required value={months} onChange={(e) => setMonths(e.target.value)} className={inputClass} />
        </FormField>
        <FormField label={t('Reason')}>
          <input required maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} />
        </FormField>
      </div>
      <p className="mt-2 text-xs text-gray-500">{t('Added after any time they already have. They get a notification.')}</p>
      <ErrorNote message={error} />
      <div className="mt-4 flex justify-end"><SubmitButton busy={busy} disabled={busy || !reason.trim()}>{t('Give Premium')}</SubmitButton></div>
    </form>
  );
}

/** Says what will happen and asks for a reason: this is the confirmation step. */
function RemoveForm({ grant, onCancel, onDone }) {
  const t = useT();
  const [reason, setReason] = useState('');
  const [refunded, setRefunded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await apiFetch(`/api/platform/premium/grants/${grant.id}/revoke`, {
        method: 'POST', body: JSON.stringify({ reason, refunded }),
      });
      toast.success(t('Premium time removed'));
      onDone(data);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-3 rounded-lg bg-white/5 p-3">
      <p className="text-sm text-gray-300">{t('This ends it now. Any time after it moves forward, so no other days are lost.')}</p>
      <FormField label={t('Reason')} className="mt-3">
        <input autoFocus required maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} />
      </FormField>
      {grant.source === 'purchase' && (
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={refunded} onChange={(e) => setRefunded(e.target.checked)} className="h-4 w-4 accent-orange-500" />
          {t('I have already sent the money back')}
        </label>
      )}
      <ErrorNote message={error} />
      <div className="mt-3 flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={onCancel}>{t('Cancel')}</Button>
        <Button type="submit" disabled={busy || !reason.trim()} className="bg-red-600 text-white hover:bg-red-500">{busy ? t('Saving…') : t('Remove time')}</Button>
      </div>
    </form>
  );
}

function Grant({ grant, onDone }) {
  const t = useT();
  const [removing, setRemoving] = useState(false);
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 text-sm">
          <p className={`font-medium ${grant.revoked_at ? 'text-gray-500 line-through' : ''}`}>{t(SOURCES[grant.source])}</p>
          <p className="tabular-nums text-gray-400">{t('{from} to {to}', { from: formatDate(grant.starts_at), to: formatDate(grant.ends_at) })}</p>
          {grant.source === 'manual' && <p className="break-words text-xs text-gray-500">{grant.given_by ? `${grant.given_by}: ${grant.reason}` : grant.reason}</p>}
          {grant.revoked_at && (
            <p className="break-words text-xs text-red-300">
              {t('Removed {date}', { date: formatDate(grant.revoked_at) })}{grant.revoked_by ? `, ${grant.revoked_by}` : ''}: {grant.revoke_reason}
            </p>
          )}
        </div>
        {grant.can_remove && !removing && <Button size="sm" variant="outline" onClick={() => setRemoving(true)}>{t('Remove')}</Button>}
      </div>
      {removing && <RemoveForm grant={grant} onCancel={() => setRemoving(false)} onDone={(data) => { setRemoving(false); onDone(data); }} />}
    </li>
  );
}

export function MemberModal({ member, onClose, onChanged }) {
  const t = useT();
  const { data, error, mutate } = useApiData(`/api/platform/premium/members/${member.id}`, { live: true });
  const changed = (next) => { mutate(next, { revalidate: false }); onChanged(); };

  return (
    <Modal title={member.name} description={member.email} onClose={onClose} size="max-w-xl">
      {error && !data ? (
        <ErrorNote message={errorMessage(error)} />
      ) : !data ? (
        <SkeletonLines lines={8} />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <StatusBadge status={data.status} />
            {data.until && <span className="tabular-nums text-gray-300">{t('Until {date}', { date: formatDate(data.until) })}</span>}
          </div>
          {data.exempt && <p className="text-sm text-gray-400">{t('Gym owners, gym staff and admins can use the app without Premium.')}</p>}
          <GiveForm member={member} onDone={changed} />
          <section>
            <h3 className="font-medium">{t('History')}</h3>
            {data.grants.length
              ? <ul className="mt-1 divide-y divide-white/10">{data.grants.map((grant) => <Grant key={grant.id} grant={grant} onDone={changed} />)}</ul>
              : <p className="mt-1 text-sm text-gray-500">{t('No trial or Premium yet.')}</p>}
          </section>
          {data.purchases.length > 0 && (
            <section>
              <h3 className="font-medium">{t('Purchases')}</h3>
              <ul className="mt-1 divide-y divide-white/10 text-sm">
                {data.purchases.map((purchase) => (
                  <li key={purchase.id} className="flex items-center justify-between gap-4 py-3">
                    <span className="text-gray-400">{formatDate(purchase.paid_at || purchase.created_at)}</span>
                    <span className="ml-auto tabular-nums">{formatMoney(purchase.amount)}</span>
                    <StatusBadge status={purchase.status} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </Modal>
  );
}
