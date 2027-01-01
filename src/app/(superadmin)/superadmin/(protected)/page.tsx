'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, BookOpen, Cpu, Database, MessageSquare, Server, ShieldAlert, Users } from 'lucide-react';

interface DashboardData {
  range: string;
  metrics: Record<string, string>;
  health: { database: string; status: string; aiActiveProvider: string; aiFallbackEnabled: boolean };
  recentActivity: Array<{
    id: string;
    actor_email: string | null;
    action: string;
    target_entity: string;
    result: string;
    created_at: string;
  }>;
  generatedAt: string;
}

export default function SuperadminDashboardPage() {
  const [range, setRange] = useState('30d');
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    fetch(`/api/admin/dashboard?range=${range}`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData(null));
  }, [range]);

  const m = data?.metrics ?? {};

  const kpis = [
    { label: 'Registered Users', value: m.total_users ?? '—', sub: `${m.active_users ?? 0} active • +${m.new_users ?? 0} new`, icon: Users },
    { label: 'Published Scriptures', value: m.published_scriptures ?? '—', sub: `${m.total_scriptures ?? 0} total • ${m.pending_reviews ?? 0} pending`, icon: BookOpen },
    { label: 'AI Conversations', value: m.total_conversations ?? '—', sub: `${m.ai_requests ?? 0} responses • ${m.ai_tokens ?? 0} tokens`, icon: MessageSquare },
    { label: 'MCP Tool Calls', value: m.mcp_calls ?? '—', sub: `${m.mcp_errors ?? 0} denied/errors`, icon: Server },
    { label: 'Pending Bulk Jobs', value: m.pending_bulk_jobs ?? '—', sub: 'Chunked & recoverable', icon: Database },
    { label: 'Playlists & Routines', value: `${m.total_playlists ?? 0} / ${m.total_routines ?? 0}`, sub: `${m.total_japamala_malas ?? 0} total malas logged`, icon: Activity },
    { label: 'Security/Audit Errors', value: m.audit_errors ?? '—', sub: 'In selected window', icon: ShieldAlert },
    { label: 'AI Provider', value: data?.health.aiActiveProvider?.toUpperCase() ?? '—', sub: `DB: ${data?.health.database ?? '—'} (${data?.health.status ?? '—'})`, icon: Cpu },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Platform Overview</h1>
          <p className="text-xs text-slate-400">Genuine real-time SQL aggregates. No fabricated metrics.</p>
        </div>
        <div className="flex gap-1.5">
          {['7d', '30d', '90d', 'all'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-3 py-1.5 rounded-lg text-xs border ${
                range === r
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 font-medium'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              {r.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">{k.label}</span>
                <Icon className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-2xl font-semibold text-white tabular-nums">{k.value}</p>
              <p className="text-[11px] text-slate-500">{k.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent Immutable Audit Activity</h2>
            <Link href="/superadmin/audit" className="text-xs text-amber-400 hover:underline">View all →</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="text-slate-500 border-b border-slate-800">
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Entity</th>
                  <th className="py-2 pr-3">Result</th>
                  <th className="py-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(data?.recentActivity ?? []).map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-3 text-slate-300">{a.actor_email || 'system'}</td>
                    <td className="py-2 pr-3 font-mono text-amber-300">{a.action}</td>
                    <td className="py-2 pr-3 text-slate-400">{a.target_entity}</td>
                    <td className="py-2 pr-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${
                        a.result === 'success' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'
                      }`}>
                        {a.result}
                      </span>
                    </td>
                    <td className="py-2 text-slate-500 whitespace-nowrap">{new Date(a.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Quick Actions</h2>
          <div className="flex flex-col gap-2 text-xs">
            {[
              { href: '/superadmin/scriptures', label: 'Manage Scriptures & Verification' },
              { href: '/superadmin/bulk', label: 'Launch Bulk CRUD / Import Wizard' },
              { href: '/superadmin/ai/conversations', label: 'Inspect AI Conversations (Audited)' },
              { href: '/superadmin/ai/mcp', label: 'Configure MCP Server Registry' },
              { href: '/superadmin/security', label: 'Review RBAC Matrix & Sessions' },
            ].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-amber-500/40 text-slate-200 transition"
              >
                {l.label} →
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
