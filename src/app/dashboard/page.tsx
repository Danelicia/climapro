'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Flame,
  MessageCircle,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/ui/StatusBadge';
import { daysUntilDate, formatCurrency, formatDateBR, hoursSince } from '@/lib/format';
import { DashboardBundle, fetchDashboardBundle } from '@/lib/repository';
import {
  buildCleaningReminderWhatsApp,
  buildFollowUpColdQuoteWhatsApp,
} from '@/lib/whatsapp';

export default function DashboardPage() {
  const router = useRouter();
  const [bundle, setBundle] = useState<DashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchDashboardBundle()
      .then((data) => {
        if (!active) return;
        if (!data.authenticated) {
          router.replace('/login');
          return;
        }
        if (!data.profile || !data.profile.company_name) {
          router.replace('/ativar');
          return;
        }
        setBundle(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const metrics = useMemo(() => {
    if (!bundle) {
      return {
        orcadoNoMes: 0,
        orcadoCount: 0,
        recebidoNoPix: 0,
        pagoCount: 0,
        coldQuotes: [],
        cleaningDue: [],
      };
    }

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const ordersThisMonth = bundle.orders.filter((o) => {
      const d = new Date(o.created_at);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    });

    const orcadoNoMes = ordersThisMonth.reduce(
      (sum, o) => sum + Number(o.total_amount || 0),
      0
    );

    const paidOrders = bundle.orders.filter((o) => o.payment_status === 'pago');
    const recebidoNoPix = paidOrders.reduce(
      (sum, o) => sum + Number(o.total_amount || 0),
      0
    );

    // 1. Orçamentos Esfriando: status 'orcamento' criados há mais de 24h
    const coldQuotes = bundle.orders.filter(
      (o) => o.status === 'orcamento' && hoursSince(o.created_at) >= 24
    );

    // 2. Hora da Higienização (6 meses): concluídos com next_cleaning_date vencida ou <= 15 dias
    const cleaningDue = bundle.orders
      .filter((o) => {
        if (o.status !== 'concluido' || !o.next_cleaning_date) return false;
        const diffDays = daysUntilDate(o.next_cleaning_date);
        return diffDays !== null && diffDays <= 15;
      })
      .sort((a, b) => {
        const da = daysUntilDate(a.next_cleaning_date) ?? 999;
        const db = daysUntilDate(b.next_cleaning_date) ?? 999;
        return da - db;
      });

    return {
      orcadoNoMes,
      orcadoCount: ordersThisMonth.length,
      recebidoNoPix,
      pagoCount: paidOrders.length,
      coldQuotes,
      cleaningDue,
    };
  }, [bundle]);

  if (loading || !bundle) {
    return (
      <AppShell title="Painel Financeiro e Campo">
        <div className="space-y-3 py-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="h-28 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
            <div className="h-28 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
          </div>
          <div className="h-14 animate-pulse rounded-2xl bg-[#0284C7]/20" />
          <div className="h-40 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
        </div>
      </AppShell>
    );
  }

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  const companyName = bundle.profile?.company_name || 'ClimaPro';

  return (
    <AppShell
      companyName={companyName}
      subtitle="Visão de Campo e Caixa"
      rightSlot={
        <Link
          href="/os"
          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
        >
          {bundle.orders.length} OS
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      }
    >
      <div className="space-y-5">
        {/* Topo: 2 Cards Financeiros Claros */}
        <section aria-label="Resumo financeiro" className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Orçado no Mês
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0284C7]">
                <TrendingUp className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-xl font-extrabold tracking-tight text-[#0F172A] tabular-nums sm:text-2xl">
              {formatCurrency(metrics.orcadoNoMes)}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-slate-500">
              {metrics.orcadoCount}{' '}
              {metrics.orcadoCount === 1 ? 'proposta no mês' : 'propostas no mês'}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-[#15803D]">
                Recebido no Pix
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-[#16A34A]">
                <Wallet className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-xl font-extrabold tracking-tight text-[#16A34A] tabular-nums sm:text-2xl">
              {formatCurrency(metrics.recebidoNoPix)}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-emerald-700">
              {metrics.pagoCount}{' '}
              {metrics.pagoCount === 1 ? 'serviço pago' : 'serviços pagos'}
            </p>
          </div>
        </section>

        {/* Botão Principal de Destaque */}
        <Link
          href="/orcamento/novo"
          className="flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#0284C7] px-5 py-4 text-base font-extrabold text-white shadow-sm transition hover:bg-[#0369A1] active:scale-[0.99]"
        >
          <Plus className="h-6 w-6 stroke-[2.6]" />
          + Novo Orçamento em 15s
        </Link>

        {/* Lista Acionável 1: Orçamentos Esfriando (+24h sem aprovação) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <Flame className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-[#0F172A]">
                  Orçamentos Esfriando (+24h)
                </h2>
                <p className="text-xs text-slate-500">
                  Recupere vendas paradas com 1 toque no WhatsApp
                </p>
              </div>
            </div>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-900">
              {metrics.coldQuotes.length}
            </span>
          </div>

          {metrics.coldQuotes.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-center">
              <CheckCircle2 className="mx-auto h-6 w-6 text-[#16A34A]" />
              <p className="mt-1.5 text-sm font-bold text-slate-800">
                Nenhum orçamento esfriando!
              </p>
              <p className="text-xs text-slate-500">
                Propostas abertas há mais de 24h sem resposta aparecem aqui.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {metrics.coldQuotes.map((quote) => {
                const clientName = quote.client?.name || 'Cliente';
                const clientPhone = quote.client?.whatsapp || '';
                const publicUrl = `${origin}/p/${quote.public_slug}`;
                const hrs = hoursSince(quote.created_at);
                const waHref = buildFollowUpColdQuoteWhatsApp({
                  clientPhone,
                  clientName,
                  companyName,
                  totalAmount: quote.total_amount,
                  publicUrl,
                });

                return (
                  <div
                    key={quote.id}
                    className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/os/${quote.id}`}
                          className="block truncate text-base font-bold text-[#0F172A] hover:text-[#0284C7]"
                        >
                          {clientName}
                        </Link>
                        {quote.client?.equipment_info && (
                          <p className="truncate text-xs font-medium text-slate-600">
                            {quote.client.equipment_info}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-full bg-amber-50 border border-amber-300 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                        há {hrs}h
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                      <div>
                        <span className="text-[11px] font-semibold uppercase text-slate-400">
                          Valor Proposto
                        </span>
                        <p className="text-lg font-extrabold text-[#0F172A] tabular-nums">
                          {formatCurrency(quote.total_amount)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/os/${quote.id}`}
                          className="flex min-h-[48px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                        >
                          Ver OS
                        </Link>
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] px-4 text-sm font-bold text-white shadow-2xs transition hover:bg-[#15803D]"
                        >
                          <MessageCircle className="h-4 w-4" />
                          Cobrar no WhatsApp
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Lista Acionável 2: Hora da Higienização (6 meses) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0284C7]">
                <CalendarClock className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-[#0F172A]">
                  Hora da Higienização (6 meses)
                </h2>
                <p className="text-xs text-slate-500">
                  Clientes vencidos ou vencendo nos próximos 15 dias
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-xs font-extrabold text-[#0369A1]">
              {metrics.cleaningDue.length}
            </span>
          </div>

          {metrics.cleaningDue.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-center">
              <Sparkles className="mx-auto h-6 w-6 text-[#0284C7]" />
              <p className="mt-1.5 text-sm font-bold text-slate-800">
                Ciclos de limpeza em dia
              </p>
              <p className="text-xs text-slate-500">
                Ao concluir qualquer OS, agendamos o retorno automático em 180 dias.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {metrics.cleaningDue.map((order) => {
                const clientName = order.client?.name || 'Cliente';
                const clientPhone = order.client?.whatsapp || '';
                const equip = order.client?.equipment_info || '';
                const diff = daysUntilDate(order.next_cleaning_date) ?? 0;
                const isOverdue = diff < 0;

                const waHref = buildCleaningReminderWhatsApp({
                  clientPhone,
                  clientName,
                  companyName,
                  equipmentInfo: equip,
                });

                return (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/os/${order.id}`}
                          className="block truncate text-base font-bold text-[#0F172A] hover:text-[#0284C7]"
                        >
                          {clientName}
                        </Link>
                        {equip && (
                          <p className="truncate text-xs font-medium text-slate-600">
                            {equip}
                          </p>
                        )}
                      </div>

                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          isOverdue
                            ? 'border border-red-300 bg-red-50 text-red-800'
                            : 'border border-sky-300 bg-sky-50 text-[#0369A1]'
                        }`}
                      >
                        {isOverdue && <AlertTriangle className="h-3 w-3" />}
                        {isOverdue
                          ? `Vencida há ${Math.abs(diff)}d`
                          : diff === 0
                          ? 'Vence hoje'
                          : `Vence em ${diff}d`}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                      <div className="text-xs text-slate-500">
                        Ciclo:{' '}
                        <strong className="text-slate-800">
                          {formatDateBR(order.next_cleaning_date)}
                        </strong>
                      </div>

                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] px-4 text-sm font-bold text-white shadow-2xs transition hover:bg-[#15803D]"
                      >
                        <MessageCircle className="h-4 w-4" />
                        Chamar no WhatsApp
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Últimas Ordens Rápidas */}
        {bundle.orders.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#0F172A]">
                Últimas Ordens e Propostas
              </h2>
              <Link
                href="/os"
                className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0284C7]"
              >
                Ver todas
                <ChevronRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="space-y-2">
              {bundle.orders.slice(0, 3).map((order) => (
                <Link
                  key={order.id}
                  href={`/os/${order.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs transition hover:border-[#0284C7]/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#0F172A]">
                      {order.client?.name || 'Cliente'}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <OrderStatusBadge status={order.status} />
                      {order.status !== 'orcamento' && (
                        <PaymentStatusBadge status={order.payment_status} />
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-base font-extrabold text-[#0F172A] tabular-nums">
                      {formatCurrency(order.total_amount)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatDateBR(order.created_at)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
