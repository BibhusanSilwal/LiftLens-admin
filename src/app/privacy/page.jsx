import { PRIVACY, UPDATED } from './policy';

export const metadata = {
  title: 'LiftLens privacy policy',
  description: 'What the LiftLens app collects, how it is used and how to delete it.',
};

/** Public, no sign-in: the privacy policy link for Google Play. */
export default function PrivacyPage() {
  return (
    <main lang="en" className="min-h-screen bg-[#0a0a0a] px-4 py-12 text-white">
      <div className="mx-auto max-w-3xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="LiftLens" className="h-16 object-contain" />
        <h1 className="mt-8 text-2xl font-semibold">LiftLens privacy policy</h1>
        <p className="mt-2 text-sm text-gray-400">Last updated: {UPDATED}</p>
        {PRIVACY.map(({ title, body = [], points = [] }) => (
          <section key={title} className="mt-8">
            <h2 className="text-lg font-medium">{title}</h2>
            {points.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-6 text-gray-300">{points.map((p) => <li key={p}>{p}</li>)}</ul>
            )}
            {body.map((p) => <p key={p} className="mt-2 text-gray-300">{p}</p>)}
          </section>
        ))}
      </div>
    </main>
  );
}
