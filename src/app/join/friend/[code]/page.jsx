'use client';

import { useSyncExternalStore, useState } from 'react';
import { useParams } from 'next/navigation';
import { Copy, Check } from 'lucide-react';

const ANDROID_PACKAGE = process.env.NEXT_PUBLIC_ANDROID_PACKAGE || 'com.dev.lift_lens';
const ANDROID_STORE_URL = process.env.NEXT_PUBLIC_ANDROID_STORE_URL || `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;
// Only offered once there is a real App Store page.
const IOS_STORE_URL = process.env.NEXT_PUBLIC_IOS_STORE_URL || '';

// Names the app itself, so it opens whichever web address this page is on, and with every
// released version of the app. Chrome goes to the Play Store when LiftLens isn't installed.
function androidIntentUrl(code) {
  return `intent://liftlens.app/join/friend/${code}#Intent;scheme=https;package=${ANDROID_PACKAGE};S.browser_fallback_url=${encodeURIComponent(ANDROID_STORE_URL)};end`;
}

const noChanges = () => () => {};
function readPlatform() {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('android')) return 'android';
  return /iphone|ipad|ipod/.test(ua) ? 'ios' : 'other';
}

/** https://.../join/friend/<code>: a member's "Add me on LiftLens" link. */
export default function FriendInvitePage() {
  const { code: raw } = useParams();
  const platform = useSyncExternalStore(noChanges, readPlatform, () => 'other');
  const [copied, setCopied] = useState(false);
  const code = String(raw || '').toUpperCase();

  if (!/^[A-Z0-9]{8}$/.test(code)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090909] p-6">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-semibold text-white">This invite link isn&apos;t complete</h1>
          <p className="mt-3 text-gray-400">Ask your friend to share it again.</p>
        </div>
      </main>
    );
  }

  const spaced = `${code.slice(0, 4)} ${code.slice(4)}`;
  const copyCode = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  };
  const primary = 'block rounded-lg bg-orange-500 px-4 py-3 font-medium text-black hover:bg-orange-400';
  const secondary = 'block rounded-lg border border-white/10 px-4 py-3 text-sm text-white hover:bg-white/5';

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#090909] p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#151515] p-6 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="LiftLens" className="mx-auto h-20 max-w-48 object-contain" />
        <h1 className="mt-6 text-2xl font-semibold text-white">Your friend wants to train with you</h1>
        <p className="mt-2 text-gray-400">Add them on LiftLens to compare your weeks and send challenges.</p>

        <div className="mt-6 grid gap-3">
          {platform === 'android' && <a href={androidIntentUrl(code)} className={primary}>Open in LiftLens</a>}
          {platform === 'android' && <a href={ANDROID_STORE_URL} className={secondary}>Get LiftLens on Google Play</a>}
          {platform === 'ios' && IOS_STORE_URL && <a href={IOS_STORE_URL} className={primary}>Get LiftLens on the App Store</a>}
          {platform === 'other' && <p className="text-sm text-gray-400">Open this link on your phone, or type the code in the app.</p>}
        </div>

        <div className="mt-6 rounded-xl border border-white/10 p-4">
          <p className="text-sm text-gray-400">Or open Friends in the app and enter this code</p>
          <button onClick={copyCode} aria-label="Copy friend code" className="mt-3 inline-flex items-center gap-3 rounded-lg px-3 py-2 font-mono text-2xl font-bold tracking-widest text-orange-300 hover:bg-white/5">
            {spaced}
            {copied ? <Check className="h-5 w-5 text-green-400" /> : <Copy className="h-5 w-5 text-gray-500" />}
          </button>
        </div>
      </div>
    </main>
  );
}
