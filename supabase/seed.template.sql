-- Contas a Dois: cria o casal, as duas contas de login e os dados iniciais.
--
-- ATENÇÃO: este é um MODELO. Troque __SENHA_LUIZ__ e __SENHA_MANUELA__ pelas
-- senhas reais só na hora de rodar. Nunca salve as senhas reais neste arquivo
-- nem envie para o Git.
--
-- Login no app: o app converte o nome escolhido em e-mail interno
--   luiz@casal.app e manuela@casal.app (ver js/config.js).

do $$
declare
  cid  uuid := gen_random_uuid();
  uid_l uuid := gen_random_uuid();
  uid_m uuid := gen_random_uuid();
begin
  if exists (select 1 from auth.users where email in ('luiz@casal.app', 'manuela@casal.app')) then
    raise exception 'As contas já existem. Nada foi alterado.';
  end if;

  insert into public.casais (id, nome) values (cid, 'Luiz e Manuela');

  -- tokens vazios (e não nulos) evitam erro de login no GoTrue
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) values
  ('00000000-0000-0000-0000-000000000000', uid_l, 'authenticated', 'authenticated',
   'luiz@casal.app', crypt('__SENHA_LUIZ__', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"nome":"Luiz Miguel"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', uid_m, 'authenticated', 'authenticated',
   'manuela@casal.app', crypt('__SENHA_MANUELA__', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"nome":"Manuela de Britto"}', now(), now(), '', '', '', '');

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values
  (gen_random_uuid(), uid_l, uid_l::text,
   jsonb_build_object('sub', uid_l::text, 'email', 'luiz@casal.app', 'email_verified', true),
   'email', now(), now(), now()),
  (gen_random_uuid(), uid_m, uid_m::text,
   jsonb_build_object('sub', uid_m::text, 'email', 'manuela@casal.app', 'email_verified', true),
   'email', now(), now(), now());

  insert into public.membros (user_id, casal_id, nome, cor) values
    (uid_l, cid, 'Luiz Miguel', '#6B3FD0'),
    (uid_m, cid, 'Manuela de Britto', '#E0782A');

  insert into public.contas (casal_id, nome, tipo) values
    (cid, 'Conta conjunta', 'conta'),
    (cid, 'Cartão de crédito', 'cartao'),
    (cid, 'Dinheiro', 'dinheiro');

  insert into public.categorias (casal_id, nome, tipo, cor) values
    (cid, 'Mercado',        'despesa', '#2B7A4B'),
    (cid, 'Moradia',        'despesa', '#4B2E91'),
    (cid, 'Contas fixas',   'despesa', '#9A6AD6'),
    (cid, 'Transporte',     'despesa', '#C98A12'),
    (cid, 'Restaurantes',   'despesa', '#E0782A'),
    (cid, 'Lazer',          'despesa', '#C23B7B'),
    (cid, 'Saúde',          'despesa', '#2A8C8C'),
    (cid, 'Casa',           'despesa', '#8A6D4B'),
    (cid, 'Viagem',         'despesa', '#3F8FD2'),
    (cid, 'Outros',         'despesa', '#857A99'),
    (cid, 'Salário',        'receita', '#2B7A4B'),
    (cid, 'Extra',          'receita', '#C98A12');
end $$;
