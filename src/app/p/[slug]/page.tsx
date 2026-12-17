import { notFound } from 'next/navigation';
import {
  CalendarClock,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Snowflake,
  Wind,
} from 'lucide-react';
import { PixPaymentCard } from '@/components/pix/PixPaymentCard';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency, formatDateBR } from '@/lib/format';
import { getLocalPublicProposalBySlug } from '@/lib/local-store-server';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { PublicProposalPayload } from '@/lib/types';
import { buildClientApproveWhatsApp } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

async function loadPublicProposal(slug: string): Promise<PublicProposalPayload | null> {
  if (!isSupabaseConfigured()) {
    return getLocalPublicProposalBySlug(slug);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase.rpc('get_public_proposal', {
    p_slug: slug,
  });

  if (error || !data) return null;
  return data as PublicProposalPayload;
}

export default async function PublicProposalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const proposal = await loadPublicProposal(slug);

  if (!proposal) {
    notFound();
  }

  const { order, client, profile } = proposal;
  const totalAmount = Number(order.total_amount || 0);
  const warrantyDays = Number(profile.warranty_days || 90);

  const approveWaUrl = buildClientApproveWhatsApp({
    techPhone: profile.phone,
    companyName: profile.company_name,
    clientName: client.name,
    equipmentInfo: client.equipment_info,
    totalAmount,
    slug: order.public_slug.toUpperCase(),
  });

  return (
    <div className="min-h-dvh bg-[#F8FAFC] px-4 py-6 text-[#0F172A]">
      <div className="mx-auto max-w-lg space-y-4">
        {/* Documento Profissional Principal */}
        <article className="overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-sm">
          {/* Faixa Superior Azul Frio */}
          <div className="h-2 w-full bg-[#0284C7]" />

          {/* Cabeçalho do Técnico / Empresa */}
          <header className="border-b border-[#E2E8F0] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                {profile.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.logo_url}
                    alt={profile.company_name}
                    className="h-14 w-14 shrink-0 rounded-2xl border border-[#E2E8F0] bg-white object-contain p-1.5 shadow-2xs"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0284C7] text-white shadow-xs">
                    <Snowflake className="h-7 w-7" />
                  </div>
                )}

                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7]">
                    {order.status === 'orcamento'
                      ? 'Proposta Comercial'
                      : 'Ordem de Serviço & Garantia'}
                  </p>
                  <h1 className="truncate text-xl font-extrabold tracking-tight text-[#0F172A]">
                    {profile.company_name || 'Especialista em Climatização'}
                  </h1>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-medium text-slate-500">
                    {profile.city && <span>{profile.city}</span>}
                    {profile.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {profile.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <OrderStatusBadge status={order.status} />
                {order.status !== 'orcamento' && (
                  <PaymentStatusBadge status={order.payment_status} />
                )}
              </div>
              <div className="text-right text-xs font-semibold text-slate-500">
                <span>Cód. #{order.public_slug.toUpperCase()}</span> •{' '}
                <span>{formatDateBR(order.created_at)}</span>
              </div>
            </div>
          </header>

          {/* Dados do Cliente e Equipamento */}
          <section className="border-b border-[#E2E8F0] p-5 sm:p-6">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Cliente & Equipamento
            </h2>
            <p className="mt-1.5 text-lg font-extrabold text-[#0F172A]">
              {client.name}
            </p>

            {client.equipment_info && (
              <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-sky-200 bg-[#E0F2FE]/55 px-3.5 py-2.5 text-sm font-bold text-[#0369A1]">
                <Wind className="h-4 w-4 shrink-0 text-[#0284C7]" />
                <span>{client.equipment_info}</span>
              </div>
            )}

            {client.address && (
              <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>{client.address}</span>
              </p>
            )}
          </section>

          {/* Lista Detalhada de Serviços e Valores */}
          <section className="border-b border-[#E2E8F0] p-5 sm:p-6">
            <h2 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Serviços Especificados
            </h2>

            <div className="divide-y divide-slate-100">
              {(order.items || []).map((item, idx) => {
                const subtotal = Number(item.qty) * Number(item.unit_price);
                return (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-start justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0F172A]">{item.name}</p>
                      <p className="mt-0.5 text-xs font-medium text-slate-500 tabular-nums">
                        {item.qty} un. × {formatCurrency(item.unit_price)}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-extrabold text-[#0F172A] tabular-nums">
                      {formatCurrency(subtotal)}
                    </p>
                  </div>
                );
              })}
            </div>

            {order.notes && (
              <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-slate-600">
                <strong className="text-slate-800">Condições / Observações Técnicas:</strong>{' '}
                {order.notes}
              </div>
            )}

            <div className="mt-4 flex items-baseline justify-between rounded-2xl bg-[#F8FAFC] px-4 py-3.5 border border-[#E2E8F0]">
              <span className="text-sm font-extrabold uppercase tracking-wide text-slate-600">
                Valor Total
              </span>
              <span className="text-2xl font-extrabold tracking-tight text-[#0F172A] tabular-nums">
                {formatCurrency(totalAmount)}
              </span>
            </div>
          </section>

          {/* Selo de Garantia Digital */}
          <section className="bg-gradient-to-br from-sky-50/80 to-emerald-50/50 p-5 sm:p-6">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0284C7] text-white shadow-xs">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-extrabold text-[#0F172A]">
                    Selo de Garantia Digital — {warrantyDays} Dias
                  </h3>
                  {order.status === 'concluido' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-[#15803D]">
                      <CheckCircle2 className="h-3 w-3" />
                      Ativa
                    </span>
                  )}
                </div>

                {order.status === 'concluido' && order.warranty_until ? (
                  <div className="mt-1.5 space-y-1 text-xs font-medium text-slate-700">
                    <p>
                      Cobertura técnica garantida até{' '}
                      <strong className="text-[#0F172A]">
                        {formatDateBR(order.warranty_until)}
                      </strong>
                      .
                    </p>
                    {order.next_cleaning_date && (
                      <p className="flex items-center gap-1 text-[#0369A1]">
                        <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          Próxima higienização recomendada:{' '}
                          <strong>{formatDateBR(order.next_cleaning_date)}</strong>
                        </span>
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Serviço executado conforme boas práticas de refrigeração, com certificado de garantia digital de{' '}
                    <strong>{warrantyDays} dias</strong> ativado automaticamente após a conclusão.
                  </p>
                )}
              </div>
            </div>
          </section>
        </article>

        {/* Ação Principal de acordo com o Status */}
        {order.status === 'orcamento' && (
          <div className="rounded-3xl border border-emerald-200 bg-white p-5 shadow-sm">
            <p className="mb-3 text-center text-xs font-semibold text-slate-600">
              Tudo certo com a proposta? Aprove com 1 toque para agendar seu atendimento:
            </p>
            <a
              href={approveWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#16A34A] px-5 py-4 text-center text-lg font-extrabold text-white shadow-md transition hover:bg-[#15803D] active:scale-[0.99]"
            >
              <MessageCircle className="h-6 w-6 shrink-0" />
              Aprovar Orçamento no WhatsApp
            </a>
          </div>
        )}

        <PixPaymentCard
          pixKey={profile.pix_key}
          pixKeyType={profile.pix_key_type}
          companyName={profile.company_name}
          city={profile.city || 'São Paulo'}
          amount={totalAmount}
          txId={order.public_slug}
          isPaid={order.payment_status === 'pago'}
          subtitle={
            order.status === 'orcamento'
              ? 'Pix Direto (Pagamento / Sinal)'
              : 'Pagamento Instantâneo via Pix'
          }
        />

        <footer className="pb-6 pt-2 text-center text-xs font-medium text-slate-400">
          Documento digital emitido via <strong className="text-slate-600">ClimaPro</strong>
        </footer>
      </div>
    </div>
  );
}
