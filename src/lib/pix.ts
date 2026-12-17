import type { PixKeyType } from './types';

const utf8Encoder = new TextEncoder();

function tlv(id: string, value: string): string {
  if (!value) return '';
  const byteLength = utf8Encoder.encode(value).length;
  const length = byteLength.toString().padStart(2, '0');
  return `${id}${length}${value}`;
}

export function sanitizeEmvText(input: string, maxLength: number, fallback: string): string {
  const cleaned = (input || fallback)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[çÇ]/g, 'C')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, maxLength)
    .trim();

  return cleaned || fallback.slice(0, maxLength);
}

export function normalizePixKeyForEmv(rawKey: string, keyType: PixKeyType): string {
  const trimmed = (rawKey || '').trim();
  if (!trimmed) return '';

  switch (keyType) {
    case 'cpf':
    case 'cnpj':
      return trimmed.replace(/\D/g, '');
    case 'celular': {
      const digits = trimmed.replace(/\D/g, '');
      if (!digits) return '';
      if (trimmed.startsWith('+')) return `+${digits}`;
      // 12 ou 13 dígitos iniciando com 55 já contêm o DDI do Brasil (+55 + DDD + número)
      if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
        return `+${digits}`;
      }
      return `+55${digits}`;
    }
    case 'email':
      return trimmed.toLowerCase().replace(/\s+/g, '');
    case 'aleatoria':
    default:
      return trimmed.replace(/\s+/g, '');
  }
}

/**
 * Calcula CRC16-CCITT (Polinômio 0x1021, Valor Inicial 0xFFFF)
 * exigido pelo padrão BR Code (EMV® QRCPS-MPM) do Banco Central do Brasil.
 */
export function computeCRC16CCITT(payload: string): string {
  const bytes = utf8Encoder.encode(payload);
  let crc = 0xffff;
  const polynomial = 0x1021;

  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ polynomial) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface PixBrCodeParams {
  pixKey: string;
  pixKeyType: PixKeyType;
  merchantName: string;
  merchantCity: string;
  amount: number;
  txId?: string;
}

/**
 * Gera o código Pix Copia-e-Cola (BR Code Estático padrão Banco Central)
 * 100% em TypeScript puro, sem intermediários nem gateway pago.
 */
export function generatePixBrCode(params: PixBrCodeParams): string {
  const normalizedKey = normalizePixKeyForEmv(params.pixKey, params.pixKeyType);
  if (!normalizedKey) return '';

  const merchantAccountInfo = tlv(
    '26',
    tlv('00', 'br.gov.bcb.pix') + tlv('01', normalizedKey)
  );

  const merchantName = sanitizeEmvText(params.merchantName, 25, 'CLIMAPRO SERVICOS');
  const merchantCity = sanitizeEmvText(params.merchantCity, 15, 'SAO PAULO');

  const cleanTxId =
    (params.txId || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase()
      .slice(0, 25) || '***';

  const amountStr =
    typeof params.amount === 'number' && !Number.isNaN(params.amount) && params.amount > 0
      ? params.amount.toFixed(2)
      : '';

  const payloadWithoutCrc =
    tlv('00', '01') + // Payload Format Indicator
    merchantAccountInfo + // Merchant Account Information - Pix
    tlv('52', '0000') + // Merchant Category Code
    tlv('53', '986') + // Transaction Currency (986 = BRL)
    (amountStr ? tlv('54', amountStr) : '') + // Transaction Amount
    tlv('58', 'BR') + // Country Code
    tlv('59', merchantName) + // Merchant Name (máx 25 chars ASCII sem acentos)
    tlv('60', merchantCity) + // Merchant City (máx 15 chars ASCII sem acentos)
    tlv('62', tlv('05', cleanTxId)) + // Additional Data Field Template (TxID)
    '6304'; // CRC16 ID + Tamanho fixo 04

  const crc = computeCRC16CCITT(payloadWithoutCrc);
  return `${payloadWithoutCrc}${crc}`;
}
