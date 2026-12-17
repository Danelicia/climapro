import { formatCurrency } from './format';

export function normalizeWhatsAppNumber(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) {
    return digits;
  }
  return `55${digits}`;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeWhatsAppNumber(phone);
  const encoded = encodeURIComponent(message);
  if (!normalized) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${normalized}?text=${encoded}`;
}

export function buildSendProposalWhatsApp(params: {
  clientPhone: string;
  clientName: string;
  companyName: string;
  equipmentInfo?: string;
  totalAmount: number;
  publicUrl: string;
  warrantyDays: number;
}): string {
  const firstName = params.clientName.split(' ')[0] || 'Cliente';
  const equipLine = params.equipmentInfo ? `\n❄️ Aparelho: *${params.equipmentInfo}*` : '';
  const msg =
    `Olá, ${firstName}! Aqui é da *${params.companyName || 'ClimaPro'}*.\n\n` +
    `Preparei seu orçamento detalhado:${equipLine}\n` +
    `💰 Valor total: *${formatCurrency(params.totalAmount)}*\n` +
    `🛡️ Garantia Digital de *${params.warrantyDays} dias*\n\n` +
    `Confira e aprove pelo link abaixo:\n${params.publicUrl}`;
  return buildWhatsAppUrl(params.clientPhone, msg);
}

export function buildFollowUpColdQuoteWhatsApp(params: {
  clientPhone: string;
  clientName: string;
  companyName: string;
  totalAmount: number;
  publicUrl: string;
}): string {
  const firstName = params.clientName.split(' ')[0] || 'Cliente';
  const msg =
    `Olá, ${firstName}! Tudo bem? Aqui é da *${params.companyName || 'ClimaPro'}*.\n\n` +
    `Passando para saber se ficou alguma dúvida sobre o orçamento de *${formatCurrency(params.totalAmount)}* para o seu ar-condicionado.\n\n` +
    `Ainda tenho horário disponível na agenda desta semana! Segue o link da proposta:\n${params.publicUrl}`;
  return buildWhatsAppUrl(params.clientPhone, msg);
}

export function buildCleaningReminderWhatsApp(params: {
  clientPhone: string;
  clientName: string;
  companyName: string;
  equipmentInfo?: string;
}): string {
  const firstName = params.clientName.split(' ')[0] || 'Cliente';
  const equip = params.equipmentInfo ? ` (*${params.equipmentInfo}*)` : '';
  const msg =
    `Olá, ${firstName}! Tudo bem? Aqui é da *${params.companyName || 'ClimaPro'}*.\n\n` +
    `Já completou o ciclo de 6 meses desde a última manutenção do seu ar-condicionado${equip}. ` +
    `A higienização preventiva mantém o ar puro, evita mau cheiro e economiza até 30% na conta de luz! ❄️\n\n` +
    `Quer aproveitar nossa rota desta semana para agendar a limpeza?`;
  return buildWhatsAppUrl(params.clientPhone, msg);
}

export function buildClientApproveWhatsApp(params: {
  techPhone: string;
  companyName: string;
  clientName: string;
  equipmentInfo?: string;
  totalAmount: number;
  slug: string;
}): string {
  const equip = params.equipmentInfo ? ` (${params.equipmentInfo})` : '';
  const msg =
    `Olá, *${params.companyName || 'Técnico'}*! Sou *${params.clientName}*.\n\n` +
    `✅ *APROVEI o orçamento*${equip} no valor de *${formatCurrency(params.totalAmount)}* (cód. ${params.slug}).\n` +
    `Podemos combinar o melhor dia e horário para execução?`;
  return buildWhatsAppUrl(params.techPhone, msg);
}
