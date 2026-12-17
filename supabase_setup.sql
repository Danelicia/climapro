-- ============================================================================
-- ClimaPro — Setup Completo do Banco de Dados Supabase (supabase_setup.sql)
-- Inclui: Tabelas, Enums, Índices, Políticas RLS (incluindo leitura pública
-- para /p/[slug]), RPC get_public_proposal, Trigger on_auth_user_created e
-- Bucket público "logos" no Supabase Storage.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Enums de Status
do $$ begin
  create type public.quote_order_status as enum ('orcamento', 'aprovado', 'concluido');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.payment_status_enum as enum ('pendente', 'pago');
exception
  when duplicate_object then null;
end $$;

-- 2. Tabela PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  company_name text not null default '',
  phone text not null default '',
  pix_key text not null default '',
  pix_key_type text not null default 'cpf' check (pix_key_type in ('cpf', 'cnpj', 'celular', 'email', 'aleatoria')),
  city text not null default 'São Paulo',
  logo_url text,
  warranty_days int not null default 90,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Tabela SERVICES_CATALOG
create table if not exists public.services_catalog (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  price numeric(10,2) not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Tabela CLIENTS
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  whatsapp text not null,
  address text default '',
  equipment_info text default '',
  created_at timestamptz not null default now()
);

-- 5. Tabela QUOTES_ORDERS
create table if not exists public.quotes_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  public_slug text not null unique,
  status public.quote_order_status not null default 'orcamento',
  payment_status public.payment_status_enum not null default 'pendente',
  items jsonb not null default '[]'::jsonb,
  total_amount numeric(10,2) not null default 0,
  notes text default '',
  warranty_until date,
  next_cleaning_date date,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- Índices de performance
create index if not exists idx_services_catalog_user on public.services_catalog(user_id);
create index if not exists idx_clients_user on public.clients(user_id);
create index if not exists idx_quotes_orders_user_status on public.quotes_orders(user_id, status);
create index if not exists idx_quotes_orders_next_cleaning on public.quotes_orders(user_id, next_cleaning_date);
create index if not exists idx_quotes_orders_public_slug on public.quotes_orders(public_slug);

-- 6. Ativar Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.services_catalog enable row level security;
alter table public.clients enable row level security;
alter table public.quotes_orders enable row level security;

-- Políticas RLS: PROFILES (dono edita; leitura pública para exibição no cabeçalho /p/[slug])
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_public_read" on public.profiles;
create policy "profiles_public_read" on public.profiles
  for select to anon, authenticated using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Políticas RLS: SERVICES_CATALOG (restrito ao técnico dono)
drop policy if exists "services_select_own" on public.services_catalog;
create policy "services_select_own" on public.services_catalog
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "services_insert_own" on public.services_catalog;
create policy "services_insert_own" on public.services_catalog
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "services_update_own" on public.services_catalog;
create policy "services_update_own" on public.services_catalog
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "services_delete_own" on public.services_catalog;
create policy "services_delete_own" on public.services_catalog
  for delete to authenticated using (auth.uid() = user_id);

-- Políticas RLS: CLIENTS (dono gerencia + leitura pública vinculada a propostas com public_slug)
drop policy if exists "clients_select_own" on public.clients;
create policy "clients_select_own" on public.clients
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "clients_public_proposal_read" on public.clients;
create policy "clients_public_proposal_read" on public.clients
  for select to anon using (
    exists (
      select 1 from public.quotes_orders qo
      where qo.client_id = clients.id and qo.public_slug is not null
    )
  );

drop policy if exists "clients_insert_own" on public.clients;
create policy "clients_insert_own" on public.clients
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "clients_update_own" on public.clients;
create policy "clients_update_own" on public.clients
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "clients_delete_own" on public.clients;
create policy "clients_delete_own" on public.clients
  for delete to authenticated using (auth.uid() = user_id);

-- Políticas RLS: QUOTES_ORDERS (dono gerencia + leitura pública de propostas por slug em /p/[slug])
drop policy if exists "quotes_orders_select_own" on public.quotes_orders;
create policy "quotes_orders_select_own" on public.quotes_orders
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "quotes_orders_public_slug_read" on public.quotes_orders;
create policy "quotes_orders_public_slug_read" on public.quotes_orders
  for select to anon using (public_slug is not null);

drop policy if exists "quotes_orders_insert_own" on public.quotes_orders;
create policy "quotes_orders_insert_own" on public.quotes_orders
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "quotes_orders_update_own" on public.quotes_orders;
create policy "quotes_orders_update_own" on public.quotes_orders
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "quotes_orders_delete_own" on public.quotes_orders;
create policy "quotes_orders_delete_own" on public.quotes_orders
  for delete to authenticated using (auth.uid() = user_id);

-- 7. Trigger automático on_auth_user_created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, company_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'company_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 8. RPC consolidada para /p/[slug] sem login
create or replace function public.get_public_proposal(p_slug text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  result jsonb;
begin
  select jsonb_build_object(
    'order', jsonb_build_object(
      'id', qo.id,
      'public_slug', qo.public_slug,
      'status', qo.status,
      'payment_status', qo.payment_status,
      'items', qo.items,
      'total_amount', qo.total_amount,
      'notes', qo.notes,
      'warranty_until', qo.warranty_until,
      'next_cleaning_date', qo.next_cleaning_date,
      'created_at', qo.created_at,
      'completed_at', qo.completed_at
    ),
    'client', jsonb_build_object(
      'name', c.name,
      'whatsapp', c.whatsapp,
      'address', c.address,
      'equipment_info', c.equipment_info
    ),
    'profile', jsonb_build_object(
      'company_name', p.company_name,
      'phone', p.phone,
      'pix_key', p.pix_key,
      'pix_key_type', p.pix_key_type,
      'city', p.city,
      'logo_url', p.logo_url,
      'warranty_days', p.warranty_days
    )
  )
  into result
  from public.quotes_orders qo
  join public.clients c on c.id = qo.client_id
  join public.profiles p on p.id = qo.user_id
  where qo.public_slug = p_slug
  limit 1;

  return result;
end;
$$;

grant execute on function public.get_public_proposal(text) to anon, authenticated;

-- 9. Bucket público "logos" no Supabase Storage
insert into storage.buckets (id, name, public)
values ('logos', 'logos', true)
on conflict (id) do nothing;

drop policy if exists "logos_public_read" on storage.objects;
create policy "logos_public_read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'logos');

drop policy if exists "logos_auth_upload" on storage.objects;
create policy "logos_auth_upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "logos_auth_update" on storage.objects;
create policy "logos_auth_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = auth.uid()::text);
