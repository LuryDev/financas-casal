-- Contas a Dois: esquema do banco (Supabase / Postgres)
-- Rode este arquivo uma vez no SQL Editor do Supabase (ou via migração).
-- Todo dado pertence a um "casal"; a RLS só deixa cada pessoa ver o casal dela.

create extension if not exists pgcrypto;

-- ───────────── Casal e pessoas ─────────────
create table if not exists public.casais (
  id        uuid primary key default gen_random_uuid(),
  nome      text not null,
  criado_em timestamptz not null default now()
);

create table if not exists public.membros (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  casal_id uuid not null references public.casais (id) on delete cascade,
  nome     text not null,
  cor      text not null default '#6B3FD0'
);
create index if not exists membros_casal_idx on public.membros (casal_id);

-- Devolve o casal da pessoa logada. security definer evita recursão na RLS.
-- Fica no schema "private" para não aparecer como endpoint público da API.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.meu_casal()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select casal_id from public.membros where user_id = (select auth.uid())
$$;
revoke all on function private.meu_casal() from public, anon;
grant execute on function private.meu_casal() to authenticated;

-- ───────────── Contas e categorias ─────────────
create table if not exists public.contas (
  id            uuid primary key default gen_random_uuid(),
  casal_id      uuid not null references public.casais (id) on delete cascade,
  nome          text not null,
  tipo          text not null default 'conta' check (tipo in ('conta', 'cartao', 'dinheiro')),
  saldo_inicial numeric(12,2) not null default 0,
  arquivada     boolean not null default false,
  criado_em     timestamptz not null default now()
);
create index if not exists contas_casal_idx on public.contas (casal_id);

create table if not exists public.categorias (
  id             uuid primary key default gen_random_uuid(),
  casal_id       uuid not null references public.casais (id) on delete cascade,
  nome           text not null,
  tipo           text not null check (tipo in ('despesa', 'receita')),
  limite_mensal  numeric(12,2) check (limite_mensal is null or limite_mensal > 0),
  cor            text not null default '#8A8F87',
  criado_em      timestamptz not null default now()
);
create index if not exists categorias_casal_idx on public.categorias (casal_id);

-- ───────────── Lançamentos (despesas e receitas) ─────────────
-- parte_pagador: % da despesa que é de quem pagou. 50 = meio a meio,
-- 100 = só de quem pagou (ninguém deve nada), 0 = tudo da outra pessoa.
create table if not exists public.lancamentos (
  id            uuid primary key default gen_random_uuid(),
  casal_id      uuid not null references public.casais (id) on delete cascade,
  tipo          text not null check (tipo in ('despesa', 'receita')),
  valor         numeric(12,2) not null check (valor > 0),
  descricao     text not null,
  categoria_id  uuid references public.categorias (id) on delete set null,
  conta_id      uuid references public.contas (id) on delete restrict,
  pessoa_id     uuid not null references public.membros (user_id),
  parte_pagador numeric(5,2) not null default 50 check (parte_pagador between 0 and 100),
  data          date not null default current_date,
  criado_em     timestamptz not null default now()
);
create index if not exists lancamentos_casal_data_idx on public.lancamentos (casal_id, data desc);
create index if not exists lancamentos_categoria_idx  on public.lancamentos (categoria_id);
create index if not exists lancamentos_conta_idx      on public.lancamentos (conta_id);
create index if not exists lancamentos_pessoa_idx     on public.lancamentos (pessoa_id);

-- ───────────── Retiradas do dinheiro comum e devoluções ─────────────
create table if not exists public.retiradas (
  id               uuid primary key default gen_random_uuid(),
  casal_id         uuid not null references public.casais (id) on delete cascade,
  pessoa_id        uuid not null references public.membros (user_id),
  conta_id         uuid references public.contas (id) on delete restrict,
  motivo           text not null,
  valor_retirado   numeric(12,2) not null check (valor_retirado > 0),
  valor_a_devolver numeric(12,2) not null check (valor_a_devolver >= 0),
  data             date not null default current_date,
  observacao       text,
  criado_em        timestamptz not null default now()
);
create index if not exists retiradas_casal_idx  on public.retiradas (casal_id, data desc);
create index if not exists retiradas_pessoa_idx on public.retiradas (pessoa_id);
create index if not exists retiradas_conta_idx  on public.retiradas (conta_id);

create table if not exists public.devolucoes (
  id          uuid primary key default gen_random_uuid(),
  casal_id    uuid not null references public.casais (id) on delete cascade,
  retirada_id uuid not null references public.retiradas (id) on delete cascade,
  conta_id    uuid references public.contas (id) on delete restrict,
  valor       numeric(12,2) not null check (valor > 0),
  data        date not null default current_date,
  criado_em   timestamptz not null default now()
);
create index if not exists devolucoes_retirada_idx on public.devolucoes (retirada_id);
create index if not exists devolucoes_conta_idx    on public.devolucoes (conta_id);
create index if not exists devolucoes_casal_idx    on public.devolucoes (casal_id);

-- ───────────── Acertos da divisão (só registro, sem cobrança) ─────────────
create table if not exists public.acertos (
  id         uuid primary key default gen_random_uuid(),
  casal_id   uuid not null references public.casais (id) on delete cascade,
  de_id      uuid not null references public.membros (user_id),
  para_id    uuid not null references public.membros (user_id),
  valor      numeric(12,2) not null check (valor > 0),
  data       date not null default current_date,
  observacao text,
  criado_em  timestamptz not null default now(),
  check (de_id <> para_id)
);
create index if not exists acertos_casal_idx on public.acertos (casal_id, data desc);
create index if not exists acertos_de_idx    on public.acertos (de_id);
create index if not exists acertos_para_idx  on public.acertos (para_id);

-- ───────────── Metas em conjunto ─────────────
create table if not exists public.metas (
  id          uuid primary key default gen_random_uuid(),
  casal_id    uuid not null references public.casais (id) on delete cascade,
  nome        text not null,
  valor_alvo  numeric(12,2) not null check (valor_alvo > 0),
  prazo       date,
  cor         text not null default '#FFC62E',
  vistas_por  uuid[] not null default '{}',   -- quem já viu a comemoração da meta batida
  criado_em   timestamptz not null default now()
);
alter table public.metas add column if not exists vistas_por uuid[] not null default '{}';
create index if not exists metas_casal_idx on public.metas (casal_id);

create table if not exists public.aportes (
  id        uuid primary key default gen_random_uuid(),
  casal_id  uuid not null references public.casais (id) on delete cascade,
  meta_id   uuid not null references public.metas (id) on delete cascade,
  pessoa_id uuid not null references public.membros (user_id),
  valor     numeric(12,2) not null check (valor <> 0),
  data      date not null default current_date,
  criado_em timestamptz not null default now()
);
create index if not exists aportes_meta_idx   on public.aportes (meta_id);
create index if not exists aportes_pessoa_idx on public.aportes (pessoa_id);
create index if not exists aportes_casal_idx  on public.aportes (casal_id);

-- ───────────── Cofrinho (rendimento do CDB do PagBank) ─────────────
-- Cada linha é uma "leitura" do app do banco: saldo guardado e quanto já rendeu.
create table if not exists public.rendimentos (
  id        uuid primary key default gen_random_uuid(),
  casal_id  uuid not null references public.casais (id) on delete cascade,
  pessoa_id uuid not null references public.membros (user_id),
  data      date not null default current_date,
  saldo     numeric(12,2) not null check (saldo >= 0),
  rendido   numeric(12,2) not null check (rendido >= 0),
  criado_em timestamptz not null default now()
);
create index if not exists rendimentos_casal_idx  on public.rendimentos (casal_id, data desc);
create index if not exists rendimentos_pessoa_idx on public.rendimentos (pessoa_id);

create table if not exists public.cofrinho_config (
  id             uuid primary key default gen_random_uuid(),
  casal_id       uuid not null unique references public.casais (id) on delete cascade,
  percentual_cdi numeric(6,2) not null default 130 check (percentual_cdi > 0 and percentual_cdi <= 500),
  cdi_anual      numeric(6,2) check (cdi_anual > 0 and cdi_anual <= 100),
  contas_ids     uuid[],  -- contas que ficam no cofrinho; vazio = todas as contas do tipo "conta"
  criado_em      timestamptz not null default now()
);

-- ───────────── Segurança (RLS) ─────────────
alter table public.casais      enable row level security;
alter table public.membros     enable row level security;
alter table public.contas      enable row level security;
alter table public.categorias  enable row level security;
alter table public.lancamentos enable row level security;
alter table public.retiradas   enable row level security;
alter table public.devolucoes  enable row level security;
alter table public.acertos     enable row level security;
alter table public.metas       enable row level security;
alter table public.aportes     enable row level security;
alter table public.rendimentos     enable row level security;
alter table public.cofrinho_config enable row level security;

drop policy if exists casal_ver on public.casais;
create policy casal_ver on public.casais for select to authenticated
  using (id = (select private.meu_casal()));

drop policy if exists membros_ver on public.membros;
create policy membros_ver on public.membros for select to authenticated
  using (casal_id = (select private.meu_casal()));

-- Cada pessoa só pode mudar o próprio nome/cor.
drop policy if exists membros_editar_o_proprio on public.membros;
create policy membros_editar_o_proprio on public.membros for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and casal_id = (select private.meu_casal()));

do $$
declare t text;
begin
  foreach t in array array['contas','categorias','lancamentos','retiradas','devolucoes','acertos','metas','aportes','rendimentos','cofrinho_config']
  loop
    execute format('drop policy if exists %I on public.%I', t || '_casal', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (casal_id = (select private.meu_casal()))
         with check (casal_id = (select private.meu_casal()))',
      t || '_casal', t);
  end loop;
end $$;

-- Permissões das tabelas (a RLS acima decide quais linhas cada pessoa enxerga).
-- Visitante sem login não enxerga nada.
revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;
grant select on public.casais, public.membros to authenticated;
grant update (nome, cor) on public.membros to authenticated;
grant select, insert, update, delete on
  public.contas, public.categorias, public.lancamentos, public.retiradas,
  public.devolucoes, public.acertos, public.metas, public.aportes,
  public.rendimentos, public.cofrinho_config
  to authenticated;
