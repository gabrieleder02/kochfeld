-- Tellerpaar: Datenbank. Einmal komplett im Supabase SQL-Editor ausführen.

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

-- v7: Gefroren, Planung, Konten ohne E-Mail, Freunde, Rezepte teilen, Kostenschutz
alter table pantry add column if not exists frozen boolean not null default false;
alter table staples add column if not exists frozen boolean not null default false;
create table if not exists plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  recipe jsonb not null,
  eat_at timestamptz not null,
  meal text not null,
  profile_ids uuid[] not null default '{}',
  thaw jsonb not null default '[]',
  created_at timestamptz not null default now()
);
alter table plans enable row level security;
create policy plans_all on plans for all using (is_member(household_id)) with check (is_member(household_id));
alter publication supabase_realtime add table plans;

-- Nutzername. Konten ohne E-Mail heißen intern name@kochfeld.gabrieleder.workers.dev
create table if not exists accounts (
  user_id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_.]{3,20}$'),
  recovery text,
  created_at timestamptz not null default now()
);
alter table accounts enable row level security; -- keine Policy: Zugriff nur über die Funktionen unten
revoke all on accounts from anon, authenticated;

create or replace function on_signup() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email like '%@kochfeld.gabrieleder.workers.dev' then
    insert into accounts(user_id, username) values (new.id, split_part(new.email, '@', 1));
  end if;
  return new;
end $$;
drop trigger if exists kochfeld_signup on auth.users;
create trigger kochfeld_signup after insert on auth.users for each row execute function on_signup();

create or replace function my_account() returns table (username text, has_recovery boolean)
language sql stable security definer set search_path = public as $$
  select a.username, a.recovery is not null from accounts a where a.user_id = auth.uid();
$$;
create or replace function set_username(uname text) returns void
language plpgsql security definer set search_path = public as $$
declare n text := lower(trim(uname));
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if n !~ '^[a-z0-9_.]{3,20}$' then raise exception 'Nutzername: 3 bis 20 Zeichen, nur a-z, 0-9, Punkt und Unterstrich.'; end if;
  if exists (select 1 from accounts where user_id = auth.uid()) then raise exception 'Du hast schon einen Nutzernamen.'; end if;
  insert into accounts(user_id, username) values (auth.uid(), n);
exception when unique_violation then raise exception 'Dieser Nutzername ist schon vergeben.';
end $$;

-- Rückholcode statt E-Mail: 80 Bit Zufall, gespeichert nur als Hash, gilt einmal
create or replace function new_recovery_code() returns text
language plpgsql security definer set search_path = public as $$
declare c text := upper(encode(extensions.gen_random_bytes(10), 'hex'));
begin
  update accounts set recovery = encode(extensions.digest(c, 'sha256'), 'hex') where user_id = auth.uid();
  if not found then raise exception 'Bitte zuerst einen Nutzernamen wählen.'; end if;
  return substr(c,1,5) || '-' || substr(c,6,5) || '-' || substr(c,11,5) || '-' || substr(c,16,5);
end $$;
create or replace function reset_password(uname text, code text, newpw text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if length(newpw) < 8 or length(newpw) > 72 then raise exception 'Das Passwort braucht 8 bis 72 Zeichen.'; end if;
  update accounts set recovery = null where username = lower(trim(uname))
    and recovery = encode(extensions.digest(upper(regexp_replace(code, '[^0-9a-fA-F]', '', 'g')), 'sha256'), 'hex') returning user_id into uid;
  if uid is null then raise exception 'Nutzername oder Code stimmt nicht.'; end if;
  update auth.users set encrypted_password = extensions.crypt(newpw, extensions.gen_salt('bf', 10)), updated_at = now() where id = uid;
  delete from auth.sessions where user_id = uid;
end $$;

create or replace function delete_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  delete from households h where exists (select 1 from household_members m where m.household_id = h.id and m.user_id = auth.uid())
    and not exists (select 1 from household_members m where m.household_id = h.id and m.user_id <> auth.uid());
  delete from profiles where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;

-- Freunde: getrennte Küchen, sichtbar ist nur der Nutzername
create table if not exists friendships (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users on delete cascade,
  to_user uuid not null references auth.users on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);
create unique index if not exists friendships_pair on friendships (least(from_user, to_user), greatest(from_user, to_user));
create table if not exists shares (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users on delete cascade,
  to_user uuid not null references auth.users on delete cascade,
  recipe jsonb not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists shares_to on shares (to_user);
alter table friendships enable row level security;
alter table shares enable row level security;
revoke all on friendships, shares from anon, authenticated;

create or replace function friends_list() returns table (id uuid, username text, accepted boolean, incoming boolean)
language sql stable security definer set search_path = public as $$
  select f.id, a.username, f.accepted, f.to_user = auth.uid() from friendships f
  join accounts a on a.user_id = case when f.from_user = auth.uid() then f.to_user else f.from_user end
  where auth.uid() in (f.from_user, f.to_user) order by a.username;
$$;
create or replace function friend_add(uname text) returns text
language plpgsql security definer set search_path = public as $$
declare o uuid; f friendships;
begin
  if not exists (select 1 from accounts where user_id = auth.uid()) then raise exception 'Bitte zuerst einen Nutzernamen wählen.'; end if;
  select user_id into o from accounts where username = lower(trim(leading '@' from trim(uname)));
  if o is null then raise exception 'Diesen Nutzernamen gibt es nicht.'; end if;
  if o = auth.uid() then raise exception 'Das bist du selbst.'; end if;
  select * into f from friendships where least(from_user, to_user) = least(o, auth.uid()) and greatest(from_user, to_user) = greatest(o, auth.uid());
  if f.accepted then raise exception 'Ihr seid schon befreundet.'; end if;
  if f.to_user = auth.uid() then update friendships set accepted = true where id = f.id; return 'ok'; end if;
  if f.id is not null then raise exception 'Deine Anfrage ist schon unterwegs.'; end if;
  if (select count(*) from friendships where from_user = auth.uid() and not accepted) >= 30 then raise exception 'Zu viele offene Anfragen.'; end if;
  insert into friendships(from_user, to_user) values (auth.uid(), o);
  return 'angefragt';
end $$;
create or replace function friend_accept(fid uuid) returns void
language sql security definer set search_path = public as $$
  update friendships set accepted = true where id = fid and to_user = auth.uid();
$$;
create or replace function friend_remove(fid uuid) returns void
language sql security definer set search_path = public as $$
  delete from friendships where id = fid and auth.uid() in (from_user, to_user);
$$;
create or replace function share_recipe(fid uuid, rec jsonb, msg text default '') returns void
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  select case when from_user = auth.uid() then to_user else from_user end into o from friendships where id = fid and accepted and auth.uid() in (from_user, to_user);
  if o is null then raise exception 'Ihr seid nicht befreundet.'; end if;
  if jsonb_typeof(rec) <> 'object' or length(rec::text) > 30000 then raise exception 'Rezept ist zu groß.'; end if;
  if (select count(*) from shares where from_user = auth.uid() and created_at > now() - interval '1 day') >= 50 then raise exception 'Heute schon sehr viel geteilt. Morgen geht es weiter.'; end if;
  insert into shares(from_user, to_user, recipe, note) values (auth.uid(), o, rec, left(coalesce(msg, ''), 200));
end $$;
create or replace function inbox() returns table (id uuid, username text, recipe jsonb, note text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.id, a.username, s.recipe, s.note, s.created_at from shares s join accounts a on a.user_id = s.from_user where s.to_user = auth.uid() order by s.created_at desc limit 50;
$$;
create or replace function share_done(sid uuid) returns void
language sql security definer set search_path = public as $$ delete from shares where id = sid and to_user = auth.uid(); $$;

-- Jede Person gehört zu genau einer Küche, neue Einladungscodes sind länger
alter table households alter column invite_code set default upper(encode(extensions.gen_random_bytes(5), 'hex'));
create or replace function create_household(hname text) returns uuid
language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if exists (select 1 from household_members where user_id = auth.uid()) then raise exception 'Du hast schon eine Küche.'; end if;
  insert into households(name) values (left(coalesce(nullif(hname,''),'Meine Küche'), 60)) returning id into hid;
  insert into household_members values (hid, auth.uid());
  return hid;
end $$;
create or replace function join_household(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if exists (select 1 from household_members where user_id = auth.uid()) then raise exception 'Du hast schon eine Küche.'; end if;
  select id into hid from households where invite_code = upper(trim(code));
  if hid is null then raise exception 'Code ungültig'; end if;
  insert into household_members values (hid, auth.uid());
  return hid;
end $$;

-- Kostenschutz: Tarif bestimmt das Limit (nicht die App), Kosten schreibt nur der Server
revoke update on households from anon, authenticated;
grant update (name, equipment, ai_model) on households to authenticated;
create or replace function ai_limit(hid uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when plan = 'betreiber' then 40 else 5 end from households where id = hid and is_member(hid);
$$;
create or replace function bump_ai_usage(hid uuid, max_per_day int) returns int
language plpgsql security definer set search_path = public as $$
declare n int; own boolean;
begin
  if is_member(hid) is not true then raise exception 'kein Mitglied'; end if;
  select plan = 'betreiber' into own from households where id = hid;
  if not own and (select coalesce(sum(u.cost_usd), 0) from ai_usage u join households h on h.id = u.household_id where h.plan <> 'betreiber' and u.day >= date_trunc('month', current_date)) >= 3
    then raise exception 'Das KI-Kontingent für diesen Monat ist aufgebraucht. Das Kochbuch geht weiter.'; end if;
  insert into ai_usage(household_id, count) values (hid, 1)
    on conflict (household_id, day) do update set count = ai_usage.count + 1 returning count into n;
  if n > ai_limit(hid) then raise exception 'Tageslimit für die KI erreicht. Morgen geht es weiter, das Kochbuch ist unbegrenzt.'; end if;
  return n;
end $$;
create or replace function log_ai_cost(hid uuid, tin int, tout int, cost numeric, n int) returns void
language sql security definer set search_path = public as $$
  update ai_usage set tokens_in = tokens_in + tin, tokens_out = tokens_out + tout, cost_usd = cost_usd + cost, recipes = recipes + n
  where household_id = hid and day = current_date;
$$;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
revoke execute on function log_ai_cost(uuid,int,int,numeric,int), on_signup() from authenticated;
grant execute on function reset_password(text,text,text) to anon;
grant execute on function is_member(uuid) to anon;
-- Andere KI-Modelle nur für den Betreiber
alter table households add constraint ai_model_plan check (plan = 'betreiber' or ai_model = 'claude-haiku-5-5');

-- v8: App-Store-Regeln: Einwilligungen, Melden, Blockieren, Start ohne Konto
create table if not exists consents (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('gesundheit','ki')),
  given_at timestamptz not null default now(),
  primary key (user_id, kind)
);
alter table consents enable row level security;
create policy consents_own on consents for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists blocks (
  user_id uuid not null references auth.users on delete cascade,
  blocked uuid not null references auth.users on delete cascade,
  primary key (user_id, blocked)
);
create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references auth.users on delete set null,
  reported uuid references auth.users on delete set null,
  reported_name text not null,
  recipe jsonb,
  note text not null default '',
  created_at timestamptz not null default now()
);
alter table blocks enable row level security;
alter table reports enable row level security;
revoke all on blocks, reports from anon, authenticated;

create or replace function block_user(uname text) returns void
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  select user_id into o from accounts where username = lower(trim(uname));
  if o is null or o = auth.uid() or auth.uid() is null then return; end if;
  insert into blocks values (auth.uid(), o) on conflict do nothing;
  delete from friendships where least(from_user, to_user) = least(o, auth.uid()) and greatest(from_user, to_user) = greatest(o, auth.uid());
  delete from shares where from_user = o and to_user = auth.uid();
end $$;
create or replace function report_user(uname text, sid uuid default null, why text default '') returns void
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select user_id into o from accounts where username = lower(trim(uname));
  if o is null then return; end if;
  if (select count(*) from reports where reporter = auth.uid() and created_at > now() - interval '1 day') < 20 then
    insert into reports(reporter, reported, reported_name, recipe, note)
    values (auth.uid(), o, lower(trim(uname)), (select recipe from shares where id = sid and to_user = auth.uid() and from_user = o), left(coalesce(why, ''), 500));
  end if;
  perform block_user(uname);
end $$;

-- Grober Filter gegen Beleidigungen in Nutzernamen und geteilten Rezepten
create or replace function is_rude(t text) returns boolean language sql immutable as $$
  select lower(t) ~ '(hurensohn|hurensöhn|arschloch|wichser|fotze|missgeburt|nigger|neger|kanake|schwuchtel|nutte|heil hitler|sieg heil|kinderporno|motherfucker|faggot|\mfick|\mfuck)';
$$;
create or replace function guard_text() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_table_name = 'accounts' then
    if is_rude(new.username) then raise exception 'Dieser Nutzername ist nicht erlaubt.'; end if;
  elsif is_rude(new.recipe::text || ' ' || new.note) then raise exception 'Das Rezept enthält unzulässige Wörter.'; end if;
  return new;
end $$;
create trigger accounts_guard before insert or update of username on accounts for each row execute function guard_text();
create trigger shares_guard before insert on shares for each row execute function guard_text();

create or replace function block_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from blocks where (user_id = new.to_user and blocked = new.from_user) or (user_id = new.from_user and blocked = new.to_user))
    then raise exception 'Diesen Nutzernamen gibt es nicht.'; end if;
  return new;
end $$;
create trigger friendships_block before insert on friendships for each row execute function block_guard();

-- Gastkonto (gast.xxxxxxxx) in ein richtiges Konto umwandeln, alle Daten bleiben
create or replace function secure_guest(uname text, newpw text) returns void
language plpgsql security definer set search_path = public as $$
declare n text := lower(trim(uname)); mail text := lower(trim(uname)) || '@kochfeld.gabrieleder.workers.dev';
begin
  if n !~ '^[a-z0-9_.]{3,20}$' or n like 'gast.%' then raise exception 'Nutzername: 3 bis 20 Zeichen, nur a-z, 0-9, Punkt und Unterstrich.'; end if;
  if length(newpw) < 8 or length(newpw) > 72 then raise exception 'Das Passwort braucht 8 bis 72 Zeichen.'; end if;
  update accounts set username = n where user_id = auth.uid() and username like 'gast.%';
  if not found then raise exception 'Dieses Konto ist schon gesichert.'; end if;
  update auth.users set email = mail, encrypted_password = extensions.crypt(newpw, extensions.gen_salt('bf', 10)), updated_at = now() where id = auth.uid();
  update auth.identities set identity_data = identity_data || jsonb_build_object('email', mail) where user_id = auth.uid() and provider = 'email';
exception when unique_violation then raise exception 'Dieser Nutzername ist schon vergeben.';
end $$;
revoke execute on function block_user(text), report_user(text,uuid,text), is_rude(text), guard_text(), block_guard(), secure_guest(text,text) from public, anon;
revoke execute on function guard_text(), block_guard() from authenticated;
grant execute on function block_user(text), report_user(text,uuid,text), is_rude(text), secure_guest(text,text) to authenticated, service_role;
grant select, insert, delete on consents to authenticated;
revoke all on consents from anon;

-- v9: Tellerpaar Plus. Der Status kommt nur vom Server (Funktion kochfeld-abo), nie aus der App.
create table if not exists app_settings (id boolean primary key default true check (id), abo_on boolean not null default false);
insert into app_settings default values on conflict do nothing;
alter table app_settings enable row level security;
revoke all on app_settings from anon, authenticated;
create table if not exists subscriptions (
  user_id uuid primary key references auth.users on delete cascade,
  plus_until timestamptz,
  product text not null default '',
  store text not null default '',
  updated_at timestamptz not null default now()
);
alter table subscriptions enable row level security;
create policy subscriptions_own on subscriptions for select using (user_id = auth.uid());
revoke all on subscriptions from anon, authenticated;
grant select on subscriptions to authenticated;

-- Plus gilt für die ganze Küche: ein Abo reicht für alle, die zusammen kochen
create or replace function has_plus(hid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from households where id = hid and plan = 'betreiber')
      or exists (select 1 from household_members m join subscriptions s using (user_id) where m.household_id = hid and s.plus_until > now());
$$;
-- on: Abo ist eingeschaltet, plus: Küche hat Plus, own: das Abo gehört mir
create or replace function my_plus(hid uuid) returns table(abo_on boolean, plus boolean, own_until timestamptz)
language sql stable security definer set search_path = public as $$
  select a.abo_on, has_plus(hid), (select plus_until from subscriptions where user_id = auth.uid()) from app_settings a where is_member(hid);
$$;
create or replace function ai_limit(hid uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when h.plan = 'betreiber' then 40 when a.abo_on then (case when has_plus(hid) then 10 else 0 end) else 5 end
  from households h, app_settings a where h.id = hid and is_member(hid);
$$;
create or replace function bump_ai_usage(hid uuid, max_per_day int) returns int
language plpgsql security definer set search_path = public as $$
declare n int; own boolean; abo boolean; mon date := date_trunc('month', current_date);
begin
  if is_member(hid) is not true then raise exception 'kein Mitglied'; end if;
  select plan = 'betreiber' into own from households where id = hid;
  select abo_on into abo from app_settings;
  if not own and abo then
    if not has_plus(hid) then raise exception 'Das gehört zu Tellerpaar Plus.'; end if;
    -- Schutz: eine Küche darf nicht mehr kosten, als ihr Abo einbringt
    if (select coalesce(sum(cost_usd), 0) from ai_usage where household_id = hid and day >= mon) >= 0.8
      then raise exception 'Euer KI-Kontingent für diesen Monat ist aufgebraucht. Am Monatsersten geht es weiter.'; end if;
  elsif not own and (select coalesce(sum(u.cost_usd), 0) from ai_usage u join households h on h.id = u.household_id where h.plan <> 'betreiber' and u.day >= mon) >= 3
    then raise exception 'Das KI-Kontingent für diesen Monat ist aufgebraucht. Das Kochbuch geht weiter.'; end if;
  insert into ai_usage(household_id, count) values (hid, 1)
    on conflict (household_id, day) do update set count = ai_usage.count + 1 returning count into n;
  if n > ai_limit(hid) then raise exception 'Tageslimit für die KI erreicht. Morgen geht es weiter, das Kochbuch ist unbegrenzt.'; end if;
  return n;
end $$;
-- Gratis: ein geplantes Gericht gleichzeitig. Plus: beliebig viele.
create or replace function plans_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select abo_on from app_settings) and not has_plus(new.household_id)
     and exists (select 1 from plans where household_id = new.household_id and eat_at > now() - interval '12 hours')
    then raise exception 'Mehrere Gerichte planen gehört zu Tellerpaar Plus.'; end if;
  return new;
end $$;
create trigger plans_plus before insert on plans for each row execute function plans_guard();
revoke execute on function has_plus(uuid), my_plus(uuid), plans_guard() from public, anon, authenticated;
grant execute on function my_plus(uuid) to authenticated;

-- v10: Härtung vor dem Verkauf
alter function is_rude(text) set search_path = public;
-- Nicht angemeldete brauchen keine Tabelle (households bleibt lesbar für den Weckruf, liefert dank RLS nichts)
revoke all on ai_usage, cooked, feedback, household_members, households, pantry, plans, profiles, recipes, staples from anon;
grant select on households to anon;
revoke truncate, trigger, references on ai_usage, consents, cooked, feedback, household_members, households, pantry, plans, profiles, recipes, staples from authenticated;
revoke insert, update, delete on ai_usage, household_members from authenticated;
revoke insert, delete on households from authenticated;
-- Schnell auch mit vielen Küchen
create index if not exists hm_user on household_members (user_id);
create index if not exists profiles_hh on profiles (household_id);
create index if not exists profiles_user on profiles (user_id);
create index if not exists staples_hh on staples (household_id);
create index if not exists pantry_hh on pantry (household_id);
create index if not exists plans_hh on plans (household_id);
create index if not exists cooked_hh on cooked (household_id, cooked_at desc);
create index if not exists cooked_recipe on cooked (recipe_id);
create index if not exists feedback_hh on feedback (household_id, created_at desc);
create index if not exists feedback_recipe on feedback (recipe_id);
create index if not exists feedback_profile on feedback (profile_id);
create index if not exists friendships_from on friendships (from_user);
create index if not exists friendships_to on friendships (to_user);
create index if not exists shares_from on shares (from_user, created_at);
create index if not exists blocks_blocked on blocks (blocked);
create index if not exists reports_reporter on reports (reporter, created_at);
create index if not exists reports_reported on reports (reported);
-- Niemand soll die Datenbank vollschreiben können
alter table profiles add constraint profiles_len check (length(name) <= 60 and length(notes) <= 2000 and pg_column_size(intolerances) + pg_column_size(dislikes) + pg_column_size(likes) <= 12000);
alter table staples add constraint staples_len check (length(name) <= 120);
alter table pantry add constraint pantry_len check (length(name) <= 120 and length(amount) <= 120);
alter table recipes add constraint recipes_len check (length(title) <= 300 and length(ingredients::text) + length(steps::text) <= 60000);
alter table plans add constraint plans_len check (length(recipe::text) + length(thaw::text) <= 80000);
alter table cooked add constraint cooked_len check (length(title) <= 300 and length(portions::text) <= 20000);
alter table feedback add constraint feedback_len check (length(note) <= 2000);
create or replace function row_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare n int;
begin
  execute format('select count(*) from (select 1 from %I where household_id = $1 limit 3000) x', tg_table_name) into n using new.household_id;
  if n >= 3000 then raise exception 'Hier sind schon sehr viele Einträge. Bitte lösche zuerst alte.'; end if;
  return new;
end $$;
revoke execute on function row_guard() from public, anon, authenticated;
do $$ declare t text; begin
  foreach t in array array['profiles','staples','pantry','recipes','cooked','feedback','plans'] loop
    execute format('create trigger %1$s_menge before insert on %1$s for each row execute function row_guard()', t);
  end loop;
end $$;

-- v11: Sicherheit und Datenschutz
-- Einladungscodes mit 64 Bit, alte kurze werden ersetzt
alter table households alter column invite_code set default upper(encode(extensions.gen_random_bytes(8), 'hex'));
update households set invite_code = upper(encode(extensions.gen_random_bytes(8), 'hex')) where length(invite_code) < 16;
create or replace function new_invite_code() returns text
language plpgsql security definer set search_path = public as $$
declare c text := upper(encode(extensions.gen_random_bytes(8), 'hex'));
begin
  update households h set invite_code = c where exists (select 1 from household_members m where m.household_id = h.id and m.user_id = auth.uid());
  if not found then raise exception 'Du hast noch keine Küche.'; end if;
  return c;
end $$;
-- Küche verlassen: neue eigene Küche, das eigene Profil kommt mit. Der Einladungscode der alten ändert sich, damit niemand zurückkann.
create or replace function leave_household() returns void
language plpgsql security definer set search_path = public as $$
declare alt uuid; neu uuid;
begin
  select household_id into alt from household_members where user_id = auth.uid() for update;
  if alt is null then raise exception 'Du hast noch keine Küche.'; end if;
  if not exists (select 1 from household_members where household_id = alt and user_id <> auth.uid()) then raise exception 'Du bist allein in dieser Küche.'; end if;
  delete from feedback f using profiles p where f.profile_id = p.id and p.user_id = auth.uid() and p.household_id = alt;
  delete from household_members where household_id = alt and user_id = auth.uid();
  insert into households(name, equipment) select 'Meine Küche', equipment from households where id = alt returning id into neu;
  insert into household_members values (neu, auth.uid());
  update profiles set household_id = neu where user_id = auth.uid() and household_id = alt;
  update households set invite_code = upper(encode(extensions.gen_random_bytes(8), 'hex')) where id = alt;
end $$;
-- Widerruf der Einwilligung in Gesundheitsdaten: eigene Angaben auf neutrale Standardwerte
create or replace function forget_body() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  update profiles set sex = 'm', birth_year = 1990, height_cm = 172, weight_kg = 72, activity = 1.45, goal = 'halten', style = 'ausgewogen', protein_per_kg = 1.2, meal_share = 0.4, satiety = 1, intolerances = '{}', dislikes = '{}', likes = '{}', notes = '' where user_id = auth.uid();
  delete from consents where user_id = auth.uid() and kind = 'gesundheit';
end $$;
-- Nur die internen Adressen dürfen sich anmelden: Niemand legt Konten mit fremden E-Mails an
create or replace function on_signup() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email is null or new.email not like '%@kochfeld.gabrieleder.workers.dev' then raise exception 'Bitte einen Nutzernamen wählen.'; end if;
  insert into accounts(user_id, username) values (new.id, split_part(new.email, '@', 1));
  return new;
end $$;
revoke execute on function new_invite_code(), leave_household(), forget_body(), on_signup() from public, anon, authenticated;
grant execute on function new_invite_code(), leave_household(), forget_body() to authenticated;
drop policy consents_own on consents;
create policy consents_own on consents for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy subscriptions_own on subscriptions;
create policy subscriptions_own on subscriptions for select to authenticated using (user_id = (select auth.uid()));
-- Speicherbegrenzung: verlassene Gastkonten nach 12 Monaten, alte Meldungen, Post und Verbrauchszahlen
create or replace function aufraeumen() returns void
language plpgsql security definer set search_path = public as $$
declare weg uuid[];
begin
  select coalesce(array_agg(u.id), '{}') into weg from auth.users u join accounts a on a.user_id = u.id
    where a.username like 'gast.%' and u.created_at < now() - interval '12 months' and coalesce(u.last_sign_in_at, u.created_at) < now() - interval '12 months'
      and not exists (select 1 from auth.sessions s where s.user_id = u.id and greatest(s.updated_at, s.refreshed_at) > now() - interval '12 months')
      and not exists (select 1 from subscriptions s where s.user_id = u.id and greatest(s.plus_until, s.web_until) > now());
  delete from households h where exists (select 1 from household_members m where m.household_id = h.id and m.user_id = any(weg))
    and not exists (select 1 from household_members m where m.household_id = h.id and m.user_id <> all(weg));
  delete from profiles where user_id = any(weg);
  delete from auth.users where id = any(weg);
  delete from shares where created_at < now() - interval '12 months';
  delete from reports where created_at < now() - interval '12 months';
  delete from ai_usage where day < current_date - 400;
end $$;
revoke execute on function aufraeumen() from public, anon, authenticated;
create extension if not exists pg_cron;
select cron.schedule('aufraeumen', '23 3 * * 0', 'select public.aufraeumen()');

-- v12: Schutz der KI vor Missbrauch, Quelle eingelesener Rezepte, Kontaktformular, Sicherung
alter table recipes add column if not exists quelle text not null default '' check (length(quelle) <= 300);
-- Höchstens 20 KI-Anfragen je Internetanschluss und Tag. Gespeichert wird nur ein täglich wechselnder Prüfwert, nie die IP-Adresse.
create table if not exists ki_anschluss (day date not null default current_date, h text not null, n int not null default 1, primary key (day, h));
alter table ki_anschluss enable row level security;
revoke all on ki_anschluss from anon, authenticated;
create or replace function ki_schranke(p text) returns boolean
language plpgsql security definer set search_path = public as $$
declare x int;
begin
  insert into ki_anschluss(h) values (left(p, 64)) on conflict (day, h) do update set n = ki_anschluss.n + 1 returning n into x;
  return x <= 20;
end $$;
-- Nur der Server ruft das auf und prüft vorher die Mitgliedschaft, sonst könnte jemand das Kontingent aller leeren.
-- Kosten vorab reservieren (0,02 $), die Funktion bucht danach den echten Betrag. Gleichzeitige Anfragen warten kurz aufeinander.
create or replace function bump_ai_usage(hid uuid, max_per_day int) returns int
language plpgsql security definer set search_path = public as $$
declare n int; own boolean; abo boolean; mon date := date_trunc('month', current_date);
begin
  perform pg_advisory_xact_lock(4711);
  select plan = 'betreiber' into own from households where id = hid;
  select abo_on into abo from app_settings;
  if not own and abo then
    if not has_plus(hid) then raise exception 'Das gehört zu Tellerpaar Plus.'; end if;
    if (select coalesce(sum(cost_usd), 0) from ai_usage where household_id = hid and day >= mon) >= 0.8
      then raise exception 'Euer KI-Kontingent für diesen Monat ist aufgebraucht. Am Monatsersten geht es weiter.'; end if;
  elsif not own and (select coalesce(sum(u.cost_usd), 0) from ai_usage u join households h on h.id = u.household_id where h.plan <> 'betreiber' and u.day >= mon) >= 3
    then raise exception 'Das KI-Kontingent für diesen Monat ist aufgebraucht. Das Kochbuch geht weiter.'; end if;
  insert into ai_usage(household_id, count, cost_usd) values (hid, 1, 0.02)
    on conflict (household_id, day) do update set count = ai_usage.count + 1, cost_usd = ai_usage.cost_usd + 0.02 returning count into n;
  if n > ai_limit(hid) then raise exception 'Tageslimit für die KI erreicht. Morgen geht es weiter, das Kochbuch ist unbegrenzt.'; end if;
  return n;
end $$;
-- Kontaktformular im Impressum
create table if not exists kontakt (id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), antwort text not null, nachricht text not null);
alter table kontakt enable row level security;
revoke all on kontakt from anon, authenticated;
create or replace function kontakt_senden(mail text, txt text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(mail, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(mail) > 200 then raise exception 'Bitte eine gültige E-Mail eingeben.'; end if;
  if length(trim(coalesce(txt, ''))) < 5 or length(txt) > 4000 then raise exception 'Bitte eine Nachricht mit 5 bis 4000 Zeichen schreiben.'; end if;
  if (select count(*) from kontakt where created_at > now() - interval '1 day') >= 100 then raise exception 'Gerade kommen sehr viele Nachrichten an. Bitte schreib eine E-Mail.'; end if;
  insert into kontakt(antwort, nachricht) values (trim(mail), trim(txt));
end $$;
-- Post für den Betreiber: nur Mitglieder der Betreiber-Küche
create or replace function ist_betreiber() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from household_members m join households h on h.id = m.household_id where m.user_id = auth.uid() and h.plan = 'betreiber');
$$;
create or replace function betreiber_post() returns table (id uuid, art text, created_at timestamptz, wer text, txt text)
language sql stable security definer set search_path = public as $$
  select * from (
    select r.id, 'meldung', r.created_at, '@' || r.reported_name, left(coalesce(r.note, '') || coalesce(' Rezept: ' || (r.recipe->>'title') || ' ' || (r.recipe->>'steps'), ''), 3000) from reports r
    union all select k.id, 'nachricht', k.created_at, k.antwort, k.nachricht from kontakt k) x
  where ist_betreiber() order by 3 desc limit 50;
$$;
create or replace function betreiber_erledigt(pid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not ist_betreiber() then raise exception 'kein Zugriff'; end if;
  delete from kontakt where id = pid; delete from reports where id = pid;
end $$;
-- Wen drei verschiedene Personen in 30 Tagen melden, der kann vorerst nichts mehr teilen
create or replace function shares_sperre() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(distinct reporter) from reports where reported = new.from_user and created_at > now() - interval '30 days') >= 3 then raise exception 'Teilen ist für dein Konto gerade gesperrt. Schreib uns über das Impressum.'; end if;
  return new;
end $$;
create trigger shares_gemeldet before insert on shares for each row execute function shares_sperre();
-- Tägliche Sicherung in der Datenbank, 7 Tage zurück. Hilft gegen versehentliches Löschen, nicht gegen den Verlust des ganzen Projekts.
create schema if not exists sicherung;
revoke all on schema sicherung from public, anon, authenticated;
create or replace function sichern() returns void language plpgsql security definer set search_path = public as $$
declare t text; d int := extract(isodow from now());
begin
  foreach t in array array['households','household_members','profiles','staples','pantry','recipes','cooked','feedback','plans','accounts','friendships','subscriptions','consents'] loop
    execute format('drop table if exists sicherung.%I', t || '_' || d);
    execute format('create table sicherung.%I as table public.%I', t || '_' || d, t);
  end loop;
  delete from ki_anschluss where day < current_date;
  delete from kontakt where created_at < now() - interval '6 months';
end $$;
revoke execute on function ki_schranke(text), kontakt_senden(text, text), ist_betreiber(), betreiber_post(), betreiber_erledigt(uuid), shares_sperre(), sichern() from public, anon, authenticated;
revoke execute on function bump_ai_usage(uuid, int) from public, anon, authenticated;
grant execute on function ki_schranke(text), bump_ai_usage(uuid, int) to service_role;
grant execute on function kontakt_senden(text, text) to anon, authenticated;
grant execute on function betreiber_post(), betreiber_erledigt(uuid) to authenticated;
select cron.schedule('sichern', '41 2 * * *', 'select public.sichern()');

-- v13: Schalter für die Eröffnung, Körperdaten nur auf dem Gerät, Kauf im Browser, Teilen nur eigener Rezepte
alter table app_settings add column if not exists vertraege_ok boolean not null default false; -- setzt der Betreiber in der App, wenn seine Verträge stehen
alter table app_settings add column if not exists ki_ok boolean not null default false;        -- setzt die KI-Funktion nach einem echten Test des Schlüssels
alter table app_settings add column if not exists ki_at timestamptz not null default '2000-01-01';
alter table app_settings add column if not exists kauf_ok boolean not null default false;      -- setzt die Kasse nach einem echten Test bei Stripe
create or replace function offen() returns boolean language sql stable security definer set search_path = public as $$ select vertraege_ok from app_settings $$;
-- Was darf die Oberfläche zeigen? Für alle lesbar, enthält keine Personen
create or replace function stand() returns table (offen boolean, ki boolean, kauf boolean, ki_alt boolean)
language sql stable security definer set search_path = public as $$
  select vertraege_ok, ki_ok and (vertraege_ok or ist_betreiber()), kauf_ok and vertraege_ok and ki_ok, not ki_ok and ki_at < now() - interval '1 hour' from app_settings;
$$;
create or replace function betreiber_schalter(an boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not ist_betreiber() then raise exception 'kein Zugriff'; end if;
  update app_settings set vertraege_ok = an;
end $$;

-- Solange zu: nur wer eine echte Einladung in die Küche des Betreibers hat, kann ein Konto anlegen
create or replace function on_signup() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email is null or new.email not like '%@kochfeld.gabrieleder.workers.dev' then raise exception 'Bitte einen Nutzernamen wählen.'; end if;
  if not offen() and not exists (select 1 from households where plan = 'betreiber' and invite_code = upper(coalesce(new.raw_user_meta_data->>'kueche', '-')) and length(invite_code) >= 16) then raise exception 'Tellerpaar öffnet bald.'; end if;
  insert into accounts(user_id, username) values (new.id, split_part(new.email, '@', 1));
  return new;
end $$;

-- Körperdaten, Ziele, Allergien und Notizen speichert der Server nur, wenn eröffnet ist UND die Person zugestimmt hat.
-- Sonst bleiben sie auf dem Gerät. Neue Zeilen bekommen neutrale Werte, vorhandene Angaben bleiben unverändert.
alter table profiles add column if not exists lokal boolean not null default false;
create or replace function koerper_schutz() returns trigger language plpgsql security definer set search_path = public as $$
declare wer uuid := coalesce(new.user_id, auth.uid());
begin
  if current_setting('app.vergessen', true) = '1' or auth.uid() is null then return new; end if;
  if offen() and not new.lokal and exists (select 1 from consents where user_id = wer and kind = 'gesundheit') then return new; end if;
  if tg_op = 'INSERT' then
    new.sex := 'm'; new.birth_year := 1990; new.height_cm := 172; new.weight_kg := 72; new.activity := 1.45; new.goal := 'halten'; new.protein_per_kg := 1.2; new.meal_share := 0.4; new.satiety := 1; new.intolerances := '{}'; new.notes := '';
    new.lokal := true;
  else
    new.sex := old.sex; new.birth_year := old.birth_year; new.height_cm := old.height_cm; new.weight_kg := old.weight_kg; new.activity := old.activity; new.goal := old.goal; new.protein_per_kg := old.protein_per_kg; new.meal_share := old.meal_share; new.satiety := old.satiety;
    -- Abgelehnte Allergie: als „nur auf dem Gerät“ markieren, damit jedes andere Gerät warnt statt zu schweigen
    new.lokal := new.lokal or old.lokal or (new.intolerances <> '{}' and new.intolerances is distinct from old.intolerances);
    if new.intolerances <> '{}' then new.intolerances := old.intolerances; end if; if new.notes <> '' then new.notes := old.notes; end if; -- Löschen geht immer
  end if;
  return new;
end $$;
drop trigger if exists profiles_koerper on profiles;
create trigger profiles_koerper before insert or update on profiles for each row execute function koerper_schutz();
create or replace function forget_body() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  perform set_config('app.vergessen', '1', true);
  update profiles set sex = 'm', birth_year = 1990, height_cm = 172, weight_kg = 72, activity = 1.45, goal = 'halten', style = 'ausgewogen', protein_per_kg = 1.2, meal_share = 0.4, satiety = 1, intolerances = '{}', dislikes = '{}', likes = '{}', notes = '', lokal = true where user_id = auth.uid();
  perform set_config('app.vergessen', '', true);
  delete from consents where user_id = auth.uid() and kind = 'gesundheit';
end $$;

-- Eingelesene und fremde Rezepte bleiben privat: Geteilt wird nur, was in der eigenen Küche als eigenes Rezept oder KI-Idee gespeichert ist, oder ein Kochbuch-Gericht
create or replace function quelle_fest() returns trigger language plpgsql set search_path = public as $$
begin
  if old.quelle not in ('', 'eigen') and new.quelle in ('', 'eigen') then new.quelle := old.quelle; end if;
  return new;
end $$;
drop trigger if exists recipes_quelle on recipes;
create trigger recipes_quelle before update on recipes for each row execute function quelle_fest();
create or replace function share_recipe(fid uuid, rec jsonb, msg text default '') returns void
language plpgsql security definer set search_path = public as $$
declare o uuid; r recipes; x jsonb;
begin
  select case when from_user = auth.uid() then to_user else from_user end into o from friendships where id = fid and accepted and auth.uid() in (from_user, to_user);
  if o is null then raise exception 'Ihr seid nicht befreundet.'; end if;
  if jsonb_typeof(rec) <> 'object' or length(rec::text) > 30000 then raise exception 'Rezept ist zu groß.'; end if;
  if coalesce(rec->>'catalog_key', '') ~ '^[a-z0-9-]{2,120}$' then x := jsonb_build_object('catalog_key', rec->>'catalog_key', 'title', left(rec->>'title', 120));
  else
    if coalesce(rec->>'id', '') !~ '^[0-9a-f-]{36}$' then raise exception 'Bitte die App neu laden.'; end if;
    select * into r from recipes where id = (rec->>'id')::uuid and is_member(household_id);
    if r.id is null then raise exception 'Dieses Rezept gibt es nicht mehr.'; end if;
    if not (r.quelle = 'eigen' or (r.quelle = '' and r.source = 'ki')) then raise exception 'Eingelesene Rezepte bleiben in eurer Küche.'; end if;
    x := jsonb_build_object('title', r.title, 'emoji', r.emoji, 'time_min', r.time_min, 'keep_days', r.keep_days, 'tags', r.tags, 'steps', r.steps, 'ingredients', r.ingredients);
  end if;
  if (select count(*) from shares where from_user = auth.uid() and created_at > now() - interval '1 day') >= 50 then raise exception 'Heute schon sehr viel geteilt. Morgen geht es weiter.'; end if;
  insert into shares(from_user, to_user, recipe, note) values (auth.uid(), o, x, left(coalesce(msg, ''), 200));
end $$;

-- Kauf im Browser (Stripe). Alles schreibt nur die Funktion kochfeld-kasse.
alter table subscriptions alter column plus_until drop not null;
alter table subscriptions add column if not exists web_until timestamptz;
alter table subscriptions add column if not exists web_kunde text;
alter table subscriptions add column if not exists web_abo text;
alter table subscriptions add column if not exists web_start timestamptz;
alter table subscriptions add column if not exists web_ende boolean not null default false; -- gekündigt, läuft noch bis web_until
create or replace function has_plus(hid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from households where id = hid and plan = 'betreiber')
      or exists (select 1 from household_members m join subscriptions s using (user_id) where m.household_id = hid and greatest(s.plus_until, s.web_until) > now());
$$;
drop function if exists my_plus(uuid);
create function my_plus(hid uuid) returns table(abo_on boolean, plus boolean, own_until timestamptz, web boolean, gekuendigt boolean, start timestamptz)
language sql stable security definer set search_path = public as $$
  select a.abo_on, has_plus(hid), greatest(s.plus_until, s.web_until), coalesce(s.web_abo is not null and (not s.web_ende or s.web_until > now()), false), coalesce(s.web_ende, false), s.web_start
  from app_settings a left join subscriptions s on s.user_id = auth.uid() where is_member(hid);
$$;
-- Kündigungen und Widerrufe, auch ohne Anmeldung (§ 312k, § 356a BGB)
create table if not exists vertrag_antraege (id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), art text not null check (art in ('kuendigung', 'widerruf')), name text not null check (length(name) <= 120), konto text not null check (length(konto) <= 60), mail text not null check (length(mail) <= 200), grund text not null default '' check (length(grund) <= 1000), erledigt boolean not null default false);
alter table vertrag_antraege enable row level security;
revoke all on vertrag_antraege from anon, authenticated;
create or replace function betreiber_post() returns table (id uuid, art text, created_at timestamptz, wer text, txt text)
language sql stable security definer set search_path = public as $$
  select * from (
    select r.id, 'meldung', r.created_at, '@' || r.reported_name, left(coalesce(r.note, '') || coalesce(' Rezept: ' || (r.recipe->>'title') || ' ' || (r.recipe->>'steps'), ''), 3000) from reports r
    union all select k.id, 'nachricht', k.created_at, k.antwort, k.nachricht from kontakt k
    union all select v.id, v.art, v.created_at, v.mail, 'Name: ' || v.name || ', Konto: ' || v.konto || ' ' || v.grund from vertrag_antraege v where not v.erledigt) x
  where ist_betreiber() order by 3 desc limit 50;
$$;
create or replace function betreiber_erledigt(pid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not ist_betreiber() then raise exception 'kein Zugriff'; end if;
  delete from kontakt where id = pid; delete from reports where id = pid; update vertrag_antraege set erledigt = true where id = pid;
end $$;
-- Zahlen für den Betreiber: nur Summen, keine Personen
create table if not exists zaehler (tag date not null default current_date, was text not null check (was in ('besuch', 'kaufklick', 'kauf', 'erstattung')), n int not null default 0, primary key (tag, was));
alter table zaehler enable row level security;
revoke all on zaehler from anon, authenticated;
create or replace function zaehle(w text) returns void language sql security definer set search_path = public as $$
  insert into zaehler(was, n) select w, 1 where w in ('besuch', 'kaufklick') and coalesce((select n from zaehler where tag = current_date and was = w), 0) < 100000 on conflict (tag, was) do update set n = zaehler.n + 1;
$$;
create or replace function zaehle_kauf(w text) returns void language sql security definer set search_path = public as $$
  insert into zaehler(was, n) values (w, 1) on conflict (tag, was) do update set n = zaehler.n + 1;
$$;
create or replace function betreiber_zahlen() returns jsonb language sql stable security definer set search_path = public as $$
  select case when ist_betreiber() then jsonb_build_object('offen', a.vertraege_ok, 'ki', a.ki_ok, 'kauf', a.kauf_ok,
    'konten', (select count(*) from accounts), 'plus', (select count(*) from subscriptions where greatest(plus_until, web_until) > now()),
    'zaehler', (select coalesce(jsonb_object_agg(was, n), '{}') from (select was, sum(n) n from zaehler where tag > current_date - 30 group by was) z)) end from app_settings a;
$$;

-- KI: nur wenn der Schlüssel geht, und vor der Eröffnung nur für den Betreiber. Wer zahlt, hat ein eigenes Budget.
create or replace function bump_ai_usage(hid uuid, max_per_day int) returns int
language plpgsql security definer set search_path = public as $$
declare n int; own boolean; abo boolean; mon date := date_trunc('month', current_date);
begin
  perform pg_advisory_xact_lock(4711);
  select plan = 'betreiber' into own from households where id = hid;
  select abo_on into abo from app_settings;
  if not own and not offen() then raise exception 'Die KI startet, sobald Tellerpaar öffnet.'; end if;
  if not own and has_plus(hid) then
    if (select coalesce(sum(cost_usd), 0) from ai_usage where household_id = hid and day >= mon) + 0.02 > 0.8
      then raise exception 'Euer KI-Kontingent für diesen Monat ist aufgebraucht. Am Monatsersten geht es weiter.'; end if;
  elsif not own and abo then raise exception 'Das gehört zu Tellerpaar Plus.';
  elsif not own and (select coalesce(sum(u.cost_usd), 0) from ai_usage u where u.day >= mon and not has_plus(u.household_id)) + 0.02 > 3
    then raise exception 'Das KI-Kontingent für diesen Monat ist aufgebraucht. Das Kochbuch geht weiter.'; end if;
  insert into ai_usage(household_id, count, cost_usd) values (hid, 1, 0.02)
    on conflict (household_id, day) do update set count = ai_usage.count + 1, cost_usd = ai_usage.cost_usd + 0.02 returning count into n;
  if n > ai_limit(hid) then raise exception 'Tageslimit für die KI erreicht. Morgen geht es weiter, das Kochbuch ist unbegrenzt.'; end if;
  return n;
end $$;
-- Das Tageslimit gilt auch, wenn der Server fragt (früher NULL und damit wirkungslos). Nutzer können es nicht direkt abfragen.
create or replace function ai_limit(hid uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when h.plan = 'betreiber' then 40 when has_plus(hid) then 10 when a.abo_on then 0 else 5 end from households h, app_settings a where h.id = hid;
$$;
revoke execute on function ai_limit(uuid) from public, anon, authenticated;
-- Solange zu: Wer eingeladen ist, tritt bei. Eine eigene Küche gibt es erst nach der Eröffnung (Küche verlassen geht immer).
create or replace function create_household(hname text) returns uuid
language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not offen() then raise exception 'Tellerpaar öffnet bald. Tritt solange der Küche bei, die dich eingeladen hat.'; end if;
  if exists (select 1 from household_members where user_id = auth.uid()) then raise exception 'Du hast schon eine Küche.'; end if;
  insert into households(name) values (left(coalesce(nullif(hname,''),'Meine Küche'), 60)) returning id into hid;
  insert into household_members values (hid, auth.uid());
  return hid;
end $$;
-- Die Plus-Grenze beim Planen gilt auch beim Verschieben
create or replace function plans_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.eat_at > now() - interval '12 hours' and (select abo_on from app_settings) and not has_plus(new.household_id)
     and exists (select 1 from plans where household_id = new.household_id and id <> new.id and eat_at > now() - interval '12 hours')
    then raise exception 'Mehrere Gerichte planen gehört zu Tellerpaar Plus.'; end if;
  return new;
end $$;
drop trigger if exists plans_plus on plans;
create trigger plans_plus before insert or update of eat_at, household_id on plans for each row execute function plans_guard();
-- Löschfristen: Zähler 400 Tage, erledigte Verträge 3 Jahre nach Jahresende (Verjährung), Sicherungen enthalten auch die neuen Tabellen
create or replace function sichern() returns void language plpgsql security definer set search_path = public as $$
declare t text; d int := extract(isodow from now());
begin
  foreach t in array array['households','household_members','profiles','staples','pantry','recipes','cooked','feedback','plans','accounts','friendships','subscriptions','consents','vertrag_antraege'] loop
    execute format('drop table if exists sicherung.%I', t || '_' || d);
    execute format('create table sicherung.%I as table public.%I', t || '_' || d, t);
  end loop;
  delete from ki_anschluss where day < current_date;
  delete from kontakt where created_at < now() - interval '6 months';
  delete from zaehler where tag < current_date - 400;
  delete from vertrag_antraege where erledigt and created_at < date_trunc('year', now()) - interval '3 years';
end $$;
-- Eine Sicherung wirklich zurückspielen: fehlende Zeilen einer Küche oder aller Küchen aus dem Stand eines Wochentags (1 = Montag). Vorhandenes bleibt unangetastet.
create or replace function zurueckholen(wochentag int, nur uuid default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare t text; n int; erg jsonb := '{}'; sp text; wo text;
begin
  if wochentag not between 1 and 7 then raise exception 'Wochentag 1 bis 7'; end if;
  perform set_config('app.vergessen', '1', true);
  foreach t in array array['households','household_members','profiles','staples','pantry','recipes','cooked','feedback','plans'] loop
    select string_agg(quote_ident(c.column_name), ',') into sp from information_schema.columns c where c.table_schema = 'public' and c.table_name = t
      and exists (select 1 from information_schema.columns s where s.table_schema = 'sicherung' and s.table_name = t || '_' || wochentag and s.column_name = c.column_name);
    wo := case when nur is null then 'true' when t = 'households' then format('id = %L', nur) else format('household_id = %L', nur) end;
    if t = 'household_members' then wo := wo || ' and user_id in (select id from auth.users)'; end if;
    if t = 'profiles' then wo := wo || ' and (user_id is null or user_id in (select id from auth.users))'; end if;
    execute format('insert into public.%I(%s) select %s from sicherung.%I where %s on conflict do nothing', t, sp, sp, t || '_' || wochentag, wo);
    get diagnostics n = row_count; erg := erg || jsonb_build_object(t, n);
  end loop;
  perform set_config('app.vergessen', '', true);
  return erg;
end $$;

revoke execute on function offen(), stand(), betreiber_schalter(boolean), on_signup(), koerper_schutz(), forget_body(), quelle_fest(), share_recipe(uuid, jsonb, text), has_plus(uuid), my_plus(uuid), betreiber_post(), betreiber_erledigt(uuid), zaehle(text), zaehle_kauf(text), betreiber_zahlen(), bump_ai_usage(uuid, int), sichern(), zurueckholen(int, uuid) from public, anon, authenticated;
grant execute on function stand(), zaehle(text) to anon, authenticated;
grant execute on function betreiber_schalter(boolean), forget_body(), share_recipe(uuid, jsonb, text), my_plus(uuid), betreiber_post(), betreiber_erledigt(uuid), betreiber_zahlen() to authenticated;
grant execute on function bump_ai_usage(uuid, int), has_plus(uuid), zaehle_kauf(text), offen() to service_role;

-- Plus gehört vom Start an dazu. Der Betreiber selbst hat es über seinen Tarif.
update app_settings set abo_on = true;
-- Ein Konto mit laufendem Browser-Abo lässt sich erst löschen, wenn das Abo beendet ist (macht die App von selbst)
create or replace function delete_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if exists (select 1 from subscriptions where user_id = auth.uid() and ((web_abo is not null and not web_ende) or (web_abo is null and web_kunde is not null))) then raise exception 'Bitte zuerst das Abo kündigen, sonst wird weiter abgebucht.'; end if;
  delete from households h where exists (select 1 from household_members m where m.household_id = h.id and m.user_id = auth.uid())
    and not exists (select 1 from household_members m where m.household_id = h.id and m.user_id <> auth.uid());
  delete from profiles where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function delete_account() from public, anon;
grant execute on function delete_account() to authenticated;
