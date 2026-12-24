-- Legacy/optional schema: retain existing tables and data.
-- The wholesale API still uses public."order"; preview does not write meal_plan_request.
-- Old meal-plan discounts below are historical, not current checkout policy.
begin;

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

commit;
notify pgrst, 'reload schema';
