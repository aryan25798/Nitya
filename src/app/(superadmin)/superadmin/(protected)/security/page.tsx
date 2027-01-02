'use client';

import React, { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';

interface AdminUserRow {
  id: string;
  email: string;
  display_name: string;
  role_name: string;
  role_display_name: string;
  status: string;
  mfa_enabled: boolean;
}

interface RoleRow {
  id: string;
  name: string;
  display_name: string;
  description: string;
}

interface PermRow {
  id: string;
  code: string;
  category: string;
}

interface SessionRow {
  id: string;
  email: string;
  mfa_verified: boolean;
  ip_address: string | null;
  expires_at: string;
}

export default function AdminSecurityPage() {
  const [admins, setAdmins] = useState<AdminUserRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [permissions, setPermissions] = useState<PermRow[]>([]);
  const [rolePerms, setRolePerms] = useState<Array<{ role_id: string; permission_id: string }>>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const res = await fetch('/api/admin/security');
    if (res.ok) {
      const data = await res.json();
      setAdmins(data.admins ?? []);
      setRoles(data.roles ?? []);
      setPermissions(data.permissions ?? []);
      setRolePerms(data.rolePermissions ?? []);
      setSessions(data.sessions ?? []);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const revoke = async (sessionId: string) => {
    const res = await fetch('/api/admin/security', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'revoke_session', sessionId }),
    });
    setMsg(res.ok ? 'Session revoked and audited.' : 'Action denied');
    load();
  };

  const hasPerm = (roleId: string, permId: string) =>
    rolePerms.some((rp) => rp.role_id === roleId && rp.permission_id === permId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white flex items-center gap-2"><Shield className="w-6 h-6 text-amber-400" /> Security, RBAC & Sessions</h1>
        <p className="text-xs text-slate-400">Server-enforced role-based access control matrix and active session revocation.</p>
      </div>

      {msg && <div role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">{msg}</div>}

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-white mb-3">Administrators</h2>
        <div className="md:hidden divide-y divide-slate-800">
          {admins.map((a) => (
            <div key={a.id} className="py-3 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-white font-medium truncate">{a.email}</span>
                <span className="uppercase text-[10px] text-slate-300 shrink-0">{a.status}</span>
              </div>
              <div className="text-[11px] text-slate-400">
                {a.display_name} • <span className="text-amber-300">{a.role_display_name}</span> • MFA {a.mfa_enabled ? 'On' : 'Off'}
              </div>
            </div>
          ))}
        </div>
        <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr><th className="py-2">Email</th><th className="py-2">Name</th><th className="py-2">Role</th><th className="py-2">MFA</th><th className="py-2">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {admins.map((a) => (
              <tr key={a.id}>
                <td className="py-2 text-white">{a.email}</td>
                <td className="py-2 text-slate-300">{a.display_name}</td>
                <td className="py-2 text-amber-300">{a.role_display_name}</td>
                <td className="py-2">{a.mfa_enabled ? 'Enabled' : 'Off'}</td>
                <td className="py-2 uppercase text-[10px]">{a.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-white mb-3">Active Admin Sessions</h2>
        <div className="md:hidden divide-y divide-slate-800">
          {sessions.map((s) => (
            <div key={s.id} className="py-3 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="text-white truncate">{s.email}</div>
                <div className="text-[11px] font-mono text-slate-400 truncate">{s.ip_address || '—'} • {new Date(s.expires_at).toLocaleString()}</div>
              </div>
              <button type="button" onClick={() => revoke(s.id)} className="px-3 min-h-[38px] rounded border border-red-500/40 text-red-300 text-xs shrink-0">
                Revoke
              </button>
            </div>
          ))}
        </div>
        <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr><th className="py-2">Admin</th><th className="py-2">IP</th><th className="py-2">Expires</th><th className="py-2">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {sessions.map((s) => (
              <tr key={s.id}>
                <td className="py-2 text-white">{s.email}</td>
                <td className="py-2 font-mono text-slate-400">{s.ip_address || '—'}</td>
                <td className="py-2 text-slate-400">{new Date(s.expires_at).toLocaleString()}</td>
                <td className="py-2">
                  <button type="button" onClick={() => revoke(s.id)} className="px-2 py-0.5 rounded border border-red-500/40 text-red-300 text-[11px]">
                    Revoke
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5 overflow-x-auto">
        <h2 className="text-sm font-semibold text-white mb-3">RBAC Permission Matrix ({permissions.length} Permissions)</h2>
        <table className="w-full text-[11px] text-left">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Permission</th>
              {roles.map((r) => (
                <th key={r.id} className="py-2 px-2 text-center whitespace-nowrap">{r.name}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {permissions.map((p) => (
              <tr key={p.id}>
                <td className="py-1.5 pr-3 font-mono text-slate-200">{p.code}</td>
                {roles.map((r) => (
                  <td key={r.id} className="py-1.5 px-2 text-center">
                    {hasPerm(r.id, p.id) ? <span className="text-emerald-400 font-bold">✓</span> : <span className="text-slate-700">—</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
