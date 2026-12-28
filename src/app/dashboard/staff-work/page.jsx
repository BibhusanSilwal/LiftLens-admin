'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { DateTimeInput, ErrorNote, FormField, inputClass, Modal, SubmitButton } from '../../../components/Modal';
import { Skeleton, SkeletonCards, SkeletonRows } from '../../../components/Skeleton';
import { useConfirm } from '../../../components/ConfirmProvider';
import { useT } from '../../../components/I18nProvider';
import { dayFmt, hoursFmt, LEAVE_LABEL, LeaveStatus, monthFmt, ShiftEnd, timeFmt } from '../../../components/StaffWork';
import { addDays, formatDate, formatMoney, fromMinor, gymFetch, isoDate, METHOD_LABELS, PAYMENT_METHODS, postJson, toMinor, useGymId, useIdempotencyKey } from '../../lib/gym-api';
import { errorMessage, useGymData } from '../../lib/use-gym-data';
import { useCapabilities } from '../CapabilityProvider';

/** Date -> the value a datetime-local input wants, in this computer's time. */
const localInput = (value) => { const d = new Date(value); return `${isoDate(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const headClass = 'border-b border-white/10 text-xs uppercase text-gray-500';

/** Form state shared by the dialogs: busy flag, error line and one idempotency key per action. */
function useSubmit(onSaved) {
  const key = useIdempotencyKey();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = (send, done) => async (event) => {
    event.preventDefault();
    setBusy(true); setError('');
    try { await send(key.get()); key.settle(); toast.success(done); onSaved(); } catch (e) { key.settle(e); setError(e.message); } finally { setBusy(false); }
  };
  return { busy, error, setError, run };
}

function Actions({ busy, onClose, label }) {
  const t = useT();
  return <div className="flex justify-end gap-3"><Button type="button" variant="outline" onClick={onClose}>{t('Cancel')}</Button><SubmitButton busy={busy}>{label}</SubmitButton></div>;
}

// ─── Attendance ─────────────────────────────────────────────

function ShiftDialog({ gymId, shift, people, onClose, onSaved }) {
  const t = useT();
  const { busy, error, run } = useSubmit(onSaved);
  const [values, setValues] = useState(() => ({
    user_id: shift?.user_id ?? people[0]?.user_id ?? '',
    start: shift ? localInput(shift.clock_in_at) : '',
    end: shift?.clock_out_at ? localInput(shift.clock_out_at) : '',
    note: shift?.note ?? '',
  }));
  const set = (name) => (event) => setValues((v) => ({ ...v, [name]: event.target.value }));
  const send = (idempotencyKey) => {
    const body = { clock_in_at: new Date(values.start).toISOString(), clock_out_at: new Date(values.end).toISOString(), note: values.note };
    return shift
      ? postJson(gymId, `/team/shifts/${shift.id}`, body, 'PATCH', { idempotencyKey })
      : postJson(gymId, '/team/shifts', { ...body, user_id: Number(values.user_id) }, 'POST', { idempotencyKey });
  };
  return (
    <Modal title={shift ? t('Correct hours for {name}', { name: shift.full_name }) : t('Add hours')} onClose={onClose}>
      <form onSubmit={run(send, t('Hours saved'))} className="space-y-4">
        {!shift && <FormField label={t('Staff member')}><select required className={inputClass} value={values.user_id} onChange={set('user_id')}>{people.map((p) => <option key={p.user_id} value={p.user_id}>{p.full_name}</option>)}</select></FormField>}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('Started')}><DateTimeInput required value={values.start} onChange={set('start')} /></FormField>
          <FormField label={t('Finished')}><DateTimeInput required value={values.end} min={values.start} onChange={set('end')} /></FormField>
        </div>
        <FormField label={t('Note (optional)')}><input maxLength={200} className={inputClass} value={values.note} onChange={set('note')} /></FormField>
        <ErrorNote message={error} />
        <Actions busy={busy} onClose={onClose} label={t('Save')} />
      </form>
    </Modal>
  );
}

function AttendanceTab({ gymId, people }) {
  const t = useT();
  const confirm = useConfirm();
  const today = isoDate(new Date());
  const [from, setFrom] = useState(addDays(today, -6));
  const [to, setTo] = useState(today);
  const [userId, setUserId] = useState('');
  const [editing, setEditing] = useState(null); // a shift, or 'new'
  const { data, error, mutate } = useGymData(`/team/shifts?date_from=${from}&date_to=${to}${userId ? `&user_id=${userId}` : ''}`, { live: true, keepPreviousData: false });
  const others = people.filter((p) => !p.is_me);
  const editable = new Set(others.map((p) => p.user_id));
  const changeDate = (setter) => (event) => { if (event.target.value) setter(event.target.value); };

  const remove = async (shift) => {
    if (!(await confirm({ title: t('Delete these hours?'), message: t('{name}, {day}. This cannot be undone.', { name: shift.full_name, day: dayFmt(shift.clock_in_at) }), confirmLabel: t('Delete') }))) return;
    try { await gymFetch(gymId, `/team/shifts/${shift.id}`, { method: 'DELETE' }); toast.success(t('Hours deleted')); mutate(); } catch (e) { toast.error(e.message); }
  };

  return (
    <div className="space-y-4">
      <Card className="grid gap-3 border-white/10 bg-[#151515] p-4 sm:grid-cols-2 lg:flex lg:items-end">
        <FormField label={t('From')}><DateTimeInput type="date" required value={from} max={to} onChange={changeDate(setFrom)} /></FormField>
        <FormField label={t('To')}><DateTimeInput type="date" required value={to} min={from} max={today} onChange={changeDate(setTo)} /></FormField>
        <FormField label={t('Staff member')} className="lg:flex-1"><select className={inputClass} value={userId} onChange={(e) => setUserId(e.target.value)}><option value="">{t('Everyone')}</option>{people.map((p) => <option key={p.user_id} value={p.user_id}>{p.full_name}</option>)}</select></FormField>
        <Button disabled={!others.length} onClick={() => setEditing('new')} className="bg-orange-500 text-black hover:bg-orange-400"><Plus className="mr-1 h-4 w-4" />{t('Add hours')}</Button>
      </Card>
      {error && <p className="text-sm text-red-300">{errorMessage(error)}</p>}
      {data ? <p className="text-sm text-gray-400">{t('{hours} in total', { hours: hoursFmt(data.total_minutes) })}</p> : !error && <Skeleton className="h-5 w-40" />}
      <Card className="overflow-x-auto border-white/10 bg-[#151515]">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className={headClass}><tr><th className="px-5 py-3">{t('Name')}</th><th className="px-5 py-3">{t('Date')}</th><th className="px-5 py-3">{t('Started')}</th><th className="px-5 py-3">{t('Finished')}</th><th className="px-5 py-3 text-right">{t('Hours')}</th><th className="px-5 py-3" /></tr></thead>
          <tbody className="divide-y divide-white/5">
            {!data ? !error && <SkeletonRows rows={5} cols={6} /> : !data.results.length ? <tr><td colSpan="6" className="px-5 py-10 text-center text-gray-400">{t('No hours in this range. Staff clock in from My work.')}</td></tr> : data.results.map((shift) => (
              <tr key={shift.id}>
                <td className="px-5 py-3"><p>{shift.full_name}</p>{(shift.note || shift.edited_by) && <p className="flex gap-3 text-xs text-gray-500">{shift.note && <span>{shift.note}</span>}{shift.edited_by && <span>{t('Edited by {name}', { name: shift.edited_by })}</span>}</p>}</td>
                <td className="px-5 py-3 text-gray-400">{dayFmt(shift.clock_in_at)}</td>
                <td className="px-5 py-3 tabular-nums">{timeFmt(shift.clock_in_at)}</td>
                <td className="px-5 py-3 tabular-nums"><ShiftEnd shift={shift} /></td>
                <td className="px-5 py-3 text-right tabular-nums">{hoursFmt(shift.minutes)}</td>
                <td className="px-5 py-3">{editable.has(shift.user_id) && <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" title={t('Edit')} onClick={() => setEditing(shift)}><Pencil className="h-3 w-3" /><span className="sr-only">{t('Edit')}</span></Button>
                  <Button size="sm" variant="outline" title={t('Delete')} onClick={() => remove(shift)}><Trash2 className="h-3 w-3 text-red-400" /><span className="sr-only">{t('Delete')}</span></Button>
                </div>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {editing && <ShiftDialog gymId={gymId} shift={editing === 'new' ? null : editing} people={others} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); mutate(); }} />}
    </div>
  );
}

// ─── Leave ──────────────────────────────────────────────────

function DecisionDialog({ gymId, leave, approve, onClose, onSaved }) {
  const t = useT();
  const [note, setNote] = useState('');
  const { busy, error, run } = useSubmit(onSaved);
  const send = (idempotencyKey) => postJson(gymId, `/team/leave/${leave.id}/decide`, { approve, note }, 'POST', { idempotencyKey });
  return (
    <Modal title={approve ? t('Approve leave for {name}?', { name: leave.full_name }) : t('Turn down leave for {name}?', { name: leave.full_name })} description={t('They get a notification with your answer.')} onClose={onClose}>
      <form onSubmit={run(send, approve ? t('Leave approved') : t('Leave turned down'))} className="space-y-4">
        <FormField label={t('Note (optional)')}><input maxLength={300} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} /></FormField>
        <ErrorNote message={error} />
        <Actions busy={busy} onClose={onClose} label={approve ? t('Approve') : t('Turn down')} />
      </form>
    </Modal>
  );
}

function LeaveTab({ gymId, people }) {
  const t = useT();
  const [status, setStatus] = useState('pending');
  const [deciding, setDeciding] = useState(null);
  const { data, error, mutate } = useGymData(`/team/leave?status=${status}`, { live: true, keepPreviousData: false });
  const me = people.find((p) => p.is_me)?.user_id;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[['pending', 'Waiting'], ['approved', 'Approved'], ['all', 'All']].map(([value, label]) => <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)} className={`rounded-full border px-3 py-1.5 text-sm ${status === value ? 'border-orange-500 bg-orange-500/10 text-orange-200' : 'border-white/10 text-gray-400'}`}>{t(label)}</button>)}
      </div>
      {error && <p className="text-sm text-red-300">{errorMessage(error)}</p>}
      {!data ? !error && <SkeletonCards count={3} /> : !data.results.length ? <Card className="border-white/10 bg-[#151515] p-10 text-center text-sm text-gray-400">{status === 'pending' ? t('No requests are waiting for you.') : t('No leave requests yet.')}</Card> : data.results.map((leave) => (
        <Card key={leave.id} className="flex flex-wrap items-center justify-between gap-4 border-white/10 bg-[#151515] p-5">
          <div className="min-w-0">
            <p className="font-medium">{leave.full_name}</p>
            <p className="mt-1 text-sm text-gray-300">{formatDate(leave.start_date)}{leave.days > 1 && <> {t('to')} {formatDate(leave.end_date)}</>}</p>
            <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-gray-500"><span>{t(LEAVE_LABEL[leave.type])}</span><span>{t('{count} day(s)', { count: leave.days })}</span>{leave.decided_by && <span>{t('Answered by {name}', { name: leave.decided_by })}</span>}</p>
            {leave.reason && <p className="mt-2 text-sm text-gray-400">{leave.reason}</p>}
          </div>
          {leave.status === 'pending' && leave.user_id !== me ? (
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setDeciding({ leave, approve: false })}><X className="mr-1 h-3 w-3" />{t('Turn down')}</Button>
              <Button size="sm" className="bg-orange-500 text-black hover:bg-orange-400" onClick={() => setDeciding({ leave, approve: true })}><Check className="mr-1 h-3 w-3" />{t('Approve')}</Button>
            </div>
          ) : <LeaveStatus status={leave.status} />}
        </Card>
      ))}
      {deciding && <DecisionDialog gymId={gymId} {...deciding} onClose={() => setDeciding(null)} onSaved={() => { setDeciding(null); mutate(); }} />}
    </div>
  );
}

// ─── Pay ────────────────────────────────────────────────────

function SalaryDialog({ gymId, person, month, onClose, onSaved }) {
  const t = useT();
  const [amount, setAmount] = useState(person.salary ? fromMinor(person.salary.amount_minor) : '');
  const { busy, error, setError, run } = useSubmit(onSaved);
  const submit = (event) => {
    const amountMinor = toMinor(amount);
    if (!amount.trim() || !(amountMinor >= 0)) { event.preventDefault(); setError(t('Enter a valid amount.')); return; }
    run((idempotencyKey) => postJson(gymId, `/team/salaries/${person.user_id}`, { amount_minor: amountMinor, month }, 'PUT', { idempotencyKey }), t('Salary saved'))(event);
  };
  return (
    <Modal title={t('Salary for {name}', { name: person.full_name })} description={t('Applies from {month}. Earlier months keep their salary.', { month: monthFmt(month) })} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <FormField label={t('Monthly salary (NPR)')}><input autoFocus required inputMode="decimal" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} /></FormField>
        <ErrorNote message={error} />
        <Actions busy={busy} onClose={onClose} label={t('Save')} />
      </form>
    </Modal>
  );
}

function PayDialog({ gymId, person, month, onClose, onSaved }) {
  const t = useT();
  const [values, setValues] = useState({ amount: person.due.amount_minor ? fromMinor(person.due.amount_minor) : '', method: 'cash', note: '' });
  const [extra, setExtra] = useState(false);
  const { busy, error, setError, run } = useSubmit(onSaved);
  const set = (name) => (event) => setValues((v) => ({ ...v, [name]: event.target.value }));
  const submit = (event) => {
    const amountMinor = toMinor(values.amount);
    if (!(amountMinor > 0)) { event.preventDefault(); setError(t('Enter a valid amount.')); return; }
    run((idempotencyKey) => postJson(gymId, `/team/salaries/${person.user_id}/payments`, { month, amount_minor: amountMinor, method: values.method, note: values.note, allow_extra: extra }, 'POST', { idempotencyKey }), t('Payment recorded'))(event);
  };
  return (
    <Modal title={t('Record pay for {name}', { name: person.full_name })} description={t('{month}, {amount} left to pay. This only records a payment you made; LiftLens does not send money.', { month: monthFmt(month), amount: formatMoney(person.due) })} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('Amount (NPR)')}><input autoFocus required inputMode="decimal" className={inputClass} value={values.amount} onChange={set('amount')} /></FormField>
          <FormField label={t('Method')}><select className={inputClass} value={values.method} onChange={set('method')}>{PAYMENT_METHODS.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></FormField>
        </div>
        <FormField label={t('Note (optional)')}><input maxLength={200} className={inputClass} value={values.note} onChange={set('note')} /></FormField>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-orange-500" checked={extra} onChange={(e) => setExtra(e.target.checked)} />{t('Includes a bonus on top of the salary')}</label>
        <ErrorNote message={error} />
        <Actions busy={busy} onClose={onClose} label={t('Record payment')} />
      </form>
    </Modal>
  );
}

function VoidDialog({ gymId, payment, onClose, onSaved }) {
  const t = useT();
  const [reason, setReason] = useState('');
  const { busy, error, run } = useSubmit(onSaved);
  const send = (idempotencyKey) => postJson(gymId, `/team/salary-payments/${payment.id}/void`, { reason }, 'POST', { idempotencyKey });
  return (
    <Modal title={t('Void this payment?')} description={t('{amount} to {name}. It stays in the list, marked as void, and no longer counts as paid.', { amount: formatMoney(payment.amount), name: payment.full_name })} onClose={onClose}>
      <form onSubmit={run(send, t('Payment voided'))} className="space-y-4">
        <FormField label={t('Reason')}><input autoFocus required minLength={3} maxLength={200} className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} /></FormField>
        <ErrorNote message={error} />
        <div className="flex justify-end gap-3"><Button type="button" variant="outline" onClick={onClose}>{t('Cancel')}</Button><Button type="submit" disabled={busy} className="bg-red-600 text-white hover:bg-red-500">{busy ? t('Saving…') : t('Void payment')}</Button></div>
      </form>
    </Modal>
  );
}

function SalaryTab({ gymId, people, canManage }) {
  const t = useT();
  const [month, setMonth] = useState(isoDate(new Date()).slice(0, 7));
  const [dialog, setDialog] = useState(null); // { type, person | payment }
  const { data, error, mutate } = useGymData(`/team/salaries?month=${month}`, { live: true, keepPreviousData: false });
  const me = people.find((p) => p.is_me)?.user_id;
  const close = { onClose: () => setDialog(null), onSaved: () => { setDialog(null); mutate(); } };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <FormField label={t('Month')}><DateTimeInput type="month" required value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></FormField>
        <p className="max-w-md text-xs text-gray-500">{t('Days worked and leave are shown to help you decide. Nothing is deducted automatically.')}</p>
      </div>
      {error && <p className="text-sm text-red-300">{errorMessage(error)}</p>}
      <Card className="overflow-x-auto border-white/10 bg-[#151515]">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className={headClass}><tr><th className="px-5 py-3">{t('Name')}</th><th className="px-5 py-3">{t('Worked')}</th><th className="px-5 py-3">{t('Leave')}</th><th className="px-5 py-3 text-right">{t('Salary')}</th><th className="px-5 py-3 text-right">{t('Paid')}</th><th className="px-5 py-3 text-right">{t('Left to pay')}</th><th className="px-5 py-3" /></tr></thead>
          <tbody className="divide-y divide-white/5">
            {!data ? !error && <SkeletonRows rows={4} cols={7} /> : !data.staff.length ? <tr><td colSpan="7" className="px-5 py-10 text-center text-gray-400">{t('No staff yet. Add your team under Staff management.')}</td></tr> : data.staff.map((person) => (
              <tr key={person.user_id} className={person.is_active ? '' : 'opacity-60'}>
                <td className="px-5 py-3">{person.full_name}</td>
                <td className="px-5 py-3"><p>{t('{count} day(s)', { count: person.days_worked })}</p><p className="text-xs text-gray-500">{hoursFmt(person.minutes_worked)}</p>{person.shifts_to_review > 0 && <p className="text-xs text-yellow-300">{t('{count} to correct', { count: person.shifts_to_review })}</p>}</td>
                <td className="px-5 py-3"><p>{t('{count} day(s)', { count: person.leave_days })}</p>{person.unpaid_leave_days > 0 && <p className="text-xs text-yellow-300">{t('{count} unpaid', { count: person.unpaid_leave_days })}</p>}</td>
                <td className="px-5 py-3 text-right tabular-nums">{person.salary ? formatMoney(person.salary) : <span className="text-gray-500">{t('Not set')}</span>}</td>
                <td className="px-5 py-3 text-right tabular-nums">{formatMoney(person.paid)}</td>
                <td className="px-5 py-3 text-right tabular-nums">{!person.due ? '—' : person.due.amount_minor ? formatMoney(person.due) : <span className="inline-flex items-center gap-1 text-green-300"><Check className="h-3 w-3" />{t('Paid')}</span>}</td>
                <td className="px-5 py-3">{canManage && person.is_active && person.user_id !== me && <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setDialog({ type: 'salary', person })}>{t('Set salary')}</Button>
                  <Button size="sm" variant="outline" disabled={!person.salary} onClick={() => setDialog({ type: 'pay', person })}>{t('Record pay')}</Button>
                </div>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {data?.payments.length > 0 && (
        <Card className="border-white/10 bg-[#151515] p-5">
          <h2 className="text-lg font-medium">{t('Payments for {month}', { month: monthFmt(data.month) })}</h2>
          <ul className="mt-3 divide-y divide-white/5">{data.payments.map((payment) => (
            <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div className="min-w-0"><p>{payment.full_name}</p><p className="flex flex-wrap gap-x-3 text-xs text-gray-500"><span>{formatDate(payment.created_at)}</span><span>{t(METHOD_LABELS[payment.method])}</span>{payment.note && <span>{payment.note}</span>}{payment.paid_by && <span>{t('Recorded by {name}', { name: payment.paid_by })}</span>}{payment.voided && <span className="text-red-300">{t('Void: {reason}', { reason: payment.void_reason })}</span>}</p></div>
              <div className="flex items-center gap-3"><span className={`tabular-nums ${payment.voided ? 'text-gray-500 line-through' : ''}`}>{formatMoney(payment.amount)}</span>{canManage && !payment.voided && payment.user_id !== me && <Button size="sm" variant="outline" onClick={() => setDialog({ type: 'void', payment })}>{t('Void')}</Button>}</div>
            </li>
          ))}</ul>
        </Card>
      )}
      {dialog?.type === 'salary' && <SalaryDialog gymId={gymId} person={dialog.person} month={month} {...close} />}
      {dialog?.type === 'pay' && <PayDialog gymId={gymId} person={dialog.person} month={month} {...close} />}
      {dialog?.type === 'void' && <VoidDialog gymId={gymId} payment={dialog.payment} {...close} />}
    </div>
  );
}

export default function StaffWorkPage() {
  const gymId = useGymId();
  const t = useT();
  const { can } = useCapabilities();
  const { data: people, error } = useGymData('/team/people');
  const [chosen, setChosen] = useState(null);
  const tabs = [
    ['attendance', 'Attendance', 'staff.attendance.manage'],
    ['leave', 'Leave', 'leave.approve'],
    ['pay', 'Salaries', ['staff.salary.view', 'staff.salary.manage']],
  ].filter(([, , capability]) => can(capability));
  const tab = chosen ?? tabs[0]?.[0];

  return (
    <div className="space-y-6">
      <div><p className="text-sm text-orange-400">{t('Setup')}</p><h1 className="mt-1 text-3xl font-semibold">{t('Attendance, leave and pay')}</h1><p className="mt-1 text-sm text-gray-400">{t('Your team’s hours, leave requests and salaries.')}</p></div>
      <div className="flex gap-1 border-b border-white/10" role="tablist">
        {tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setChosen(value)} className={`-mb-px border-b-2 px-4 py-2.5 text-sm ${tab === value ? 'border-orange-500 text-orange-300' : 'border-transparent text-gray-400 hover:text-white'}`}>{t(label)}</button>)}
      </div>
      {error && <p className="text-sm text-red-300">{errorMessage(error)}</p>}
      {!people ? !error && <SkeletonCards count={3} /> : (
        <>
          {tab === 'attendance' && <AttendanceTab gymId={gymId} people={people} />}
          {tab === 'leave' && <LeaveTab gymId={gymId} people={people} />}
          {tab === 'pay' && <SalaryTab gymId={gymId} people={people} canManage={can('staff.salary.manage')} />}
        </>
      )}
    </div>
  );
}
