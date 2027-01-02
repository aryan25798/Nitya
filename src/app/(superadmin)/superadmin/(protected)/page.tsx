'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowUpRight,
  Cpu,
  Database,
  ShieldAlert,
} from 'lucide-react';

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

  const primaryTelemetry = [
    {
      label: 'Registered Users',
      value: m.total_users ?? '—',
      sub: `${m.active_users ?? 0} active • +${m.new_users ?? 0} new`,
      href: '/superadmin/users',
    },
    {
      label: 'Published Scriptures',
      value: m.published_scriptures ?? '—',
      sub: `${m.total_scriptures ?? 0} total • ${m.pending_reviews ?? 0} pending`,
      href: '/superadmin/scriptures',
    },
    {
      label: 'AI Conversations',
      value: m.total_conversations ?? '—',
      sub: `${m.ai_requests ?? 0} responses • ${m.ai_tokens ?? 0} tokens`,
      href: '/superadmin/ai/conversations',
    },
    {
      label: 'MCP Tool Calls',
      value: m.mcp_calls ?? '—',
      sub: `${m.mcp_errors ?? 0} denied / errors`,
      href: '/superadmin/ai/mcp',
    },
  ];

  const secondaryRibbon = [
    {
      label: 'Pending Bulk Jobs',
      value: m.pending_bulk_jobs ?? '—',
      icon: Database,
      href: '/superadmin/bulk',
    },
    {
      label: 'Playlists & Routines',
      value: `${m.total_playlists ?? 0} / ${m.total_routines ?? 0}`,
      icon: Activity,
      href: '/superadmin/playlists',
    },
    {
      label: 'Security / Audit Errors',
      value: m.audit_errors ?? '—',
      icon: ShieldAlert,
      href: '/superadmin/audit',
    },
    {
      label: `AI: ${data?.health.aiActiveProvider?.toUpperCase() ?? '—'}`,
      value: `DB ${data?.health.database ?? '—'} (${data?.health.status ?? '—'})`,
      icon: Cpu,
      href: '/superadmin/ai/providers',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header & Range Selector */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-[0.26em] text-[#d4a853] font-medium">
            The Brass Ledger • Real-Time Telemetry
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#f2eae0] tracking-tight">
            Platform Overview
          </h1>
          <p className="text-xs text-[#968674]">
            Genuine real-time SQL aggregates. No fabricated metrics.
          </p>
        </div>
        <div className="inline-flex border border-[#2d2620] bg-[#181411]">
          {['7d', '30d', '90d', 'all'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-3.5 py-1.5 text-[11px] font-mono uppercase transition-colors ${
                range === r
                  ? 'bg-[#d4a853] text-[#14110e] font-semibold'
                  : 'text-[#a69684] hover:text-[#f2eae0]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Unified 4-Column Architectural Telemetry Bar (2x2 on mobile) */}
      <section
        aria-label="Primary platform metrics"
        className="border-y border-[#2d2620] bg-[#181411] grid grid-cols-2 lg:grid-cols-4"
      >
        {primaryTelemetry.map((item, idx) => (
          <Link
            key={item.label}
            href={item.href}
            className={`group p-4 sm:p-6 space-y-1.5 sm:space-y-2 hover:bg-[#201b17] transition-colors flex flex-col justify-between border-[#2d2620] ${
              idx % 2 === 1 ? 'border-l' : ''
            } ${idx >= 2 ? 'border-t lg:border-t-0' : ''} ${
              idx > 0 ? 'lg:border-l' : 'lg:border-l-0'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase tracking-[0.16em] sm:tracking-[0.2em] text-[#9e8e7c] group-hover:text-[#d4a853] transition-colors">
                {item.label}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#6d5f50] group-hover:text-[#d4a853] transition-colors shrink-0" />
            </div>
            <p className="font-display text-4xl sm:text-5xl font-semibold text-[#f2eae0] tabular-nums leading-none pt-1">
              {item.value}
            </p>
            <p className="text-[11px] text-[#8f7f6d] line-clamp-2">{item.sub}</p>
          </Link>
        ))}
      </section>

      {/* Secondary Operational Ribbon */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {secondaryRibbon.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="group flex items-center justify-between gap-3 px-4 py-3 border border-[#2d2620] bg-[#14110e] hover:border-[#d4a853]/50 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-3.5 h-3.5 text-[#d4a853] shrink-0" />
                <span className="text-xs text-[#b5a593] truncate">{item.label}</span>
              </div>
              <span className="font-mono text-xs text-[#f2eae0] shrink-0 tabular-nums">
                {item.value}
              </span>
            </Link>
          );
        })}
      </section>

      {/* Asymmetric Command Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Immutable Audit Ledger */}
        <section className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between border-b border-[#2d2620] pb-3">
            <h2 className="text-xs uppercase tracking-[0.22em] text-[#d4a853] font-medium">
              Recent Immutable Audit Activity
            </h2>
            <Link
              href="/superadmin/audit"
              className="text-xs text-[#b5a593] hover:text-[#d4a853] transition-colors"
            >
              View full ledger →
            </Link>
          </div>
          {/* Mobile Audit Ledger List */}
          <div className="md:hidden divide-y divide-[#251f1a] border-b border-[#251f1a]">
            {(data?.recentActivity ?? []).map((a) => (
              <div key={a.id} className="py-3.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[#e0b96a] truncate">{a.action}</span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 text-[10px] font-mono uppercase border shrink-0 ${
                      a.result === 'success'
                        ? 'border-emerald-700/45 bg-emerald-950/40 text-emerald-300'
                        : 'border-red-700/45 bg-red-950/40 text-red-300'
                    }`}
                  >
                    {a.result}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9e8e7c]">
                  <span className="truncate">{a.actor_email || 'system'} • {a.target_entity}</span>
                  <span className="font-mono text-[10px] text-[#7f7060] tabular-nums">
                    {new Date(a.created_at).toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="text-[10px] uppercase tracking-[0.18em] text-[#857564] border-b border-[#2d2620]">
                  <th className="py-2.5 pr-4">Actor</th>
                  <th className="py-2.5 pr-4">Action</th>
                  <th className="py-2.5 pr-4">Entity</th>
                  <th className="py-2.5 pr-4">Result</th>
                  <th className="py-2.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#251f1a]">
                {(data?.recentActivity ?? []).map((a) => (
                  <tr key={a.id} className="hover:bg-[#181411] transition-colors">
                    <td className="py-3 pr-4 text-[#ded1c0]">{a.actor_email || 'system'}</td>
                    <td className="py-3 pr-4 font-mono text-[#e0b96a]">{a.action}</td>
                    <td className="py-3 pr-4 text-[#9e8e7c]">{a.target_entity}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-[10px] font-mono uppercase border ${
                          a.result === 'success'
                            ? 'border-emerald-700/45 bg-emerald-950/40 text-emerald-300'
                            : 'border-red-700/45 bg-red-950/40 text-red-300'
                        }`}
                      >
                        {a.result}
                      </span>
                    </td>
                    <td className="py-3 text-[#7f7060] whitespace-nowrap font-mono tabular-nums">
                      {new Date(a.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right: Operational Commands Rail */}
        <aside className="lg:col-span-4 space-y-4">
          <h2 className="text-xs uppercase tracking-[0.22em] text-[#d4a853] font-medium border-b border-[#2d2620] pb-3">
            Quick Operations
          </h2>
          <div className="divide-y divide-[#251f1a] border-b border-[#251f1a]">
            {[
              { num: '01', href: '/superadmin/scriptures', label: 'Manage Scriptures & Verification' },
              { num: '02', href: '/superadmin/bulk', label: 'Launch Bulk CRUD / Import Wizard' },
              { num: '03', href: '/superadmin/ai/conversations', label: 'Inspect AI Conversations (Audited)' },
              { num: '04', href: '/superadmin/ai/mcp', label: 'Configure MCP Server Registry' },
              { num: '05', href: '/superadmin/security', label: 'Review RBAC Matrix & Sessions' },
            ].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="group py-3.5 flex items-center justify-between gap-3 text-xs text-[#d6c8b6] hover:text-[#f2eae0] transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-[10px] text-[#d4a853]">{l.num}</span>
                  <span className="truncate">{l.label}</span>
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#6d5f50] group-hover:text-[#d4a853] shrink-0" />
              </Link>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
