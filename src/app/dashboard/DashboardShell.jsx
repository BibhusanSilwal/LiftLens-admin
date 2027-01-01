"use client";

import { useState } from 'react';
import { Sidebar } from '../../components/Sidebar';
import { Header } from '../../components/Header';
import { ConfirmProvider } from '../../components/ConfirmProvider';
import { CommandMenu } from '../../components/CommandMenu';
import { I18nScope, useT } from '../../components/I18nProvider';
import { CapabilityProvider, useCapabilities } from './CapabilityProvider';

/** Nepali/English switching applies to the gym side only; platform-admin pages stay English. */
function Scoped({ children }) {
  const { role, loading } = useCapabilities();
  return <I18nScope enabled={!loading && role !== 'platform_admin'}><ConfirmProvider>{children}<CommandMenu /></ConfirmProvider></I18nScope>;
}

/** Owners and staff of a gym that isn't approved see why parts (or all) of the dashboard are closed. */
function GymStatus({ children }) {
  const { gyms, role } = useCapabilities();
  const t = useT();
  const status = role === 'platform_admin' ? null : gyms?.[0]?.status;
  if (status === 'suspended') {
    return <div className="mx-auto mt-12 max-w-lg rounded-xl border border-white/10 bg-[#151515] p-8 text-center"><h1 className="text-2xl font-semibold">{t('This gym is suspended')}</h1><p className="mt-2 text-sm text-gray-400">{t('Your records are safe, but the dashboard is closed. Contact LiftLens support to reopen it.')}</p></div>;
  }
  return <>
    {status === 'pending' && <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4"><p className="font-medium text-amber-200">{t('Your gym is waiting for approval')}</p><p className="mt-1 text-sm text-gray-300">{t('You can set up your gym and plans now. Members, check-in and sales open once LiftLens approves it.')}</p></div>}
    {children}
  </>;
}

export default function DashboardShell({ children }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <CapabilityProvider>
      <Scoped>
        <div className="min-h-screen bg-[#090909]">
          <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
          <div className="flex min-h-screen min-w-0 flex-col md:ml-64">
            <Header onMenuClick={() => setIsSidebarOpen(true)} />
            <main className="min-w-0 flex-1 bg-[#090909] p-4 sm:p-6 lg:p-8"><GymStatus>{children}</GymStatus></main>
          </div>
        </div>
      </Scoped>
    </CapabilityProvider>
  );
}
