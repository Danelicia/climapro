'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Snowflake } from 'lucide-react';
import { fetchDashboardBundle } from '@/lib/repository';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    let mounted = true;
    fetchDashboardBundle()
      .then((bundle) => {
        if (!mounted) return;
        if (!bundle.authenticated) {
          router.replace('/login');
        } else if (!bundle.profile || !bundle.profile.company_name) {
          router.replace('/ativar');
        } else {
          router.replace('/dashboard');
        }
      })
      .catch(() => {
        if (mounted) router.replace('/login');
      });

    return () => {
      mounted = false;
    };
  }, [router]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F8FAFC] px-6 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0284C7] text-white shadow-sm">
        <Snowflake className="h-7 w-7 animate-spin" />
      </div>
      <p className="text-base font-bold text-[#0F172A]">Carregando ClimaPro...</p>
      <p className="mt-1 text-xs text-slate-500">Preparando seu painel de campo</p>
    </div>
  );
}
