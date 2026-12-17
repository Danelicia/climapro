'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Wallet,
  Wind,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { PixPaymentCard } from '@/components/pix/PixPaymentCard';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency, formatDateBR } from '@/lib/format';
import {
  fetchDashboardBundle,
  markOrderPaidPix,
  updateOrderWorkflowStatus,
} from '@/lib/repository';
import { Profile, QuoteOrder, QuoteOrderStatus } from '@/lib/types';
import { buildSendProposalWhatsApp } from '@/lib/whatsapp';

export default function OrderExecutionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);
  const [order, setOrder] = useState<QuoteOrder | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const applyOrderBundle = useCallback(
    (bundle: Awaited<ReturnType<typeof fetchDashboardBundle>>) => {
      if (!bundle.authenticated) {
        router.replace('/login');
        return;
      }
      setProfile(bundle.profile);
      const found = bundle.orders.find((o) => o.id === id) ?? null;
      setOrder(found);
      setLoading(false);
    },
    [id, router]
  );

  const loadOrder = useCallback(async () => {
    const bundle = await fetchDashboardBundle();
    applyOrderBundle(bundle);
  }, [applyOrderBundle]);

  useEffect(() => {
    let active = true;
    fetchDashboardBundle().then((bundle) => {
      if (active) applyOrderBundle(bundle);
    });
    return () => {
      active = false;
    };
  }, [applyOrderBundle]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function handleStatusTransition(nextStatus: QuoteOrderStatus) {
    if (!order) return;
    setBusyAction(true);
    try {
      const warrantyDays = profile?.warranty_days || 90;
      await updateOrderWorkflowStatus(order.id, nextStatus, warrantyDays);
      await loadOrder();
      if (nextStatus === 'aprovado') {
        showToast('Orçamento aprovado! Código Pix liberado na página do cliente.');
      } else if (nextStatus === 'concluido') {
        showToast(
          `Serviço concluído! Garantia de ${warrantyDays} dias e retorno de 180 dias ativados.`
        );
      } else {
        showToast('Status atualizado para Orçamento.');
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleMarkPaidPix() {
    if (!order) return;
    setBusyAction(true);
    try {
      await markOrderPaidPix(order.id);
      await loadOrder();
      showToast('Pagamento Pix registrado! Valor somado ao Dashboard imediatamente.');
    } finally {
      setBusyAction(false);
    }
  }

  if (loading) {
    return (
      <AppShell title="Detalhes da OS">
        <div className="py-16 text-center text-sm font-medium text-slate-500">
          Carregando Ordem de Serviço...
        </div>
      </AppShell>
    );
  }

  if (!order) {
    return (
      <AppShell title="OS não encontrada">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center">
          <p className="text-base font-bold text-slate-800">
            Ordem de Serviço não encontrada
          </p>
          <Link
            href="/os"
            className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#0284C7] px-4 text-sm font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar para Ordens
          </Link>
        </div>
      </AppShell>
    );
  }

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const publicUrl = `${origin}/p/${order.public_slug}`;

  async function handleCopyLink() {
    await navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const waProposalUrl = buildSendProposalWhatsApp({
    clientPhone: order.client?.whatsapp || '',
    clientName: order.client?.name || 'Cliente',
    companyName: profile?.company_name || 'ClimaPro',
    equipmentInfo: order.client?.equipment_info,
    totalAmount: order.total_amount,
    publicUrl,
    warrantyDays: profile?.warranty_days || 90,
  });

  return (
    <AppShell
      title={`OS #${order.public_slug.toUpperCase()}`}
      companyName={profile?.company_name}
      rightSlot={
        <Link
          href="/os"
          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-bold text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Lista
        </Link>
      }
    >
      <div className="space-y-4">
        {toast && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-950 shadow-xs">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
            <span>{toast}</span>
          </div>
        )}

        {/* Cabeçalho Cliente + Valor */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <OrderStatusBadge status={order.status} />
              <PaymentStatusBadge status={order.payment_status} />
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {formatDateBR(order.created_at)}
            </span>
          </div>

          <h1 className="mt-3 text-xl font-extrabold text-[#0F172A]">
            {order.client?.name || 'Cliente'}
          </h1>

          {order.client?.equipment_info && (
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[#0284C7]">
              <Wind className="h-4 w-4 shrink-0" />
              <span>{order.client.equipment_info}</span>
            </p>
          )}

          {order.client?.address && (
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>{order.client.address}</span>
            </p>
          )}

          <div className="mt-4 flex items-baseline justify-between border-t border-slate-100 pt-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total da OS
            </span>
            <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
              {formatCurrency(order.total_amount)}
            </span>
          </div>
        </section>

        {/* Fluxo em 1 Toque: Orçamento -> Aprovado -> Concluído */}
        <section className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Execução em 1 Toque
          </h2>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'orcamento', label: '1. Orçamento' },
                { id: 'aprovado', label: '2. Aprovado' },
                { id: 'concluido', label: '3. Concluído' },
              ] as const
            ).map((step) => (
              <button
                key={step.id}
                type="button"
                disabled={busyAction}
                onClick={() => handleStatusTransition(step.id)}
                className={`min-h-[46px] cursor-pointer rounded-xl border px-2 text-xs font-extrabold transition ${
                  order.status === step.id
                    ? 'border-[#0284C7] bg-[#0284C7] text-white shadow-2xs'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700 hover:bg-slate-100'
                }`}
              >
                {step.label}
              </button>
            ))}
          </div>

          {order.status === 'orcamento' && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => handleStatusTransition('aprovado')}
              className="flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-3.5 text-base font-extrabold text-white shadow-sm transition hover:bg-[#0369A1]"
            >
              <Check className="h-5 w-5 stroke-[2.5]" />
              Aprovar Orçamento e Liberar Pix
            </button>
          )}

          {order.status === 'aprovado' && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => handleStatusTransition('concluido')}
              className="flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-3.5 text-base font-extrabold text-white shadow-sm transition hover:bg-[#0369A1]"
            >
              <ShieldCheck className="h-5 w-5" />
              Concluir OS + Ativar Garantia Digital
            </button>
          )}

          {order.payment_status !== 'pago' ? (
            <button
              type="button"
              disabled={busyAction}
              onClick={handleMarkPaidPix}
              className="flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-3.5 text-base font-extrabold text-white shadow-sm transition hover:bg-[#15803D]"
            >
              <Wallet className="h-5 w-5" />
              Marcar como Pago no Pix
            </button>
          ) : (
            <div className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-extrabold text-[#15803D]">
              <CheckCircle2 className="h-5 w-5" />
              Recebido no Pix • Contabilizado no Caixa
            </div>
          )}
        </section>

        {/* Garantia Digital & Ciclo de Higienização quando Concluído */}
        {order.status === 'concluido' && (
          <section className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#15803D]">
                <ShieldCheck className="h-4 w-4" />
                Garantia Digital
              </div>
              <p className="mt-1 text-base font-extrabold text-emerald-950">
                {formatDateBR(order.warranty_until)}
              </p>
              <p className="text-[11px] font-medium text-emerald-800">
                Cobertura de {profile?.warranty_days || 90} dias
              </p>
            </div>

            <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#0369A1]">
                <CalendarClock className="h-4 w-4" />
                Próxima Limpeza
              </div>
              <p className="mt-1 text-base font-extrabold text-sky-950">
                {formatDateBR(order.next_cleaning_date)}
              </p>
              <p className="text-[11px] font-medium text-sky-800">
                Lembrete automático +180d
              </p>
            </div>
          </section>
        )}

        {/* Itens do Serviço */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <h2 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Itens do Serviço
          </h2>
          <div className="divide-y divide-slate-100">
            {order.items.map((item, idx) => (
              <div
                key={`${item.name}-${idx}`}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[#0F172A]">{item.name}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {item.qty}x de {formatCurrency(item.unit_price)}
                  </p>
                </div>
                <span className="shrink-0 font-extrabold text-[#0F172A] tabular-nums">
                  {formatCurrency(item.qty * item.unit_price)}
                </span>
              </div>
            ))}
          </div>
          {order.notes && (
            <div className="mt-3 rounded-xl bg-[#F8FAFC] p-3 text-xs text-slate-600">
              <strong className="text-slate-800">Observações:</strong> {order.notes}
            </div>
          )}
        </section>

        {/* Link Público e Envio WhatsApp */}
        <section className="space-y-2.5 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Link Público e Cobrança
          </h2>

          <a
            href={waProposalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 text-sm font-extrabold text-white transition hover:bg-[#15803D]"
          >
            <MessageCircle className="h-4 w-4" />
            Enviar Link ao Cliente no WhatsApp
          </a>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#16A34A]" />
                  Link Copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copiar Link
                </>
              )}
            </button>

            <Link
              href={`/p/${order.public_slug}`}
              target="_blank"
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-bold text-[#0284C7] hover:bg-sky-50"
            >
              <ExternalLink className="h-4 w-4" />
              Ver Página Pública
            </Link>
          </div>
        </section>

        {/* QR Code Pix na tela do técnico para cobrar presencialmente se aprovado/concluído */}
        {(order.status === 'aprovado' || order.status === 'concluido') && profile && (
          <PixPaymentCard
            pixKey={profile.pix_key}
            pixKeyType={profile.pix_key_type}
            companyName={profile.company_name}
            city={profile.city || 'São Paulo'}
            amount={order.total_amount}
            txId={order.public_slug}
            isPaid={order.payment_status === 'pago'}
          />
        )}
      </div>
    </AppShell>
  );
}
