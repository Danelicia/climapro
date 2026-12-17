'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, KeyRound, Mail, ShieldCheck, Snowflake, Sparkles } from 'lucide-react';
import {
  getDataMode,
  seedClimaFrioDemoData,
  signInWithEmailPassword,
  signInWithMagicLink,
  signUpWithEmailPassword,
} from '@/lib/repository';

export default function LoginPage() {
  const router = useRouter();
  const [authTab, setAuthTab] = useState<'login' | 'criar' | 'magic'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const mode = getDataMode();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setLoading(true);

    try {
      if (authTab === 'magic') {
        const res = await signInWithMagicLink(email);
        if (res.error) {
          setFeedback({ type: 'err', text: res.error });
        } else if (res.instantLocal) {
          router.push('/ativar');
        } else {
          setFeedback({
            type: 'ok',
            text: 'Link mágico enviado! Verifique a caixa de entrada do seu e-mail.',
          });
        }
        return;
      }

      if (authTab === 'criar') {
        const res = await signUpWithEmailPassword(email, password);
        if (res.error) {
          setFeedback({ type: 'err', text: res.error });
        } else if (res.needsConfirmation) {
          setFeedback({
            type: 'ok',
            text: 'Conta criada! Confirme o link enviado ao seu e-mail para ativar.',
          });
        } else {
          router.push('/ativar');
        }
        return;
      }

      const res = await signInWithEmailPassword(email, password);
      if (res.error) {
        setFeedback({ type: 'err', text: res.error });
      } else {
        router.push('/');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleInstantDemo() {
    setLoading(true);
    setFeedback(null);
    try {
      await seedClimaFrioDemoData();
      router.push('/dashboard');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao iniciar demonstração',
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[#F8FAFC] px-4 py-8">
      <div className="mx-auto max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0284C7] text-white shadow-sm">
            <Snowflake className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
            ClimaPro
          </h1>
          <p className="mt-1 text-sm font-medium text-slate-600">
            Orçamentos em 15s, Garantia Digital e Pix direto na conta para técnicos de Split.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
          <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-[#F8FAFC] p-1 border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setAuthTab('login')}
              className={`min-h-[42px] cursor-pointer rounded-lg text-xs font-bold transition ${
                authTab === 'login'
                  ? 'bg-white text-[#0284C7] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => setAuthTab('criar')}
              className={`min-h-[42px] cursor-pointer rounded-lg text-xs font-bold transition ${
                authTab === 'criar'
                  ? 'bg-white text-[#0284C7] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Criar Conta
            </button>
            <button
              type="button"
              onClick={() => setAuthTab('magic')}
              className={`min-h-[42px] cursor-pointer rounded-lg text-xs font-bold transition ${
                authTab === 'magic'
                  ? 'bg-white text-[#0284C7] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Magic Link
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-bold text-slate-800">
                Seu E-mail Profissional
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@refrigeracao.com.br"
                  className="min-h-[50px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pr-4 pl-11 text-base text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {authTab !== 'magic' && (
              <div>
                <label className="mb-1.5 block text-sm font-bold text-slate-800">
                  Senha
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="min-h-[50px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pr-4 pl-11 text-base text-[#0F172A] focus:border-[#0284C7] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            {feedback && (
              <div
                className={`rounded-xl border p-3 text-sm font-medium ${
                  feedback.type === 'ok'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-red-300 bg-red-50 text-red-900'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-3 text-base font-bold text-white shadow-sm transition hover:bg-[#0369A1] disabled:opacity-60"
            >
              {loading
                ? 'Processando...'
                : authTab === 'criar'
                ? 'Criar Conta e Ativar'
                : authTab === 'magic'
                ? 'Receber Link de Acesso'
                : 'Entrar no Painel'}
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>

          {mode === 'local' && (
            <div className="mt-5 border-t border-[#E2E8F0] pt-4">
              <div className="mb-2.5 rounded-xl bg-sky-50 px-3 py-2 text-xs text-[#0369A1]">
                <strong>Modo Local Ativo:</strong> sem chaves Supabase no{' '}
                <code className="font-mono">.env.local</code>, os dados são salvos localmente para teste imediato.
              </div>
              <button
                type="button"
                onClick={handleInstantDemo}
                disabled={loading}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#16A34A] bg-emerald-50 px-4 py-2.5 text-sm font-bold text-[#15803D] transition hover:bg-emerald-100"
              >
                <Sparkles className="h-4 w-4" />
                Entrar com Demonstração ClimaFrio
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 text-xs font-medium text-slate-500">
          <ShieldCheck className="h-4 w-4 text-[#0284C7]" />
          <span>Salve na tela inicial do seu Android ou iPhone como App (PWA)</span>
        </div>
      </div>
    </div>
  );
}
