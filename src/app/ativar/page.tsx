'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { DEFAULT_AC_SERVICES, PIX_KEY_TYPES } from '@/lib/constants';
import { formatCurrency, formatPhoneMask } from '@/lib/format';
import {
  fetchDashboardBundle,
  saveProfileAndCatalog,
  uploadTechnicianLogo,
} from '@/lib/repository';
import { PixKeyType } from '@/lib/types';

interface EditableService {
  name: string;
  price: number;
}

export default function AtivarOnboardingPage() {
  const router = useRouter();
  const [initializing, setInitializing] = useState(true);
  const [saving, setSaving] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('São Paulo');
  const [pixKeyType, setPixKeyType] = useState<PixKeyType>('celular');
  const [pixKey, setPixKey] = useState('');
  const [warrantyDays, setWarrantyDays] = useState(90);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  const [services, setServices] = useState<EditableService[]>(DEFAULT_AC_SERVICES);
  const [rawTableText, setRawTableText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardBundle()
      .then((bundle) => {
        if (!bundle.authenticated) {
          router.replace('/login');
          return;
        }
        if (bundle.profile) {
          setCompanyName(bundle.profile.company_name || '');
          setPhone(bundle.profile.phone || '');
          setCity(bundle.profile.city || 'São Paulo');
          setPixKeyType(bundle.profile.pix_key_type || 'celular');
          setPixKey(bundle.profile.pix_key || '');
          setWarrantyDays(bundle.profile.warranty_days || 90);
          setLogoUrl(bundle.profile.logo_url || null);
        }
        if (bundle.services.length > 0) {
          setServices(
            bundle.services.map((s) => ({
              name: s.name,
              price: Number(s.price),
            }))
          );
        }
      })
      .finally(() => setInitializing(false));
  }, [router]);

  function handleLoadDefaultTable() {
    setServices(DEFAULT_AC_SERVICES.map((item) => ({ ...item })));
    setFeedback('Tabela Padrão de Ar-Condicionado Split carregada com 6 serviços!');
  }

  async function handleParsePastedTable() {
    setParsing(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/parse-table', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: rawTableText }),
      });
      const data = await res.json();
      if (Array.isArray(data.items) && data.items.length > 0) {
        setServices(data.items);
        setFeedback(
          data.message ||
            `${data.items.length} serviços importados automaticamente para o seu catálogo!`
        );
      }
    } catch {
      setServices(DEFAULT_AC_SERVICES.map((item) => ({ ...item })));
      setFeedback('Aplicado fallback automático para a Tabela Padrão.');
    } finally {
      setParsing(false);
    }
  }

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setErrorMsg(null);
    try {
      const url = await uploadTechnicianLogo(file);
      setLogoUrl(url);
      setFeedback('Logo carregada com sucesso!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao enviar logo');
    } finally {
      setUploadingLogo(false);
    }
  }

  function handleServicePriceChange(index: number, value: string) {
    const num = parseFloat(value.replace(',', '.'));
    setServices((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, price: Number.isNaN(num) ? 0 : num } : item
      )
    );
  }

  function handleRemoveService(index: number) {
    setServices((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!companyName.trim() || !phone.trim() || !pixKey.trim()) {
      setErrorMsg('Preencha Nome da Empresa, WhatsApp e Chave Pix para ativar.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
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
        services: services.length > 0 ? services : DEFAULT_AC_SERVICES,
      });
      router.push('/dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar cadastro');
    } finally {
      setSaving(false);
    }
  }

  const currentPixPlaceholder =
    PIX_KEY_TYPES.find((t) => t.value === pixKeyType)?.placeholder ?? 'Sua chave Pix';

  if (initializing) {
    return (
      <AppShell title="Ativação Rápida" hideBottomNav>
        <div className="py-16 text-center text-sm font-medium text-slate-500">
          Carregando seus dados...
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Ativação Rápida em 1 Minuto" hideBottomNav>
      <div className="mb-5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0F2FE] px-3 py-1 text-xs font-bold text-[#0284C7]">
          <Sparkles className="h-3.5 w-3.5" />
          Configuração Única
        </span>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0F172A]">
          Deixe seu Orçador e Pix prontos
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Seus clientes verão sua marca, aprovarão no WhatsApp e pagarão direto no seu Pix.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Card 1: Dados da Empresa + Pix */}
        <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
          <h2 className="text-base font-bold text-[#0F172A]">1. Dados do Técnico / Empresa</h2>

          <div>
            <label className="mb-1 block text-sm font-bold text-slate-800">
              Nome da Empresa ou Técnico *
            </label>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Ex: ClimaFrio Refrigeração"
              className="min-h-[50px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-base font-medium text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-bold text-slate-800">
                WhatsApp de Atendimento *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(formatPhoneMask(e.target.value))}
                placeholder="(11) 99999-8888"
                className="min-h-[50px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-base font-medium text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-bold text-slate-800">
                Cidade Base (Pix) *
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex: São Paulo"
                className="min-h-[50px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-base font-medium text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2.5">
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-bold text-slate-800">
                Tipo Pix *
              </label>
              <select
                value={pixKeyType}
                onChange={(e) => setPixKeyType(e.target.value as PixKeyType)}
                className="min-h-[50px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-sm font-bold text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
              >
                {PIX_KEY_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-3">
              <label className="mb-1 block text-sm font-bold text-slate-800">
                Chave Pix *
              </label>
              <input
                type="text"
                required
                value={pixKey}
                onChange={(e) => setPixKey(e.target.value)}
                placeholder={currentPixPlaceholder}
                className="min-h-[50px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-base font-medium text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-3">
            <div className="flex items-center gap-3 min-w-0">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="h-12 w-12 shrink-0 rounded-xl border border-[#E2E8F0] bg-white object-contain p-1"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white border border-[#E2E8F0] text-slate-400">
                  <ImagePlus className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-800">Logo da Empresa (Opcional)</p>
                <p className="truncate text-xs text-slate-500">
                  Exibida no cabeçalho do orçamento do cliente
                </p>
              </div>
            </div>

            <label className="flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-bold text-[#0284C7] shadow-2xs hover:bg-sky-50">
              {uploadingLogo ? 'Enviando...' : logoUrl ? 'Trocar' : 'Enviar'}
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoChange}
                className="hidden"
              />
            </label>
          </div>
        </section>

        {/* Card 2: Tabela de Serviços */}
        <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#0F172A]">2. Tabela de Preços</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
              {services.length} itens
            </span>
          </div>

          <button
            type="button"
            onClick={handleLoadDefaultTable}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#0284C7] bg-[#E0F2FE]/60 px-4 py-2.5 text-sm font-bold text-[#0369A1] transition hover:bg-[#E0F2FE]"
          >
            <Sparkles className="h-4 w-4" />
            Carregar Tabela Padrão de Ar-Condicionado
          </button>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Ou cole sua tabela de preços aqui (WhatsApp / Anotações)
            </label>
            <textarea
              rows={3}
              value={rawTableText}
              onChange={(e) => setRawTableText(e.target.value)}
              placeholder={'Ex:\nInstalação Split 12.000 - R$ 600,00\nLimpeza completa - R$ 200,00'}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white p-2.5 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleParsePastedTable}
              disabled={parsing}
              className="mt-2 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {parsing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Convertendo tabela...
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4" />
                  Importar Texto para Catálogo
                </>
              )}
            </button>
          </div>

          {feedback && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
              <span>{feedback}</span>
            </div>
          )}

          <div className="space-y-2">
            {services.map((service, idx) => (
              <div
                key={`${service.name}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#0F172A]">
                    {service.name}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {formatCurrency(service.price)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-500">R$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={service.price}
                    onChange={(e) => handleServicePriceChange(idx, e.target.value)}
                    aria-label={`Preço de ${service.name}`}
                    className="h-10 w-24 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-right text-sm font-bold text-[#0F172A] tabular-nums focus:border-[#0284C7] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveService(idx)}
                    aria-label={`Remover ${service.name}`}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {errorMsg && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm font-semibold text-red-900">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#16A34A] px-5 py-4 text-base font-extrabold text-white shadow-sm transition hover:bg-[#15803D] disabled:opacity-60"
        >
          {saving ? 'Ativando seu ClimaPro...' : 'Concluir Ativação e Ir ao Painel'}
        </button>
      </form>
    </AppShell>
  );
}
