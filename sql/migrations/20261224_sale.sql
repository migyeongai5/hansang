-- Historical migration (2026-12-24); already applied to Hansang production.
-- Do not rerun on the current database or a fresh schema. Review and back up first.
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
