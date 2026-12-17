'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Plus, Search, Wind } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency, formatDateBR } from '@/lib/format';
import { DashboardBundle, fetchDashboardBundle } from '@/lib/repository';
import { QuoteOrderStatus } from '@/lib/types';

export default function OrdersListPage() {
  const router = useRouter();
  const [bundle, setBundle] = useState<DashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'todas' | QuoteOrderStatus>('todas');
  const [query, setQuery] = useState('');

  useEffect(() => {
    fetchDashboardBundle()
      .then((data) => {
        if (!data.authenticated) {
          router.replace('/login');
          return;
        }
        setBundle(data);
      })
      .finally(() => setLoading(false));
  }, [router]);

  const filteredOrders = useMemo(() => {
    if (!bundle) return [];
    return bundle.orders.filter((order) => {
      if (filter !== 'todas' && order.status !== filter) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      const name = (order.client?.name || '').toLowerCase();
      const equip = (order.client?.equipment_info || '').toLowerCase();
      const slug = order.public_slug.toLowerCase();
      return name.includes(q) || equip.includes(q) || slug.includes(q);
    });
  }, [bundle, filter, query]);

  return (
    <AppShell
      title="Ordens de Serviço e Orçamentos"
      companyName={bundle?.profile?.company_name}
      rightSlot={
        <Link
          href="/orcamento/novo"
          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#0284C7] px-3 text-xs font-bold text-white"
        >
          <Plus className="h-4 w-4" />
          Novo
        </Link>
      }
    >
      <div className="space-y-4">
        {/* Busca rápida */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar cliente, aparelho ou código..."
            className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-white pr-4 pl-10 text-sm font-medium text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
          />
        </div>

        {/* Filtros de 1 toque */}
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { id: 'todas', label: 'Todas' },
              { id: 'orcamento', label: 'Orçamentos' },
              { id: 'aprovado', label: 'Aprovadas' },
              { id: 'concluido', label: 'Concluídas' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[44px] cursor-pointer rounded-xl border px-2 text-xs font-bold transition ${
                filter === tab.id
                  ? 'border-[#0284C7] bg-[#0284C7] text-white shadow-2xs'
                  : 'border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm font-medium text-slate-500">
            Carregando ordens...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center">
            <p className="text-base font-bold text-slate-800">
              Nenhuma ordem encontrada
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Crie um novo orçamento em 15 segundos para começar.
            </p>
            <Link
              href="/orcamento/novo"
              className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#0284C7] px-5 text-sm font-bold text-white"
            >
              <Plus className="h-4 w-4" />
              Criar Orçamento
            </Link>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredOrders.map((order) => (
              <Link
                key={order.id}
                href={`/os/${order.id}`}
                className="block rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs transition hover:border-[#0284C7]/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-base font-extrabold text-[#0F172A]">
                      {order.client?.name || 'Cliente'}
                    </p>
                    {order.client?.equipment_info && (
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs font-medium text-slate-600">
                        <Wind className="h-3.5 w-3.5 shrink-0 text-[#0284C7]" />
                        <span className="truncate">{order.client.equipment_info}</span>
                      </p>
                    )}
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <OrderStatusBadge status={order.status} />
                    <PaymentStatusBadge status={order.payment_status} />
                  </div>

                  <div className="text-right">
                    <p className="text-base font-extrabold text-[#0F172A] tabular-nums">
                      {formatCurrency(order.total_amount)}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      {formatDateBR(order.created_at)}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
