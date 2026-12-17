'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Database,
  ImagePlus,
  LogOut,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { DEFAULT_AC_SERVICES, PIX_KEY_TYPES } from '@/lib/constants';
import { formatCurrency, formatPhoneMask } from '@/lib/format';
import {
  addCatalogService,
  fetchDashboardBundle,
  removeCatalogService,
  saveProfileAndCatalog,
  seedClimaFrioDemoData,
  signOutUser,
  uploadTechnicianLogo,
} from '@/lib/repository';
import { PixKeyType, ServiceCatalogItem } from '@/lib/types';

export default function AjustesPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [mode, setMode] = useState<'supabase' | 'local'>('local');
  const [userEmail, setUserEmail] = useState('');

  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('São Paulo');
  const [pixKeyType, setPixKeyType] = useState<PixKeyType>('celular');
  const [pixKey, setPixKey] = useState('');
  const [warrantyDays, setWarrantyDays] = useState(90);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  const [services, setServices] = useState<ServiceCatalogItem[]>([]);
  const [newSvcName, setNewSvcName] = useState('');
  const [newSvcPrice, setNewSvcPrice] = useState('');

  const [toast, setToast] = useState<string | null>(null);

  const applyBundle = useCallback(
    (bundle: Awaited<ReturnType<typeof fetchDashboardBundle>>) => {
      if (!bundle.authenticated) {
        router.replace('/login');
        return;
      }
      setMode(bundle.mode);
      setUserEmail(bundle.userEmail);
      if (bundle.profile) {
        setCompanyName(bundle.profile.company_name || '');
        setPhone(bundle.profile.phone || '');
        setCity(bundle.profile.city || 'São Paulo');
        setPixKeyType(bundle.profile.pix_key_type || 'celular');
        setPixKey(bundle.profile.pix_key || '');
        setWarrantyDays(bundle.profile.warranty_days || 90);
        setLogoUrl(bundle.profile.logo_url || null);
      }
      setServices(bundle.services);
      setLoading(false);
    },
    [router]
  );

  const loadData = useCallback(async () => {
    const bundle = await fetchDashboardBundle();
    applyBundle(bundle);
  }, [applyBundle]);

  useEffect(() => {
    let active = true;
    fetchDashboardBundle().then((bundle) => {
      if (active) applyBundle(bundle);
    });
    return () => {
      active = false;
    };
  }, [applyBundle]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await saveProfileAndCatalog({
        profile: {
          company_name: companyName.trim(),
          phone: phone.trim(),
          pix_key: pixKey.trim(),
          pix_key_type: pixKeyType,
          city: city.trim() || 'São Paulo',
          logo_url: logoUrl,
          warranty_days: Number(warrantyDays) || 90,
        },
      });
      notify('Dados da empresa, Pix e Garantia atualizados!');
    } finally {
      setSaving(false);
    }
  }

  async function handleUploadLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadTechnicianLogo(file);
      setLogoUrl(url);
      notify('Logo carregada! Toque em Salvar Dados para aplicar.');
    } finally {
      setUploading(false);
    }
  }

  async function handleAddService(e: React.FormEvent) {
    e.preventDefault();
    const price = parseFloat(newSvcPrice.replace(',', '.'));
    if (!newSvcName.trim() || Number.isNaN(price) || price <= 0) return;
    await addCatalogService(newSvcName.trim(), Math.round(price * 100) / 100);
    setNewSvcName('');
    setNewSvcPrice('');
    await loadData();
    notify('Serviço adicionado ao seu catálogo!');
  }

  async function handleDeleteService(id: string) {
    await removeCatalogService(id);
    await loadData();
  }

  async function handleResetDefaultServices() {
    await saveProfileAndCatalog({
      profile: {
        company_name: companyName || 'ClimaPro Refrigeração',
        phone,
        pix_key: pixKey,
        pix_key_type: pixKeyType,
        city: city || 'São Paulo',
        logo_url: logoUrl,
        warranty_days: Number(warrantyDays) || 90,
      },
      services: DEFAULT_AC_SERVICES,
    });
    await loadData();
    notify('Tabela Padrão de Ar-Condicionado restaurada!');
  }

  async function handleSeedDemo() {
    setSeeding(true);
    try {
      await seedClimaFrioDemoData();
      await loadData();
      notify(
        'Dados da ClimaFrio Refrigeração populados! Redirecionando para o Dashboard...'
      );
      setTimeout(() => {
        router.push('/dashboard');
      }, 900);
    } finally {
      setSeeding(false);
    }
  }

  async function handleLogout() {
    await signOutUser();
    router.push('/login');
  }

  if (loading) {
    return (
      <AppShell title="Ajustes">
        <div className="py-16 text-center text-sm font-medium text-slate-500">
          Carregando configurações...
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Ajustes da Conta e Catálogo" companyName={companyName}>
      <div className="space-y-5">
        {toast && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-950 shadow-xs">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
            <span>{toast}</span>
          </div>
        )}

        {/* Botão Especial de Vendas: Popular Dados de Demonstração */}
        <section className="rounded-2xl border-2 border-[#0284C7]/35 bg-gradient-to-br from-sky-50 to-white p-4 shadow-2xs">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0284C7] text-white">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#0F172A]">
                Modo Demonstração Comercial
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                Cria clientes, orçamentos esfriando (+24h), Pix pendente, OS concluída e alertas de higienização (6 meses) da empresa modelo{' '}
                <strong>ClimaFrio Refrigeração</strong>.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedDemo}
            className="mt-3.5 flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-3 text-sm font-extrabold text-white shadow-xs transition hover:bg-[#0369A1] disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {seeding
              ? 'Populando ClimaFrio Refrigeração...'
              : 'Popular Dados de Demonstração'}
          </button>
        </section>

        {/* Formulário de Perfil, Pix e Garantia */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs"
        >
          <h2 className="text-base font-extrabold text-[#0F172A]">
            Dados da Empresa & Recebimento Pix
          </h2>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="flex items-center gap-3 min-w-0">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="h-12 w-12 shrink-0 rounded-xl border border-[#E2E8F0] bg-white object-contain p-1"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-slate-400">
                  <ImagePlus className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800">Logo Profissional</p>
                <p className="truncate text-[11px] text-slate-500">
                  Exibida na página pública do cliente
                </p>
              </div>
            </div>

            <label className="flex min-h-[42px] shrink-0 cursor-pointer items-center rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#0284C7] hover:bg-sky-50">
              {uploading ? 'Enviando...' : 'Alterar Logo'}
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadLogo}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Nome da Empresa
            </label>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-sm font-bold text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                WhatsApp
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(formatPhoneMask(e.target.value))}
                className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-medium text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Cidade (Pix)
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-medium text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Tipo Pix
              </label>
              <select
                value={pixKeyType}
                onChange={(e) => setPixKeyType(e.target.value as PixKeyType)}
                className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-bold text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
              >
                {PIX_KEY_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-3">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Chave Pix
              </label>
              <input
                type="text"
                required
                value={pixKey}
                onChange={(e) => setPixKey(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-medium text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Prazo Padrão da Garantia Digital (em dias)
            </label>
            <input
              type="number"
              min={15}
              max={730}
              value={warrantyDays}
              onChange={(e) => setWarrantyDays(Number(e.target.value))}
              className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-sm font-bold text-[#0F172A] tabular-nums focus:border-[#0284C7] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 text-sm font-extrabold text-white transition hover:bg-[#15803D] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Salvando...' : 'Salvar Dados da Empresa'}
          </button>
        </form>

        {/* Catálogo de Serviços */}
        <section className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#0F172A]">
              Catálogo de Serviços ({services.length})
            </h2>
            <button
              type="button"
              onClick={handleResetDefaultServices}
              className="cursor-pointer text-xs font-bold text-[#0284C7] hover:underline"
            >
              Restaurar Padrão
            </button>
          </div>

          <form onSubmit={handleAddService} className="grid grid-cols-12 gap-2">
            <input
              type="text"
              value={newSvcName}
              onChange={(e) => setNewSvcName(e.target.value)}
              placeholder="Novo serviço (ex: Troca Capacitor)"
              className="col-span-7 min-h-[48px] rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium focus:border-[#0284C7] focus:bg-white focus:outline-none"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              value={newSvcPrice}
              onChange={(e) => setNewSvcPrice(e.target.value)}
              placeholder="R$"
              className="col-span-3 min-h-[48px] rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-bold tabular-nums focus:border-[#0284C7] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Adicionar serviço"
              className="col-span-2 flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl bg-[#0284C7] text-white hover:bg-[#0369A1]"
            >
              <Plus className="h-5 w-5" />
            </button>
          </form>

          <div className="space-y-2">
            {services.map((svc) => (
              <div
                key={svc.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#0F172A]">
                    {svc.name}
                  </p>
                  <p className="text-xs font-bold text-[#0284C7] tabular-nums">
                    {formatCurrency(svc.price)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteService(svc.id)}
                  aria-label={`Excluir ${svc.name}`}
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Sessão e Conexão */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-500">
                Banco Ativo:{' '}
                <span className="text-[#0284C7]">
                  {mode === 'supabase' ? 'Supabase Cloud (RLS)' : 'Persistência Local'}
                </span>
              </p>
              {userEmail && (
                <p className="truncate text-xs font-medium text-slate-600">
                  {userEmail}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-bold text-red-700 hover:bg-red-100"
            >
              <LogOut className="h-4 w-4" />
              Sair
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
