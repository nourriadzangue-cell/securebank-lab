'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { Logo } from './Logo';

const NAV_LINKS = [
  { href: '/', label: 'Accueil' },
  { href: '/services', label: 'Nos services' },
  { href: '/security', label: 'Sécurité' },
  { href: '/about', label: 'À propos' },
  { href: '/contact', label: 'Contact' },
];

export function PublicHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#DCDCE5] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Logo />

        <nav className="hidden items-center gap-7 lg:flex" aria-label="Navigation principale">
          {NAV_LINKS.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? 'text-[#F15B43]'
                    : 'text-[#20232B] hover:text-[#F15B43]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <Link
            href="/login"
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#20232B] transition-colors hover:bg-[#F5F5F5]"
          >
            Se connecter
          </Link>
          <Link
            href="/register"
            className="rounded-xl bg-[#F15B43] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#E04B33]"
          >
            Devenir client
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-xl border border-[#DCDCE5] p-2 text-[#20232B] transition-colors hover:bg-[#F5F5F5] lg:hidden"
          aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#DCDCE5] bg-white px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-2" aria-label="Navigation mobile">
            {NAV_LINKS.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#FDEEEB] text-[#F15B43]'
                      : 'text-[#20232B] hover:bg-[#F5F5F5]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-3 flex flex-col gap-2 border-t border-[#DCDCE5] pt-3">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl border border-[#DCDCE5] px-4 py-2.5 text-center text-sm font-semibold text-[#20232B] hover:bg-[#F5F5F5]"
              >
                Se connecter
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl bg-[#F15B43] px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-[#E04B33]"
              >
                Devenir client
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
