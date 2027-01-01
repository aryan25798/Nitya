import React from 'react';
import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/security/session';
import AdminShell from '@/components/admin/AdminShell';

export const dynamic = 'force-dynamic';

export default async function ProtectedSuperadminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getAdminSession();
  if (!admin || (admin.mfaEnabled && !admin.mfaVerified)) {
    redirect('/superadmin/login');
  }
  return <AdminShell admin={admin}>{children}</AdminShell>;
}
