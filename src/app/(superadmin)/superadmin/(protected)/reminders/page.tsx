'use client';

import React, { useEffect, useState } from 'react';
import { Bell, XCircle } from 'lucide-react';

export default function AdminRemindersPage() {
  const [items, setItems] = useState<Array<{ id: string; user_email: string | null; title: string; time_of_day: string; status: string; last_delivery_status: string | null }>>([]);
  const load = () => {
    fetch('/api/admin/reminders').then((r) => r.json()).then((d) => setItems(d.items ?? [])).catch(() => undefined);
  };
  useEffect(() => { load(); }, []);

  const cancel = async (id: string) => {
    await fetch(`/api/admin/reminders?id=${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold text-white flex items-center gap-2"><Bell className="w-6 h-6 text-amber-400" /> Reminder Monitoring</h1>
      <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
            <tr><th className="p-3">User</th><th className="p-3">Title</th><th className="p-3">Time</th><th className="p-3">Status</th><th className="p-3">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {items.map((r) => (
              <tr key={r.id}>
                <td className="p-3 text-slate-300">{r.user_email || '—'}</td>
                <td className="p-3 text-white">{r.title}</td>
                <td className="p-3 text-amber-300">{r.time_of_day}</td>
                <td className="p-3 uppercase text-[10px]">{r.status}</td>
                <td className="p-3">
                  {r.status !== 'cancelled' && (
                    <button type="button" onClick={() => cancel(r.id)} className="text-red-400 inline-flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
