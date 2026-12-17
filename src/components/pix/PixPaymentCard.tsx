'use client';

import { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, QrCode, ShieldCheck } from 'lucide-react';
import { generatePixBrCode, normalizePixKeyForEmv } from '@/lib/pix';
import { formatCurrency } from '@/lib/format';
import { PixKeyType } from '@/lib/types';

interface PixPaymentCardProps {
  pixKey: string;
  pixKeyType: PixKeyType;
  companyName: string;
  city: string;
  amount: number;
  txId: string;
  isPaid?: boolean;
  subtitle?: string;
}

export function PixPaymentCard({
  pixKey,
  pixKeyType,
  companyName,
  city,
  amount,
  txId,
  isPaid = false,
  subtitle,
}: PixPaymentCardProps) {
  const [copied, setCopied] = useState(false);

  const normalizedKey = useMemo(
    () => normalizePixKeyForEmv(pixKey, pixKeyType),
    [pixKey, pixKeyType]
  );

  const brCode = useMemo(
    () =>
      generatePixBrCode({
        pixKey,
        pixKeyType,
        merchantName: companyName,
        merchantCity: city,
        amount,
        txId,
      }),
    [pixKey, pixKeyType, companyName, city, amount, txId]
  );

  async function handleCopy() {
    if (!brCode) return;
    try {
      await navigator.clipboard.writeText(brCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = brCode;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  }

  if (isPaid) {
    return (
      <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-5 text-center">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-[#16A34A] text-white">
          <Check className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-bold text-emerald-950">Pagamento Confirmado via Pix</h3>
        <p className="mt-1 text-sm text-emerald-800">
          Valor de <strong className="tabular-nums">{formatCurrency(amount)}</strong> recebido por{' '}
          <strong>{companyName}</strong>.
        </p>
      </div>
    );
  }

  if (!pixKey || !brCode) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] bg-slate-50 p-4 text-sm text-slate-600">
        Chave Pix ainda não configurada pelo técnico responsável. Solicite os dados pelo WhatsApp.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border-2 border-[#0284C7]/30 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-[#0284C7]" />
          <span className="text-sm font-bold text-[#0F172A]">
            {subtitle || 'Pagamento Instantâneo via Pix'}
          </span>
        </div>
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-[#15803D]">
          Padrão Banco Central
        </span>
      </div>

      <div className="p-5">
        <div className="mb-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Valor Exato a Pagar
          </p>
          <p className="mt-0.5 text-3xl font-extrabold tracking-tight text-[#0F172A] tabular-nums">
            {formatCurrency(amount)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Favorecido: <strong className="text-slate-900">{companyName}</strong> • Chave:{' '}
            <span className="font-mono">{normalizedKey}</span>
          </p>
        </div>

        <div
          data-testid="pix-qrcode-container"
          className="mx-auto mb-4 flex w-fit flex-col items-center rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-xs"
        >
          <QRCodeSVG
            value={brCode}
            size={200}
            level="M"
            marginSize={1}
            bgColor="#FFFFFF"
            fgColor="#0F172A"
            title="QR Code Pix Banco Central"
          />
          <span className="mt-2 text-[11px] font-medium text-slate-500">
            Aponte a câmera do app do seu banco
          </span>
        </div>

        <div className="mb-3">
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            Código Pix Copia e Cola
          </label>
          <div
            data-testid="pix-brcode-payload"
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-[11px] leading-relaxed break-all text-slate-700 select-all"
          >
            {brCode}
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          data-testid="pix-copy-button"
          className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-[#16A34A] px-4 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-[#15803D] active:scale-[0.99]"
        >
          {copied ? (
            <>
              <Check className="h-5 w-5" />
              Código Pix Copiado!
            </>
          ) : (
            <>
              <Copy className="h-5 w-5" />
              Copiar Código Pix
            </>
          )}
        </button>

        <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-[#0284C7]" />
          <span>Transferência direta para a conta do técnico, sem taxas</span>
        </div>
      </div>
    </div>
  );
}
