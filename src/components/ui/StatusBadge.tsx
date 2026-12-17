import { PaymentStatus, QuoteOrderStatus } from '@/lib/types';
import { CheckCircle2, Clock, FileText, ShieldCheck, Wallet } from 'lucide-react';

export function OrderStatusBadge({ status }: { status: QuoteOrderStatus }) {
  if (status === 'orcamento') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
        <FileText className="h-3.5 w-3.5" />
        Orçamento
      </span>
    );
  }
  if (status === 'aprovado') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-[#0369A1]">
        <Clock className="h-3.5 w-3.5" />
        Aprovado
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
      <ShieldCheck className="h-3.5 w-3.5" />
      Concluído
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  if (status === 'pago') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100/80 px-2.5 py-1 text-xs font-bold text-[#15803D]">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Pix Pago
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
      <Wallet className="h-3.5 w-3.5" />
      Pix Pendente
    </span>
  );
}
