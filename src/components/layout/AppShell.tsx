'use client';

import Link from 'next/link';
import { Snowflake } from 'lucide-react';
import { BottomNav } from './BottomNav';

interface AppShellProps {
  title?: string;
  subtitle?: string;
  companyName?: string;
  rightSlot?: React.ReactNode;
  hideBottomNav?: boolean;
  children: React.ReactNode;
}

export function AppShell({
  title,
  subtitle,
  companyName,
  rightSlot,
  hideBottomNav = false,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-dvh bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-4 py-3">
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0284C7] text-white shadow-xs">
              <Snowflake className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-extrabold tracking-tight text-[#0F172A]">
                  ClimaPro
                </span>
                {companyName && (
                  <span className="truncate rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                    {companyName}
                  </span>
                )}
              </div>
              {(title || subtitle) && (
                <p className="truncate text-xs font-medium text-slate-500">
                  {title || subtitle}
                </p>
              )}
            </div>
          </Link>

          {rightSlot && <div className="shrink-0">{rightSlot}</div>}
        </div>
      </header>

      <main
        className={`mx-auto w-full max-w-md px-4 pt-4 ${
          hideBottomNav ? 'pb-10' : 'safe-bottom'
        }`}
      >
        {children}
      </main>

      {!hideBottomNav && <BottomNav />}
    </div>
  );
}
