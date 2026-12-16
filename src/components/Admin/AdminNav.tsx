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
    <nav className="admin-nav sticky top-0 z-[60] border-b border-gray-200 bg-white shadow-lg">
      <div className="px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/admin"
            className="shrink-0 whitespace-nowrap bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-xl font-bold text-transparent sm:text-2xl"
          >
            Admin Panel
          </Link>
          <div className="flex shrink-0 items-center gap-3">
            <Link href="/" className="whitespace-nowrap text-sm font-medium text-gray-600 hover:text-gray-900">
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
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'text-gray-700 hover:bg-gray-100'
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
