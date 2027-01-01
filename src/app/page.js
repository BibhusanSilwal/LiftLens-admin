import { redirect } from 'next/navigation';
import { hasSession, getUserType } from '@/app/lib/auth';

export default async function HomePage() {
  const signedIn = await hasSession();
  const userType = await getUserType();

  if (signedIn) {
    if (userType === 'gym') {
      redirect('/dashboard/today');
    } else {
      redirect('/dashboard');
    }
  }

  redirect('/login');
}