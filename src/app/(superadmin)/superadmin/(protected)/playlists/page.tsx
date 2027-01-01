'use client';

import React, { useEffect, useState } from 'react';
import { ListMusic, Trash2 } from 'lucide-react';

export default function AdminPlaylistsPage() {
  const [data, setData] = useState<{
    playlists: Array<{ id: string; name: string; collection_type: string; user_email: string | null; item_count: number }>;
    routines: Array<{ id: string; name: string; schedule_type: string; user_email: string | null; step_count: number }>;
    brokenReferences: Array<{ id: string; scripture_slug: string; title_snapshot: string }>;
  }>({ playlists: [], routines: [], brokenReferences: [] });

  const load = () => {
    fetch('/api/admin/playlists').then((r) => r.json()).then(setData).catch(() => undefined);
  };

  useEffect(() => { load(); }, []);

  const del = async (type: 'playlist' | 'routine', id: string) => {
    await fetch(`/api/admin/playlists?type=${type}&id=${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-white flex items-center gap-2"><ListMusic className="w-6 h-6 text-amber-400" /> Playlists & Routines</h1>

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5 overflow-x-auto">
        <h2 className="text-sm font-semibold text-white mb-3">Playlists ({data.playlists.length})</h2>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr><th className="py-2">Name</th><th className="py-2">Type</th><th className="py-2">Owner</th><th className="py-2">Items</th><th className="py-2">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {data.playlists.map((p) => (
              <tr key={p.id}>
                <td className="py-2 text-white">{p.name}</td>
                <td className="py-2 text-slate-400">{p.collection_type}</td>
                <td className="py-2 text-slate-400">{p.user_email || '—'}</td>
                <td className="py-2">{p.item_count}</td>
                <td className="py-2"><button type="button" onClick={() => del('playlist', p.id)} className="text-red-400"><Trash2 className="w-3.5 h-3.5" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5 overflow-x-auto">
        <h2 className="text-sm font-semibold text-white mb-3">Routines ({data.routines.length})</h2>
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr><th className="py-2">Name</th><th className="py-2">Schedule</th><th className="py-2">Owner</th><th className="py-2">Steps</th><th className="py-2">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {data.routines.map((r) => (
              <tr key={r.id}>
                <td className="py-2 text-white">{r.name}</td>
                <td className="py-2 text-slate-400">{r.schedule_type}</td>
                <td className="py-2 text-slate-400">{r.user_email || '—'}</td>
                <td className="py-2">{r.step_count}</td>
                <td className="py-2"><button type="button" onClick={() => del('routine', r.id)} className="text-red-400"><Trash2 className="w-3.5 h-3.5" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
