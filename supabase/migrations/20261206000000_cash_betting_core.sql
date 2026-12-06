-- Electoral-Bet core schema. Apply with Supabase migrations after reviewing
-- licensing, provider, and jurisdiction configuration for the deployment.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  country_code text not null default 'NG' check (country_code = 'NG'),
  date_of_birth date,
  age_verified boolean not null default false,
  kyc_status text not null default 'UNVERIFIED' check (kyc_status in ('UNVERIFIED','PENDING','VERIFIED','REJECTED','REVIEW')),
  kyc_provider text,
  kyc_reference text,
  role text not null default 'USER' check (role in ('USER','ADMIN')),
  daily_deposit_limit_kobo bigint not null default 0 check (daily_deposit_limit_kobo >= 0),
  self_excluded_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  balance_kobo bigint not null default 0 check (balance_kobo >= 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  type text not null check (type in ('DEPOSIT','WITHDRAWAL','BET_STAKE','BET_PAYOUT','REFUND')),
  amount_kobo bigint not null check (amount_kobo > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  reference text not null unique,
  provider text,
  provider_reference text unique,
  status text not null default 'PENDING' check (status in ('PENDING','SUCCESS','FAILED','REVERSED')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('PRESIDENTIAL','GOVERNORSHIP','NATIONAL_ASSEMBLY')),
  state_code text,
  election_date timestamptz not null,
  status text not null default 'UPCOMING' check (status in ('UPCOMING','LIVE','SUSPENDED','SETTLED')),
  source_name text not null default 'INEC Election Calendar',
  source_url text not null,
  source_checked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check ((category = 'GOVERNORSHIP' and state_code is not null) or (category <> 'GOVERNORSHIP' and state_code is null))
);

create table if not exists public.markets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null,
  market_type text not null,
  status text not null default 'SUSPENDED' check (status in ('DRAFT','OPEN','SUSPENDED','SETTLED','VOID')),
  is_suspended boolean not null default true,
  max_exposure_kobo bigint check (max_exposure_kobo is null or max_exposure_kobo >= 0),
  resolution_method text not null,
  resolution_source text not null,
  settled_outcome_id uuid,
  declaration_reference text,
  returning_officer_name text,
  declaration_source_url text,
  settled_at timestamptz,
  created_at timestamptz not null default now(),
  unique (event_id, market_type, title)
);

create table if not exists public.outcomes (
  id uuid primary key default gen_random_uuid(),
  market_id uuid not null references public.markets(id) on delete cascade,
  outcome_label text not null,
  candidate_name text,
  running_mate text,
  party_code text,
  party_name text,
  source_name text not null default 'INEC Official Candidate List',
  odds numeric(8,3) check (odds is null or odds >= 1.001),
  odds_source text,
  odds_updated_at timestamptz,
  total_liability_kobo bigint not null default 0 check (total_liability_kobo >= 0),
  is_winner boolean,
  source_url text not null,
  created_at timestamptz not null default now(),
  unique (market_id, outcome_label)
);

alter table public.markets drop constraint if exists markets_settled_outcome_id_fkey;
alter table public.markets add constraint markets_settled_outcome_id_fkey foreign key (settled_outcome_id) references public.outcomes(id) on delete set null;

create table if not exists public.bet_slips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  stake_kobo bigint not null check (stake_kobo > 0),
  total_odds numeric(14,6) not null check (total_odds >= 1),
  potential_payout_kobo bigint not null check (potential_payout_kobo >= stake_kobo),
  status text not null default 'OPEN' check (status in ('OPEN','WON','LOST','VOID')),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create table if not exists public.bet_selections (
  id uuid primary key default gen_random_uuid(),
  bet_slip_id uuid not null references public.bet_slips(id) on delete cascade,
  outcome_id uuid not null references public.outcomes(id) on delete restrict,
  market_id uuid not null references public.markets(id) on delete restrict,
  locked_odds numeric(8,3) not null check (locked_odds >= 1.001),
  status text not null default 'PENDING' check (status in ('PENDING','WON','LOST','VOID')),
  created_at timestamptz not null default now(),
  unique (bet_slip_id, market_id)
);

create table if not exists public.kyc_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null,
  provider_reference text,
  document_type text not null check (document_type in ('NIN','BVN')),
  status text not null default 'PENDING' check (status in ('PENDING','VERIFIED','FAILED','REVIEW')),
  age_verified boolean not null default false,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.payout_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  paystack_recipient_code text not null unique,
  bank_code text not null,
  account_last4 text not null check (account_last4 ~ '^[0-9]{4}$'),
  account_name text not null,
  created_at timestamptz not null default now(),
  unique (user_id, paystack_recipient_code)
);

create table if not exists public.responsible_gambling_limits (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  daily_stake_limit_kobo bigint check (daily_stake_limit_kobo is null or daily_stake_limit_kobo >= 0),
  weekly_stake_limit_kobo bigint check (weekly_stake_limit_kobo is null or weekly_stake_limit_kobo >= 0),
  monthly_stake_limit_kobo bigint check (monthly_stake_limit_kobo is null or monthly_stake_limit_kobo >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles(id) on delete restrict,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists transactions_user_created_idx on public.transactions(user_id, created_at desc);
create index if not exists bet_slips_user_created_idx on public.bet_slips(user_id, created_at desc);
create index if not exists bet_selections_market_idx on public.bet_selections(market_id, status);
create index if not exists events_date_idx on public.events(election_date);
create unique index if not exists events_title_date_uq on public.events(title,election_date);
create index if not exists markets_event_idx on public.markets(event_id, status);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMIN') $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  insert into public.profiles(id, email, display_name) values (new.id, new.email, nullif(new.raw_user_meta_data->>'display_name','')) on conflict (id) do nothing;
  insert into public.wallets(user_id) values (new.id) on conflict (user_id) do nothing;
  insert into public.responsible_gambling_limits(user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_electoral_bet on auth.users;
create trigger on_auth_user_created_electoral_bet after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.create_paystack_deposit(p_user_id uuid, p_amount_kobo bigint, p_reference text)
returns uuid language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid := p_user_id; v_id uuid; v_limit bigint; v_today bigint;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Service role required'; end if;
  if v_user is null then raise exception 'Account required'; end if;
  if p_amount_kobo is null or p_amount_kobo <= 0 or p_reference !~ '^[A-Za-z0-9=.\-]{8,100}$' then raise exception 'Invalid deposit request'; end if;
  select daily_deposit_limit_kobo into v_limit from public.profiles where id=v_user and age_verified and kyc_status='VERIFIED' and (self_excluded_until is null or self_excluded_until <= now()) for update;
  if not found then raise exception 'Verified 18+ account required'; end if;
  if v_limit <= 0 then raise exception 'Deposits are disabled until an account deposit limit is configured'; end if;
  select coalesce(sum(amount_kobo),0) into v_today from public.transactions where user_id=v_user and type='DEPOSIT' and status in ('PENDING','SUCCESS') and (created_at at time zone 'Africa/Lagos')::date=(now() at time zone 'Africa/Lagos')::date;
  if v_today + p_amount_kobo > v_limit then raise exception 'Daily deposit limit exceeded'; end if;
  insert into public.transactions(user_id,type,amount_kobo,reference,provider,provider_reference,status)
  values(v_user,'DEPOSIT',p_amount_kobo,p_reference,'PAYSTACK',p_reference,'PENDING') returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.apply_paystack_deposit(p_reference text, p_verified_amount_kobo bigint)
returns boolean language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_tx public.transactions%rowtype;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Service role required'; end if;
  select * into v_tx from public.transactions where provider='PAYSTACK' and provider_reference=p_reference and type='DEPOSIT' for update;
  if not found then raise exception 'Deposit reference not found'; end if;
  if v_tx.status='SUCCESS' then return false; end if;
  if v_tx.status <> 'PENDING' or v_tx.amount_kobo <> p_verified_amount_kobo then raise exception 'Deposit amount or status mismatch'; end if;
  update public.transactions set status='SUCCESS', settled_at=now() where id=v_tx.id;
  update public.wallets set balance_kobo=balance_kobo + v_tx.amount_kobo, updated_at=now() where user_id=v_tx.user_id;
  return true;
end;
$$;

create or replace function public.place_bet_atomic(p_user_id uuid, p_stake_kobo bigint, p_selections jsonb, p_accept_odds_changes boolean default false)
returns uuid language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user uuid := p_user_id; v_wallet bigint; v_profile public.profiles%rowtype;
  v_count integer; v_total_odds numeric(14,6) := 1; v_payout bigint;
  v_slip uuid; v_reference text; v_sel record; v_current_odds numeric(8,3); v_odds_updated_at timestamptz;
  v_limits public.responsible_gambling_limits%rowtype; v_used bigint; v_day_start timestamptz; v_week_start timestamptz; v_month_start timestamptz;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Service role required'; end if;
  if v_user is null then raise exception 'Account required'; end if;
  if p_stake_kobo is null or p_stake_kobo <= 0 or jsonb_typeof(p_selections) <> 'array' then raise exception 'Invalid bet request'; end if;
  v_count := jsonb_array_length(p_selections);
  if v_count < 1 or v_count > 10 then raise exception 'A slip must contain between 1 and 10 selections'; end if;
  select * into v_profile from public.profiles where id=v_user for update;
  if not found or not v_profile.age_verified or v_profile.kyc_status <> 'VERIFIED' or (v_profile.self_excluded_until is not null and v_profile.self_excluded_until > now()) then raise exception 'Verified, eligible account required'; end if;
  select balance_kobo into v_wallet from public.wallets where user_id=v_user for update;
  if not found or v_wallet < p_stake_kobo then raise exception 'Insufficient wallet balance'; end if;
  select * into v_limits from public.responsible_gambling_limits where user_id=v_user for update;
  v_day_start := date_trunc('day',now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
  v_week_start := date_trunc('week',now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
  v_month_start := date_trunc('month',now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
  if v_limits.daily_stake_limit_kobo is not null then
    select coalesce(sum(amount_kobo),0) into v_used from public.transactions where user_id=v_user and type='BET_STAKE' and status='SUCCESS' and created_at>=v_day_start;
    if v_used+p_stake_kobo>v_limits.daily_stake_limit_kobo then raise exception 'Daily stake limit exceeded'; end if;
  end if;
  if v_limits.weekly_stake_limit_kobo is not null then
    select coalesce(sum(amount_kobo),0) into v_used from public.transactions where user_id=v_user and type='BET_STAKE' and status='SUCCESS' and created_at>=v_week_start;
    if v_used+p_stake_kobo>v_limits.weekly_stake_limit_kobo then raise exception 'Weekly stake limit exceeded'; end if;
  end if;
  if v_limits.monthly_stake_limit_kobo is not null then
    select coalesce(sum(amount_kobo),0) into v_used from public.transactions where user_id=v_user and type='BET_STAKE' and status='SUCCESS' and created_at>=v_month_start;
    if v_used+p_stake_kobo>v_limits.monthly_stake_limit_kobo then raise exception 'Monthly stake limit exceeded'; end if;
  end if;
  if exists(select 1 from (select (x->>'market_id')::uuid market_id from jsonb_array_elements(p_selections) x group by 1 having count(*)>1) d) then raise exception 'Only one selection per market is allowed'; end if;
  for v_sel in select (x->>'outcome_id')::uuid outcome_id,(x->>'market_id')::uuid market_id,nullif(x->>'odds','')::numeric submitted_odds from jsonb_array_elements(p_selections) x loop
    select o.odds,o.odds_updated_at into v_current_odds,v_odds_updated_at from public.outcomes o join public.markets m on m.id=o.market_id join public.events e on e.id=m.event_id
    where o.id=v_sel.outcome_id and o.market_id=v_sel.market_id and o.odds_source='OPERATOR' and o.odds_updated_at is not null and m.status='OPEN' and not m.is_suspended and e.status in ('UPCOMING','LIVE') for update of m,o;
    if not found or v_current_odds is null or v_odds_updated_at is null then raise exception 'A selected market is unavailable'; end if;
    if not p_accept_odds_changes and (v_sel.submitted_odds is null or v_sel.submitted_odds <> v_current_odds) then raise exception 'Odds changed; review the slip and accept changes'; end if;
    v_total_odds := v_total_odds * v_current_odds;
  end loop;
  v_payout := floor(p_stake_kobo * v_total_odds)::bigint;
  if v_payout < p_stake_kobo then raise exception 'Invalid payout'; end if;
  for v_sel in select (x->>'outcome_id')::uuid outcome_id,(x->>'market_id')::uuid market_id from jsonb_array_elements(p_selections) x loop
    if exists(select 1 from public.markets m join public.outcomes o on o.market_id=m.id where m.id=v_sel.market_id and o.id=v_sel.outcome_id and m.max_exposure_kobo is not null and (o.total_liability_kobo + v_payout > m.max_exposure_kobo)) then raise exception 'Market exposure limit reached'; end if;
  end loop;
  v_reference := 'BET-' || replace(gen_random_uuid()::text,'-','');
  insert into public.bet_slips(user_id,stake_kobo,total_odds,potential_payout_kobo,status) values(v_user,p_stake_kobo,v_total_odds,v_payout,'OPEN') returning id into v_slip;
  for v_sel in select (x->>'outcome_id')::uuid outcome_id,(x->>'market_id')::uuid market_id from jsonb_array_elements(p_selections) x loop
    select odds into v_current_odds from public.outcomes where id=v_sel.outcome_id for update;
    insert into public.bet_selections(bet_slip_id,outcome_id,market_id,locked_odds) values(v_slip,v_sel.outcome_id,v_sel.market_id,v_current_odds);
    update public.outcomes set total_liability_kobo=total_liability_kobo + v_payout where id=v_sel.outcome_id;
  end loop;
  update public.wallets set balance_kobo=balance_kobo-p_stake_kobo,updated_at=now() where user_id=v_user;
  insert into public.transactions(user_id,type,amount_kobo,reference,status,metadata,settled_at) values(v_user,'BET_STAKE',p_stake_kobo,v_reference,'SUCCESS',jsonb_build_object('bet_slip_id',v_slip),now());
  return v_slip;
end;
$$;

create or replace function public.settle_market_by_inec(p_market_id uuid, p_winning_outcome_id uuid, p_declaration_reference text, p_returning_officer_name text, p_source_url text)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_market public.markets%rowtype; v_admin uuid := auth.uid(); v_slip record;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if coalesce(p_declaration_reference,'')='' or coalesce(trim(p_returning_officer_name),'')='' or coalesce(p_source_url,'') !~* '^https://([a-z0-9-]+\.)*inecnigeria\.org/' then raise exception 'Returning Officer name, official INEC declaration reference and URL required'; end if;
  select * into v_market from public.markets where id=p_market_id for update;
  if not found or v_market.status='SETTLED' then raise exception 'Market cannot be settled'; end if;
  if not exists(select 1 from public.outcomes where id=p_winning_outcome_id and market_id=p_market_id) then raise exception 'Winning outcome does not belong to this market'; end if;
  update public.markets set status='SETTLED',is_suspended=true,settled_outcome_id=p_winning_outcome_id,declaration_reference=p_declaration_reference,returning_officer_name=trim(p_returning_officer_name),declaration_source_url=p_source_url,settled_at=now() where id=p_market_id;
  update public.outcomes set is_winner=(id=p_winning_outcome_id) where market_id=p_market_id;
  update public.bet_selections set status=case when outcome_id=p_winning_outcome_id then 'WON' else 'LOST' end where market_id=p_market_id and status='PENDING';
  for v_slip in select b.id,b.user_id,b.status,b.potential_payout_kobo from public.bet_slips b join public.bet_selections s on s.bet_slip_id=b.id where s.market_id=p_market_id and b.status='OPEN' for update of b loop
    if exists(select 1 from public.bet_selections where bet_slip_id=v_slip.id and status='LOST') then
      update public.outcomes o set total_liability_kobo=greatest(0,o.total_liability_kobo-v_slip.potential_payout_kobo)
      from public.bet_selections s where s.bet_slip_id=v_slip.id and s.market_id<>p_market_id and s.status='PENDING' and o.id=s.outcome_id;
      update public.bet_slips set status='LOST',settled_at=now() where id=v_slip.id;
    elsif not exists(select 1 from public.bet_selections where bet_slip_id=v_slip.id and status='PENDING') then
      update public.bet_slips set status='WON',settled_at=now() where id=v_slip.id;
      update public.wallets set balance_kobo=balance_kobo+v_slip.potential_payout_kobo,updated_at=now() where user_id=v_slip.user_id;
      insert into public.transactions(user_id,type,amount_kobo,reference,status,metadata,settled_at) values(v_slip.user_id,'BET_PAYOUT',v_slip.potential_payout_kobo,'PAY-'||replace(gen_random_uuid()::text,'-',''),'SUCCESS',jsonb_build_object('bet_slip_id',v_slip.id),now());
    end if;
  end loop;
  update public.outcomes o set total_liability_kobo=0 from public.markets m where m.id=p_market_id and o.market_id=m.id;
  insert into public.admin_audit_log(admin_id,action,entity_type,entity_id,details) values(v_admin,'SETTLE_INEC_MARKET','market',p_market_id,jsonb_build_object('winning_outcome_id',p_winning_outcome_id,'declaration_reference',p_declaration_reference,'returning_officer_name',trim(p_returning_officer_name),'source_url',p_source_url));
end;
$$;

create or replace function public.fail_paystack_deposit(p_reference text, p_reason text default 'Initialization failed')
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Service role required'; end if;
  update public.transactions set status='FAILED', settled_at=now(), metadata=jsonb_build_object('failure_reason',left(coalesce(p_reason,'Initialization failed'),160))
  where provider='PAYSTACK' and provider_reference=p_reference and type='DEPOSIT' and status='PENDING';
end;
$$;

create or replace function public.create_paystack_withdrawal(p_user_id uuid, p_amount_kobo bigint, p_reference text, p_recipient_code text, p_bank_code text, p_account_last4 text, p_account_name text)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_balance bigint;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Service role required'; end if;
  if p_amount_kobo is null or p_amount_kobo <= 0 then raise exception 'Invalid withdrawal amount'; end if;
  perform 1 from public.profiles where id=p_user_id and age_verified and kyc_status='VERIFIED' for update;
  if not found then raise exception 'Verified 18+ account required'; end if;
  select balance_kobo into v_balance from public.wallets where user_id=p_user_id for update;
  if not found or v_balance < p_amount_kobo then raise exception 'Insufficient wallet balance'; end if;
  insert into public.payout_accounts(user_id,paystack_recipient_code,bank_code,account_last4,account_name)
  values(p_user_id,p_recipient_code,p_bank_code,p_account_last4,p_account_name)
  on conflict(user_id,paystack_recipient_code) do update set account_last4=excluded.account_last4,account_name=excluded.account_name;
  update public.wallets set balance_kobo=balance_kobo-p_amount_kobo,updated_at=now() where user_id=p_user_id;
  insert into public.transactions(user_id,type,amount_kobo,reference,provider,provider_reference,status,metadata)
  values(p_user_id,'WITHDRAWAL',p_amount_kobo,p_reference,'PAYSTACK',p_reference,'PENDING',jsonb_build_object('recipient_code',p_recipient_code,'account_last4',p_account_last4));
end;
$$;

create or replace function public.complete_paystack_withdrawal(p_reference text, p_status text)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_tx public.transactions%rowtype;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Service role required'; end if;
  if p_status not in ('SUCCESS','FAILED','REVERSED') then raise exception 'Invalid transfer status'; end if;
  select * into v_tx from public.transactions where provider='PAYSTACK' and provider_reference=p_reference and type='WITHDRAWAL' for update;
  if not found then raise exception 'Withdrawal reference not found'; end if;
  if v_tx.status=p_status then return; end if;
  if v_tx.status='PENDING' and p_status in ('SUCCESS','FAILED') then
    update public.transactions set status=p_status,settled_at=now() where id=v_tx.id;
    if p_status='FAILED' then update public.wallets set balance_kobo=balance_kobo+v_tx.amount_kobo,updated_at=now() where user_id=v_tx.user_id; end if;
    return;
  end if;
  if v_tx.status='SUCCESS' and p_status='REVERSED' then
    update public.transactions set status='REVERSED',settled_at=now() where id=v_tx.id;
    update public.wallets set balance_kobo=balance_kobo+v_tx.amount_kobo,updated_at=now() where user_id=v_tx.user_id;
    return;
  end if;
  if v_tx.status in ('FAILED','REVERSED') then return; end if;
  raise exception 'Invalid withdrawal status transition';
end;
$$;

create or replace function public.record_paystack_transfer_code(p_reference text, p_transfer_code text)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Service role required'; end if;
  update public.transactions set metadata=metadata || jsonb_build_object('transfer_code',p_transfer_code)
  where provider='PAYSTACK' and provider_reference=p_reference and type='WITHDRAWAL' and status='PENDING';
  if not found then raise exception 'Pending withdrawal not found'; end if;
end;
$$;

create or replace function public.complete_prembly_kyc(p_user_id uuid, p_provider_reference text, p_document_type text, p_verified boolean, p_age_verified boolean)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_status text := case when p_verified and p_age_verified then 'VERIFIED' when p_verified then 'REVIEW' else 'REJECTED' end;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Service role required'; end if;
  if p_document_type not in ('NIN','BVN') then raise exception 'Unsupported document type'; end if;
  insert into public.kyc_verifications(user_id,provider,provider_reference,document_type,status,age_verified,completed_at)
  values(p_user_id,'PREMBLY',nullif(p_provider_reference,''),p_document_type,v_status,p_verified and p_age_verified,now());
  update public.profiles set kyc_provider='PREMBLY',kyc_reference=nullif(p_provider_reference,''),kyc_status=v_status,age_verified=(p_verified and p_age_verified),daily_deposit_limit_kobo=case when p_verified and p_age_verified and daily_deposit_limit_kobo=0 then 10000000 else daily_deposit_limit_kobo end,updated_at=now() where id=p_user_id;
end;
$$;

create or replace function public.set_daily_deposit_limit(p_user_id uuid, p_limit_kobo bigint)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_admin uuid := auth.uid(); v_status text; v_age_verified boolean;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if p_limit_kobo is null or p_limit_kobo < 0 then raise exception 'Deposit limit must be zero or greater'; end if;
  select kyc_status,age_verified into v_status,v_age_verified from public.profiles where id=p_user_id for update;
  if not found then raise exception 'Account not found'; end if;
  if (v_status<>'VERIFIED' or not v_age_verified) and p_limit_kobo<>0 then raise exception 'Unverified accounts must keep a zero deposit limit'; end if;
  update public.profiles set daily_deposit_limit_kobo=p_limit_kobo,updated_at=now() where id=p_user_id;
  insert into public.admin_audit_log(admin_id,action,entity_type,entity_id,details)
  values(v_admin,'SET_DAILY_DEPOSIT_LIMIT','profile',p_user_id,jsonb_build_object('daily_deposit_limit_kobo',p_limit_kobo));
end;
$$;

create or replace function public.create_election_event(p_title text,p_category text,p_state_code text,p_election_date timestamptz,p_source_url text)
returns uuid language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_admin uuid := auth.uid(); v_id uuid;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if p_category not in ('PRESIDENTIAL','GOVERNORSHIP','NATIONAL_ASSEMBLY') or coalesce(trim(p_title),'')='' or p_election_date is null then raise exception 'Event details are incomplete'; end if;
  if (p_category='GOVERNORSHIP' and coalesce(trim(p_state_code),'')='') or (p_category<>'GOVERNORSHIP' and nullif(trim(p_state_code),'') is not null) then raise exception 'State is required only for governorship events'; end if;
  if coalesce(p_source_url,'') !~* '^https://([a-z0-9-]+\.)*inecnigeria\.org/' then raise exception 'Use an official INEC source URL'; end if;
  insert into public.events(title,category,state_code,election_date,status,source_name,source_url)
  values(trim(p_title),p_category,nullif(trim(p_state_code),''),p_election_date,'UPCOMING','INEC Election Calendar',trim(p_source_url))
  on conflict(title,election_date) do update set category=excluded.category,state_code=excluded.state_code,source_name=excluded.source_name,source_url=excluded.source_url
  returning id into v_id;
  insert into public.admin_audit_log(admin_id,action,entity_type,entity_id,details) values(v_admin,'CREATE_OR_UPDATE_EVENT','event',v_id,jsonb_build_object('category',p_category,'state_code',p_state_code,'election_date',p_election_date,'source_url',p_source_url));
  return v_id;
end;
$$;

create or replace function public.create_election_market(p_event_id uuid,p_title text,p_market_type text,p_resolution_method text)
returns uuid language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_admin uuid := auth.uid(); v_id uuid; v_source text;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if coalesce(trim(p_title),'')='' or coalesce(trim(p_market_type),'')='' or coalesce(trim(p_resolution_method),'')='' then raise exception 'Market title, type, and resolution rules are required'; end if;
  select source_url into v_source from public.events where id=p_event_id for update;
  if not found then raise exception 'Election event not found'; end if;
  insert into public.markets(event_id,title,market_type,status,is_suspended,resolution_method,resolution_source)
  values(p_event_id,trim(p_title),trim(p_market_type),'DRAFT',true,trim(p_resolution_method),v_source)
  on conflict(event_id,market_type,title) do update set resolution_method=excluded.resolution_method,resolution_source=excluded.resolution_source
  returning id into v_id;
  insert into public.admin_audit_log(admin_id,action,entity_type,entity_id,details) values(v_admin,'CREATE_OR_UPDATE_MARKET','market',v_id,jsonb_build_object('event_id',p_event_id,'title',p_title,'market_type',p_market_type,'resolution_method',p_resolution_method));
  return v_id;
end;
$$;

create or replace function public.add_market_outcome(p_market_id uuid,p_outcome_label text,p_candidate_name text,p_party_code text,p_source_url text,p_initial_odds numeric default null)
returns uuid language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_admin uuid := auth.uid(); v_id uuid;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if coalesce(trim(p_outcome_label),'')='' or coalesce(p_source_url,'') !~* '^https://([a-z0-9-]+\.)*inecnigeria\.org/' then raise exception 'Outcome label and official INEC source are required'; end if;
  if p_initial_odds is not null and p_initial_odds < 1.001 then raise exception 'Decimal odds must be at least 1.001'; end if;
  perform 1 from public.markets where id=p_market_id and status not in ('SETTLED','VOID') for update;
  if not found then raise exception 'Market cannot accept outcomes'; end if;
  insert into public.outcomes(market_id,outcome_label,candidate_name,party_code,odds,odds_source,odds_updated_at,source_url)
  values(p_market_id,trim(p_outcome_label),nullif(trim(p_candidate_name),''),nullif(trim(p_party_code),''),p_initial_odds,case when p_initial_odds is null then null else 'OPERATOR' end,case when p_initial_odds is null then null else now() end,trim(p_source_url))
  on conflict(market_id,outcome_label) do update set candidate_name=excluded.candidate_name,party_code=excluded.party_code,source_url=excluded.source_url,odds=coalesce(excluded.odds,outcomes.odds),odds_source=coalesce(excluded.odds_source,outcomes.odds_source),odds_updated_at=coalesce(excluded.odds_updated_at,outcomes.odds_updated_at)
  returning id into v_id;
  update public.markets set status='SUSPENDED',is_suspended=true where id=p_market_id;
  insert into public.admin_audit_log(admin_id,action,entity_type,entity_id,details) values(v_admin,'ADD_OR_UPDATE_OUTCOME','outcome',v_id,jsonb_build_object('market_id',p_market_id,'label',p_outcome_label,'source_url',p_source_url));
  return v_id;
end;
$$;

create or replace function public.set_outcome_odds(p_outcome_id uuid,p_odds numeric)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_admin uuid := auth.uid(); v_market_id uuid; v_old_odds numeric;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if p_odds is null or p_odds < 1.001 then raise exception 'Decimal odds must be at least 1.001'; end if;
  select market_id,odds into v_market_id,v_old_odds from public.outcomes where id=p_outcome_id for update;
  if not found or not exists(select 1 from public.markets where id=v_market_id and status not in ('SETTLED','VOID')) then raise exception 'Market cannot be repriced'; end if;
  update public.outcomes set odds=p_odds,odds_source='OPERATOR',odds_updated_at=now() where id=p_outcome_id;
  insert into public.admin_audit_log(admin_id,action,entity_type,entity_id,details) values(v_admin,'SET_OUTCOME_ODDS','outcome',p_outcome_id,jsonb_build_object('market_id',v_market_id,'previous_odds',v_old_odds,'new_odds',p_odds));
end;
$$;

create or replace function public.set_market_suspended(p_market_id uuid,p_suspended boolean)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_admin uuid := auth.uid(); v_status text; v_event_status text; v_count integer;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  select m.status,e.status into v_status,v_event_status from public.markets m join public.events e on e.id=m.event_id where m.id=p_market_id for update of m;
  if not found or v_status in ('SETTLED','VOID') then raise exception 'Market cannot be changed'; end if;
  if p_suspended then
    update public.markets set status='SUSPENDED',is_suspended=true where id=p_market_id;
  else
    if v_event_status not in ('UPCOMING','LIVE') then raise exception 'Election event is not open for betting'; end if;
    select count(*) into v_count from public.outcomes where market_id=p_market_id and odds is not null and odds_source='OPERATOR' and odds_updated_at is not null;
    if v_count < 2 or exists(select 1 from public.outcomes where market_id=p_market_id and (odds is null or odds_source is distinct from 'OPERATOR' or odds_updated_at is null)) then raise exception 'Every market outcome needs an operator price before opening'; end if;
    update public.markets set status='OPEN',is_suspended=false where id=p_market_id;
  end if;
  insert into public.admin_audit_log(admin_id,action,entity_type,entity_id,details) values(v_admin,case when p_suspended then 'SUSPEND_MARKET' else 'OPEN_MARKET' end,'market',p_market_id,jsonb_build_object('suspended',p_suspended));
end;
$$;

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.transactions enable row level security;
alter table public.events enable row level security;
alter table public.markets enable row level security;
alter table public.outcomes enable row level security;
alter table public.bet_slips enable row level security;
alter table public.bet_selections enable row level security;
alter table public.kyc_verifications enable row level security;
alter table public.payout_accounts enable row level security;
alter table public.responsible_gambling_limits enable row level security;
alter table public.admin_audit_log enable row level security;

create policy "profile owners read profile" on public.profiles for select to authenticated using (id=auth.uid() or public.is_admin());
create policy "profile owners update display name" on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
revoke update on public.profiles from authenticated;
grant update(display_name) on public.profiles to authenticated;
create policy "wallet owners read wallet" on public.wallets for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy "transaction owners read transactions" on public.transactions for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy "authenticated read events" on public.events for select to authenticated using (true);
create policy "authenticated read markets" on public.markets for select to authenticated using (true);
create policy "authenticated read outcomes" on public.outcomes for select to authenticated using (true);
create policy "bet owners read slips" on public.bet_slips for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy "bet owners read selections" on public.bet_selections for select to authenticated using (exists(select 1 from public.bet_slips b where b.id=bet_slip_id and (b.user_id=auth.uid() or public.is_admin())));
create policy "kyc owners read status" on public.kyc_verifications for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy "payout owner reads payout account" on public.payout_accounts for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy "users read own limits" on public.responsible_gambling_limits for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy "admin audit admin read" on public.admin_audit_log for select to authenticated using (public.is_admin());

revoke all on function public.create_paystack_deposit(uuid,bigint,text) from public, anon, authenticated;
grant execute on function public.create_paystack_deposit(uuid,bigint,text) to service_role;
revoke all on function public.apply_paystack_deposit(text,bigint) from public, anon, authenticated;
grant execute on function public.apply_paystack_deposit(text,bigint) to service_role;
revoke all on function public.fail_paystack_deposit(text,text) from public, anon, authenticated;
grant execute on function public.fail_paystack_deposit(text,text) to service_role;
revoke all on function public.create_paystack_withdrawal(uuid,bigint,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.create_paystack_withdrawal(uuid,bigint,text,text,text,text,text) to service_role;
revoke all on function public.complete_paystack_withdrawal(text,text) from public, anon, authenticated;
grant execute on function public.complete_paystack_withdrawal(text,text) to service_role;
revoke all on function public.record_paystack_transfer_code(text,text) from public, anon, authenticated;
grant execute on function public.record_paystack_transfer_code(text,text) to service_role;
revoke all on function public.complete_prembly_kyc(uuid,text,text,boolean,boolean) from public, anon, authenticated;
grant execute on function public.complete_prembly_kyc(uuid,text,text,boolean,boolean) to service_role;
revoke all on function public.set_daily_deposit_limit(uuid,bigint) from public, anon;
grant execute on function public.set_daily_deposit_limit(uuid,bigint) to authenticated;
revoke all on function public.create_election_event(text,text,text,timestamptz,text) from public, anon;
grant execute on function public.create_election_event(text,text,text,timestamptz,text) to authenticated;
revoke all on function public.create_election_market(uuid,text,text,text) from public, anon;
grant execute on function public.create_election_market(uuid,text,text,text) to authenticated;
revoke all on function public.add_market_outcome(uuid,text,text,text,text,numeric) from public, anon;
grant execute on function public.add_market_outcome(uuid,text,text,text,text,numeric) to authenticated;
revoke all on function public.set_outcome_odds(uuid,numeric) from public, anon;
grant execute on function public.set_outcome_odds(uuid,numeric) to authenticated;
revoke all on function public.set_market_suspended(uuid,boolean) from public, anon;
grant execute on function public.set_market_suspended(uuid,boolean) to authenticated;
revoke all on function public.place_bet_atomic(uuid,bigint,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.place_bet_atomic(uuid,bigint,jsonb,boolean) to service_role;
revoke all on function public.settle_market_by_inec(uuid,uuid,text,text,text) from public, anon;
grant execute on function public.settle_market_by_inec(uuid,uuid,text,text,text) to authenticated;
