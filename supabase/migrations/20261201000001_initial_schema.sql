create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  url text not null unique,
  store text not null check (store in ('kabum')),
  target_price_cents integer not null check (target_price_cents > 0),
  title text,
  active boolean not null default true,
  last_alerted_at timestamptz,
  last_alerted_price_cents integer check (last_alerted_price_cents >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_products_user_id on public.products (user_id);

create trigger set_products_updated_at
  before update on public.products
  for each row
  execute function public.set_updated_at();

create table public.price_history (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  price_cents integer not null check (price_cents >= 0),
  currency text not null default 'BRL',
  available boolean not null,
  collected_at timestamptz not null default now()
);

create index idx_price_history_product_collected_at
  on public.price_history (product_id, collected_at desc);

create table public.collection_errors (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  store text not null check (store in ('kabum')),
  error_type text not null,
  error_message text not null,
  occurred_at timestamptz not null default now()
);

create index idx_collection_errors_product_occurred_at
  on public.collection_errors (product_id, occurred_at desc);

create view public.products_with_last_price
with (security_invoker = true) as
select
  p.id,
  p.user_id,
  p.url,
  p.store,
  p.target_price_cents,
  p.title,
  p.active,
  p.last_alerted_at,
  p.last_alerted_price_cents,
  p.created_at,
  p.updated_at,
  lp.price_cents as last_price_cents,
  lp.currency as last_price_currency,
  lp.available as last_price_available,
  lp.collected_at as last_collected_at
from public.products p
left join lateral (
  select
    ph.price_cents,
    ph.currency,
    ph.available,
    ph.collected_at
  from public.price_history ph
  where ph.product_id = p.id
  order by ph.collected_at desc
  limit 1
) lp on true;

alter table public.products enable row level security;
alter table public.price_history enable row level security;
alter table public.collection_errors enable row level security;

revoke all on table public.products, public.price_history, public.collection_errors from anon, authenticated;
revoke all on table public.products_with_last_price from anon, authenticated;

grant select, insert, update, delete on table public.products to authenticated;
grant select on table public.price_history, public.collection_errors, public.products_with_last_price to authenticated;
grant all on table public.products, public.price_history, public.collection_errors, public.products_with_last_price to service_role;

create policy products_select_own
  on public.products
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy products_insert_own
  on public.products
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy products_update_own
  on public.products
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy products_delete_own
  on public.products
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

create policy price_history_select_own
  on public.price_history
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.products p
      where p.id = price_history.product_id
        and p.user_id = (select auth.uid())
    )
  );

create policy collection_errors_select_own
  on public.collection_errors
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.products p
      where p.id = collection_errors.product_id
        and p.user_id = (select auth.uid())
    )
  );
