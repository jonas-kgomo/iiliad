-- ============================================================================
-- Travello — initial schema
-- Tables: profiles, trips, trip_participants, traveller_preferences, traveller_budgets (private),
--         availability, conversations, messages, travel_options, selected_items, saved_destinations
-- Row-level security:
--   * private trips          -> owner only
--   * shared trips           -> members can READ the trip, options, selection, participants,
--                               non-financial preferences and availability; they can WRITE only their
--                               own participant / availability / preference rows
--   * financial preferences  -> traveller_budgets is OWNER-ONLY (no policy ever exposes another
--                               participant's budget). Group planning uses the aggregate-only function
--                               public.trip_budget_feasibility().
-- Apply with the Supabase CLI (`supabase db push`) or paste into the SQL editor.
-- ============================================================================

create extension if not exists pgcrypto;

-- ── helpers ────────────────────────────────────────────────────────────────
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ── profiles (users) ───────────────────────────────────────────────────────
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Traveller',
  email        text,
  home_city    text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- auto-create a profile for every new auth user (including anonymous sign-ins)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'name', 'Traveller'))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── trips ──────────────────────────────────────────────────────────────────
create table public.trips (
  id              text primary key,                       -- client-generated: trip_xxxxxxxx
  owner_id        uuid not null references public.profiles (id) on delete cascade,
  title           text not null default 'New trip',
  status          text not null default 'draft'  check (status in ('draft','planning','ready_to_book','checkout','booked')),
  stage           text not null default 'discovery' check (stage in ('discovery','flights','hotels','cars','review')),
  destination     text,
  departure_city  text,
  start_date      date,
  end_date        date,
  travellers      int  not null default 1 check (travellers between 1 and 20),
  conversation_id text,                                   -- one conversation per trip (Wonderful session id in live mode)
  checkout_id     text,
  booking_reference text,
  is_shared       boolean not null default false,
  share_code      text unique,
  snapshot        jsonb not null default '{}'::jsonb,     -- full client-side trip state (itinerary etc.)
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index trips_owner_idx on public.trips (owner_id, updated_at desc);
create trigger trips_updated before update on public.trips
  for each row execute function public.set_updated_at();

-- ── trip_participants ──────────────────────────────────────────────────────
create table public.trip_participants (
  trip_id      text not null references public.trips (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  display_name text not null,
  role         text not null default 'member' check (role in ('owner','member')),
  submitted    boolean not null default false,
  joined_at    timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index trip_participants_user_idx on public.trip_participants (user_id);

-- membership helpers (SECURITY DEFINER so policies don't recurse)
create or replace function public.is_trip_owner(p_trip_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trips t where t.id = p_trip_id and t.owner_id = auth.uid());
$$;

create or replace function public.is_trip_member(p_trip_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_trip_owner(p_trip_id)
      or exists (select 1 from public.trip_participants p where p.trip_id = p_trip_id and p.user_id = auth.uid());
$$;

-- ── traveller_preferences (NON-financial; readable by co-travellers on shared trips) ──
create table public.traveller_preferences (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references public.profiles (id) on delete cascade,
  trip_id               text references public.trips (id) on delete cascade,   -- null = the user's default preferences
  departure_city        text,
  destination           text,
  start_date            date,
  end_date              date,
  flexible_dates        boolean not null default false,
  travellers            int not null default 1,
  departure_time        text not null default 'any' check (departure_time in ('any','morning','afternoon','evening')),
  direct_only           boolean not null default false,
  hotel_stars           int not null default 0 check (hotel_stars between 0 and 5),
  breakfast_included    boolean not null default false,
  car_transmission      text not null default 'any' check (car_transmission in ('any','automatic','manual')),
  wants_car             boolean not null default false,
  interests             text[] not null default '{}',
  mandatory             jsonb  not null default '{}'::jsonb,   -- per-field "Must have" flags
  destination_votes     text[] not null default '{}',          -- group planning
  excluded_destinations text[] not null default '{}',          -- group planning hard constraint
  updated_at            timestamptz not null default now()
);
create unique index traveller_preferences_unique on public.traveller_preferences (user_id, coalesce(trip_id, ''));
create trigger traveller_preferences_updated before update on public.traveller_preferences
  for each row execute function public.set_updated_at();

-- ── traveller_budgets (PRIVATE financial preferences — owner-only) ─────────
create table public.traveller_budgets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  trip_id    text references public.trips (id) on delete cascade,        -- null = default budget
  budget_zar numeric(12,2) not null check (budget_zar >= 0),
  updated_at timestamptz not null default now()
);
create unique index traveller_budgets_unique on public.traveller_budgets (user_id, coalesce(trip_id, ''));
create trigger traveller_budgets_updated before update on public.traveller_budgets
  for each row execute function public.set_updated_at();

-- ── availability ───────────────────────────────────────────────────────────
create table public.availability (
  trip_id        text not null references public.trips (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  available_date date not null,
  primary key (trip_id, user_id, available_date)
);
create index availability_trip_date_idx on public.availability (trip_id, available_date);

-- ── conversations & messages ───────────────────────────────────────────────
create table public.conversations (
  id                  text primary key,                    -- == trips.conversation_id
  trip_id             text not null references public.trips (id) on delete cascade,
  user_id             uuid not null references public.profiles (id) on delete cascade,
  wonderful_session_id text,
  stream_cursor       text,
  status              text not null default 'active' check (status in ('active','ended')),
  created_at          timestamptz not null default now()
);
create index conversations_trip_idx on public.conversations (trip_id);

create table public.messages (
  id              text primary key,
  conversation_id text not null references public.conversations (id) on delete cascade,
  trip_id         text not null references public.trips (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  role            text not null check (role in ('user','assistant','system')),
  content         text not null,
  kind            text not null default 'text',
  links           jsonb,
  created_at      timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

-- ── travel_options & selected_items ────────────────────────────────────────
create table public.travel_options (
  id               text primary key,                       -- option id as returned by the travel API
  trip_id          text not null references public.trips (id) on delete cascade,
  kind             text not null check (kind in ('flight','hotel','car')),
  search_id        text,
  total_price_zar  numeric(12,2) not null,
  payload          jsonb not null,
  created_at       timestamptz not null default now()
);
create index travel_options_trip_idx on public.travel_options (trip_id, kind);

create table public.selected_items (
  trip_id     text not null references public.trips (id) on delete cascade,
  option_id   text not null,
  selected_at timestamptz not null default now(),
  primary key (trip_id, option_id)
);

-- ── saved_destinations ─────────────────────────────────────────────────────
create table public.saved_destinations (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  slug       text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, slug)
);

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
alter table public.profiles              enable row level security;
alter table public.trips                 enable row level security;
alter table public.trip_participants     enable row level security;
alter table public.traveller_preferences enable row level security;
alter table public.traveller_budgets     enable row level security;
alter table public.availability          enable row level security;
alter table public.conversations         enable row level security;
alter table public.messages              enable row level security;
alter table public.travel_options        enable row level security;
alter table public.selected_items        enable row level security;
alter table public.saved_destinations    enable row level security;

-- profiles: your own row only
create policy profiles_select_own on public.profiles for select using (id = auth.uid());
create policy profiles_insert_own on public.profiles for insert with check (id = auth.uid());
create policy profiles_update_own on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- trips: owner full access; participants of shared trips read-only
create policy trips_select on public.trips for select using (owner_id = auth.uid() or public.is_trip_member(id));
create policy trips_insert on public.trips for insert with check (owner_id = auth.uid());
create policy trips_update on public.trips for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy trips_delete on public.trips for delete using (owner_id = auth.uid());

-- trip_participants: members see each other (names only — no money lives here); you write only your own row.
-- New participants join through public.join_trip() (below), never by guessing a trip id.
create policy participants_select on public.trip_participants for select using (public.is_trip_member(trip_id));
create policy participants_insert_owner on public.trip_participants for insert
  with check (user_id = auth.uid() and public.is_trip_owner(trip_id));
create policy participants_update_own on public.trip_participants for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy participants_delete on public.trip_participants for delete
  using (user_id = auth.uid() or public.is_trip_owner(trip_id));

-- traveller_preferences: read your own + co-travellers' NON-financial prefs on shared trips; write only your own
create policy prefs_select on public.traveller_preferences for select
  using (user_id = auth.uid() or (trip_id is not null and public.is_trip_member(trip_id)));
create policy prefs_insert on public.traveller_preferences for insert
  with check (user_id = auth.uid() and (trip_id is null or public.is_trip_member(trip_id)));
create policy prefs_update on public.traveller_preferences for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy prefs_delete on public.traveller_preferences for delete using (user_id = auth.uid());

-- traveller_budgets: STRICTLY owner-only. There is deliberately no policy that exposes anyone else's row.
create policy budgets_select_own on public.traveller_budgets for select using (user_id = auth.uid());
create policy budgets_insert_own on public.traveller_budgets for insert
  with check (user_id = auth.uid() and (trip_id is null or public.is_trip_member(trip_id)));
create policy budgets_update_own on public.traveller_budgets for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy budgets_delete_own on public.traveller_budgets for delete using (user_id = auth.uid());

-- availability: members read the group's availability (needed for the heatmap); write only your own dates
create policy availability_select on public.availability for select using (public.is_trip_member(trip_id));
create policy availability_insert_own on public.availability for insert
  with check (user_id = auth.uid() and public.is_trip_member(trip_id));
create policy availability_delete_own on public.availability for delete using (user_id = auth.uid());

-- conversations & messages: private to the user who had the conversation
create policy conversations_own on public.conversations for all
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_trip_member(trip_id));
create policy messages_own on public.messages for all
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_trip_member(trip_id));

-- travel_options & selected_items: members read; only the trip owner writes
create policy travel_options_select on public.travel_options for select using (public.is_trip_member(trip_id));
create policy travel_options_write on public.travel_options for all
  using (public.is_trip_owner(trip_id)) with check (public.is_trip_owner(trip_id));
create policy selected_items_select on public.selected_items for select using (public.is_trip_member(trip_id));
create policy selected_items_write on public.selected_items for all
  using (public.is_trip_owner(trip_id)) with check (public.is_trip_owner(trip_id));

-- saved_destinations: own only
create policy saved_own on public.saved_destinations for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================================
-- RPC: join a shared trip by invite code, and AGGREGATE-ONLY budget feasibility
-- ============================================================================

-- Join a shared trip using its invite code. Returns the trip id.
create or replace function public.join_trip(p_share_code text, p_display_name text)
returns text language plpgsql security definer set search_path = public as $$
declare v_trip public.trips%rowtype;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into v_trip from public.trips where share_code = p_share_code and is_shared;
  if not found then raise exception 'invite code not found'; end if;
  insert into public.trip_participants (trip_id, user_id, display_name, role)
  values (v_trip.id, auth.uid(), coalesce(nullif(p_display_name, ''), 'Traveller'), 'member')
  on conflict (trip_id, user_id) do update set display_name = excluded.display_name;
  return v_trip.id;
end $$;

-- Aggregate budget feasibility for a shared trip — NEVER returns individual budgets or identities.
-- p_per_person_cost: the estimated per-person cost of an option being evaluated.
create or replace function public.trip_budget_feasibility(p_trip_id text, p_per_person_cost numeric)
returns table (respondents int, fit_count int, label text)
language plpgsql stable security definer set search_path = public as $$
declare v_resp int; v_fit int;
begin
  if not public.is_trip_member(p_trip_id) then raise exception 'not a member of this trip'; end if;
  select count(*)::int,
         count(*) filter (where b.budget_zar >= p_per_person_cost)::int
    into v_resp, v_fit
    from public.traveller_budgets b
    join public.trip_participants p on p.user_id = b.user_id and p.trip_id = p_trip_id
   where b.trip_id = p_trip_id;
  return query select v_resp, v_fit,
    case
      when v_resp = 0 then 'Awaiting budgets'
      when v_fit = v_resp then 'Fits everyone''s budget'
      when v_resp - v_fit = 1 then 'Stretches one person''s budget'
      else 'Stretches a few budgets'
    end;
end $$;

-- Per-day availability counts for the heatmap (counts only).
create or replace function public.trip_availability_heatmap(p_trip_id text)
returns table (available_date date, available_count int, total_participants int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_trip_member(p_trip_id) then raise exception 'not a member of this trip'; end if;
  return query
    select a.available_date, count(*)::int,
           (select count(*)::int from public.trip_participants where trip_id = p_trip_id)
      from public.availability a
     where a.trip_id = p_trip_id
     group by a.available_date
     order by a.available_date;
end $$;

grant execute on function public.join_trip(text, text)                  to authenticated;
grant execute on function public.trip_budget_feasibility(text, numeric) to authenticated;
grant execute on function public.trip_availability_heatmap(text)        to authenticated;
