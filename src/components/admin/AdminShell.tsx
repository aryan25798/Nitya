'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Bell,
  BookOpen,
  Calendar,
  Cpu,
  Database,
  FileSearch,
  Flame,
  LayoutDashboard,
  ListMusic,
  LogOut,
  Menu,
  MessageSquare,
  Server,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useLanguage } from '@/components/i18n/LanguageContext';
import LanguageSelector from '@/components/i18n/LanguageSelector';

interface AdminInfo {
  adminId: string;
  email: string;
  displayName: string;
  roleName: string;
  roleDisplayName: string;
  permissions: string[];
}

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { href: '/superadmin', label: 'Dashboard', icon: LayoutDashboard, perm: undefined as string | undefined },
      { href: '/api/health', label: 'Platform Health (JSON)', icon: Activity, perm: undefined as string | undefined },
    ],
  },
  {
    label: 'Content Management',
    items: [
      { href: '/superadmin/scriptures', label: 'Scriptures', icon: BookOpen, perm: 'scriptures.read' },
      { href: '/superadmin/pujas', label: 'Puja Guides', icon: Flame, perm: 'pujas.manage' },
    ],
  },
  {
    label: 'User Management',
    items: [
      { href: '/superadmin/users', label: 'Users', icon: Users, perm: 'users.read' },
    ],
  },
  {
    label: 'Spiritual Features',
    items: [
      { href: '/superadmin/playlists', label: 'Playlists & Routines', icon: ListMusic, perm: 'playlists.read' },
      { href: '/superadmin/panchang', label: 'Panchang & Festivals', icon: Calendar, perm: 'panchang.manage' },
      { href: '/superadmin/reminders', label: 'Reminders', icon: Bell, perm: 'reminders.manage' },
    ],
  },
  {
    label: 'AI Management',
    items: [
      { href: '/superadmin/ai/conversations', label: 'Conversations', icon: MessageSquare, perm: 'conversations.read' },
      { href: '/superadmin/ai/providers', label: 'AI Providers', icon: Cpu, perm: 'ai.configure' },
      { href: '/superadmin/ai/mcp', label: 'MCP Registry', icon: Server, perm: 'mcp.manage' },
    ],
  },
  {
    label: 'Data Operations',
    items: [
      { href: '/superadmin/bulk', label: 'Bulk CRUD & Jobs', icon: Database, perm: 'bulk.execute' },
    ],
  },
  {
    label: 'Security & Settings',
    items: [
      { href: '/superadmin/security', label: 'RBAC & Sessions', icon: Shield, perm: 'roles.manage' },
      { href: '/superadmin/audit', label: 'Audit Logs', icon: FileSearch, perm: 'audit.read' },
      { href: '/superadmin/settings', label: 'Platform Settings', icon: Settings, perm: 'settings.manage' },
    ],
  },
];

export default function AdminShell({
  admin,
  children,
}: {
  admin: AdminInfo;
  children: React.ReactNode;
}) {
  const { dict } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [navSearch, setNavSearch] = useState('');

  const handleLogout = async () => {
    await fetch('/api/admin/auth/logout', { method: 'POST' });
    router.push('/superadmin/login');
    router.refresh();
  };

  const filteredGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter(
      (i) =>
        (!i.perm || admin.permissions.includes(i.perm)) &&
        i.label.toLowerCase().includes(navSearch.toLowerCase())
    ),
  })).filter((g) => g.items.length > 0);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 border-r border-slate-800 text-slate-200">
      <div className="h-16 px-4 border-b border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <span className="font-semibold text-sm text-white block">NityaDham Admin</span>
          <span className="text-[10px] uppercase tracking-wider text-amber-400">{admin.roleDisplayName}</span>
        </div>
        <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 text-slate-400">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-3 border-b border-slate-800">
        <input
          type="search"
          value={navSearch}
          onChange={(e) => setNavSearch(e.target.value)}
          placeholder="Filter modules…"
          aria-label="Filter admin navigation"
          className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500"
        />
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-4">
        {filteredGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            <p className="px-2 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              {group.label}
            </p>
            {group.items.map((item, idx) => {
              const Icon = item.icon;
              const active = item.href === '/superadmin' ? pathname === '/superadmin' : pathname.startsWith(item.href);
              return (
                <Link
                  key={`${item.href}-${idx}`}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition ${
                    active
                      ? 'bg-amber-500/15 text-amber-300 font-medium border border-amber-500/30'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-800 space-y-2 shrink-0">
        <div className="px-2 text-[11px] truncate text-slate-400">
          <div className="font-medium text-slate-200 truncate">{admin.displayName}</div>
          <div className="truncate">{admin.email}</div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-slate-800 bg-slate-900/90 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-1.5 rounded-lg border border-slate-700 text-slate-300"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-xs text-slate-400">
              {dict.admin.controlCenter} • <strong className="text-amber-300">{admin.roleName}</strong>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <LanguageSelector variant="compact" dark syncCloud={false} ariaLabel={dict.common.languageLabel} />
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              {admin.permissions.length} {dict.admin.activePermissions}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
