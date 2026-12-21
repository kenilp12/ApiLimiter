import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  KeyRound,
  SlidersHorizontal,
  PlayCircle,
  BarChart3,
  ShieldAlert,
  Settings,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Shield
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/keys', label: 'API Keys', icon: KeyRound },
  { to: '/policies', label: 'Rate Limit Policies', icon: SlidersHorizontal },
  { to: '/playground', label: 'API Playground', icon: PlayCircle },
  { to: '/analytics', label: 'Request Analytics', icon: BarChart3 },
  { to: '/blocked', label: 'Blocked Requests', icon: ShieldAlert },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const Sidebar = ({
  isMobileOpen = false,
  onCloseMobile = () => {},
  isCollapsed = false,
  onToggleCollapsed = () => {},
}) => {
  return (
    <>
      {/* Mobile overlay backdrop */}
      <div
        className={`fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm transition-opacity duration-300 md:hidden ${
          isMobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />

      {/* Single reusable sidebar: slide-in drawer on mobile, collapsible inline rail on tablet/desktop */}
      <aside
        id="sidebar-navigation"
        aria-label="Main navigation"
        className={[
          'fixed inset-y-0 left-0 z-50 flex flex-col justify-between w-64 max-w-[82vw]',
          'border-r border-slate-200 dark:border-slate-800',
          'bg-white dark:bg-slate-900 md:bg-white/60 md:dark:bg-slate-900/60 backdrop-blur-md',
          'transition-all duration-300 ease-in-out overflow-y-auto shrink-0',
          // Mobile drawer slide transform
          isMobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full',
          // Tablet & desktop sticky rail
          'md:sticky md:top-16 md:h-[calc(100vh-4rem)] md:translate-x-0 md:z-20 md:shadow-none',
          isCollapsed ? 'md:w-[76px]' : 'md:w-64',
        ].join(' ')}
      >
        {/* Top section: mobile header + desktop collapse header + nav links */}
        <div className="flex flex-col">
          {/* Mobile drawer header with brand & close button */}
          <div className="flex md:hidden items-center justify-between px-4 h-16 border-b border-slate-200 dark:border-slate-800 shrink-0">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center text-white shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                API Rate Limiter
              </span>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation items */}
          <nav className={`p-3 space-y-1.5 ${isCollapsed ? 'md:px-2.5' : 'md:p-4'}`}>
            <div
              className={`flex items-center px-2 py-1.5 ${
                isCollapsed ? 'md:justify-center' : 'justify-between'
              }`}
            >
              <span
                className={`text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 whitespace-nowrap ${
                  isCollapsed ? 'md:hidden' : ''
                }`}
              >
                Platform Menu
              </span>
              <button
                type="button"
                onClick={onToggleCollapsed}
                aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!isCollapsed}
                title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden md:inline-flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            </div>

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={onCloseMobile}
                  title={isCollapsed ? item.label : undefined}
                  aria-label={item.label}
                  className={({ isActive }) =>
                    [
                      'flex items-center rounded-xl text-sm font-medium transition-all',
                      isCollapsed
                        ? 'px-3.5 py-2.5 space-x-3 md:px-0 md:justify-center md:space-x-0 md:h-10 md:w-10 md:mx-auto'
                        : 'px-3.5 py-2.5 space-x-3',
                      isActive
                        ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400 font-semibold shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60',
                    ].join(' ')
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className={`truncate ${isCollapsed ? 'md:hidden' : ''}`}>
                    {item.label}
                  </span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom Redis Shared State Info card */}
        <div className="p-3 shrink-0">
          {isCollapsed ? (
            <div
              className="hidden md:flex items-center justify-center p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60"
              title="Distributed Redis — Atomic Lua operations with multi-instance shared state"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            </div>
          ) : null}
          <div
            className={`p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs ${
              isCollapsed ? 'md:hidden' : ''
            }`}
          >
            <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2">
              <span className="truncate">Distributed Redis</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            </div>
            <p className="mt-1 text-slate-500 dark:text-slate-400 leading-relaxed">
              Atomic Lua operations with multi-instance shared state
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};
