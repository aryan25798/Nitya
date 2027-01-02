'use client';

import React, { useEffect, useState } from 'react';
import { Server } from 'lucide-react';

interface McpServerRow {
  domain: string;
  display_name: string;
  description: string;
  is_enabled: boolean;
  timeout_ms: number;
  rate_limit_per_min: number;
  disabled_tools: string[];
  health_status: string;
}

interface McpTool {
  name: string;
  domain: string;
  description: string;
  requiresAuth: boolean;
  isMutating: boolean;
}

export default function AdminMcpPage() {
  const [servers, setServers] = useState<McpServerRow[]>([]);
  const [tools, setTools] = useState<McpTool[]>([]);
  const [logs, setLogs] = useState<Array<{ id: string; server_domain: string; tool_name: string; status: string; duration_ms: number; created_at: string }>>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const res = await fetch('/api/admin/ai/mcp');
    if (res.ok) {
      const data = await res.json();
      setServers(data.servers ?? []);
      setTools(data.tools ?? []);
      setLogs(data.recentLogs ?? []);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleDomain = async (s: McpServerRow) => {
    const res = await fetch('/api/admin/ai/mcp', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain: s.domain, isEnabled: !s.is_enabled }),
    });
    setMsg(res.ok ? `${s.display_name} ${!s.is_enabled ? 'enabled' : 'disabled'}` : 'Update denied');
    load();
  };

  const toggleTool = async (s: McpServerRow, toolName: string) => {
    const cur = Array.isArray(s.disabled_tools) ? s.disabled_tools : [];
    const next = cur.includes(toolName) ? cur.filter((t) => t !== toolName) : [...cur, toolName];
    const res = await fetch('/api/admin/ai/mcp', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain: s.domain, disabledTools: next }),
    });
    setMsg(res.ok ? `Tool '${toolName}' ${next.includes(toolName) ? 'disabled' : 'enabled'}` : 'Update denied');
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">MCP Server Registry & Tool Permissions</h1>
        <p className="text-xs text-slate-400">6 logical MCP domains • {tools.length} registered schema-validated tools.</p>
      </div>

      {msg && <div role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {servers.map((s) => {
          const domainTools = tools.filter((t) => t.domain === s.domain);
          const disabledSet = new Set(Array.isArray(s.disabled_tools) ? s.disabled_tools : []);
          return (
            <div key={s.domain} className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Server className="w-4 h-4 text-amber-400" /> {s.display_name}
                  </h2>
                  <p className="text-xs text-slate-400">{s.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleDomain(s)}
                  className={`px-3 py-1 rounded text-[11px] font-medium ${
                    s.is_enabled ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {s.is_enabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                {domainTools.map((t) => {
                  const isOff = disabledSet.has(t.name);
                  return (
                    <div key={t.name} className="flex items-center justify-between text-xs bg-slate-950 rounded px-2.5 py-1.5 border border-slate-800">
                      <div>
                        <span className={`font-mono ${isOff ? 'line-through text-slate-500' : 'text-amber-300'}`}>{t.name}</span>
                        {t.requiresAuth && <span className="ml-2 text-[10px] text-slate-500">auth</span>}
                        {t.isMutating && <span className="ml-1 text-[10px] text-orange-400">write</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleTool(s, t.name)}
                        className={`text-[10px] px-2 py-0.5 rounded border ${
                          isOff ? 'border-slate-700 text-slate-400' : 'border-emerald-500/40 text-emerald-300'
                        }`}
                      >
                        {isOff ? 'Enable' : 'Disable'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {logs.length > 0 && (
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-white mb-3">Recent MCP Execution Logs</h2>
          <div className="md:hidden divide-y divide-slate-800">
            {logs.map((l) => (
              <div key={l.id} className="py-2.5 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-amber-300 truncate">{l.tool_name}</span>
                  <span className="text-[10px] uppercase text-slate-300 shrink-0">{l.status} • {l.duration_ms}ms</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>{l.server_domain}</span>
                  <span className="text-slate-500">{new Date(l.created_at).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr><th className="py-2">Domain</th><th className="py-2">Tool</th><th className="py-2">Status</th><th className="py-2">Duration</th><th className="py-2">Time</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-1.5 text-slate-300">{l.server_domain}</td>
                  <td className="py-1.5 font-mono text-amber-300">{l.tool_name}</td>
                  <td className="py-1.5">{l.status}</td>
                  <td className="py-1.5">{l.duration_ms}ms</td>
                  <td className="py-1.5 text-slate-500">{new Date(l.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </section>
      )}
    </div>
  );
}
