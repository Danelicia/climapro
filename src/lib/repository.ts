import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from './supabase/client';
import { DEFAULT_AC_SERVICES, DEMO_COMPANY_PROFILE } from './constants';
import { addDaysToISODate, generatePublicSlug } from './format';
import {
  Client,
  Profile,
  QuoteItem,
  QuoteOrder,
  QuoteOrderStatus,
  ServiceCatalogItem,
} from './types';

export interface DashboardBundle {
  authenticated: boolean;
  userEmail: string;
  mode: 'supabase' | 'local';
  profile: Profile | null;
  services: ServiceCatalogItem[];
  clients: Client[];
  orders: QuoteOrder[];
}

const DEMO_LOGO_SVG_DATA_URI =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="28" fill="#0284C7"/><g stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"><line x1="60" y1="22" x2="60" y2="98"/><line x1="27" y1="41" x2="93" y2="79"/><line x1="93" y1="41" x2="27" y2="79"/><circle cx="60" cy="60" r="11" fill="#0284C7"/></g></svg>`
  );

async function localApi<T = unknown>(payload?: Record<string, unknown>): Promise<T> {
  if (!payload) {
    const res = await fetch('/api/local-db', { cache: 'no-store' });
    return res.json();
  }
  const res = await fetch('/api/local-db', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export function getDataMode(): 'supabase' | 'local' {
  return isSupabaseConfigured() ? 'supabase' : 'local';
}

export async function signInWithEmailPassword(email: string, password: string) {
  if (!isSupabaseConfigured()) {
    await localApi({ action: 'login', email });
    return { error: null };
  }
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return { error: error?.message ?? null };
}

export async function signUpWithEmailPassword(email: string, password: string) {
  if (!isSupabaseConfigured()) {
    await localApi({ action: 'login', email });
    return { error: null, needsConfirmation: false };
  }
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${window.location.origin}/auth/callback?next=/ativar`,
    },
  });
  return {
    error: error?.message ?? null,
    needsConfirmation: Boolean(data.user && !data.session),
  };
}

export async function signInWithMagicLink(email: string) {
  if (!isSupabaseConfigured()) {
    await localApi({ action: 'login', email });
    return { error: null, instantLocal: true };
  }
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${window.location.origin}/auth/callback?next=/ativar`,
    },
  });
  return { error: error?.message ?? null, instantLocal: false };
}

export async function signOutUser() {
  if (!isSupabaseConfigured()) {
    await localApi({ action: 'logout' });
    return;
  }
  const supabase = createSupabaseBrowserClient();
  await supabase.auth.signOut();
}

export async function fetchDashboardBundle(): Promise<DashboardBundle> {
  if (!isSupabaseConfigured()) {
    const db = await localApi<{
      authenticated: boolean;
      userEmail: string;
      profile: Profile | null;
      services: ServiceCatalogItem[];
      clients: Client[];
      orders: QuoteOrder[];
    }>();

    const clientsMap = new Map(db.clients.map((c) => [c.id, c]));
    const hydratedOrders = db.orders
      .map((o) => ({
        ...o,
        total_amount: Number(o.total_amount),
        client: clientsMap.get(o.client_id),
      }))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return {
      authenticated: db.authenticated,
      userEmail: db.userEmail,
      mode: 'local',
      profile: db.profile,
      services: db.services.map((s) => ({ ...s, price: Number(s.price) })),
      clients: db.clients,
      orders: hydratedOrders,
    };
  }

  const supabase = createSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      authenticated: false,
      userEmail: '',
      mode: 'supabase',
      profile: null,
      services: [],
      clients: [],
      orders: [],
    };
  }

  const [profileRes, servicesRes, clientsRes, ordersRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase
      .from('services_catalog')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('clients')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('quotes_orders')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
  ]);

  const clients = (clientsRes.data ?? []) as Client[];
  const clientsMap = new Map(clients.map((c) => [c.id, c]));

  const orders = ((ordersRes.data ?? []) as QuoteOrder[]).map((o) => ({
    ...o,
    total_amount: Number(o.total_amount),
    items: Array.isArray(o.items) ? o.items : [],
    client: clientsMap.get(o.client_id),
  }));

  return {
    authenticated: true,
    userEmail: user.email ?? '',
    mode: 'supabase',
    profile: (profileRes.data as Profile | null) ?? null,
    services: ((servicesRes.data ?? []) as ServiceCatalogItem[]).map((s) => ({
      ...s,
      price: Number(s.price),
    })),
    clients,
    orders,
  };
}

export async function uploadTechnicianLogo(file: File): Promise<string> {
  if (!isSupabaseConfigured()) {
    // Em modo local converte para Data URL compacta via FileReader
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Falha ao ler imagem'));
      reader.readAsDataURL(file);
    });
  }

  const supabase = createSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Sessão expirada');

  const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
  const filePath = `${user.id}/logo-${Date.now()}.${ext}`;

  const { error } = await supabase.storage.from('logos').upload(filePath, file, {
    upsert: true,
    contentType: file.type,
  });

  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from('logos').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function saveProfileAndCatalog(params: {
  profile: Omit<Profile, 'id'>;
  services?: Array<{ name: string; price: number; active?: boolean }>;
}) {
  if (!isSupabaseConfigured()) {
    await localApi({ action: 'upsert_profile', profile: params.profile });
    if (params.services) {
      await localApi({ action: 'replace_services', services: params.services });
    }
    return;
  }

  const supabase = createSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Usuário não autenticado');

  const { error: profileErr } = await supabase.from('profiles').upsert({
    id: user.id,
    ...params.profile,
    updated_at: new Date().toISOString(),
  });
  if (profileErr) throw new Error(profileErr.message);

  if (params.services) {
    await supabase.from('services_catalog').delete().eq('user_id', user.id);
    if (params.services.length > 0) {
      const rows = params.services.map((s) => ({
        user_id: user.id,
        name: s.name,
        price: Number(s.price),
        active: s.active ?? true,
      }));
      const { error: svcErr } = await supabase.from('services_catalog').insert(rows);
      if (svcErr) throw new Error(svcErr.message);
    }
  }
}

export async function addCatalogService(name: string, price: number) {
  if (!isSupabaseConfigured()) {
    await localApi({ action: 'add_service', name, price });
    return;
  }
  const supabase = createSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Usuário não autenticado');

  const { error } = await supabase.from('services_catalog').insert({
    user_id: user.id,
    name,
    price,
    active: true,
  });
  if (error) throw new Error(error.message);
}

export async function removeCatalogService(id: string) {
  if (!isSupabaseConfigured()) {
    await localApi({ action: 'delete_service', id });
    return;
  }
  const supabase = createSupabaseBrowserClient();
  await supabase.from('services_catalog').delete().eq('id', id);
}

export async function createExpressQuote(params: {
  existingClientId?: string;
  newClient?: {
    name: string;
    whatsapp: string;
    address?: string;
    equipment_info?: string;
  };
  items: QuoteItem[];
  notes?: string;
}): Promise<QuoteOrder> {
  const totalAmount = params.items.reduce(
    (acc, item) => acc + Number(item.qty) * Number(item.unit_price),
    0
  );

  if (!isSupabaseConfigured()) {
    let clientId = params.existingClientId;
    let clientNameForSlug = 'cliente';

    if (!clientId && params.newClient) {
      const createdClientRes = await localApi<{ client: Client }>({
        action: 'create_client',
        client: params.newClient,
      });
      clientId = createdClientRes.client.id;
      clientNameForSlug = createdClientRes.client.name;
    } else {
      const bundle = await fetchDashboardBundle();
      const found = bundle.clients.find((c) => c.id === clientId);
      if (found) clientNameForSlug = found.name;
    }

    const slug = generatePublicSlug(clientNameForSlug);
    const createdOrderRes = await localApi<{ order: QuoteOrder }>({
      action: 'create_order',
      order: {
        client_id: clientId,
        public_slug: slug,
        status: 'orcamento',
        payment_status: 'pendente',
        items: params.items,
        total_amount: totalAmount,
        notes: params.notes ?? '',
      },
    });
    return createdOrderRes.order;
  }

  const supabase = createSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Usuário não autenticado');

  let clientId = params.existingClientId;
  let clientNameForSlug = 'cliente';

  if (!clientId && params.newClient) {
    const { data: clientData, error: clientErr } = await supabase
      .from('clients')
      .insert({
        user_id: user.id,
        name: params.newClient.name,
        whatsapp: params.newClient.whatsapp,
        address: params.newClient.address ?? '',
        equipment_info: params.newClient.equipment_info ?? '',
      })
      .select('*')
      .single();

    if (clientErr || !clientData) {
      throw new Error(clientErr?.message || 'Erro ao cadastrar cliente');
    }
    clientId = clientData.id;
    clientNameForSlug = clientData.name;
  } else if (clientId) {
    const { data: existing } = await supabase
      .from('clients')
      .select('name')
      .eq('id', clientId)
      .maybeSingle();
    if (existing?.name) clientNameForSlug = existing.name;
  }

  const slug = generatePublicSlug(clientNameForSlug);

  const { data: orderData, error: orderErr } = await supabase
    .from('quotes_orders')
    .insert({
      user_id: user.id,
      client_id: clientId,
      public_slug: slug,
      status: 'orcamento',
      payment_status: 'pendente',
      items: params.items,
      total_amount: totalAmount,
      notes: params.notes ?? '',
    })
    .select('*')
    .single();

  if (orderErr || !orderData) {
    throw new Error(orderErr?.message || 'Erro ao salvar orçamento');
  }

  return orderData as QuoteOrder;
}

export async function updateOrderWorkflowStatus(
  orderId: string,
  nextStatus: QuoteOrderStatus,
  warrantyDays = 90
) {
  const now = new Date();
  const patch: Partial<QuoteOrder> = {
    status: nextStatus,
  };

  if (nextStatus === 'concluido') {
    patch.completed_at = now.toISOString();
    patch.warranty_until = addDaysToISODate(now, warrantyDays);
    patch.next_cleaning_date = addDaysToISODate(now, 180);
  }

  if (!isSupabaseConfigured()) {
    await localApi({ action: 'update_order', id: orderId, patch });
    return patch;
  }

  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase
    .from('quotes_orders')
    .update(patch)
    .eq('id', orderId);

  if (error) throw new Error(error.message);
  return patch;
}

export async function markOrderPaidPix(orderId: string) {
  const patch = { payment_status: 'pago' as const };

  if (!isSupabaseConfigured()) {
    await localApi({ action: 'update_order', id: orderId, patch });
    return;
  }

  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase
    .from('quotes_orders')
    .update(patch)
    .eq('id', orderId);

  if (error) throw new Error(error.message);
}

/**
 * Popula dados fictícios realistas da empresa modelo "ClimaFrio Refrigeração"
 * para demonstrações comerciais e validação imediata de todos os módulos.
 */
export async function seedClimaFrioDemoData() {
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
  const daysAgoISO = (d: number) => new Date(now.getTime() - d * 86400 * 1000).toISOString();

  const demoClients = [
    {
      name: 'Ricardo Almeida',
      whatsapp: '(11) 98812-3401',
      address: 'Rua Oscar Freire, 812 - Pinheiros, São Paulo',
      equipment_info: 'Split Inverter 12.000 BTUs Samsung WindFree',
    },
    {
      name: 'Dra. Patrícia Mendes (Clínica Sorriso)',
      whatsapp: '(11) 99145-8820',
      address: 'Av. Paulista, 1578 - Conj. 42, Bela Vista',
      equipment_info: '2x Split 18.000 BTUs LG Dual Inverter',
    },
    {
      name: 'Condomínio Edifício Paulista (Síndico Marcos)',
      whatsapp: '(11) 97634-1190',
      address: 'Rua Augusta, 2100 - Jardins, São Paulo',
      equipment_info: 'Split Piso-Teto 24.000 BTUs Carrier',
    },
    {
      name: 'Restaurante Sabor da Brasa',
      whatsapp: '(11) 98422-5591',
      address: 'Rua Aspicuelta, 430 - Vila Madalena',
      equipment_info: '3x Split 18.000 BTUs Elgin Eco Inverter',
    },
    {
      name: 'Fernanda Costa',
      whatsapp: '(11) 99310-7744',
      address: 'Alameda Santos, 905 - Apto 114, Cerqueira César',
      equipment_info: 'Split 9.000 BTUs Midea Springer AirVolution',
    },
    {
      name: 'Estúdio Pilates Vida & Movimento',
      whatsapp: '(11) 98701-6623',
      address: 'Rua Fradique Coutinho, 620 - Pinheiros',
      equipment_info: '2x Split Inverter 12.000 BTUs Gree G-Top',
    },
  ];

  const demoProfile = {
    ...DEMO_COMPANY_PROFILE,
    logo_url: DEMO_LOGO_SVG_DATA_URI,
  };

  if (!isSupabaseConfigured()) {
    const userId = '00000000-0000-4000-8000-000000000001';
    const createdClients: Client[] = demoClients.map((c, idx) => ({
      id: crypto.randomUUID(),
      user_id: userId,
      name: c.name,
      whatsapp: c.whatsapp,
      address: c.address,
      equipment_info: c.equipment_info,
      created_at: daysAgoISO(idx * 2),
    }));

    const demoOrders: QuoteOrder[] = [
      // 1. Orçamento Esfriando (+38h sem aprovação)
      {
        id: crypto.randomUUID(),
        user_id: userId,
        client_id: createdClients[0].id,
        public_slug: 'ricardo-cf38',
        status: 'orcamento',
        payment_status: 'pendente',
        items: [
          { name: 'Instalação Split 9.000 / 12.000 BTUs', qty: 1, unit_price: 550 },
          { name: 'Metro Extra de Tubulação de Cobre', qty: 2, unit_price: 95 },
        ],
        total_amount: 740,
        notes: 'Incluso suporte externo reforçado, vácuo no sistema e teste de estanqueidade.',
        warranty_until: null,
        next_cleaning_date: null,
        created_at: hoursAgo(38),
        completed_at: null,
      },
      // 2. Orçamento Esfriando (+54h sem aprovação)
      {
        id: crypto.randomUUID(),
        user_id: userId,
        client_id: createdClients[1].id,
        public_slug: 'clinica-sorriso-cf54',
        status: 'orcamento',
        payment_status: 'pendente',
        items: [
          { name: 'Instalação Split 18.000 BTUs', qty: 2, unit_price: 700 },
        ],
        total_amount: 1400,
        notes: 'Atendimento fora do horário comercial da clínica (sábado às 08h).',
        warranty_until: null,
        next_cleaning_date: null,
        created_at: hoursAgo(54),
        completed_at: null,
      },
      // 3. OS Aprovada aguardando Pix (pronta para demonstrar Pix Copia-e-Cola)
      {
        id: crypto.randomUUID(),
        user_id: userId,
        client_id: createdClients[2].id,
        public_slug: 'edificio-paulista-pix',
        status: 'aprovado',
        payment_status: 'pendente',
        items: [
          { name: 'Carga de Gás R410A / R22', qty: 1, unit_price: 250 },
          { name: 'Higienização Completa (Limpeza)', qty: 1, unit_price: 180 },
        ],
        total_amount: 430,
        notes: 'Portaria liberada. Serviço na sala de reuniões do térreo.',
        warranty_until: null,
        next_cleaning_date: null,
        created_at: hoursAgo(5),
        completed_at: null,
      },
      // 4. OS Concluída neste mês e Paga no Pix (soma no Recebido no Pix e Orçado no Mês)
      {
        id: crypto.randomUUID(),
        user_id: userId,
        client_id: createdClients[3].id,
        public_slug: 'sabor-brasa-os90',
        status: 'concluido',
        payment_status: 'pago',
        items: [
          { name: 'Higienização Completa (Limpeza)', qty: 3, unit_price: 180 },
          { name: 'Carga de Gás R410A / R22', qty: 1, unit_price: 250 },
        ],
        total_amount: 790,
        notes: 'Higienização bactericida completa nos 3 aparelhos do salão principal.',
        warranty_until: addDaysToISODate(now, 88),
        next_cleaning_date: addDaysToISODate(now, 178),
        created_at: daysAgoISO(2),
        completed_at: daysAgoISO(2),
      },
      // 5. Hora da Higienização — Vencida há 4 dias (serviço feito há 6 meses)
      {
        id: crypto.randomUUID(),
        user_id: userId,
        client_id: createdClients[4].id,
        public_slug: 'fernanda-limpeza6m',
        status: 'concluido',
        payment_status: 'pago',
        items: [{ name: 'Higienização Completa (Limpeza)', qty: 1, unit_price: 180 }],
        total_amount: 180,
        notes: 'Limpeza preventiva no quarto do bebê.',
        warranty_until: addDaysToISODate(now, -94),
        next_cleaning_date: addDaysToISODate(now, -4),
        created_at: daysAgoISO(184),
        completed_at: daysAgoISO(184),
      },
      // 6. Hora da Higienização — Vence em 7 dias
      {
        id: crypto.randomUUID(),
        user_id: userId,
        client_id: createdClients[5].id,
        public_slug: 'pilates-vida-6m',
        status: 'concluido',
        payment_status: 'pago',
        items: [{ name: 'Higienização Completa (Limpeza)', qty: 2, unit_price: 180 }],
        total_amount: 360,
        notes: 'Higienização semestral dos 2 splits do estúdio.',
        warranty_until: addDaysToISODate(now, -83),
        next_cleaning_date: addDaysToISODate(now, 7),
        created_at: daysAgoISO(173),
        completed_at: daysAgoISO(173),
      },
    ];

    await localApi({
      action: 'replace_all',
      state: {
        authenticated: true,
        userEmail: 'contato@climafrio.com.br',
        profile: {
          id: userId,
          ...demoProfile,
        },
        services: DEFAULT_AC_SERVICES.map((s) => ({
          id: crypto.randomUUID(),
          user_id: userId,
          name: s.name,
          price: s.price,
          active: true,
        })),
        clients: createdClients,
        orders: demoOrders,
      },
    });
    return;
  }

  // Modo Supabase Real
  const supabase = createSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Faça login antes de popular dados de demonstração.');

  await saveProfileAndCatalog({
    profile: demoProfile,
    services: DEFAULT_AC_SERVICES,
  });

  const { data: insertedClients, error: cErr } = await supabase
    .from('clients')
    .insert(
      demoClients.map((c) => ({
        user_id: user.id,
        ...c,
      }))
    )
    .select('*');

  if (cErr || !insertedClients || insertedClients.length < 6) {
    throw new Error(cErr?.message || 'Erro ao criar clientes demo');
  }

  const suffix = Math.random().toString(36).slice(2, 5);
  const ordersPayload = [
    {
      user_id: user.id,
      client_id: insertedClients[0].id,
      public_slug: `ricardo-${suffix}`,
      status: 'orcamento',
      payment_status: 'pendente',
      items: [
        { name: 'Instalação Split 9.000 / 12.000 BTUs', qty: 1, unit_price: 550 },
        { name: 'Metro Extra de Tubulação de Cobre', qty: 2, unit_price: 95 },
      ],
      total_amount: 740,
      notes: 'Incluso suporte externo reforçado, vácuo no sistema e teste de estanqueidade.',
      created_at: hoursAgo(38),
    },
    {
      user_id: user.id,
      client_id: insertedClients[1].id,
      public_slug: `clinica-${suffix}`,
      status: 'orcamento',
      payment_status: 'pendente',
      items: [{ name: 'Instalação Split 18.000 BTUs', qty: 2, unit_price: 700 }],
      total_amount: 1400,
      notes: 'Atendimento fora do horário comercial da clínica (sábado às 08h).',
      created_at: hoursAgo(54),
    },
    {
      user_id: user.id,
      client_id: insertedClients[2].id,
      public_slug: `paulista-${suffix}`,
      status: 'aprovado',
      payment_status: 'pendente',
      items: [
        { name: 'Carga de Gás R410A / R22', qty: 1, unit_price: 250 },
        { name: 'Higienização Completa (Limpeza)', qty: 1, unit_price: 180 },
      ],
      total_amount: 430,
      notes: 'Portaria liberada. Serviço na sala de reuniões do térreo.',
      created_at: hoursAgo(5),
    },
    {
      user_id: user.id,
      client_id: insertedClients[3].id,
      public_slug: `brasa-${suffix}`,
      status: 'concluido',
      payment_status: 'pago',
      items: [
        { name: 'Higienização Completa (Limpeza)', qty: 3, unit_price: 180 },
        { name: 'Carga de Gás R410A / R22', qty: 1, unit_price: 250 },
      ],
      total_amount: 790,
      notes: 'Higienização bactericida completa nos 3 aparelhos do salão principal.',
      warranty_until: addDaysToISODate(now, 88),
      next_cleaning_date: addDaysToISODate(now, 178),
      created_at: daysAgoISO(2),
      completed_at: daysAgoISO(2),
    },
    {
      user_id: user.id,
      client_id: insertedClients[4].id,
      public_slug: `fernanda-${suffix}`,
      status: 'concluido',
      payment_status: 'pago',
      items: [{ name: 'Higienização Completa (Limpeza)', qty: 1, unit_price: 180 }],
      total_amount: 180,
      notes: 'Limpeza preventiva no quarto do bebê.',
      warranty_until: addDaysToISODate(now, -94),
      next_cleaning_date: addDaysToISODate(now, -4),
      created_at: daysAgoISO(184),
      completed_at: daysAgoISO(184),
    },
    {
      user_id: user.id,
      client_id: insertedClients[5].id,
      public_slug: `pilates-${suffix}`,
      status: 'concluido',
      payment_status: 'pago',
      items: [{ name: 'Higienização Completa (Limpeza)', qty: 2, unit_price: 180 }],
      total_amount: 360,
      notes: 'Higienização semestral dos 2 splits do estúdio.',
      warranty_until: addDaysToISODate(now, -83),
      next_cleaning_date: addDaysToISODate(now, 7),
      created_at: daysAgoISO(173),
      completed_at: daysAgoISO(173),
    },
  ];

  const { error: oErr } = await supabase.from('quotes_orders').insert(ordersPayload);
  if (oErr) throw new Error(oErr.message);
}
