-- Nachbau der Teile, die Supabase mitbringt
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema extensions; create schema cron;
create extension pgcrypto schema extensions; alter database postgres set search_path = public, extensions; set search_path = public, extensions;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, encrypted_password text, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}', created_at timestamptz default now(), updated_at timestamptz, last_sign_in_at timestamptz, email_confirmed_at timestamptz);
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade, updated_at timestamptz, refreshed_at timestamp);
create table auth.identities (id uuid default gen_random_uuid(), user_id uuid references auth.users on delete cascade, identity_data jsonb, provider_id text, provider text, updated_at timestamptz);
create table auth.refresh_tokens (id bigserial, user_id text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
grant usage on schema auth, public, extensions to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
create function cron.schedule(text, text, text) returns int language sql as $$ select 1 $$;
create publication supabase_realtime;
