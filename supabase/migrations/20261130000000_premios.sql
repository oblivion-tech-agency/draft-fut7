-- Premios de fin de año para Draft7.
-- Ejecutar una vez en Supabase → SQL Editor.
--
-- Anonimato: quién ya votó vive en award_members.voted; los votos existen solo
-- como contadores en award_tallies. Nunca se guarda un voto individual, ni
-- fecha, IP o código asociado a una elección.

create table if not exists public.award_config (
  id     smallint primary key default 1 check (id = 1),
  status text not null default 'setup' check (status in ('setup', 'open', 'closed'))
);
insert into public.award_config (id) values (1) on conflict do nothing;

create table if not exists public.awards (
  id          integer generated always as identity primary key,
  position    integer not null,
  emoji       text not null default '🏆',
  title       text not null,
  description text not null default ''
);

create table if not exists public.award_members (
  id       uuid primary key default gen_random_uuid(),
  name     text not null,
  name_key text not null unique,        -- mismo criterio que player_avatars
  code     text not null unique,        -- código del link personal
  voted    boolean not null default false
);

create table if not exists public.award_tallies (
  award_id  integer not null references public.awards (id) on delete restrict,
  member_id uuid    not null references public.award_members (id) on delete restrict,
  votes     integer not null check (votes > 0),
  primary key (award_id, member_id)
);

-- Sin políticas: desde el navegador no se puede leer ni escribir nada.
alter table public.award_config  enable row level security;
alter table public.awards        enable row level security;
alter table public.award_members enable row level security;
alter table public.award_tallies enable row level security;

grant select, insert, update, delete on
  public.award_config, public.awards, public.award_members, public.award_tallies
  to service_role;

-- Registra una boleta completa de forma atómica. p_ballot: { "<award_id>": "<member_id>" }
create or replace function public.award_cast_ballot(p_code text, p_ballot jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_status text;
  v_voter  uuid;
  v_voted  boolean;
begin
  select status into v_status from award_config where id = 1 for share;
  if v_status is distinct from 'open' then raise exception 'not_open'; end if;

  -- El lock serializa dos envíos simultáneos con el mismo link.
  select id, voted into v_voter, v_voted from award_members where code = p_code for update;
  if v_voter is null then raise exception 'bad_code'; end if;
  if v_voted then raise exception 'already_voted'; end if;

  if p_ballot is null or jsonb_typeof(p_ballot) <> 'object'
     or (select count(*) from jsonb_object_keys(p_ballot)) <> (select count(*) from awards)
     or exists (select 1 from awards a where not p_ballot ? a.id::text)
     or exists (
       select 1 from jsonb_each_text(p_ballot) b
       where not exists (select 1 from award_members m where m.id::text = b.value)
     )
  then raise exception 'bad_ballot'; end if;

  if exists (select 1 from jsonb_each_text(p_ballot) b where b.value = v_voter::text) then
    raise exception 'self_vote';
  end if;

  update award_members set voted = true where id = v_voter;

  -- Orden fijo para que dos boletas simultáneas no se bloqueen entre sí.
  insert into award_tallies as t (award_id, member_id, votes)
  select b.key::integer, b.value::uuid, 1
  from jsonb_each_text(p_ballot) b
  order by 1, 2
  on conflict (award_id, member_id) do update set votes = t.votes + 1;
end $$;

-- setup → open → closed. Solo se vuelve a setup si todavía no votó nadie, y no
-- se reabre una votación cerrada (los resultados ya se pueden ver).
create or replace function public.award_set_status(p_status text)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_status text;
  v_votes  integer;
begin
  select status into v_status from award_config where id = 1 for update;
  select count(*) into v_votes from award_members where voted;

  if v_status = 'setup' and p_status = 'open' then
    if not exists (select 1 from awards) or (select count(*) from award_members) < 3 then
      raise exception 'not_ready';
    end if;
  elsif v_status = 'open' and p_status = 'setup' then
    if v_votes > 0 then raise exception 'has_votes'; end if;
  elsif v_status = 'open' and p_status = 'closed' then
    -- Con menos de 3 votos los resultados delatarían a los votantes.
    if v_votes < 3 then raise exception 'few_votes'; end if;
  else
    raise exception 'bad_transition';
  end if;

  update award_config set status = p_status where id = 1;
end $$;

-- Borra todos los votos y vuelve a preparación (links y premios se mantienen).
create or replace function public.award_reset()
returns void
language plpgsql
set search_path = public
as $$
begin
  perform 1 from award_config where id = 1 for update;
  delete from award_tallies where votes > 0;
  update award_members set voted = false where voted;
  update award_config set status = 'setup' where id = 1;
end $$;

-- Podio por premio, solo con la votación cerrada. Los empates comparten puesto (1, 1, 3).
create or replace function public.award_results()
returns table (award_id integer, member_name text, votes integer, place integer)
language plpgsql
set search_path = public
as $$
begin
  if (select c.status from award_config c where c.id = 1) is distinct from 'closed' then
    raise exception 'not_closed';
  end if;
  return query
    select r.award_id, r.name, r.votes, r.place
    from (
      select t.award_id, m.name, t.votes,
             (rank() over (partition by t.award_id order by t.votes desc))::integer as place
      from award_tallies t
      join award_members m on m.id = t.member_id
    ) r
    where r.place <= 3
    order by r.award_id, r.place, r.name;
end $$;

revoke all on function public.award_cast_ballot(text, jsonb) from public, anon, authenticated;
revoke all on function public.award_set_status(text)         from public, anon, authenticated;
revoke all on function public.award_reset()                  from public, anon, authenticated;
revoke all on function public.award_results()                from public, anon, authenticated;
grant execute on function public.award_cast_ballot(text, jsonb) to service_role;
grant execute on function public.award_set_status(text)         to service_role;
grant execute on function public.award_reset()                  to service_role;
grant execute on function public.award_results()                to service_role;
