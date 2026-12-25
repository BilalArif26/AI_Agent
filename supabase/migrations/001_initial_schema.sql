-- =============================================================================
-- NovaChat AI — Supabase PostgreSQL Initial Schema & RLS Migration
-- Run this script in your Supabase Dashboard -> SQL Editor
-- =============================================================================

-- Enable pgcrypto for gen_random_uuid()
create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. PROFILES
-- Stores user display metadata and subscription tier ('free' | 'pro')
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    email text unique,
    full_name text not null default 'User',
    avatar_url text,
    tier text not null default 'free' check (tier in ('free', 'pro')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
    on public.profiles for select
    using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
    on public.profiles for insert
    with check (auth.uid() = id);

drop policy if exists "Users can update their own profile metadata" on public.profiles;
create policy "Users can update their own profile metadata"
    on public.profiles for update
    using (auth.uid() = id)
    with check (auth.uid() = id and tier = (select p.tier from public.profiles p where p.id = auth.uid()));
-- Note: preventing users from self-upgrading their own `tier` column via RLS!
-- Only service_role (backend/billing webhook) can change `tier`.

-- Auto-update updated_at timestamp helper
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
    before update on public.profiles
    for each row execute function public.handle_updated_at();

-- Auto-create profile row when a new user signs up via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
    derived_name text;
begin
    derived_name := coalesce(
        nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
        nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
        nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
        'User'
    );

    insert into public.profiles (id, email, full_name, avatar_url, tier)
    values (
        new.id,
        new.email,
        derived_name,
        new.raw_user_meta_data ->> 'avatar_url',
        'free'
    )
    on conflict (id) do nothing;

    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. CONVERSATIONS
-- -----------------------------------------------------------------------------
create table if not exists public.conversations (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    title text not null default 'New chat',
    provider text not null default 'gemini',
    model_id text not null default 'gemini-3.8-flash',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_conversations_user_updated
    on public.conversations (user_id, updated_at desc);

alter table public.conversations enable row level security;

drop policy if exists "Users can view own conversations" on public.conversations;
create policy "Users can view own conversations"
    on public.conversations for select
    using (auth.uid() = user_id);

drop policy if exists "Users can insert own conversations" on public.conversations;
create policy "Users can insert own conversations"
    on public.conversations for insert
    with check (auth.uid() = user_id);

drop policy if exists "Users can update own conversations" on public.conversations;
create policy "Users can update own conversations"
    on public.conversations for update
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

drop policy if exists "Users can delete own conversations" on public.conversations;
create policy "Users can delete own conversations"
    on public.conversations for delete
    using (auth.uid() = user_id);

drop trigger if exists set_conversations_updated_at on public.conversations;
create trigger set_conversations_updated_at
    before update on public.conversations
    for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 3. MESSAGES
-- -----------------------------------------------------------------------------
create table if not exists public.messages (
    id uuid primary key default gen_random_uuid(),
    conversation_id uuid not null references public.conversations (id) on delete cascade,
    user_id uuid not null references auth.users (id) on delete cascade,
    role text not null check (role in ('user', 'assistant', 'system')),
    content text not null,
    provider text,
    model_id text,
    attachments jsonb not null default '[]'::jsonb,
    metadata jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);

create index if not exists idx_messages_conversation_created
    on public.messages (conversation_id, created_at asc);

create index if not exists idx_messages_user_created
    on public.messages (user_id, created_at desc);

alter table public.messages enable row level security;

drop policy if exists "Users can view own messages" on public.messages;
create policy "Users can view own messages"
    on public.messages for select
    using (auth.uid() = user_id);

drop policy if exists "Users can insert own messages" on public.messages;
create policy "Users can insert own messages"
    on public.messages for insert
    with check (
        auth.uid() = user_id
        and exists (
            select 1 from public.conversations c
            where c.id = conversation_id and c.user_id = auth.uid()
        )
    );

drop policy if exists "Users can delete own messages" on public.messages;
create policy "Users can delete own messages"
    on public.messages for delete
    using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 4. USAGE LOGS (Rolling 3-hour window, 20 requests per registered user)
-- -----------------------------------------------------------------------------
create table if not exists public.usage_logs (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    request_type text not null check (request_type in ('chat', 'image_gen', 'pdf_gen', 'docx_gen')),
    provider text,
    model_id text,
    tokens_estimated integer not null default 0,
    created_at timestamptz not null default now()
);

create index if not exists idx_usage_logs_user_window
    on public.usage_logs (user_id, created_at desc);

alter table public.usage_logs enable row level security;

drop policy if exists "Users can view own usage logs" on public.usage_logs;
create policy "Users can view own usage logs"
    on public.usage_logs for select
    using (auth.uid() = user_id);

-- Inserts into usage_logs are enforced by the backend using service_role
-- (or authenticated user cannot delete logs to reset quota).
drop policy if exists "Users can insert own usage logs" on public.usage_logs;
create policy "Users can insert own usage logs"
    on public.usage_logs for insert
    with check (auth.uid() = user_id);

-- No UPDATE or DELETE policy for regular users so quotas cannot be tampered with!

-- Helpful RPC function for atomic rolling-window check + count
create or replace function public.get_user_usage_window(
    p_user_id uuid,
    p_window_hours integer default 3,
    p_limit integer default 20
)
returns jsonb
language sql
security definer
set search_path = public
as $$
    with windowed as (
        select created_at
        from public.usage_logs
        where user_id = p_user_id
          and created_at >= (now() - make_interval(hours => p_window_hours))
        order by created_at asc
    ),
    stats as (
        select
            count(*)::integer as used_count,
            min(created_at) as oldest_in_window
        from windowed
    )
    select jsonb_build_object(
        'used', used_count,
        'limit', p_limit,
        'remaining', greatest(p_limit - used_count, 0),
        'window_hours', p_window_hours,
        'reset_at', case
            when used_count >= p_limit and oldest_in_window is not null
                then oldest_in_window + make_interval(hours => p_window_hours)
            when used_count > 0 and oldest_in_window is not null
                then oldest_in_window + make_interval(hours => p_window_hours)
            else null
        end
    )
    from stats;
$$;

-- Restrict RPC execution to authenticated users querying themselves or service_role
revoke all on function public.get_user_usage_window(uuid, integer, integer) from public;
grant execute on function public.get_user_usage_window(uuid, integer, integer) to service_role;

-- -----------------------------------------------------------------------------
-- 5. GENERATED FILES METADATA
-- -----------------------------------------------------------------------------
create table if not exists public.generated_files (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    conversation_id uuid references public.conversations (id) on delete set null,
    file_type text not null check (file_type in ('pdf', 'docx', 'image')),
    filename text not null,
    mime_type text not null,
    size_bytes bigint not null default 0,
    prompt text,
    created_at timestamptz not null default now()
);

create index if not exists idx_generated_files_user_created
    on public.generated_files (user_id, created_at desc);

alter table public.generated_files enable row level security;

drop policy if exists "Users can view own generated files" on public.generated_files;
create policy "Users can view own generated files"
    on public.generated_files for select
    using (auth.uid() = user_id);

drop policy if exists "Users can insert own generated files" on public.generated_files;
create policy "Users can insert own generated files"
    on public.generated_files for insert
    with check (auth.uid() = user_id);

drop policy if exists "Users can delete own generated files" on public.generated_files;
create policy "Users can delete own generated files"
    on public.generated_files for delete
    using (auth.uid() = user_id);
