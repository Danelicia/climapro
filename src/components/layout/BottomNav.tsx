'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ClipboardList, Home, PlusCircle, Settings } from 'lucide-react';

const NAV_ITEMS = [
  {
    href: '/dashboard',
    label: 'Início',
    icon: Home,
    match: (path: string) => path === '/dashboard',
  },
  {
    href: '/orcamento/novo',
    label: '+ Orçar',
    icon: PlusCircle,
    highlight: true,
    match: (path: string) => path.startsWith('/orcamento'),
  },
  {
    href: '/os',
    label: 'Ordens (OS)',
    icon: ClipboardList,
    match: (path: string) => path.startsWith('/os'),
  },
  {
    href: '/ajustes',
    label: 'Ajustes',
    icon: Settings,
    match: (path: string) => path.startsWith('/ajustes'),
  },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegação principal"
      className="pb-safe-nav fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-md"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 px-1.5 py-1.5">
        {NAV_ITEMS.map((item) => {
          const active = item.match(pathname);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-xs font-semibold transition ${
                active
                  ? 'bg-[#E0F2FE] text-[#0284C7]'
                  : item.highlight
                  ? 'text-[#0284C7] hover:bg-slate-100'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`h-5 w-5 ${
                  active || item.highlight ? 'stroke-[2.4]' : 'stroke-[2]'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
