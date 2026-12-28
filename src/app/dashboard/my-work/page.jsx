'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { LogIn, LogOut, Plus } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { DateTimeInput, ErrorNote, FormField, inputClass, Modal, SubmitButton } from '../../../components/Modal';
import { SkeletonPage } from '../../../components/Skeleton';
import { useConfirm } from '../../../components/ConfirmProvider';
import { useT } from '../../../components/I18nProvider';
import { dayFmt, hoursFmt, LEAVE_LABEL, LEAVE_TYPES, LeaveStatus, monthFmt, ShiftEnd, timeFmt } from '../../../components/StaffWork';
import { formatDate, formatMoney, METHOD_LABELS, postJson, useGymId, useIdempotencyKey } from '../../lib/gym-api';
import { errorMessage, useGymData } from '../../lib/use-gym-data';

function LeaveDialog({ gymId, today, onClose, onSaved }) {
  const t = useT();
  const key = useIdempotencyKey();
  const [values, setValues] = useState({ type: 'annual', start_date: today, end_date: today, reason: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (name) => (event) => setValues((v) => ({ ...v, [name]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      await postJson(gymId, '/team/me/leave', values, 'POST', { idempotencyKey: key.get() });
      key.settle();
      toast.success(t('Leave request sent'));
      onSaved();
    } catch (e) { key.settle(e); setError(e.message); } finally { setBusy(false); }
  };

  return (
    <Modal title={t('Ask for leave')} description={t('Your gym owner gets a notification and answers here.')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <FormField label={t('Type')}><select className={inputClass} value={values.type} onChange={set('type')}>{LEAVE_TYPES.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('First day')}><DateTimeInput type="date" required value={values.start_date} onChange={set('start_date')} /></FormField>
          <FormField label={t('Last day')} hint={t('This day is included.')}><DateTimeInput type="date" required min={values.start_date} value={values.end_date} onChange={set('end_date')} /></FormField>
        </div>
        <FormField label={t('Reason (optional)')}><textarea rows={3} maxLength={500} className={inputClass} value={values.reason} onChange={set('reason')} /></FormField>
        <ErrorNote message={error} />
        <div className="flex justify-end gap-3"><Button type="button" variant="outline" onClick={onClose}>{t('Cancel')}</Button><SubmitButton busy={busy}>{t('Send request')}</SubmitButton></div>
      </form>
    </Modal>
  );
}

export default function MyWorkPage() {
  const gymId = useGymId();
  const t = useT();
  const confirm = useConfirm();
  const { data, error: loadError, mutate } = useGymData('/team/me', { live: true });
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const error = errorMessage(loadError);

  const clock = async () => {
    setBusy(true);
    try {
      const next = await postJson(gymId, data.open_shift ? '/team/me/clock-out' : '/team/me/clock-in');
      toast.success(next.open_shift ? t('You are clocked in') : t('You are clocked out'));
      mutate(next, { revalidate: false });
    } catch (e) { toast.error(e.message); mutate(); } finally { setBusy(false); }
  };

  const cancelLeave = async (leave) => {
    if (!(await confirm({ title: t('Cancel this leave?'), message: t('You can ask again later.'), confirmLabel: t('Cancel leave'), cancelLabel: t('Keep it') }))) return;
    try { await postJson(gymId, `/team/me/leave/${leave.id}/cancel`); toast.success(t('Leave cancelled')); mutate(); } catch (e) { toast.error(e.message); }
  };

  const open = data?.open_shift;
  return (
    <div className="space-y-6">
      <div><p className="text-sm text-orange-400">{t('Front desk')}</p><h1 className="mt-1 text-3xl font-semibold">{t('My work')}</h1><p className="mt-1 text-sm text-gray-400">{t('Your hours, leave and pay at this gym.')}</p></div>
      {error && <p className="text-sm text-red-300">{error}</p>}
      {!data ? (!error && <SkeletonPage stats={2} />) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="flex flex-wrap items-center justify-between gap-4 border-white/10 bg-[#151515] p-5">
              <div>
                <p className="text-sm text-gray-400">{open ? t('Clocked in at') : t('Right now')}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{open ? timeFmt(open.clock_in_at) : t('Not clocked in')}</p>
                <p className="mt-1 text-xs text-gray-500">{t('{hours} this month', { hours: hoursFmt(data.minutes_this_month) })}</p>
              </div>
              <Button disabled={busy} onClick={clock} className="bg-orange-500 text-black hover:bg-orange-400">{open ? <LogOut className="mr-1 h-4 w-4" /> : <LogIn className="mr-1 h-4 w-4" />}{open ? t('Clock out') : t('Clock in')}</Button>
            </Card>
            <Card className="border-white/10 bg-[#151515] p-5">
              <p className="text-sm text-gray-400">{t('Monthly salary')}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{data.salary ? formatMoney(data.salary) : t('Not set')}</p>
              <p className="mt-1 text-xs text-gray-500">{t('Set by your gym owner.')}</p>
            </Card>
          </div>

          <Card className="border-white/10 bg-[#151515] p-5">
            <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-medium">{t('Leave')}</h2><Button size="sm" variant="outline" onClick={() => setAsking(true)}><Plus className="mr-1 h-3 w-3" />{t('Ask for leave')}</Button></div>
            {!data.leave.length ? <p className="py-6 text-center text-sm text-gray-400">{t('No leave requests yet.')}</p> : (
              <ul className="mt-3 divide-y divide-white/5">
                {data.leave.map((leave) => (
                  <li key={leave.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p>{formatDate(leave.start_date)}{leave.days > 1 && <> {t('to')} {formatDate(leave.end_date)}</>}</p>
                      <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-gray-500"><span>{t(LEAVE_LABEL[leave.type])}</span><span>{t('{count} day(s)', { count: leave.days })}</span>{leave.decision_note && <span className="text-gray-300">{leave.decision_note}</span>}</p>
                    </div>
                    <div className="flex items-center gap-3"><LeaveStatus status={leave.status} />{leave.can_cancel && <Button size="sm" variant="outline" onClick={() => cancelLeave(leave)}>{t('Cancel leave')}</Button>}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-white/10 bg-[#151515] p-5">
              <h2 className="text-lg font-medium">{t('Last 30 days')}</h2>
              {!data.shifts.length ? <p className="py-6 text-center text-sm text-gray-400">{t('No hours yet. Clock in when you start work.')}</p> : (
                <ul className="mt-3 divide-y divide-white/5">{data.shifts.map((shift) => (
                  <li key={shift.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span>{dayFmt(shift.clock_in_at)}</span><span className="text-gray-400">{timeFmt(shift.clock_in_at)} {t('to')} <ShiftEnd shift={shift} /></span><span className="tabular-nums">{hoursFmt(shift.minutes)}</span></li>
                ))}</ul>
              )}
            </Card>
            <Card className="border-white/10 bg-[#151515] p-5">
              <h2 className="text-lg font-medium">{t('Salary payments')}</h2>
              {!data.payments.length ? <p className="py-6 text-center text-sm text-gray-400">{t('No salary payments recorded yet.')}</p> : (
                <ul className="mt-3 divide-y divide-white/5">{data.payments.map((payment) => (
                  <li key={payment.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><div><p>{monthFmt(payment.month)}</p><p className="flex gap-3 text-xs text-gray-500"><span>{formatDate(payment.created_at)}</span><span>{t(METHOD_LABELS[payment.method])}</span></p></div><span className="tabular-nums">{formatMoney(payment.amount)}</span></li>
                ))}</ul>
              )}
            </Card>
          </div>
        </>
      )}
      {asking && data && <LeaveDialog gymId={gymId} today={data.today} onClose={() => setAsking(false)} onSaved={() => { setAsking(false); mutate(); }} />}
    </div>
  );
}
