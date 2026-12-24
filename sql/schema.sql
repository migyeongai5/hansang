-- HANSANG: fresh Supabase project only (current 5 core tables).
-- Supabase Auth and roles must already exist. Not an upgrade script.
-- Existing installs: do not run; see sql/README.md for migration guidance.
-- A transaction ensures an existing-table collision rolls back the entire script.
begin;

create table public.aichat (
    id uuid primary key default gen_random_uuid(),
    user_id text,
    question text,
    answer text,
    model text,
    created_at timestamptz default now()
);

create table public.board (
    id text primary key,
    title text,
    content text,
    category text constraint board_category_valid
        check (category in ('NOTICE', 'REVIEW', 'RECIPE')),
    created_at timestamptz default now()
);

create table public.item (
    id text primary key,
    name text,
    price integer,
    rate numeric(5, 2),
    spec jsonb constraint item_spec_is_object
        check (spec is null or jsonb_typeof(spec) = 'object'),
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

-- Member profiles (Supabase Auth creates auth.users; never store passwords here).
-- Fresh-install definition follows the current REST schema; production policies are left untouched.
create table public.hansang_profiles (
    id uuid primary key references auth.users(id),
    username text not null unique,
    full_name text not null,
    address text,
    phone text,
    role text not null default 'member' check (role in ('member', 'admin')),
    created_at timestamptz default now(),
    preference_json jsonb,
    cart_json jsonb
);

create table public.hansang_orders (
    id uuid primary key,
    customer_id uuid not null references public.hansang_profiles(id),
    quantity integer not null check (quantity between 1 and 21),
    total_price_krw integer not null,
    start_date date not null,
    meals jsonb not null check (jsonb_typeof(meals) = 'array' and jsonb_array_length(meals) = quantity),
    constraint hansang_orders_total_price_krw_check check (total_price_krw = quantity * 10000 - 1000 * jsonb_array_length(jsonb_path_query_array(meals, '$[*] ? (@.sale_percent == 10 && (@.id == "bibimbap-bowl" || @.id == "chicken-bowl" || @.id == "salmon-rice"))'))),
    status text not null default 'TEST_REQUESTED' check (status = 'TEST_REQUESTED'),
    created_at timestamptz not null default now()
);
create index hansang_orders_customer_created_idx on public.hansang_orders(customer_id, created_at desc);
alter table public.hansang_orders enable row level security;
revoke all on table public.hansang_orders from anon, authenticated;
grant select, insert on table public.hansang_orders to service_role;
alter table public.hansang_profiles enable row level security;
revoke all on table public.hansang_profiles from anon, authenticated;
grant select on table public.hansang_profiles to authenticated;
grant select, insert, update on table public.hansang_profiles to service_role;

-- All API CRUD uses the backend service role, not direct anonymous access.
alter table public.aichat enable row level security;
alter table public.board enable row level security;
alter table public.item enable row level security;
revoke all on table public.aichat, public.board, public.item from anon, authenticated;
grant select, insert, update, delete on table public.aichat, public.board, public.item to service_role;

-- Authenticated visitors can read only their own profile; updates go through the backend.
create policy hansang_profiles_read_own on public.hansang_profiles
    for select to authenticated using ((select auth.uid()) = id);

commit;
notify pgrst, 'reload schema';
