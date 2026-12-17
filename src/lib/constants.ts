import { PixKeyType } from './types';

export const DEFAULT_AC_SERVICES: Array<{ name: string; price: number }> = [
  { name: 'Instalação Split 9.000 / 12.000 BTUs', price: 550.0 },
  { name: 'Instalação Split 18.000 BTUs', price: 700.0 },
  { name: 'Higienização Completa (Limpeza)', price: 180.0 },
  { name: 'Carga de Gás R410A / R22', price: 250.0 },
  { name: 'Metro Extra de Tubulação de Cobre', price: 95.0 },
  { name: 'Visita Técnica / Diagnóstico', price: 100.0 },
];

export const PIX_KEY_TYPES: Array<{ value: PixKeyType; label: string; placeholder: string }> = [
  { value: 'cpf', label: 'CPF', placeholder: '000.000.000-00' },
  { value: 'cnpj', label: 'CNPJ', placeholder: '00.000.000/0001-00' },
  { value: 'celular', label: 'Celular', placeholder: '(11) 99999-8888' },
  { value: 'email', label: 'E-mail', placeholder: 'contato@empresa.com.br' },
  { value: 'aleatoria', label: 'Chave Aleatória', placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx' },
];

export const DEMO_COMPANY_PROFILE = {
  company_name: 'ClimaFrio Refrigeração',
  phone: '(11) 99482-7100',
  pix_key: '11994827100',
  pix_key_type: 'celular' as PixKeyType,
  city: 'São Paulo',
  warranty_days: 90,
};
