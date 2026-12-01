-- Mensajes opcionales junto a cada voto de los premios.
-- Ejecutar una vez en Supabase → SQL Editor, antes de publicar el código.
-- Se puede aplicar con la votación abierta: no modifica votos ni links.
--
-- Anonimato: un mensaje guarda el premio y el destinatario, nunca el autor ni la
-- fecha. El id aleatorio hace que ordenar por id no siga el orden de llegada.

create table if not exists public.award_messages (
  id        uuid primary key default gen_random_uuid(),
  award_id  integer not null references public.awards (id) on delete restrict,
  member_id uuid    not null references public.award_members (id) on delete restrict,
  body      text    not null check (char_length(body) between 1 and 120),
  hidden    boolean not null default false
);

alter table public.award_messages enable row level security;
revoke all on public.award_messages from anon, authenticated;
grant select, insert, update, delete on public.award_messages to service_role;

-- Vota y deja los mensajes en la misma operación. award_cast_ballot queda igual
-- para quien esté votando durante el despliegue.
-- p_messages: { "<award_id>": "texto" }, siempre para la persona elegida en ese premio.
create or replace function public.award_cast_ballot_with_messages(
  p_code text, p_ballot jsonb, p_messages jsonb
)
returns void
language plpgsql
set search_path = public
as $$
begin
  if p_messages is null or jsonb_typeof(p_messages) <> 'object' then
    raise exception 'bad_message';
  end if;

  perform award_cast_ballot(p_code, p_ballot);

  if exists (
    select 1 from jsonb_each(p_messages) m
    where not p_ballot ? m.key
       or jsonb_typeof(m.value) <> 'string'
       or char_length(btrim(regexp_replace(m.value #>> '{}', '\s+', ' ', 'g'))) > 120
  ) then raise exception 'bad_message'; end if;

  insert into award_messages (award_id, member_id, body)
  select m.key::integer, (p_ballot ->> m.key)::uuid, m.body
  from (
    select key, btrim(regexp_replace(value, '\s+', ' ', 'g')) as body
    from jsonb_each_text(p_messages)
  ) m
  where m.body <> ''
  order by random();
end $$;

-- Mensajes que recibieron los ganadores en su premio, solo con la votación cerrada.
create or replace function public.award_winner_messages()
returns table (id uuid, award_id integer, member_name text, body text, hidden boolean)
language plpgsql
set search_path = public
as $$
begin
  -- award_results() falla con 'not_closed' si la votación no cerró.
  return query
    select g.id, g.award_id, m.name, g.body, g.hidden
    from award_messages g
    join award_members m on m.id = g.member_id
    join award_results() r
      on r.award_id = g.award_id and r.member_name = m.name and r.place = 1
    order by g.award_id, g.id;
end $$;

create or replace function public.award_reset()
returns void
language plpgsql
set search_path = public
as $$
begin
  perform 1 from award_config where id = 1 for update;
  delete from award_messages where char_length(body) > 0;
  delete from award_tallies where votes > 0;
  update award_members set voted = false where voted;
  update award_config set status = 'setup' where id = 1;
end $$;

revoke all on function public.award_cast_ballot_with_messages(text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.award_winner_messages() from public, anon, authenticated;
grant execute on function public.award_cast_ballot_with_messages(text, jsonb, jsonb) to service_role;
grant execute on function public.award_winner_messages() to service_role;

-- Para que la API reconozca la tabla y las funciones nuevas enseguida.
notify pgrst, 'reload schema';
