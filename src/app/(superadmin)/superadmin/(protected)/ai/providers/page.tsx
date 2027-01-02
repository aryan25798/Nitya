'use client';

import React, { useEffect, useState } from 'react';
import { ProviderBadge } from '@/components/ui/BrandLogos';

interface ProviderHealth {
  provider: string;
  configured: boolean;
  keyConfigured: boolean;
  healthy: boolean;
  model: string;
  latencyMs: number;
  error?: string;
}

export default function AdminAiProvidersPage() {
  const [activeProvider, setActiveProvider] = useState('none');
  const [fallbackEnabled, setFallbackEnabled] = useState(false);
  const [providers, setProviders] = useState<ProviderHealth[]>([]);
  const [usage, setUsage] = useState<Array<{ provider: string; model: string; request_count: number; prompt_tokens: number; completion_tokens: number; avg_latency_ms: number }>>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const res = await fetch('/api/admin/ai/providers');
    if (res.ok) {
      const data = await res.json();
      setActiveProvider(data.activeProvider);
      setFallbackEnabled(data.fallbackEnabled);
      setProviders(data.providers ?? []);
      setUsage(data.usageByProvider ?? []);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    const res = await fetch('/api/admin/ai/providers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activeProvider, fallbackEnabled }),
    });
    setMsg(res.ok ? 'AI provider configuration saved and audited.' : 'Permission denied or invalid config.');
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">AI Providers & Model Governance</h1>
        <p className="text-xs text-slate-400">API keys remain strictly server-side in environment secrets and are never exposed here.</p>
      </div>

      {msg && <div role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">{msg}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {providers.map((p) => (
          <div key={p.provider} className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm"><ProviderBadge provider={p.provider} /></h2>
              <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${p.healthy ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-700 text-slate-300'}`}>
                {p.keyConfigured ? (p.healthy ? 'Healthy' : 'Degraded') : 'Key Not Set'}
              </span>
            </div>
            <p className="text-xs text-slate-400">Model: <span className="font-mono text-slate-200">{p.model}</span></p>
            <p className="text-xs text-slate-400">Latency: {p.latencyMs}ms</p>
            {p.error && <p className="text-[11px] text-amber-300">{p.error}</p>}
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-white">Routing Policy</h2>
        <div className="flex flex-wrap gap-4 items-center text-xs">
          <label className="flex items-center gap-2">
            Active Provider:
            <select value={activeProvider} onChange={(e) => setActiveProvider(e.target.value)} className="px-3 py-1.5 rounded bg-slate-950 border border-slate-700">
              <option value="none">None (MCP-Direct Fallback)</option>
              <option value="openai">OpenAI</option>
              <option value="gemini">Google Gemini</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={fallbackEnabled} onChange={(e) => setFallbackEnabled(e.target.checked)} />
            Enable Explicit Cross-Provider Fallback
          </label>
          <button type="button" onClick={save} className="px-4 py-1.5 rounded bg-amber-500 text-slate-950 font-semibold">
            Save Policy
          </button>
        </div>
      </section>

      {usage.length > 0 && (
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-white mb-3">Observed Token Usage</h2>
          <div className="md:hidden divide-y divide-slate-800">
            {usage.map((u, idx) => (
              <div key={idx} className="py-3 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-200 font-medium">{u.provider}</span>
                  <span className="font-mono text-[11px] text-amber-300">{u.prompt_tokens + u.completion_tokens} tokens</span>
                </div>
                <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-3">
                  <span className="font-mono">{u.model}</span>
                  <span>{u.request_count} req</span>
                  <span>{u.avg_latency_ms} ms</span>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr><th className="py-2">Provider</th><th className="py-2">Model</th><th className="py-2">Requests</th><th className="py-2">Tokens</th><th className="py-2">Avg Latency</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {usage.map((u, idx) => (
                <tr key={idx}>
                  <td className="py-2 text-slate-200">{u.provider}</td>
                  <td className="py-2 font-mono text-slate-400">{u.model}</td>
                  <td className="py-2">{u.request_count}</td>
                  <td className="py-2">{u.prompt_tokens + u.completion_tokens}</td>
                  <td className="py-2">{u.avg_latency_ms} ms</td>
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
