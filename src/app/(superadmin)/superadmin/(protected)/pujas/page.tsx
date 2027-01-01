'use client';

import React, { useEffect, useState } from 'react';
import { Flame, Trash2 } from 'lucide-react';

export default function AdminPujasPage() {
  const [items, setItems] = useState<Array<{ id: string; slug: string; title: string; deity: string; duration_minutes: number; difficulty: string; step_count: number }>>([]);
  const load = () => {
    fetch('/api/admin/pujas').then((r) => r.json()).then((d) => setItems(d.items ?? [])).catch(() => undefined);
  };
  useEffect(() => { load(); }, []);

  const del = async (id: string) => {
    await fetch(`/api/admin/pujas?id=${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold text-white flex items-center gap-2"><Flame className="w-6 h-6 text-amber-400" /> Guided Puja Management</h1>
      <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
            <tr><th className="p-3">Title</th><th className="p-3">Deity</th><th className="p-3">Duration</th><th className="p-3">Steps</th><th className="p-3">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {items.map((p) => (
              <tr key={p.id}>
                <td className="p-3 text-white">{p.title}</td>
                <td className="p-3 text-slate-300">{p.deity}</td>
                <td className="p-3 text-slate-400">{p.duration_minutes} min</td>
                <td className="p-3 text-slate-400">{p.step_count}</td>
                <td className="p-3"><button type="button" onClick={() => del(p.id)} className="text-red-400"><Trash2 className="w-3.5 h-3.5" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
