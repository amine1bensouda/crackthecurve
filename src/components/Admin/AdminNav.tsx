'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useState } from 'react';

export default function AdminNav() {
  const router = useRouter();
  const pathname = usePathname();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST' });
      router.push('/admin/login');
      router.refresh();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setLoggingOut(false);
    }
  };

  const navItems = [
    { href: '/admin', label: 'Tableau de bord', icon: '📊' },
    { href: '/admin/courses', label: 'Cours', icon: '📚' },
    { href: '/admin/modules', label: 'Modules', icon: '📦' },
    { href: '/admin/lessons', label: 'Leçons', icon: '📄' },
    { href: '/admin/quizzes', label: 'Quiz', icon: '📝' },
    { href: '/admin/display-issues', label: 'Problèmes d’affichage', icon: '⚠️' },
    { href: '/admin/sync', label: 'Sync premium', icon: '🔄' },
    { href: '/admin/blogs', label: 'Blogs', icon: '📰' },
    { href: '/admin/pages', label: 'Pages', icon: '📄' },
    { href: '/admin/exams-page', label: 'Page examens', icon: '🎯' },
  ];

  const isActive = (href: string) =>
    href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav className="admin-nav sticky top-0 z-[60] border-b border-white/10 bg-[#080810]/98 shadow-[0_8px_32px_rgba(0,0,0,0.55)] backdrop-blur-xl">
      <div className="px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/admin"
            className="shrink-0 whitespace-nowrap text-xl font-semibold tracking-wide text-[#eeeaf4] sm:text-2xl"
          >
            <span className="text-[#f5c14a]">Admin</span> Panel
          </Link>
          <div className="flex shrink-0 items-center gap-3">
            <Link href="/" className="whitespace-nowrap text-sm font-medium text-[rgba(238,234,244,0.65)] hover:text-[#eeeaf4]">
              Voir le site
            </Link>
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="whitespace-nowrap rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
            >
              {loggingOut ? 'Déconnexion…' : 'Déconnexion'}
            </button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-all ${
                isActive(item.href)
                  ? 'bg-[#f5c14a]/15 text-[#f5c14a]'
                  : 'text-[rgba(238,234,244,0.75)] hover:bg-white/5 hover:text-[#eeeaf4]'
              }`}
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
