drop view if exists public.products_with_last_price;

drop policy if exists collection_errors_select_own on public.collection_errors;
drop policy if exists price_history_select_own on public.price_history;
drop policy if exists products_delete_own on public.products;
drop policy if exists products_update_own on public.products;
drop policy if exists products_insert_own on public.products;
drop policy if exists products_select_own on public.products;

drop table if exists public.collection_errors;
drop table if exists public.price_history;

drop trigger if exists set_products_updated_at on public.products;
drop table if exists public.products;
drop function if exists public.set_updated_at();
