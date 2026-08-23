-- ============================================================
-- Meide Household — Supabase schema
-- Run this in Supabase SQL Editor (Project > SQL Editor > New query)
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------- Core tables ----------

create table households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Our Home',
  created_at timestamptz not null default now()
);

create table household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member',
  created_at timestamptz not null default now(),
  unique (user_id)
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name text not null,
  type text not null check (type in ('expense','income')),
  is_bill boolean not null default false,
  created_at timestamptz not null default now()
);

create table budgets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  category_id uuid not null references categories(id) on delete cascade,
  month date not null,               -- always store as first-of-month, e.g. 2026-08-01
  amount numeric not null default 0,
  created_at timestamptz not null default now(),
  unique (category_id, month)
);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  category_id uuid references categories(id) on delete set null,
  type text not null check (type in ('expense','income')),
  amount numeric not null,
  description text,
  txn_date date not null default current_date,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table bills (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  category_id uuid references categories(id) on delete set null,
  name text not null,
  amount numeric not null default 0,
  due_day int not null check (due_day between 1 and 31),
  recurrence text not null default 'monthly' check (recurrence in ('monthly','yearly','once')),
  next_due_date date not null,
  is_paid_this_cycle boolean not null default false,
  created_at timestamptz not null default now()
);

create table inventory_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name text not null,
  unit text not null default 'unit',
  current_quantity numeric not null default 0,
  reorder_level numeric not null default 0,
  created_at timestamptz not null default now()
);

create table inventory_transactions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references inventory_items(id) on delete cascade,
  household_id uuid not null references households(id) on delete cascade,
  type text not null check (type in ('restock','consume','adjust')),
  quantity numeric not null,
  note text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- ---------- Helper function (avoids recursive RLS) ----------

create or replace function my_household_id()
returns uuid
language sql
security definer
stable
as $$
  select household_id from household_members where user_id = auth.uid() limit 1;
$$;

-- ---------- Auto-seed default categories when a household is created ----------

create or replace function seed_default_categories()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into categories (household_id, name, type, is_bill) values
    (new.id, 'Food', 'expense', false),
    (new.id, 'Rent', 'expense', true),
    (new.id, 'Electricity', 'expense', true),
    (new.id, 'Water', 'expense', true),
    (new.id, 'Internet', 'expense', true),
    (new.id, 'Airtime', 'expense', false),
    (new.id, 'Household Shopping', 'expense', false),
    (new.id, 'Vacations', 'expense', false),
    (new.id, 'School Fees', 'expense', true),
    (new.id, 'Club Fees', 'expense', true),
    (new.id, 'Other', 'expense', false),
    (new.id, 'Salary', 'income', false),
    (new.id, 'Business Income', 'income', false),
    (new.id, 'Other Income', 'income', false);
  return new;
end;
$$;

create trigger trg_seed_categories
  after insert on households
  for each row execute function seed_default_categories();

-- ---------- Household setup functions (avoid RLS chicken-and-egg on first insert) ----------
-- These bypass RLS internally so a brand-new user can create a household and their own
-- membership row in one atomic step, without needing to already be a member to "see" it back.

create or replace function create_household(household_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
begin
  insert into households (name) values (coalesce(nullif(trim(household_name), ''), 'Our Home'))
  returning id into new_id;

  insert into household_members (household_id, user_id, role)
  values (new_id, auth.uid(), 'owner');

  return new_id;
end;
$$;

create or replace function join_household(invite_code uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  target_id uuid;
begin
  select id into target_id from households where id = invite_code;
  if target_id is null then
    raise exception 'Household not found';
  end if;

  insert into household_members (household_id, user_id, role)
  values (target_id, auth.uid(), 'member');

  return target_id;
end;
$$;

grant execute on function create_household(text) to authenticated;
grant execute on function join_household(uuid) to authenticated;

-- ============================================================
-- Row Level Security
-- ============================================================

alter table households enable row level security;
alter table household_members enable row level security;
alter table categories enable row level security;
alter table budgets enable row level security;
alter table transactions enable row level security;
alter table bills enable row level security;
alter table inventory_items enable row level security;
alter table inventory_transactions enable row level security;

-- households
create policy "select own household" on households
  for select using (id = my_household_id());
create policy "any authed user can create a household" on households
  for insert with check (auth.uid() is not null);

-- household_members
create policy "select members of own household" on household_members
  for select using (household_id = my_household_id());
create policy "user can insert own membership row" on household_members
  for insert with check (user_id = auth.uid());

-- categories
create policy "household can read categories" on categories
  for select using (household_id = my_household_id());
create policy "household can write categories" on categories
  for insert with check (household_id = my_household_id());
create policy "household can update categories" on categories
  for update using (household_id = my_household_id());
create policy "household can delete categories" on categories
  for delete using (household_id = my_household_id());

-- budgets
create policy "household can read budgets" on budgets
  for select using (household_id = my_household_id());
create policy "household can write budgets" on budgets
  for insert with check (household_id = my_household_id());
create policy "household can update budgets" on budgets
  for update using (household_id = my_household_id());
create policy "household can delete budgets" on budgets
  for delete using (household_id = my_household_id());

-- transactions
create policy "household can read transactions" on transactions
  for select using (household_id = my_household_id());
create policy "household can write transactions" on transactions
  for insert with check (household_id = my_household_id());
create policy "household can update transactions" on transactions
  for update using (household_id = my_household_id());
create policy "household can delete transactions" on transactions
  for delete using (household_id = my_household_id());

-- bills
create policy "household can read bills" on bills
  for select using (household_id = my_household_id());
create policy "household can write bills" on bills
  for insert with check (household_id = my_household_id());
create policy "household can update bills" on bills
  for update using (household_id = my_household_id());
create policy "household can delete bills" on bills
  for delete using (household_id = my_household_id());

-- inventory_items
create policy "household can read inventory" on inventory_items
  for select using (household_id = my_household_id());
create policy "household can write inventory" on inventory_items
  for insert with check (household_id = my_household_id());
create policy "household can update inventory" on inventory_items
  for update using (household_id = my_household_id());
create policy "household can delete inventory" on inventory_items
  for delete using (household_id = my_household_id());

-- inventory_transactions
create policy "household can read inventory txns" on inventory_transactions
  for select using (household_id = my_household_id());
create policy "household can write inventory txns" on inventory_transactions
  for insert with check (household_id = my_household_id());
