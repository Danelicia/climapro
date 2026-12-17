'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  PlusCircle,
  UserCheck,
  UserPlus,
  Wind,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { DEFAULT_AC_SERVICES } from '@/lib/constants';
import { formatCurrency, formatPhoneMask } from '@/lib/format';
import { createExpressQuote, fetchDashboardBundle } from '@/lib/repository';
import { Client, Profile, QuoteItem, QuoteOrder, ServiceCatalogItem } from '@/lib/types';
import { buildSendProposalWhatsApp } from '@/lib/whatsapp';

export default function NovoOrcamentoPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [catalog, setCatalog] = useState<ServiceCatalogItem[]>([]);

  // Toque 1: Cliente existente ou inline
  const [clientMode, setClientMode] = useState<'novo' | 'existente'>('novo');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientWhatsapp, setClientWhatsapp] = useState('');
  const [equipmentInfo, setEquipmentInfo] = useState('');
  const [clientAddress, setClientAddress] = useState('');

  // Toque 2: Itens selecionados
  const [selectedItems, setSelectedItems] = useState<QuoteItem[]>([]);
  const [showCustomItem, setShowCustomItem] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [notes, setNotes] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal de sucesso pós-salvamento
  const [savedOrder, setSavedOrder] = useState<QuoteOrder | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    fetchDashboardBundle()
      .then((bundle) => {
        if (!bundle.authenticated) {
          router.replace('/login');
          return;
        }
        if (!bundle.profile || !bundle.profile.company_name) {
          router.replace('/ativar');
          return;
        }
        setProfile(bundle.profile);
        setClients(bundle.clients);
        if (bundle.clients.length > 0) {
          setSelectedClientId(bundle.clients[0].id);
        }

        const activeServices = bundle.services.filter((s) => s.active);
        if (activeServices.length > 0) {
          setCatalog(activeServices);
        } else {
          setCatalog(
            DEFAULT_AC_SERVICES.map((s, idx) => ({
              id: `default-${idx}`,
              user_id: '',
              name: s.name,
              price: s.price,
              active: true,
            }))
          );
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  const totalAmount = useMemo(
    () =>
      selectedItems.reduce(
        (acc, item) => acc + Number(item.qty) * Number(item.unit_price),
        0
      ),
    [selectedItems]
  );

  function handleTapCatalogService(service: { name: string; price: number }) {
    setSelectedItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.name === service.name);
      if (existingIdx >= 0) {
        return prev.map((item, idx) =>
          idx === existingIdx ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [
        ...prev,
        {
          name: service.name,
          qty: 1,
          unit_price: Number(service.price),
        },
      ];
    });
  }

  function handleAdjustQty(name: string, delta: number) {
    setSelectedItems((prev) =>
      prev
        .map((item) =>
          item.name === name ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  }

  function handleAddCustomItem() {
    const priceNum = parseFloat(customPrice.replace(',', '.'));
    if (!customName.trim() || Number.isNaN(priceNum) || priceNum <= 0) return;
    handleTapCatalogService({
      name: customName.trim(),
      price: Math.round(priceNum * 100) / 100,
    });
    setCustomName('');
    setCustomPrice('');
    setShowCustomItem(false);
  }

  async function handleSaveQuote(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (clientMode === 'novo') {
      if (!clientName.trim() || !clientWhatsapp.trim()) {
        setErrorMsg('Informe o Nome e o WhatsApp do cliente.');
        return;
      }
    } else if (!selectedClientId) {
      setErrorMsg('Selecione um cliente da lista.');
      return;
    }

    if (selectedItems.length === 0) {
      setErrorMsg('Toque em pelo menos 1 serviço para montar o orçamento.');
      return;
    }

    setSaving(true);
    try {
      const created = await createExpressQuote({
        existingClientId: clientMode === 'existente' ? selectedClientId : undefined,
        newClient:
          clientMode === 'novo'
            ? {
                name: clientName.trim(),
                whatsapp: clientWhatsapp.trim(),
                equipment_info: equipmentInfo.trim(),
                address: clientAddress.trim(),
              }
            : undefined,
        items: selectedItems,
        notes: notes.trim(),
      });
      setSavedOrder(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao gerar orçamento');
    } finally {
      setSaving(false);
    }
  }

  const activeClientForModal = useMemo(() => {
    if (clientMode === 'existente') {
      return clients.find((c) => c.id === selectedClientId) ?? null;
    }
    return {
      name: clientName,
      whatsapp: clientWhatsapp,
      equipment_info: equipmentInfo,
    };
  }, [clientMode, clients, selectedClientId, clientName, clientWhatsapp, equipmentInfo]);

  if (loading) {
    return (
      <AppShell title="Orçador Expresso">
        <div className="py-16 text-center text-sm font-medium text-slate-500">
          Preparando catálogo...
        </div>
      </AppShell>
    );
  }

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  const publicLink = savedOrder ? `${origin}/p/${savedOrder.public_slug}` : '';

  async function handleCopyPublicLink() {
    if (!publicLink) return;
    await navigator.clipboard.writeText(publicLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  }

  return (
    <AppShell
      title="Orçador Expresso em 3 Toques"
      companyName={profile?.company_name}
    >
      <form onSubmit={handleSaveQuote} className="space-y-5 pb-28">
        {/* Passo 1: Cliente */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#0284C7]">
              1. Cliente e Aparelho
            </h2>
            {clients.length > 0 && (
              <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
                <button
                  type="button"
                  onClick={() => setClientMode('novo')}
                  className={`flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition ${
                    clientMode === 'novo'
                      ? 'bg-white text-[#0284C7] shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Novo
                </button>
                <button
                  type="button"
                  onClick={() => setClientMode('existente')}
                  className={`flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition ${
                    clientMode === 'existente'
                      ? 'bg-white text-[#0284C7] shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Cadastrado ({clients.length})
                </button>
              </div>
            )}
          </div>

          {clientMode === 'existente' && clients.length > 0 ? (
            <div className="space-y-2.5">
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="min-h-[52px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-base font-bold text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.whatsapp}
                  </option>
                ))}
              </select>
              {activeClientForModal?.equipment_info && (
                <div className="flex items-center gap-2 rounded-xl bg-sky-50 px-3 py-2 text-xs font-semibold text-[#0369A1]">
                  <Wind className="h-4 w-4 shrink-0" />
                  <span className="truncate">{activeClientForModal.equipment_info}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Nome do Cliente *
                </label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Ex: João Carlos"
                  className="min-h-[50px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-base font-medium text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  WhatsApp do Cliente *
                </label>
                <input
                  type="tel"
                  value={clientWhatsapp}
                  onChange={(e) => setClientWhatsapp(formatPhoneMask(e.target.value))}
                  placeholder="(11) 99999-8888"
                  className="min-h-[50px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-base font-medium text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Aparelho / BTUs (Exibido na Garantia)
                </label>
                <input
                  type="text"
                  value={equipmentInfo}
                  onChange={(e) => setEquipmentInfo(e.target.value)}
                  placeholder="Ex: Split 12.000 BTUs Samsung Inverter"
                  className="min-h-[50px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-base font-medium text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Endereço / Bairro (Opcional)
                </label>
                <input
                  type="text"
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  placeholder="Ex: Rua das Palmeiras, 120 - Centro"
                  className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-sm font-medium text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}
        </section>

        {/* Passo 2: Toque nos Serviços */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#0284C7]">
              2. Toque para Adicionar Serviços
            </h2>
            <span className="text-xs font-semibold text-slate-500">1 toque = +1</span>
          </div>

          <div className="space-y-2.5">
            {catalog.map((service) => {
              const selected = selectedItems.find((i) => i.name === service.name);
              const qty = selected?.qty ?? 0;

              return (
                <div
                  key={service.id}
                  className={`rounded-xl border transition ${
                    qty > 0
                      ? 'border-2 border-[#0284C7] bg-[#E0F2FE]/35'
                      : 'border-[#E2E8F0] bg-[#F8FAFC]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleTapCatalogService(service)}
                    className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#0F172A]">{service.name}</p>
                      <p className="text-xs font-bold text-[#0284C7] tabular-nums">
                        {formatCurrency(service.price)}
                      </p>
                    </div>

                    {qty === 0 ? (
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-[#E2E8F0] text-[#0284C7] shadow-2xs">
                        <Plus className="h-5 w-5" />
                      </span>
                    ) : (
                      <span className="rounded-lg bg-[#0284C7] px-2.5 py-1 text-xs font-extrabold text-white tabular-nums">
                        {qty}x • {formatCurrency(qty * service.price)}
                      </span>
                    )}
                  </button>

                  {qty > 0 && (
                    <div className="flex items-center justify-between border-t border-[#0284C7]/20 px-3.5 py-2">
                      <span className="text-xs font-semibold text-slate-600">
                        Ajustar quantidade:
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAdjustQty(service.name, -1)}
                          aria-label={`Diminuir ${service.name}`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-100"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-6 text-center text-sm font-extrabold tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAdjustQty(service.name, 1)}
                          aria-label={`Aumentar ${service.name}`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[#0284C7] text-white hover:bg-[#0369A1]"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Item Avulso */}
          <div className="mt-3">
            {!showCustomItem ? (
              <button
                type="button"
                onClick={() => setShowCustomItem(true)}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] px-3 text-xs font-bold text-slate-700 hover:border-[#0284C7] hover:text-[#0284C7]"
              >
                <PlusCircle className="h-4 w-4" />
                Adicionar Item ou Peça Avulsa
              </button>
            ) : (
              <div className="space-y-2.5 rounded-xl border border-[#0284C7]/40 bg-[#F8FAFC] p-3">
                <p className="text-xs font-bold text-slate-700">Novo Item Avulso</p>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Ex: Capacitor 35uF"
                    className="col-span-2 min-h-[46px] rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm font-medium focus:border-[#0284C7] focus:outline-none"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                    placeholder="R$ Valor"
                    className="min-h-[46px] rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-sm font-bold tabular-nums focus:border-[#0284C7] focus:outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleAddCustomItem}
                    className="min-h-[44px] flex-1 cursor-pointer rounded-lg bg-[#0284C7] text-xs font-bold text-white"
                  >
                    Incluir no Orçamento
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCustomItem(false)}
                    className="min-h-[44px] cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-slate-600"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Itens avulsos que não estavam no catálogo */}
          {selectedItems
            .filter((item) => !catalog.some((c) => c.name === item.name))
            .map((custom) => (
              <div
                key={custom.name}
                className="mt-2.5 flex items-center justify-between rounded-xl border-2 border-[#0284C7] bg-[#E0F2FE]/35 px-3.5 py-2.5"
              >
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">{custom.name}</p>
                  <p className="text-xs font-semibold text-[#0284C7] tabular-nums">
                    {custom.qty}x {formatCurrency(custom.unit_price)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAdjustQty(custom.name, -1)}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-white"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdjustQty(custom.name, 1)}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[#0284C7] text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
        </section>

        {/* Observações rápidas */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
            Observações Técnicas (Opcional)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex: Incluso suporte externo, vácuo completo e teste de rendimento."
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
          />
        </section>

        {errorMsg && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm font-bold text-red-900">
            {errorMsg}
          </div>
        )}

        {/* Rodapé Fixo com Soma Total em Tempo Real */}
        <div className="fixed inset-x-0 bottom-[66px] z-30 border-t border-[#E2E8F0] bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3">
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Total ({selectedItems.reduce((s, i) => s + i.qty, 0)} itens)
              </span>
              <span className="text-xl font-extrabold text-[#0F172A] tabular-nums">
                {formatCurrency(totalAmount)}
              </span>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[52px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-3 text-base font-extrabold text-white shadow-sm transition hover:bg-[#15803D] disabled:opacity-60"
            >
              <Check className="h-5 w-5 stroke-[2.5]" />
              {saving ? 'Gerando...' : 'Salvar e Gerar Link'}
            </button>
          </div>
        </div>
      </form>

      {/* Modal de Sucesso com Envio Direto para WhatsApp */}
      {savedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-4 sm:items-center"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-[#16A34A]">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <div className="text-center">
              <h3 className="text-xl font-extrabold text-[#0F172A]">
                Proposta Pronta em Segundos!
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Valor total:{' '}
                <strong className="text-[#0F172A] tabular-nums">
                  {formatCurrency(savedOrder.total_amount)}
                </strong>
              </p>
            </div>

            <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="text-[11px] font-bold uppercase text-slate-500">
                Link Público do Cliente (Sem Login)
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="truncate font-mono text-xs font-semibold text-[#0284C7]">
                  {publicLink}
                </span>
                <button
                  type="button"
                  onClick={handleCopyPublicLink}
                  className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <a
                href={buildSendProposalWhatsApp({
                  clientPhone: activeClientForModal?.whatsapp || '',
                  clientName: activeClientForModal?.name || 'Cliente',
                  companyName: profile?.company_name || 'ClimaPro',
                  equipmentInfo: activeClientForModal?.equipment_info,
                  totalAmount: savedOrder.total_amount,
                  publicUrl: publicLink,
                  warrantyDays: profile?.warranty_days || 90,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#16A34A] px-4 py-3.5 text-base font-extrabold text-white shadow-sm transition hover:bg-[#15803D]"
              >
                <MessageCircle className="h-5 w-5" />
                Enviar Proposta no WhatsApp
              </a>

              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href={`/p/${savedOrder.public_slug}`}
                  target="_blank"
                  className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <ExternalLink className="h-4 w-4" />
                  Abrir Proposta
                </Link>
                <Link
                  href={`/os/${savedOrder.id}`}
                  className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#E0F2FE] px-3 text-xs font-bold text-[#0369A1] hover:bg-sky-200/70"
                >
                  Gerenciar OS
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
