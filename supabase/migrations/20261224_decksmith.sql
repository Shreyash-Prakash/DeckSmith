-- Apply once to a new DeckSmith Supabase project via SQL Editor.
begin;

create function public.decksmith_valid_cards(cards text[]) returns boolean
language sql immutable strict set search_path = '' as $$
  select cardinality(cards) = 8 and array_ndims(cards) = 1
    and (select count(distinct c) = 8 and bool_and(c ~ '^[a-z0-9-]{1,80}$') from unnest(cards) c);
$$;

create table public.decksmith_decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  card_ids text[] not null check (public.decksmith_valid_cards(card_ids)),
  advanced jsonb not null default '{}' check (jsonb_typeof(advanced) = 'object' and octet_length(advanced::text) <= 2048),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  unique(owner_id,name,card_ids,advanced)
);
create index decksmith_decks_owner on public.decksmith_decks(owner_id, created_at desc);
create index decksmith_decks_public on public.decksmith_decks(created_at desc) where published;

create table public.decksmith_reactions (
  deck_id uuid not null references public.decksmith_decks(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  favourite boolean not null default false,
  rating smallint check (rating between 1 and 5),
  primary key(deck_id,user_id)
);
create index decksmith_reactions_user on public.decksmith_reactions(user_id) where favourite;

alter table public.decksmith_decks enable row level security;
alter table public.decksmith_reactions enable row level security;
revoke all on public.decksmith_decks, public.decksmith_reactions from anon, authenticated;
grant select on public.decksmith_decks to anon, authenticated;
grant insert(name,card_ids,advanced), update(published), delete on public.decksmith_decks to authenticated;
grant select, delete on public.decksmith_reactions to authenticated;
grant insert(deck_id,favourite,rating), update(favourite,rating) on public.decksmith_reactions to authenticated;
create policy decks_read on public.decksmith_decks for select to anon, authenticated using (published or owner_id = (select auth.uid()));
create policy decks_insert on public.decksmith_decks for insert to authenticated with check (owner_id = (select auth.uid()) and not published);
create policy decks_update on public.decksmith_decks for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy decks_delete on public.decksmith_decks for delete to authenticated using (owner_id = (select auth.uid()));
create policy reactions_read on public.decksmith_reactions for select to authenticated using (user_id = (select auth.uid()));
create policy reactions_insert on public.decksmith_reactions for insert to authenticated with check (user_id = (select auth.uid()) and exists(select 1 from public.decksmith_decks d where d.id = deck_id and d.published));
create policy reactions_update on public.decksmith_reactions for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and exists(select 1 from public.decksmith_decks d where d.id = deck_id and d.published));
create policy reactions_delete on public.decksmith_reactions for delete to authenticated using (user_id = (select auth.uid()));

-- Aggregate only public ratings; private favourites and individual ratings are never returned.
create function public.decksmith_community(only_favourites boolean default false)
returns table(id uuid,name text,card_ids text[],advanced jsonb,created_at timestamptz,rating_avg numeric,rating_count bigint,favourite boolean,my_rating smallint)
language sql stable security definer set search_path = '' as $$
  select d.id,d.name,d.card_ids,d.advanced,d.created_at,
    round(avg(r.rating),1),count(r.rating),coalesce(mine.favourite,false),mine.rating
  from public.decksmith_decks d
  left join public.decksmith_reactions r on r.deck_id=d.id
  left join public.decksmith_reactions mine on mine.deck_id=d.id and mine.user_id=(select auth.uid())
  where d.published and (not only_favourites or mine.favourite)
  group by d.id,mine.favourite,mine.rating
  order by d.created_at desc,d.id
  limit 100;
$$;
revoke all on function public.decksmith_community(boolean) from public;
grant execute on function public.decksmith_community(boolean) to anon, authenticated;
commit;
