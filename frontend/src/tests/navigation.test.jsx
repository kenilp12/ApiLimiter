import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { username: 'admin', role: 'ROLE_ADMIN', email: 'admin@example.com' },
    logout: vi.fn(),
  }),
}));

vi.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    theme: 'dark',
    toggleTheme: vi.fn(),
  }),
}));

const renderLayout = () => {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<div>Overview Content</div>} />
          <Route path="keys" element={<div>API Keys Content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
};

describe('Responsive AppLayout & Collapsible Sidebar', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.style.overflow = '';
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1280,
    });
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query.includes('768px'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }));
  });

  it('opens mobile drawer via hamburger, locks scroll, and closes via Escape', () => {
    renderLayout();

    const sidebar = screen.getByRole('complementary', { name: /main navigation/i });
    const hamburger = screen.getByRole('button', { name: /open navigation menu/i });

    expect(sidebar.className).toContain('-translate-x-full');
    expect(document.body.style.overflow).toBe('');

    fireEvent.click(hamburger);
    expect(sidebar.className).toContain('translate-x-0');
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(sidebar.className).toContain('-translate-x-full');
    expect(document.body.style.overflow).toBe('');
  });

  it('closes mobile drawer when clicking close button or navigation link', () => {
    renderLayout();

    const sidebar = screen.getByRole('complementary', { name: /main navigation/i });
    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }));
    expect(sidebar.className).toContain('translate-x-0');

    // Close via nav link
    fireEvent.click(screen.getByRole('link', { name: /api keys/i }));
    expect(sidebar.className).toContain('-translate-x-full');
    expect(screen.getByText('API Keys Content')).toBeInTheDocument();

    // Reopen and close via X button inside drawer
    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }));
    expect(sidebar.className).toContain('translate-x-0');
    const closeButtons = screen.getAllByRole('button', { name: /close navigation menu/i });
    fireEvent.click(closeButtons[closeButtons.length - 1]);
    expect(sidebar.className).toContain('-translate-x-full');
  });

  it('collapses and expands desktop sidebar and persists preference', () => {
    renderLayout();

    const sidebar = screen.getByRole('complementary', { name: /main navigation/i });
    expect(sidebar.className).toContain('md:w-64');

    const collapseBtn = screen.getByRole('button', { name: /collapse sidebar/i });
    fireEvent.click(collapseBtn);
    expect(sidebar.className).toContain('md:w-[76px]');
    expect(localStorage.getItem('arl_sidebar_collapsed')).toBe('true');

    const expandBtn = screen.getByRole('button', { name: /expand sidebar/i });
    fireEvent.click(expandBtn);
    expect(sidebar.className).toContain('md:w-64');
    expect(localStorage.getItem('arl_sidebar_collapsed')).toBe('false');
  });

  it('defaults sidebar to collapsed on tablet viewports (768px–1023px)', () => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 800,
    });
    renderLayout();
    const sidebar = screen.getByRole('complementary', { name: /main navigation/i });
    expect(sidebar.className).toContain('md:w-[76px]');
  });
});
