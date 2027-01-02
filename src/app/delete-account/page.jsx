import { PRIVACY } from '../privacy/policy';

export const metadata = {
  title: 'Delete your LiftLens account',
  description: 'How to delete your LiftLens account and the data that goes with it.',
};

// The contact address lives in the privacy policy, so it is changed in one place.
const EMAIL = PRIVACY.flatMap(({ body = [] }) => body).join(' ').match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)[0];
const MAIL = `mailto:${EMAIL}?subject=${encodeURIComponent('Delete my LiftLens account')}`;

const DELETED = [
  'Your account, profile, email address, phone number, date of birth and emergency contacts',
  'Health information: conditions, injuries, allergies, blood pressure and blood sugar readings, sleep and mood',
  'Workouts, routines, walks, runs, routes, steps and map areas',
  'Food and water logs, body measurements and goals',
  'Friends, challenges, notifications and your phone’s notification registration',
  'Gym memberships, check-ins and store credit',
];
const KEPT = [
  'Records of payments, refunds and shop sales at a gym, because the gym needs them for its accounts. They are no longer linked to your account.',
  'If you worked for a gym: the gym’s record of salary payments, with your name.',
];

function Section({ title, children }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-medium">{title}</h2>
      {children}
    </section>
  );
}

const List = ({ items }) => (
  <ul className="mt-2 list-disc space-y-1 pl-6 text-gray-300">{items.map((i) => <li key={i}>{i}</li>)}</ul>
);

/** Public, no sign-in: the "Delete account URL" for Google Play. */
export default function DeleteAccountPage() {
  return (
    <main lang="en" className="min-h-screen bg-[#0a0a0a] px-4 py-12 text-white">
      <div className="mx-auto max-w-3xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="LiftLens" className="h-16 object-contain" />
        <h1 className="mt-8 text-2xl font-semibold">Delete your LiftLens account</h1>
        <p className="mt-2 text-gray-300">You can delete your account and its data yourself in the LiftLens app, or ask us to do it.</p>

        <Section title="In the app">
          <ol className="mt-2 list-decimal space-y-1 pl-6 text-gray-300">
            <li>Open LiftLens and sign in.</li>
            <li>Open Profile, then Settings (the gear at the top right).</li>
            <li>Tap Account information, then Delete account.</li>
            <li>Confirm. Your account is deleted straight away and can’t be restored.</li>
          </ol>
        </Section>

        <Section title="Without the app">
          <p className="mt-2 text-gray-300">
            Email <a href={MAIL} className="text-orange-400 underline">{EMAIL}</a> from the address you use for LiftLens, with the
            subject “Delete my LiftLens account”. We may reply to check that the account is yours, and delete it within 30 days.
          </p>
        </Section>

        <Section title="What is deleted"><List items={DELETED} /></Section>
        <Section title="What is kept"><List items={KEPT} /></Section>

        <Section title="Backups">
          <p className="mt-2 text-gray-300">Copies in our database backups are removed within 30 days after your account is deleted.</p>
        </Section>

        <Section title="If you own a gym on LiftLens">
          <p className="mt-2 text-gray-300">A gym that still has members or payment records has to be closed first. Email us and we will help you.</p>
        </Section>

        <p className="mt-8 text-gray-300">See also our <a href="/privacy" className="text-orange-400 underline">privacy policy</a>.</p>
      </div>
    </main>
  );
}
