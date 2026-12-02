-- Permite que el admin elija qué mensaje se lee en cada premio.
-- Ejecutar una vez en Supabase → SQL Editor, antes de publicar el código.
-- Solo agrega una columna y funciones: no modifica votos, links ni mensajes.

alter table public.award_messages
  add column if not exists chosen boolean not null default false;

-- Como mucho un mensaje elegido por premio.
create unique index if not exists award_messages_one_chosen
  on public.award_messages (award_id) where chosen;

-- Cambia el tipo de resultado, así que hay que recrearla.
drop function if exists public.award_winner_messages();
create function public.award_winner_messages()
returns table (id uuid, award_id integer, member_name text, body text, hidden boolean, chosen boolean)
language plpgsql
set search_path = public
as $$
begin
  -- award_results() falla con 'not_closed' si la votación no cerró.
  return query
    select g.id, g.award_id, m.name, g.body, g.hidden, g.chosen
    from award_messages g
    join award_members m on m.id = g.member_id
    join award_results() r
      on r.award_id = g.award_id and r.member_name = m.name and r.place = 1
    order by g.award_id, g.id;
end $$;

-- Elige el mensaje que se lee en su premio (y lo vuelve a mostrar si estaba oculto).
create or replace function public.award_choose_message(p_id uuid)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_award integer;
begin
  select award_id into v_award from award_messages where id = p_id for update;
  if v_award is null then raise exception 'bad_message'; end if;
  update award_messages set chosen = false where award_id = v_award and chosen and id <> p_id;
  update award_messages set chosen = true, hidden = false where id = p_id;
end $$;

revoke all on function public.award_winner_messages() from public, anon, authenticated;
revoke all on function public.award_choose_message(uuid) from public, anon, authenticated;
grant execute on function public.award_winner_messages() to service_role;
grant execute on function public.award_choose_message(uuid) to service_role;

notify pgrst, 'reload schema';
