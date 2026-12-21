import React, { useState, useEffect, useCallback } from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

const SIDEBAR_STORAGE_KEY = 'arl_sidebar_collapsed';

const getInitialCollapsed = () => {
  if (typeof window === 'undefined') return false;
  // On tablet (768-1023px), default to collapsed so main content gets full width
  if (window.innerWidth < 1024) return true;
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};

export const AppLayout = () => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(getInitialCollapsed);

  const toggleMobile = useCallback(() => {
    setIsMobileOpen((prev) => !prev);
  }, []);

  const closeMobile = useCallback(() => {
    setIsMobileOpen(false);
  }, []);

  const toggleCollapsed = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        if (window.innerWidth >= 1024) {
          localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
        }
      } catch {
        // ignore storage failures
      }
      return next;
    });
  }, []);

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen]);

  // Prevent background scrolling while mobile drawer is open
  useEffect(() => {
    if (isMobileOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
    return undefined;
  }, [isMobileOpen]);

  // Close mobile drawer when viewport widens to tablet/desktop
  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 768px)');
    const handleChange = (e) => {
      if (e.matches) {
        setIsMobileOpen(false);
      }
    };
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Navbar isMobileOpen={isMobileOpen} onToggleMobile={toggleMobile} />
      <div className="flex flex-1 min-w-0">
        <Sidebar
          isMobileOpen={isMobileOpen}
          onCloseMobile={closeMobile}
          isCollapsed={isCollapsed}
          onToggleCollapsed={toggleCollapsed}
        />
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
