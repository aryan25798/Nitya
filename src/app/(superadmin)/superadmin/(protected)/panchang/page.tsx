'use client';

import React, { useEffect, useState } from 'react';
import { Calendar, Trash2 } from 'lucide-react';

interface FestivalRow {
  id: string;
  slug: string;
  name: string;
  festival_date: string;
  category: string;
  tithi_name: string | null;
  publication_status: string;
}

export default function AdminPanchangPage() {
  const [festivals, setFestivals] = useState<FestivalRow[]>([]);
  const [form, setForm] = useState({ slug: '', name: '', festivalDate: '2027-11-15', category: 'festival', deity: '', description: '' });
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => {
    fetch('/api/admin/festivals').then((r) => r.json()).then((d) => setFestivals(d.festivals ?? [])).catch(() => undefined);
  };
  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/festivals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    setMsg(res.ok ? 'Festival added.' : 'Failed to create festival.');
    if (res.ok) {
      setForm({ slug: '', name: '', festivalDate: '2027-11-15', category: 'festival', deity: '', description: '' });
      load();
    }
  };

  const del = async (id: string) => {
    await fetch(`/api/admin/festivals?id=${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-white flex items-center gap-2"><Calendar className="w-6 h-6 text-amber-400" /> Panchang & Festival Management</h1>
      {msg && <div className="text-xs text-amber-300">{msg}</div>}
      <form onSubmit={create} className="rounded-xl border border-slate-800 bg-slate-900 p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <input required placeholder="slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="px-3 py-2 rounded bg-slate-950 border border-slate-700 text-xs" />
        <input required placeholder="Festival Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded bg-slate-950 border border-slate-700 text-xs" />
        <input required type="date" value={form.festivalDate} onChange={(e) => setForm({ ...form, festivalDate: e.target.value })} className="px-3 py-2 rounded bg-slate-950 border border-slate-700 text-xs" />
        <input required placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="md:col-span-2 px-3 py-2 rounded bg-slate-950 border border-slate-700 text-xs" />
        <button type="submit" className="px-4 py-2 rounded bg-amber-500 text-slate-950 text-xs font-semibold">Add Festival</button>
      </form>
      <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
            <tr><th className="p-3">Date</th><th className="p-3">Name</th><th className="p-3">Category</th><th className="p-3">Tithi</th><th className="p-3">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {festivals.map((f) => (
              <tr key={f.id}>
                <td className="p-3 text-amber-300">{f.festival_date}</td>
                <td className="p-3 text-white">{f.name}</td>
                <td className="p-3 text-slate-400">{f.category}</td>
                <td className="p-3 text-slate-400">{f.tithi_name || '—'}</td>
                <td className="p-3"><button type="button" onClick={() => del(f.id)} className="text-red-400"><Trash2 className="w-3.5 h-3.5" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
