create table if not exists public.aichat (
    id uuid primary key default gen_random_uuid(),
    user_id text,
    question text,
    answer text,
    model text,
    created_at timestamptz default now()
);

create table if not exists public.board (
    id text primary key,
    title text,
    content text,
    created_at timestamptz default now()
);

create table if not exists public.item (
    id text primary key,
    name text,
    price integer,
    rate numeric(5, 2),
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

-- Hansang 2nd stage: additive migration; existing rows remain unchanged.
-- Apply to the intended Supabase project only after reviewing the plan.
alter table public.board
    add column if not exists category text
    constraint board_category_valid
    check (category in ('NOTICE', 'REVIEW', 'RECIPE'));

-- NULL category represents legacy and test inquiry records.
-- Product specs are optional, public-facing and manually verified.
-- Example keys: sku, verified, source, allergens, microwave, frozen_storage, customs.
alter table public.item
    add column if not exists spec jsonb
    constraint item_spec_is_object
    check (spec is null or jsonb_typeof(spec) = 'object');

-- Hansang 3rd stage: request-only wholesale leads. ORDER is a SQL keyword.
-- Review before applying; no automatic insert, no change to existing rows.
create table if not exists public."order" (
    id uuid primary key,
    order_type text not null default 'WHOLESALE' check (order_type = 'WHOLESALE'),
    status text not null default 'REQUESTED' check (status in ('REQUESTED', 'CONTACTED', 'CLOSED')),
    product_id text not null,
    requested_boxes integer not null check (requested_boxes between 1 and 1000000),
    destination_country text not null,
    company_name text not null,
    business_email text not null,
    confirmed_at timestamptz not null default now()
);
alter table public."order" enable row level security;
revoke all on table public."order" from anon, authenticated;
grant insert on table public."order" to service_role;

-- Hansang 4th stage: one-person weekly/monthly meal plan (future authenticated orders).
-- Review before applying to the intended database; preview API never writes this table.
create table if not exists public.meal_plan_request (
    id uuid primary key default gen_random_uuid(),
    customer_id uuid not null,
    days integer not null check (days in (7,30)),
    start_date date not null,
    meals_per_day integer not null check (meals_per_day in (1,2,3)),
    meal_slots jsonb not null check (jsonb_typeof(meal_slots)='array' and jsonb_array_length(meal_slots)=meals_per_day),
    menu_ids jsonb not null check (jsonb_typeof(menu_ids)='array' and jsonb_array_length(menu_ids)=days*meals_per_day),
    meal_price_krw integer not null default 10000 check (meal_price_krw=10000),
    discount_percent integer not null check ((days=7 and discount_percent=5) or (days=30 and discount_percent=20)),
    total_price_krw integer not null check (total_price_krw=days*meals_per_day*meal_price_krw*(100-discount_percent)/100),
    status text not null default 'REQUESTED' check (status in ('REQUESTED','APPROVED','CANCELLED')),
    created_at timestamptz not null default now()
);
alter table public.meal_plan_request enable row level security;
revoke all on table public.meal_plan_request from anon, authenticated;
-- Do not enable customer/admin access until identity, consent and delivery workflow are verified.

-- 2026-12-24 HANSANG CLOUD CHECKOUT (run ONLY this block on existing Hansang)
-- Requires the existing hansang_profiles linked to auth.users.
begin;
alter table public.hansang_profiles
    add column if not exists preference_json jsonb,
    add column if not exists cart_json jsonb;
create table if not exists public.hansang_orders (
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
create index if not exists hansang_orders_customer_created_idx on public.hansang_orders(customer_id, created_at desc);
alter table public.hansang_orders enable row level security;
revoke all on table public.hansang_orders from anon, authenticated;
grant select, insert on table public.hansang_orders to service_role;
alter table public.hansang_profiles enable row level security;
revoke all on table public.hansang_profiles from anon, authenticated;
grant select on table public.hansang_profiles to authenticated;
grant select, insert, update on table public.hansang_profiles to service_role;
commit;
notify pgrst, 'reload schema';
-- END HANSANG CLOUD CHECKOUT


-- New Year promotion: run this block only on the existing order table.
-- Keeps the existing full-price rows; backend validates selected menu discounts.
begin;
-- Legacy production constraint was named hansang_orders_check.
alter table public.hansang_orders drop constraint if exists hansang_orders_check;
alter table public.hansang_orders drop constraint if exists hansang_orders_total_price_krw_check;
alter table public.hansang_orders add constraint hansang_orders_total_price_krw_check
    check (total_price_krw = quantity * 10000 - 1000 * jsonb_array_length(jsonb_path_query_array(meals, '$[*] ? (@.sale_percent == 10 && (@.id == "bibimbap-bowl" || @.id == "chicken-bowl" || @.id == "salmon-rice"))')));
commit;
notify pgrst, 'reload schema';

-- New Year rice cake soup collection, three regular-price sample meal kits.
insert into public.item (id,name,price,rate,spec) values
 ('tteokguk-beef','소고기 떡국 밀키트',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast","lunch","dinner"],"name_en":"Beef rice cake soup meal kit"}'::jsonb),
 ('tteokguk-sagol','사골 떡국 밀키트',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast","lunch","dinner"],"name_en":"Beef bone broth rice cake soup meal kit"}'::jsonb),
 ('tteokguk-oyster','매생이 굴 떡국 밀키트',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast","lunch","dinner"],"name_en":"Seaweed and oyster rice cake soup meal kit"}'::jsonb)
on conflict (id) do nothing;
