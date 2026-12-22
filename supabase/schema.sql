-- Kochfeld: Datenbank. Einmal komplett im Supabase SQL-Editor ausführen.

create extension if not exists pgcrypto;

create table households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Unsere Küche',
  invite_code text unique not null default upper(substr(md5(random()::text), 1, 6)),
  equipment text[] not null default array['Herd','Backofen','Airfryer','Mikrowelle','Mixer','Pfanne','Topf'],
  plan text not null default 'free',
  created_at timestamptz not null default now()
);

create table household_members (
  household_id uuid references households on delete cascade,
  user_id uuid references auth.users on delete cascade,
  primary key (household_id, user_id)
);

-- Profil = Person, für die gekocht wird. user_id leer = Person ohne eigenes Konto (z. B. Partnerin vor dem Einzug).
create table profiles (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  user_id uuid references auth.users on delete set null,
  name text not null,
  sex text not null default 'm' check (sex in ('m','w')),
  birth_year int not null default 1998,
  height_cm int not null default 180,
  weight_kg numeric not null default 80,
  activity numeric not null default 1.55,
  goal text not null default 'halten' check (goal in ('halten','aufbau','abnehmen')),
  style text not null default 'ausgewogen' check (style in ('sportlich','ausgewogen','genuss')),
  protein_per_kg numeric not null default 1.6,
  meal_share numeric not null default 0.4,
  satiety numeric not null default 1.0,
  intolerances text[] not null default '{}',
  dislikes text[] not null default '{}',
  likes text[] not null default '{}',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table staples (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table pantry (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  name text not null,
  amount text not null default '',
  must_go boolean not null default false,
  expires date,
  created_at timestamptz not null default now()
);

create table recipes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  title text not null,
  source text not null default 'ki' check (source in ('ki','favorit')),
  is_favorite boolean not null default false,
  time_min int,
  ingredients jsonb not null default '[]',
  steps jsonb not null default '[]',
  tags text[] not null default '{}',
  base_kcal numeric,
  created_by uuid default auth.uid(),
  last_cooked_at timestamptz,
  created_at timestamptz not null default now()
);

create table cooked (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  recipe_id uuid references recipes on delete set null,
  title text not null,
  profile_ids uuid[] not null,
  portions jsonb not null default '{}',
  tags text[] not null default '{}',
  cooked_at timestamptz not null default now()
);

create table feedback (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  cooked_id uuid not null references cooked on delete cascade,
  recipe_id uuid references recipes on delete set null,
  profile_id uuid not null references profiles on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  satiety smallint not null default 0 check (satiety between -1 and 1),
  reasons text[] not null default '{}',
  ingredients text[] not null default '{}',
  again text not null default 'ja' check (again in ('ja','anders','nein')),
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (cooked_id, profile_id)
);

create table ai_usage (
  household_id uuid references households on delete cascade,
  day date not null default current_date,
  count int not null default 0,
  primary key (household_id, day)
);

-- Zugriff: nur Mitglieder des eigenen Haushalts
create function is_member(hid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from household_members where household_id = hid and user_id = auth.uid());
$$;

alter table households enable row level security;
alter table household_members enable row level security;
alter table profiles enable row level security;
alter table staples enable row level security;
alter table pantry enable row level security;
alter table recipes enable row level security;
alter table cooked enable row level security;
alter table feedback enable row level security;
alter table ai_usage enable row level security;

create policy hh_read on households for select using (is_member(id));
create policy hh_update on households for update using (is_member(id));
create policy hm_read on household_members for select using (is_member(household_id));

do $$
declare t text;
begin
  foreach t in array array['profiles','staples','pantry','recipes','cooked','feedback'] loop
    execute format('create policy %1$s_all on %1$s for all using (is_member(household_id)) with check (is_member(household_id))', t);
  end loop;
end $$;

-- Haushalt anlegen / beitreten / Profil übernehmen
create function create_household(hname text) returns uuid
language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  insert into households(name) values (coalesce(nullif(hname,''),'Unsere Küche')) returning id into hid;
  insert into household_members values (hid, auth.uid());
  return hid;
end $$;

create function join_household(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  select id into hid from households where invite_code = upper(trim(code));
  if hid is null then raise exception 'Code ungültig'; end if;
  insert into household_members values (hid, auth.uid()) on conflict do nothing;
  return hid;
end $$;

create function claim_profile(pid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update profiles set user_id = auth.uid()
  where id = pid and user_id is null and is_member(household_id);
end $$;

-- KI-Limit pro Haushalt und Tag (Kostenschutz)
create function bump_ai_usage(hid uuid, max_per_day int) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_member(hid) then raise exception 'kein Mitglied'; end if;
  insert into ai_usage(household_id, count) values (hid, 1)
    on conflict (household_id, day) do update set count = ai_usage.count + 1
    returning count into n;
  if n > max_per_day then raise exception 'Tageslimit erreicht'; end if;
  return n;
end $$;

-- Live-Abgleich
alter publication supabase_realtime add table profiles, staples, pantry, recipes, cooked, feedback;

-- Erweiterung v2
alter table households add column if not exists ai_model text not null default 'claude-opus-5-5';
alter table ai_usage add column if not exists tokens_in int not null default 0;
alter table ai_usage add column if not exists tokens_out int not null default 0;
alter table ai_usage add column if not exists cost_usd numeric not null default 0;
alter table ai_usage add column if not exists recipes int not null default 0;
create policy ai_read on ai_usage for select using (is_member(household_id));
create or replace function log_ai_cost(hid uuid, tin int, tout int, cost numeric, n int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_member(hid) then raise exception 'kein Mitglied'; end if;
  update ai_usage set tokens_in = tokens_in + tin, tokens_out = tokens_out + tout, cost_usd = cost_usd + cost, recipes = recipes + n
  where household_id = hid and day = current_date;
end $$;

-- v3
alter table households alter column ai_model set default 'claude-haiku-5-5';
alter table recipes add column if not exists emoji text not null default '';

-- v4
alter table feedback alter column cooked_id drop not null;
alter table feedback add column if not exists kind text not null default 'gekocht';

-- v5
alter table staples add column if not exists level text not null default 'immer' check (level in ('immer','meistens'));

-- v6: Kochbuch-Gerichte (catalog_key), Haltbarkeit, Herkunft "buch"
alter table recipes add column if not exists catalog_key text;
alter table recipes add column if not exists keep_days int not null default 0;
alter table recipes drop constraint if exists recipes_source_check;
alter table recipes add constraint recipes_source_check check (source in ('ki','favorit','buch'));
create unique index if not exists recipes_catalog on recipes (household_id, catalog_key);
