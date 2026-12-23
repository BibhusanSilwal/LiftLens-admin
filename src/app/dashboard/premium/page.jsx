'use client';

import { useEffect, useState } from 'react';
import { Info, Search } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { SkeletonRows } from '../../../components/Skeleton';
import { useT } from '../../../components/I18nProvider';
import { formatDate, formatDateTime, formatMoney } from '../../lib/gym-api';
import { errorMessage, useApiData } from '../../lib/use-gym-data';
import { MemberModal } from './MemberModal';
import { StatusBadge } from './StatusBadge';

const PLAN_LABELS = { monthly: '1 month', yearly: '1 year' };
const PROVIDER_LABELS = { esewa: 'eSewa', khalti: 'Khalti' };
const selectClass = 'rounded-lg border border-white/10 bg-[#151515] px-3 py-2.5 text-sm';

function Pager({ data, onPage }) {
  const t = useT();
  const pages = Math.max(1, Math.ceil((data?.total || 0) / (data?.page_size || 1)));
  if (!data || pages === 1) return null;
  return (
    <div className="flex items-center justify-end gap-3 border-t border-white/10 px-5 py-3 text-sm text-gray-400">
      <span className="tabular-nums">{t('Page {page} of {pages}', { page: data.page, pages })}</span>
      <Button size="sm" variant="outline" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>{t('Previous')}</Button>
      <Button size="sm" variant="outline" disabled={data.page >= pages} onClick={() => onPage(data.page + 1)}>{t('Next')}</Button>
    </div>
  );
}

function Table({ head, children, footer }) {
  return (
    <Card className="overflow-hidden border-white/10 bg-[#151515]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-white/10 text-xs uppercase text-gray-500"><tr>{head}</tr></thead>
          <tbody className="divide-y divide-white/5">{children}</tbody>
        </table>
      </div>
      {footer}
    </Card>
  );
}

const Th = ({ right, children }) => <th className={`px-5 py-4 ${right ? 'text-right' : ''}`}>{children}</th>;
const Empty = ({ cols, children }) => <tr><td colSpan={cols} className="px-5 py-8 text-center text-gray-500">{children}</td></tr>;

function Members({ result, filtered, onPage, onOpen }) {
  const t = useT();
  const { data, error } = result;
  return (
    <Table
      head={<><Th>{t('Member')}</Th><Th>{t('Status')}</Th><Th>{t('Until')}</Th><Th right>{t('Actions')}</Th></>}
      footer={<Pager data={data} onPage={onPage} />}
    >
      {!data && !error ? <SkeletonRows rows={5} cols={4} /> : !data?.items.length ? (
        <Empty cols={4}>
          {error ? t('Could not load members.') : filtered ? t('No one matches.') : t('No one has had Premium yet. Search for a member to give it to them.')}
        </Empty>
      ) : data.items.map((member) => (
        <tr key={member.id} className="hover:bg-white/[.02]">
          <td className="px-5 py-4"><p className="font-medium">{member.name}</p><p className="text-xs text-gray-500">{member.email}</p></td>
          <td className="px-5 py-4"><StatusBadge status={member.status} /></td>
          <td className="px-5 py-4 tabular-nums text-gray-300">{formatDate(member.until)}</td>
          <td className="px-5 py-4 text-right"><Button size="sm" variant="outline" onClick={() => onOpen(member)}>{t('Manage')}</Button></td>
        </tr>
      ))}
    </Table>
  );
}

function Purchases({ status, page, onPage, onOpen }) {
  const t = useT();
  const { data, error } = useApiData(`/api/platform/premium/purchases?status=${status}&page=${page}`, { live: true });
  return (
    <>
      <p className="min-h-5 text-sm text-red-300">{errorMessage(error)}</p>
      <Table
        head={<><Th>{t('Member')}</Th><Th>{t('Plan')}</Th><Th right>{t('Amount')}</Th><Th>{t('Paid with')}</Th><Th>{t('Status')}</Th><Th>{t('Date')}</Th></>}
        footer={<Pager data={data} onPage={onPage} />}
      >
        {!data && !error ? <SkeletonRows rows={5} cols={6} /> : !data?.items.length ? (
          <Empty cols={6}>{error ? t('Could not load purchases.') : status !== 'all' ? t('No purchases match.') : t('No purchases yet. They appear here once members can pay on the website.')}</Empty>
        ) : data.items.map((purchase) => (
          <tr key={purchase.id} className="hover:bg-white/[.02]">
            <td className="px-5 py-4">
              {purchase.member_id ? (
                <button type="button" onClick={() => onOpen({ id: purchase.member_id, name: purchase.member_name, email: purchase.member_email })} className="text-left hover:text-orange-300">
                  <span className="block font-medium">{purchase.member_name}</span><span className="block text-xs text-gray-500">{purchase.member_email}</span>
                </button>
              ) : <span className="text-gray-500">{t('Deleted account')}</span>}
            </td>
            <td className="px-5 py-4">{t(PLAN_LABELS[purchase.plan] || purchase.plan)}</td>
            <td className="px-5 py-4 text-right tabular-nums">{formatMoney(purchase.amount)}</td>
            <td className="px-5 py-4"><p>{PROVIDER_LABELS[purchase.provider] || purchase.provider}</p><p className="text-xs text-gray-500">{purchase.reference}</p></td>
            <td className="px-5 py-4"><StatusBadge status={purchase.status} /></td>
            <td className="px-5 py-4 tabular-nums text-gray-300">{formatDateTime(purchase.paid_at || purchase.created_at)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

export default function PremiumPage() {
  const t = useT();
  const [tab, setTab] = useState('members');
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    const next = typed.trim();
    if (next === search) return undefined; // nothing new: keep the page they are on
    const timer = setTimeout(() => { setSearch(next); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [typed, search]);

  // Stays loaded on the Purchases tab too: the counts and the paywall line above the tabs come from it.
  const query = tab === 'members' ? { search, status, page } : { status: 'all', page: 1 };
  const members = useApiData(`/api/platform/premium/members?${new URLSearchParams(query)}`, { live: true });
  const counts = members.data?.counts;
  const filters = tab === 'members'
    ? [['all', 'All statuses'], ['premium', 'Premium'], ['trial', 'Free trial'], ['ended', 'Ended']]
    : [['all', 'All statuses'], ['succeeded', 'Paid'], ['pending', 'Pending'], ['failed', 'Failed'], ['refunded', 'Refunded']];
  const change = (setter) => (value) => { setter(value); setPage(1); };
  const switchTab = (next) => { setTab(next); setStatus('all'); setPage(1); };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-orange-400">{t('Platform administration')}</p>
        <h1 className="mt-1 text-3xl font-semibold">{t('Premium')}</h1>
        <p className="mt-1 min-h-5 text-sm tabular-nums text-gray-400">
          {counts && t('{premium} with Premium, {trial} on a free trial, {ended} ended', counts)}
        </p>
      </div>

      <p className="flex min-h-11 items-center gap-3 rounded-xl border border-white/10 bg-[#151515] px-4 py-2 text-sm text-gray-300">
        <Info className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
        <span>{members.data && (members.data.paywall_on
          ? t('Payment is required: members need a trial or Premium to use the app.')
          : t('Payment is not required right now: everyone can use the app.'))}</span>
      </p>

      <div className="flex gap-2" role="group" aria-label={t('View')}>
        {[['members', 'Members'], ['purchases', 'Purchases']].map(([key, label]) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => switchTab(key)} className={`min-h-9 rounded-full px-4 text-sm transition ${tab === key ? 'bg-orange-500 font-semibold text-black' : 'border border-white/10 text-gray-400 hover:text-white'}`}>{t(label)}</button>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        {tab === 'members' && (
          <div className="relative max-w-md flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
            <input data-page-search value={typed} onChange={(e) => setTyped(e.target.value)} aria-label={t('Search all accounts by name or email')} placeholder={t('Search all accounts by name or email')} className="w-full rounded-lg border border-white/10 bg-[#151515] px-10 py-2.5 text-sm" />
          </div>
        )}
        <select aria-label={t('Status')} value={status} onChange={(e) => change(setStatus)(e.target.value)} className={selectClass}>
          {filters.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
        </select>
      </div>

      {tab === 'members' ? (
        <>
          <p className="min-h-5 text-sm text-red-300">{errorMessage(members.error)}</p>
          <Members result={members} filtered={Boolean(search) || status !== 'all'} onPage={setPage} onOpen={setOpen} />
        </>
      ) : <Purchases status={status} page={page} onPage={setPage} onOpen={setOpen} />}

      {open && <MemberModal key={open.id} member={open} onClose={() => setOpen(null)} onChanged={() => members.mutate()} />}
    </div>
  );
}
