import { promises as fs } from 'fs';
import path from 'path';
import {
  Client,
  Profile,
  PublicProposalPayload,
  QuoteOrder,
  ServiceCatalogItem,
} from './types';

export const LOCAL_USER_ID = '00000000-0000-4000-8000-000000000001';

export interface LocalDatabaseState {
  authenticated: boolean;
  userEmail: string;
  profile: Profile | null;
  services: ServiceCatalogItem[];
  clients: Client[];
  orders: QuoteOrder[];
}

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'climapro-local.json');

const INITIAL_STATE: LocalDatabaseState = {
  authenticated: true,
  userEmail: 'tecnico@climafrio.com.br',
  profile: null,
  services: [],
  clients: [],
  orders: [],
};

export async function readLocalDb(): Promise<LocalDatabaseState> {
  try {
    const raw = await fs.readFile(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<LocalDatabaseState>;
    return {
      authenticated: parsed.authenticated ?? true,
      userEmail: parsed.userEmail ?? 'tecnico@climafrio.com.br',
      profile: parsed.profile ?? null,
      services: Array.isArray(parsed.services) ? parsed.services : [],
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    return structuredClone(INITIAL_STATE);
  }
}

export async function writeLocalDb(state: LocalDatabaseState): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

export async function getLocalPublicProposalBySlug(
  slug: string
): Promise<PublicProposalPayload | null> {
  const db = await readLocalDb();
  const order = db.orders.find((o) => o.public_slug === slug);
  if (!order) return null;

  const client = db.clients.find((c) => c.id === order.client_id) ?? {
    name: 'Cliente',
    whatsapp: '',
    address: '',
    equipment_info: '',
  };

  const profile = db.profile ?? {
    id: LOCAL_USER_ID,
    company_name: 'ClimaPro Refrigeração',
    phone: '',
    pix_key: '',
    pix_key_type: 'celular' as const,
    city: 'São Paulo',
    logo_url: null,
    warranty_days: 90,
  };

  return {
    order: {
      id: order.id,
      public_slug: order.public_slug,
      status: order.status,
      payment_status: order.payment_status,
      items: order.items,
      total_amount: order.total_amount,
      notes: order.notes,
      warranty_until: order.warranty_until,
      next_cleaning_date: order.next_cleaning_date,
      created_at: order.created_at,
      completed_at: order.completed_at,
    },
    client: {
      name: client.name,
      whatsapp: client.whatsapp,
      address: client.address,
      equipment_info: client.equipment_info,
    },
    profile: {
      company_name: profile.company_name,
      phone: profile.phone,
      pix_key: profile.pix_key,
      pix_key_type: profile.pix_key_type,
      city: profile.city,
      logo_url: profile.logo_url,
      warranty_days: profile.warranty_days,
    },
  };
}
