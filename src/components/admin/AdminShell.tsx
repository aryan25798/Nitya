'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Bell,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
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
import BrandMark from '@/components/ui/BrandMark';

interface AdminInfo {
  adminId: string;
  email: string;
  displayName: string;
  roleName: string;
  roleDisplayName: string;
  permissions: string[];
}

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
  const [collapsed, setCollapsed] = useState(false);
  const [navSearch, setNavSearch] = useState('');

  const navGroups = [
    {
      label: dict.admin.groupOverview,
      items: [
        { href: '/superadmin', label: dict.admin.navDashboard, icon: LayoutDashboard, perm: undefined as string | undefined },
        { href: '/api/health', label: dict.admin.navHealth, icon: Activity, perm: undefined as string | undefined },
      ],
    },
    {
      label: dict.admin.groupContent,
      items: [
        { href: '/superadmin/scriptures', label: dict.admin.navScriptures, icon: BookOpen, perm: 'scriptures.read' },
        { href: '/superadmin/pujas', label: dict.admin.navPujas, icon: Flame, perm: 'pujas.manage' },
      ],
    },
    {
      label: dict.admin.groupUsers,
      items: [{ href: '/superadmin/users', label: dict.admin.navUsers, icon: Users, perm: 'users.read' }],
    },
    {
      label: dict.admin.groupFeatures,
      items: [
        { href: '/superadmin/playlists', label: dict.admin.navPlaylists, icon: ListMusic, perm: 'playlists.read' },
        { href: '/superadmin/panchang', label: dict.admin.navPanchang, icon: Calendar, perm: 'panchang.manage' },
        { href: '/superadmin/reminders', label: dict.admin.navReminders, icon: Bell, perm: 'reminders.manage' },
      ],
    },
    {
      label: dict.admin.groupAi,
      items: [
        { href: '/superadmin/ai/conversations', label: dict.admin.navConversations, icon: MessageSquare, perm: 'conversations.read' },
        { href: '/superadmin/ai/providers', label: dict.admin.navProviders, icon: Cpu, perm: 'ai.configure' },
        { href: '/superadmin/ai/mcp', label: dict.admin.navMcp, icon: Server, perm: 'mcp.manage' },
      ],
    },
    {
      label: dict.admin.groupOps,
      items: [{ href: '/superadmin/bulk', label: dict.admin.navBulk, icon: Database, perm: 'bulk.execute' }],
    },
    {
      label: dict.admin.groupSecurity,
      items: [
        { href: '/superadmin/security', label: dict.admin.navSecurity, icon: Shield, perm: 'roles.manage' },
        { href: '/superadmin/audit', label: dict.admin.navAudit, icon: FileSearch, perm: 'audit.read' },
        { href: '/superadmin/settings', label: dict.admin.navSettings, icon: Settings, perm: 'settings.manage' },
      ],
    },
  ];

  const handleLogout = async () => {
    await fetch('/api/admin/auth/logout', { method: 'POST' });
    router.push('/superadmin/login');
    router.refresh();
  };

  const filteredGroups = navGroups
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (i) =>
          (!i.perm || admin.permissions.includes(i.perm)) &&
          i.label.toLowerCase().includes(navSearch.toLowerCase())
      ),
    }))
    .filter((g) => g.items.length > 0);

  const flatItems = navGroups.flatMap((g) => g.items);
  const currentItem = flatItems.find((i) =>
    i.href === '/superadmin' ? pathname === '/superadmin' : pathname.startsWith(i.href)
  );

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-[#1a1613] border-r border-[#332b24] text-[#f0e8dc]">
      <div className={`h-16 px-4 border-b border-[#332b24] flex items-center shrink-0 ${collapsed && !isMobile ? 'justify-center' : 'justify-between'}`}>
        <Link href="/superadmin" className="min-w-0">
          <BrandMark
            label={dict.common.brand}
            tagline=""
            variant="admin"
            compact={collapsed && !isMobile}
          />
        </Link>
        {isMobile ? (
          <button type="button" onClick={() => setSidebarOpen(false)} aria-label="Close admin menu" className="p-1.5 text-[#a69684] hover:text-white">
            <X className="w-5 h-5" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse admin sidebar"
              className="p-1.5 rounded-lg text-[#a69684] hover:text-[#f2eae0] hover:bg-[#251f1a]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )
        )}
      </div>

      {(!collapsed || isMobile) && (
        <div className="p-3 border-b border-[#332b24]">
          <input
            type="search"
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            placeholder={dict.admin.filterPlaceholder}
            aria-label={dict.admin.filterPlaceholder}
            className="w-full px-3 py-1.5 rounded-lg bg-[#12100e] border border-[#332b24] text-xs text-[#f0e8dc] placeholder:text-[#7f705f]"
          />
        </div>
      )}

      <nav aria-label="Superadmin navigation" className="flex-1 overflow-y-auto p-3 space-y-5">
        {filteredGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            {(!collapsed || isMobile) && (
              <p className="px-2.5 text-[10px] uppercase tracking-[0.18em] text-[#877867] font-semibold">
                {group.label}
              </p>
            )}
            {group.items.map((item, idx) => {
              const Icon = item.icon;
              const active = item.href === '/superadmin' ? pathname === '/superadmin' : pathname.startsWith(item.href);
              return (
                <Link
                  key={`${item.href}-${idx}`}
                  href={item.href}
                  title={collapsed && !isMobile ? item.label : undefined}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-2.5 rounded-lg text-xs transition min-h-[38px] ${
                    collapsed && !isMobile ? 'justify-center px-0' : 'px-2.5 py-2'
                  } ${
                    active
                      ? 'bg-[#d4a853]/15 text-[#e8c67c] font-medium border border-[#d4a853]/35'
                      : 'text-[#cec0af] hover:bg-[#251f1a] hover:text-[#f2eae0] border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[#332b24] space-y-2 shrink-0">
        {collapsed && !isMobile ? (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand admin sidebar"
            className="w-full h-9 rounded-lg border border-[#332b24] bg-[#221d19] flex items-center justify-center text-[#cec0af] hover:text-white"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <>
            <div className="px-2 text-[11px] truncate text-[#a69684]">
              <div className="font-medium text-[#f2eae0] truncate">{admin.displayName}</div>
              <div className="truncate">{admin.email}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#251f1a] hover:bg-[#312922] border border-[#3c3229] text-xs text-[#f2eae0] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" /> {dict.admin.signOut}
            </button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="admin-portal min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 ${
          collapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/65 backdrop-blur-[1px]" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 max-w-[84vw] h-full z-10">{sidebarContent(true)}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="min-h-[56px] sm:h-16 border-b border-[#332b24] bg-[#1a1613]/94 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-30 safe-top">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-[#3c3229] bg-[#221d19] text-[#f0e8dc] shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="hidden sm:inline text-[#877867] uppercase tracking-[0.16em]">
                {dict.admin.controlCenter}
              </span>
              <span className="hidden sm:inline text-[#4b3f35]">/</span>
              <span className="font-medium text-[#f2eae0] truncate">{currentItem?.label || dict.admin.navDashboard}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <LanguageSelector variant="compact" dark syncCloud={false} ariaLabel={dict.common.languageLabel} />
            <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full border border-[#d4a853]/30 bg-[#d4a853]/10 text-[11px] text-[#e0b96a] font-medium whitespace-nowrap">
              {admin.permissions.length} {dict.admin.activePermissions}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] lg:pb-8 max-w-[1600px] w-full mx-auto sanctuary-enter">
          {children}
        </main>

        {/* Mobile Superadmin Quick-Nav Bottom Bar */}
        <nav
          aria-label="Admin mobile quick navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#332b24] bg-[#1a1613]/95 backdrop-blur-lg safe-bottom"
        >
          <div className="grid grid-cols-5 h-[58px]">
            {[
              { href: '/superadmin', label: 'Overview', icon: LayoutDashboard, exact: true },
              { href: '/superadmin/scriptures', label: 'Scriptures', icon: BookOpen, exact: false },
              { href: '/superadmin/users', label: 'Users', icon: Users, exact: false },
              { href: '/superadmin/bulk', label: 'Bulk', icon: Database, exact: false },
            ].map((item) => {
              const Icon = item.icon;
              const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] min-h-[48px] transition-colors ${
                    active ? 'text-[#e0b96a] font-semibold' : 'text-[#a69684] hover:text-[#f2eae0]'
                  }`}
                >
                  {active && <span aria-hidden="true" className="absolute top-0 w-7 h-[2px] rounded-full bg-[#d4a853]" />}
                  <Icon className="w-[18px] h-[18px]" />
                  <span className="truncate max-w-[60px]">{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="More admin sections"
              className="flex flex-col items-center justify-center gap-0.5 text-[10px] min-h-[48px] text-[#a69684] hover:text-[#f2eae0] transition-colors"
            >
              <Menu className="w-[18px] h-[18px]" />
              <span>More</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
