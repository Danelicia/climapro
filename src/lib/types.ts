export type PixKeyType = 'cpf' | 'cnpj' | 'celular' | 'email' | 'aleatoria';

export type QuoteOrderStatus = 'orcamento' | 'aprovado' | 'concluido';

export type PaymentStatus = 'pendente' | 'pago';

export interface Profile {
  id: string;
  company_name: string;
  phone: string;
  pix_key: string;
  pix_key_type: PixKeyType;
  city: string;
  logo_url: string | null;
  warranty_days: number;
}

export interface ServiceCatalogItem {
  id: string;
  user_id: string;
  name: string;
  price: number;
  active: boolean;
}

export interface Client {
  id: string;
  user_id: string;
  name: string;
  whatsapp: string;
  address: string;
  equipment_info: string;
  created_at: string;
}

export interface QuoteItem {
  name: string;
  qty: number;
  unit_price: number;
}

export interface QuoteOrder {
  id: string;
  user_id: string;
  client_id: string;
  public_slug: string;
  status: QuoteOrderStatus;
  payment_status: PaymentStatus;
  items: QuoteItem[];
  total_amount: number;
  notes: string;
  warranty_until: string | null;
  next_cleaning_date: string | null;
  created_at: string;
  completed_at: string | null;
  client?: Client;
}

export interface PublicProposalPayload {
  order: Omit<QuoteOrder, 'user_id' | 'client_id' | 'client'>;
  client: Pick<Client, 'name' | 'whatsapp' | 'address' | 'equipment_info'>;
  profile: Omit<Profile, 'id'>;
}
