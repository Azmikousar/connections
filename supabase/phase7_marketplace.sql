-- Phase 7: Marketplace (products + orders, cash on delivery / pay at pickup)
-- Run in Supabase → SQL Editor AFTER phase1_business, phase2_media and phase6_notifications. Safe to run more than once.
-- Online payments (Razorpay etc.) are NOT part of this step; orders are paid directly to the seller.

-- ============ Products ============
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 120),
  description text check (char_length(description) <= 2000),
  category_id uuid references public.categories (id) on delete set null,
  kind text not null default 'physical' check (kind in ('physical', 'digital')),
  price numeric(12, 2) not null check (price >= 0),
  stock integer check (stock is null or stock >= 0),          -- null = unlimited
  images text[] not null default '{}' check (cardinality(images) <= 4),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists products_business_idx on public.products (business_id);
create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_created_idx on public.products (created_at desc);

alter table public.products enable row level security;

drop policy if exists "Browse products" on public.products;
create policy "Browse products"
  on public.products for select to authenticated
  using (
    active
    or exists (select 1 from public.businesses b where b.id = products.business_id and b.owner_id = auth.uid())
  );

drop policy if exists "Owners add products" on public.products;
create policy "Owners add products"
  on public.products for insert to authenticated
  with check (exists (select 1 from public.businesses b where b.id = products.business_id and b.owner_id = auth.uid()));

drop policy if exists "Owners update products" on public.products;
create policy "Owners update products"
  on public.products for update to authenticated
  using (exists (select 1 from public.businesses b where b.id = products.business_id and b.owner_id = auth.uid()))
  with check (exists (select 1 from public.businesses b where b.id = products.business_id and b.owner_id = auth.uid()));

drop policy if exists "Owners delete products" on public.products;
create policy "Owners delete products"
  on public.products for delete to authenticated
  using (exists (select 1 from public.businesses b where b.id = products.business_id and b.owner_id = auth.uid()));

-- ============ Orders ============
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products (id) on delete set null,
  business_id uuid not null references public.businesses (id) on delete cascade,
  buyer_id uuid not null references auth.users (id) on delete cascade,
  product_title text not null,
  unit_price numeric(12, 2) not null,
  quantity integer not null check (quantity between 1 and 50),
  total numeric(12, 2) not null,
  status text not null default 'new' check (status in ('new', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  payment_method text not null default 'cod' check (payment_method in ('cod')),
  delivery_name text,
  delivery_phone text,
  delivery_address text,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_buyer_idx on public.orders (buyer_id, created_at desc);
create index if not exists orders_business_idx on public.orders (business_id, created_at desc);

-- On insert: price, title, business and total come from the product (never from the client); stock is reserved.
create or replace function public.prepare_order()
returns trigger language plpgsql security definer set search_path = public as $$
declare p public.products; b public.businesses;
begin
  select * into p from public.products where id = new.product_id for update;
  if not found or not p.active then
    raise exception 'This product is no longer available';
  end if;
  select * into b from public.businesses where id = p.business_id;
  if b.status <> 'active' then
    raise exception 'This business is not taking orders right now';
  end if;
  if b.owner_id = new.buyer_id then
    raise exception 'You cannot order from your own business';
  end if;
  if p.stock is not null and p.stock < new.quantity then
    raise exception 'Not enough stock (only % left)', p.stock;
  end if;

  new.business_id := p.business_id;
  new.product_title := p.title;
  new.unit_price := p.price;
  new.total := p.price * new.quantity;
  new.status := 'new';
  new.payment_method := 'cod';
  new.updated_at := now();

  if p.stock is not null then
    update public.products set stock = stock - new.quantity where id = p.id;
  end if;
  return new;
end;
$$;

drop trigger if exists prepare_order on public.orders;
create trigger prepare_order
  before insert on public.orders
  for each row execute function public.prepare_order();

-- On update: only the status may change, and only along allowed steps.
create or replace function public.guard_order_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare is_seller boolean;
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    select exists (select 1 from public.businesses b where b.id = old.business_id and b.owner_id = auth.uid()) into is_seller;

    new.product_id := old.product_id;
    new.business_id := old.business_id;
    new.buyer_id := old.buyer_id;
    new.product_title := old.product_title;
    new.unit_price := old.unit_price;
    new.quantity := old.quantity;
    new.total := old.total;
    new.payment_method := old.payment_method;
    new.delivery_name := old.delivery_name;
    new.delivery_phone := old.delivery_phone;
    new.delivery_address := old.delivery_address;
    new.note := old.note;
    new.created_at := old.created_at;

    if new.status <> old.status then
      if is_seller then
        if not (
          (old.status = 'new' and new.status in ('confirmed', 'cancelled'))
          or (old.status = 'confirmed' and new.status in ('shipped', 'cancelled'))
          or (old.status = 'shipped' and new.status = 'delivered')
        ) then
          raise exception 'That status change is not allowed';
        end if;
      elsif old.buyer_id = auth.uid() then
        if not (old.status = 'new' and new.status = 'cancelled') then
          raise exception 'You can only cancel an order that has not been confirmed yet';
        end if;
      else
        raise exception 'Not allowed';
      end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists guard_order_update on public.orders;
create trigger guard_order_update
  before update on public.orders
  for each row execute function public.guard_order_update();

-- Cancelled orders put the stock back
create or replace function public.restore_stock()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status <> 'cancelled' and new.status = 'cancelled' and new.product_id is not null then
    update public.products set stock = stock + new.quantity where id = new.product_id and stock is not null;
  end if;
  return null;
end;
$$;

drop trigger if exists restore_stock on public.orders;
create trigger restore_stock
  after update on public.orders
  for each row execute function public.restore_stock();

alter table public.orders enable row level security;

drop policy if exists "See my orders" on public.orders;
create policy "See my orders"
  on public.orders for select to authenticated
  using (
    buyer_id = auth.uid()
    or exists (select 1 from public.businesses b where b.id = orders.business_id and b.owner_id = auth.uid())
  );

drop policy if exists "Place an order" on public.orders;
create policy "Place an order"
  on public.orders for insert to authenticated with check (buyer_id = auth.uid());

drop policy if exists "Update order status" on public.orders;
create policy "Update order status"
  on public.orders for update to authenticated
  using (
    buyer_id = auth.uid()
    or exists (select 1 from public.businesses b where b.id = orders.business_id and b.owner_id = auth.uid())
  );

-- ============ Notifications for orders ============
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('like', 'comment', 'connection_request', 'connection_accepted', 'enquiry', 'order_new', 'order_update'));

create or replace function public.notify_order()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select owner_id into owner from public.businesses where id = new.business_id;
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, actor_id, type, business_id, preview)
    values (owner, new.buyer_id, 'order_new', new.business_id, left(new.product_title || ' × ' || new.quantity, 80));
  elsif old.status <> new.status then
    if auth.uid() = new.buyer_id then
      insert into public.notifications (user_id, actor_id, type, business_id, preview)
      values (owner, new.buyer_id, 'order_update', new.business_id, left(new.product_title || ' · ' || new.status, 80));
    else
      insert into public.notifications (user_id, actor_id, type, business_id, preview)
      values (new.buyer_id, owner, 'order_update', new.business_id, left(new.product_title || ' · ' || new.status, 80));
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists notify_order on public.orders;
create trigger notify_order
  after insert or update on public.orders
  for each row execute function public.notify_order();
