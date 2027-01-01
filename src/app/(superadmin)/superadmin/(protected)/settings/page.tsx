'use client';

import React, { useEffect, useState } from 'react';
import { Settings } from 'lucide-react';

interface SettingRow {
  key: string;
  value: unknown;
  category: string;
  description: string | null;
}

export default function AdminSettingsPage() {
  const [items, setItems] = useState<SettingRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const res = await fetch('/api/admin/settings');
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const update = async (key: string, rawVal: string) => {
    let parsed: unknown = rawVal;
    try {
      parsed = JSON.parse(rawVal);
    } catch {
      parsed = rawVal;
    }
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value: parsed }),
    });
    setMsg(res.ok ? `Saved setting '${key}'` : 'Update denied');
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-white flex items-center gap-2"><Settings className="w-6 h-6 text-amber-400" /> Platform Settings</h1>
        <p className="text-xs text-slate-400">Usage limits, retention policies, AI routing defaults, and bulk thresholds.</p>
      </div>
      {msg && <div role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">{msg}</div>}
      <div className="space-y-3">
        {items.map((s) => (
          <SettingEditor key={s.key} row={s} onSave={update} />
        ))}
      </div>
    </div>
  );
}

function SettingEditor({ row, onSave }: { row: SettingRow; onSave: (k: string, v: string) => void }) {
  const [val, setVal] = useState(JSON.stringify(row.value));
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="font-mono text-xs text-amber-300">{row.key}</div>
        <div className="text-[11px] text-slate-400">{row.description}</div>
      </div>
      <div className="flex gap-2">
        <input value={val} onChange={(e) => setVal(e.target.value)} className="px-3 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs font-mono" />
        <button type="button" onClick={() => onSave(row.key, val)} className="px-3 py-1.5 rounded bg-amber-500 text-slate-950 text-xs font-semibold">
          Save
        </button>
      </div>
    </div>
  );
}
