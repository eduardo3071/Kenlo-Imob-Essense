-- =====================================================================
-- CRM Essense Imóveis — esquema do banco (Supabase / PostgreSQL)
-- Rode este arquivo inteiro no Supabase: SQL Editor > New query > Run.
-- Pode ser executado mais de uma vez (idempotente).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Perfis (usuários do CRM: administradores, gerentes e corretores)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text,
  telefone text,
  creci text,
  cargo text not null default 'corretor' check (cargo in ('admin','gerente','corretor')),
  ativo boolean not null default true,
  meta_mensal numeric(14,2) default 0,
  created_at timestamptz not null default now()
);

-- Cria o perfil automaticamente quando um usuário é criado no Auth.
-- O primeiro usuário do sistema vira administrador ativo. Os demais entram
-- como corretor INATIVO ("aguardando aprovação") até um administrador
-- liberar na tela Equipe. Os metadados enviados no cadastro não definem
-- cargo nem status, pois quem se cadastra pode escrever o que quiser neles.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare primeiro boolean := not exists (select 1 from public.profiles);
begin
  insert into public.profiles (id, nome, email, cargo, ativo)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'nome'), ''), split_part(new.email, '@', 1)),
    new.email,
    case when primeiro then 'admin' else 'corretor' end,
    primeiro
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and cargo in ('admin','gerente') and ativo);
$$;

-- ---------------------------------------------------------------------
-- Contatos: leads, clientes e proprietários
-- ---------------------------------------------------------------------
create table if not exists public.contatos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  email text,
  telefone text,
  whatsapp text,
  cpf_cnpj text,
  data_nascimento date,
  profissao text,
  tipo text not null default 'lead' check (tipo in ('lead','cliente','proprietario')),
  origem text default 'manual',
  temperatura text default 'morno' check (temperatura in ('frio','morno','quente')),
  interesse text default 'compra' check (interesse in ('compra','locacao','ambos','venda_imovel')),
  tipo_imovel_interesse text,
  orcamento_min numeric(14,2),
  orcamento_max numeric(14,2),
  quartos_min int,
  bairros_interesse text,
  cidade text,
  observacoes text,
  corretor_id uuid references public.profiles(id) on delete set null,
  imovel_interesse_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists contatos_corretor_idx on public.contatos(corretor_id);
create index if not exists contatos_tipo_idx on public.contatos(tipo);

-- ---------------------------------------------------------------------
-- Imóveis (manuais ou importados do feed XML do Kenlo)
-- ---------------------------------------------------------------------
create table if not exists public.imoveis (
  id uuid primary key default gen_random_uuid(),
  codigo text unique,
  origem text not null default 'manual' check (origem in ('manual','kenlo')),
  titulo text not null,
  tipo text default 'Apartamento',
  finalidade text not null default 'venda' check (finalidade in ('venda','locacao','venda_locacao')),
  status text not null default 'disponivel' check (status in ('disponivel','reservado','vendido','alugado','inativo')),
  valor_venda numeric(14,2),
  valor_locacao numeric(14,2),
  condominio numeric(12,2),
  iptu numeric(12,2),
  area_util numeric(10,2),
  area_total numeric(10,2),
  quartos int,
  suites int,
  banheiros int,
  vagas int,
  endereco text,
  numero text,
  complemento text,
  bairro text,
  cidade text,
  uf text,
  cep text,
  latitude double precision,
  longitude double precision,
  descricao text,
  caracteristicas text[] not null default '{}',
  fotos text[] not null default '{}',
  destaque boolean not null default false,
  corretor_id uuid references public.profiles(id) on delete set null,
  proprietario_id uuid references public.contatos(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists imoveis_status_idx on public.imoveis(status);
create index if not exists imoveis_bairro_idx on public.imoveis(bairro);

do $$ begin
  alter table public.contatos
    add constraint contatos_imovel_interesse_fk foreign key (imovel_interesse_id)
    references public.imoveis(id) on delete set null;
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- Funil de vendas: etapas e negócios
-- ---------------------------------------------------------------------
create table if not exists public.etapas_funil (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  ordem int not null default 0,
  cor text not null default '#2A5546',
  probabilidade int not null default 0,
  created_at timestamptz not null default now()
);

insert into public.etapas_funil (nome, ordem, cor, probabilidade)
select * from (values
  ('Novo lead', 1, '#9AA5A0', 10),
  ('Em atendimento', 2, '#2A5546', 20),
  ('Visita agendada', 3, '#3D7A66', 40),
  ('Proposta', 4, '#BF8858', 60),
  ('Negociação', 5, '#A86F3F', 80),
  ('Fechamento', 6, '#0B3D34', 95)
) as v(nome, ordem, cor, probabilidade)
where not exists (select 1 from public.etapas_funil);

create table if not exists public.negocios (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  contato_id uuid references public.contatos(id) on delete cascade,
  imovel_id uuid references public.imoveis(id) on delete set null,
  corretor_id uuid references public.profiles(id) on delete set null,
  etapa_id uuid references public.etapas_funil(id) on delete set null,
  tipo text not null default 'venda' check (tipo in ('venda','locacao')),
  valor numeric(14,2),
  status text not null default 'aberto' check (status in ('aberto','ganho','perdido')),
  motivo_perda text,
  previsao_fechamento date,
  fechado_em timestamptz,
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists negocios_etapa_idx on public.negocios(etapa_id);
create index if not exists negocios_status_idx on public.negocios(status);

-- ---------------------------------------------------------------------
-- Agenda / atividades (visitas, ligações, reuniões, tarefas)
-- ---------------------------------------------------------------------
create table if not exists public.atividades (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'tarefa' check (tipo in ('ligacao','visita','reuniao','email','whatsapp','tarefa')),
  titulo text not null,
  descricao text,
  data_hora timestamptz not null default now(),
  duracao_min int default 60,
  concluida boolean not null default false,
  contato_id uuid references public.contatos(id) on delete cascade,
  imovel_id uuid references public.imoveis(id) on delete set null,
  negocio_id uuid references public.negocios(id) on delete cascade,
  corretor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists atividades_data_idx on public.atividades(data_hora);

-- ---------------------------------------------------------------------
-- Histórico / anotações (linha do tempo do contato e do negócio)
-- ---------------------------------------------------------------------
create table if not exists public.interacoes (
  id uuid primary key default gen_random_uuid(),
  contato_id uuid references public.contatos(id) on delete cascade,
  negocio_id uuid references public.negocios(id) on delete cascade,
  autor_id uuid references public.profiles(id) on delete set null,
  tipo text not null default 'nota',
  texto text not null,
  created_at timestamptz not null default now()
);
create index if not exists interacoes_contato_idx on public.interacoes(contato_id);

-- ---------------------------------------------------------------------
-- Propostas
-- ---------------------------------------------------------------------
create table if not exists public.propostas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid references public.negocios(id) on delete cascade,
  imovel_id uuid references public.imoveis(id) on delete set null,
  contato_id uuid references public.contatos(id) on delete set null,
  valor numeric(14,2) not null,
  forma_pagamento text,
  condicoes text,
  validade date,
  status text not null default 'enviada' check (status in ('rascunho','enviada','contraproposta','aceita','recusada')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Contratos (venda e locação) e comissões
-- ---------------------------------------------------------------------
create table if not exists public.contratos (
  id uuid primary key default gen_random_uuid(),
  numero text,
  tipo text not null default 'venda' check (tipo in ('venda','locacao','administracao')),
  negocio_id uuid references public.negocios(id) on delete set null,
  imovel_id uuid references public.imoveis(id) on delete set null,
  cliente_id uuid references public.contatos(id) on delete set null,
  proprietario_id uuid references public.contatos(id) on delete set null,
  corretor_id uuid references public.profiles(id) on delete set null,
  valor numeric(14,2) not null default 0,
  comissao_percentual numeric(5,2) default 6,
  valor_comissao numeric(14,2),
  comissao_paga boolean not null default false,
  data_assinatura date,
  inicio_vigencia date,
  fim_vigencia date,
  dia_vencimento int,
  indice_reajuste text,
  status text not null default 'rascunho' check (status in ('rascunho','assinado','vigente','encerrado','cancelado')),
  observacoes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Configurações e log de importação do Kenlo
-- ---------------------------------------------------------------------
create table if not exists public.configuracoes (
  chave text primary key,
  valor text,
  updated_at timestamptz not null default now()
);

create table if not exists public.importacoes (
  id uuid primary key default gen_random_uuid(),
  origem text not null default 'kenlo',
  formato text,
  total int default 0,
  criados int default 0,
  atualizados int default 0,
  erros int default 0,
  mensagem text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Armazenamento das fotos de imóveis (Supabase Storage, bucket público)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('imoveis', 'imoveis', true)
on conflict (id) do nothing;

drop policy if exists "imoveis_fotos_ler" on storage.objects;
create policy "imoveis_fotos_ler" on storage.objects for select using (bucket_id = 'imoveis');
drop policy if exists "imoveis_fotos_enviar" on storage.objects;
create policy "imoveis_fotos_enviar" on storage.objects for insert to authenticated with check (bucket_id = 'imoveis');
drop policy if exists "imoveis_fotos_apagar" on storage.objects;
create policy "imoveis_fotos_apagar" on storage.objects for delete to authenticated using (bucket_id = 'imoveis');

-- ---------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['contatos','imoveis','negocios'] loop
    execute format('drop trigger if exists %I_updated_at on public.%I', t, t);
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Segurança (RLS): só usuários logados e ativos acessam o CRM.
-- Equipe, etapas do funil e configurações só são alteradas por admin/gerente.
-- ---------------------------------------------------------------------
create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and ativo);
$$;

do $$
declare t text;
begin
  foreach t in array array['contatos','imoveis','negocios','atividades','interacoes','propostas','contratos','importacoes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "membros_crm" on public.%I', t);
    execute format('create policy "membros_crm" on public.%I for all to authenticated using (public.is_member()) with check (public.is_member())', t);
  end loop;
end $$;

alter table public.profiles enable row level security;
drop policy if exists "profiles_ler" on public.profiles;
create policy "profiles_ler" on public.profiles for select to authenticated using (public.is_member() or id = auth.uid());
drop policy if exists "profiles_editar" on public.profiles;
create policy "profiles_editar" on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin());

-- Corretor pode editar o próprio perfil, mas não o próprio cargo nem o status.
create or replace function public.proteger_cargo()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin()
     and (new.cargo is distinct from old.cargo or new.ativo is distinct from old.ativo) then
    raise exception 'Apenas administradores podem alterar cargo ou status.';
  end if;
  return new;
end $$;
drop trigger if exists profiles_proteger_cargo on public.profiles;
create trigger profiles_proteger_cargo before update on public.profiles
  for each row execute function public.proteger_cargo();

alter table public.etapas_funil enable row level security;
drop policy if exists "etapas_ler" on public.etapas_funil;
create policy "etapas_ler" on public.etapas_funil for select to authenticated using (public.is_member());
drop policy if exists "etapas_admin" on public.etapas_funil;
create policy "etapas_admin" on public.etapas_funil for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.configuracoes enable row level security;
drop policy if exists "config_ler" on public.configuracoes;
create policy "config_ler" on public.configuracoes for select to authenticated using (public.is_member());
drop policy if exists "config_admin" on public.configuracoes;
create policy "config_admin" on public.configuracoes for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Permissões das funções (recomendações do verificador de segurança)
-- Funções de gatilho não podem ser chamadas pela API; as de checagem de
-- acesso só por usuários logados (as regras RLS dependem delas).
-- ---------------------------------------------------------------------
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.proteger_cargo() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_member() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_member() to authenticated;

-- ---------------------------------------------------------------------
-- Permissões das tabelas
-- Projetos novos do Supabase não liberam mais as tabelas do schema public
-- para a API automaticamente. Usuários logados recebem acesso às tabelas
-- (as regras RLS acima continuam decidindo o que cada um vê e altera);
-- a Secret key (service_role) é usada pelo cron do Kenlo e pela API de leads.
-- Visitantes sem login (anon) não recebem nada.
-- ---------------------------------------------------------------------
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Importação do backup do Kenlo Imob (npm run importar:kenlo)
-- Cada registro importado guarda o id que tinha no Kenlo (kenlo_id), assim
-- a importação pode ser repetida sem duplicar nada. O corretor do Kenlo fica
-- em kenlo_corretor_id e é ligado ao usuário do CRM pelo e-mail ou pelo nome
-- (função vincular_corretores_kenlo, roda sozinha quando um usuário é criado).
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['contatos','imoveis','negocios','atividades','interacoes','propostas','contratos'] loop
    execute format('alter table public.%I add column if not exists kenlo_id text', t);
    execute format('alter table public.%I add column if not exists kenlo_corretor_id text', t);
    execute format('create unique index if not exists %I on public.%I(kenlo_id)', t || '_kenlo_id_key', t);
    execute format('create index if not exists %I on public.%I(kenlo_corretor_id) where kenlo_corretor_id is not null', t || '_kenlo_corretor_idx', t);
  end loop;
end $$;

-- Anotações internas do imóvel (proprietário, chaves, permuta…): nunca vão para o site.
alter table public.imoveis add column if not exists observacoes_internas text;

-- O site do Kenlo mostra o código com um sufixo ("SO0541-HAC0"); no cadastro ele é "SO0541".
update public.imoveis i
   set codigo = regexp_replace(i.codigo, '^([A-Z]{2,3}[0-9]{3,6})-[A-Z0-9]{2,6}$', '\1')
 where i.codigo ~ '^[A-Z]{2,3}[0-9]{3,6}-[A-Z0-9]{2,6}$'
   and not exists (select 1 from public.imoveis o
                    where o.codigo = regexp_replace(i.codigo, '^([A-Z]{2,3}[0-9]{3,6})-[A-Z0-9]{2,6}$', '\1'));

-- Corretores do Kenlo (sem CPF/RG: só o que o CRM precisa para ligar os registros).
create table if not exists public.kenlo_usuarios (
  id text primary key,
  nome text not null,
  email text,
  creci text,
  cargo text,
  ativo boolean not null default true,
  profile_id uuid references public.profiles(id) on delete set null
);
alter table public.kenlo_usuarios enable row level security;
drop policy if exists "kenlo_usuarios_ler" on public.kenlo_usuarios;
create policy "kenlo_usuarios_ler" on public.kenlo_usuarios for select to authenticated using (public.is_member());
drop policy if exists "kenlo_usuarios_admin" on public.kenlo_usuarios;
create policy "kenlo_usuarios_admin" on public.kenlo_usuarios for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.kenlo_usuarios to authenticated;
grant all on public.kenlo_usuarios to service_role;

create or replace function public.vincular_corretores_kenlo()
returns integer language plpgsql security definer set search_path = public as $$
declare
  n integer := 0;
  t text;
  sem_acento constant text := 'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ';
  com_acento constant text := 'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC';
begin
  -- 1) liga cada corretor do Kenlo a um usuário do CRM (e-mail igual ou nome igual, sem acentos)
  update public.kenlo_usuarios k
     set profile_id = p.id
    from public.profiles p
   where k.profile_id is null
     and ((k.email is not null and lower(trim(k.email)) = lower(trim(p.email)))
          or lower(translate(trim(k.nome), sem_acento, com_acento)) = lower(translate(trim(p.nome), sem_acento, com_acento)));

  -- 2) preenche o corretor dos registros importados que ainda estão sem dono
  foreach t in array array['contatos','imoveis','negocios','atividades','contratos'] loop
    execute format(
      'update public.%I r set corretor_id = k.profile_id from public.kenlo_usuarios k
        where r.corretor_id is null and r.kenlo_corretor_id = k.id and k.profile_id is not null', t);
  end loop;
  update public.interacoes r set autor_id = k.profile_id from public.kenlo_usuarios k
   where r.autor_id is null and r.kenlo_corretor_id = k.id and k.profile_id is not null;
  update public.propostas r set created_by = k.profile_id from public.kenlo_usuarios k
   where r.created_by is null and r.kenlo_corretor_id = k.id and k.profile_id is not null;

  select count(*) into n from public.kenlo_usuarios where profile_id is not null;
  return n;
end $$;
revoke execute on function public.vincular_corretores_kenlo() from public, anon, authenticated;
grant execute on function public.vincular_corretores_kenlo() to service_role;

-- Quando um corretor ganha acesso ao CRM, os clientes e imóveis dele no Kenlo passam a ser dele.
create or replace function public.vincular_kenlo_novo_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    perform public.vincular_corretores_kenlo();
  exception when others then
    null; -- nunca impede o cadastro do usuário
  end;
  return new;
end $$;
revoke execute on function public.vincular_kenlo_novo_usuario() from public, anon, authenticated;
drop trigger if exists profiles_vincular_kenlo on public.profiles;
create trigger profiles_vincular_kenlo after insert or update of nome, email on public.profiles
  for each row execute function public.vincular_kenlo_novo_usuario();

-- ---------------------------------------------------------------------
-- Integrações: site, WhatsApp (n8n) e Portal da Equipe -> POST /api/leads
-- ---------------------------------------------------------------------
-- Chave do telefone: DDD + 8 últimos dígitos (ignora +55, máscara e o 9º dígito).
create or replace function public.chave_telefone(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select case when length(d) >= 10 then left(d, 2) || right(d, 8) end
  from (select case when length(x) >= 12 and left(x, 2) = '55' then substr(x, 3) else ltrim(x, '0') end as d
        from (select regexp_replace(coalesce(t, ''), '\D', '', 'g') as x) a) b
$$;
create index if not exists contatos_chave_tel_idx on public.contatos (public.chave_telefone(telefone));
create index if not exists contatos_chave_whats_idx on public.contatos (public.chave_telefone(whatsapp));
create index if not exists contatos_email_idx on public.contatos (lower(email));

create or replace function public.contato_por_telefone(t text) returns uuid
language sql stable set search_path = '' as $$
  select id from public.contatos
  where public.chave_telefone(t) is not null
    and (public.chave_telefone(telefone) = public.chave_telefone(t) or public.chave_telefone(whatsapp) = public.chave_telefone(t))
  order by created_at limit 1
$$;
revoke execute on function public.contato_por_telefone(text) from public, anon, authenticated;
grant execute on function public.contato_por_telefone(text) to service_role;
grant execute on function public.chave_telefone(text) to service_role;

create table if not exists public.integracoes_recebidas (
  origem text not null,
  id_externo text not null,
  contato_id uuid references public.contatos(id) on delete set null,
  negocio_id uuid references public.negocios(id) on delete set null,
  atividade_id uuid references public.atividades(id) on delete set null,
  status text,
  recebido_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (origem, id_externo)
);
alter table public.integracoes_recebidas enable row level security;
drop policy if exists "integracoes_ler" on public.integracoes_recebidas;
create policy "integracoes_ler" on public.integracoes_recebidas for select to authenticated using (public.is_member());
grant all on table public.integracoes_recebidas to service_role;
