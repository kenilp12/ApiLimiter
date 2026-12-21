import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { Moon, Sun, Shield, LogOut, Menu } from 'lucide-react';

export const Navbar = ({ isMobileOpen = false, onToggleMobile }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-2">
      {/* Left: Hamburger (mobile), Brand logo & title */}
      <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
        {onToggleMobile && (
          <button
            type="button"
            onClick={onToggleMobile}
            aria-label={isMobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileOpen}
            aria-controls="sidebar-navigation"
            className="md:hidden p-2 -ml-1 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-brand-500/20 shrink-0">
          <Shield className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>

        <div className="min-w-0">
          <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight truncate">
            API Rate Limiter
          </h1>
          <p className="hidden min-[380px]:block text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
            Distributed Platform
          </p>
        </div>

        {/* Distributed Gateway Status badge */}
        <span className="hidden sm:inline-flex items-center space-x-1.5 ml-2 lg:ml-4 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0 whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>Gateway Active</span>
        </span>
        {/* Compact status dot on mobile */}
        <span
          className="inline-flex sm:hidden items-center justify-center w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"
          title="Gateway Active"
          aria-label="Gateway Active"
        />
      </div>

      {/* Right actions: Theme toggle and User profile */}
      <div className="flex items-center space-x-1.5 sm:space-x-3 shrink-0">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
        >
          {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-slate-600" />}
        </button>

        {user && (
          <div className="flex items-center space-x-1.5 sm:space-x-3 pl-2 sm:pl-3 border-l border-slate-200 dark:border-slate-800 shrink-0">
            <div className="text-right hidden md:block max-w-[140px]">
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {user.username}
              </div>
              <div className="text-xs text-brand-600 dark:text-brand-400 font-medium truncate">
                {user.role === 'ROLE_ADMIN' ? 'Administrator' : 'Developer'}
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title={`Logout (${user.username})`}
              aria-label="Logout"
              className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
