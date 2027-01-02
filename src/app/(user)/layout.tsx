import React from 'react';
import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/security/session';
import UserShell from '@/components/user/UserShell';

export const dynamic = 'force-dynamic';

export default async function UserLayout({ children }: { children: React.ReactNode }) {
  const user = await getUserSession();
  if (!user) {
    redirect('/login');
  }

  return (
    <UserShell
      user={{
        userId: user.userId,
        email: user.email,
        displayName: user.displayName,
        authProvider: user.authProvider,
        avatarUrl: user.avatarUrl,
        preferredLanguage: user.preferredLanguage,
        aiLanguage: user.aiLanguage,
        translationLanguage: user.translationLanguage,
        city: user.city,
        ishtaDevata: user.ishtaDevata,
        panchangTradition: user.panchangTradition,
        onboardingCompleted: user.onboardingCompleted,
      }}
    >
      {children}
    </UserShell>
  );
}
