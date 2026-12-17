# ClimaPro — Micro-SaaS PWA para Técnicos de Ar-Condicionado Split

MVP funcional completo em **Next.js (App Router) + TypeScript + Tailwind CSS + Supabase + Lucide Icons**, 100% em Português do Brasil (`pt-BR`), mobile-first e instalável como PWA.

## Como Executar Agora

```bash
cd C:\Users\Dan\.gemini\antigravity\scratch\climapro
npm run dev
```

Acesse `http://localhost:3000`.

> **Modo Híbrido Inteligente:** Se `.env.local` ainda não tiver chaves do Supabase configuradas, o ClimaPro ativa automaticamente a **Persistência Local** (`.data/climapro-local.json`) para você testar 100% das telas imediatamente — incluindo o botão **"Popular Dados de Demonstração"** (*ClimaFrio Refrigeração*) e os links públicos `/p/[slug]`.

## Como Conectar ao Supabase em Produção

1. Crie um projeto no [Supabase](https://supabase.com).
2. Abra o **SQL Editor** do Supabase e execute o script [`supabase/migrations/001_climapro_schema.sql`](./supabase/migrations/001_climapro_schema.sql) (cria tabelas com RLS, trigger de perfil, bucket `logos` e RPC pública `get_public_proposal`).
3. Copie `.env.example` para `.env.local` e preencha:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY` ou `ANTHROPIC_API_KEY` (opcional para `/api/parse-table`, que já possui parser inteligente local + fallback automático para a Tabela Padrão).
