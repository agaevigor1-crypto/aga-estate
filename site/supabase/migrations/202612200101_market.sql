begin;
create schema aga_market;
revoke all on schema aga_market from public,anon,authenticated;
set local search_path=aga_market,public;
create table settings(
 id boolean primary key default true check(id),
 config jsonb not null, enabled boolean not null default false
);
insert into settings(config) values ('{"top":5,"minPeers":5,"maxAge":60,"district":"","exclude":"","minPrice":0,"maxPrice":0,"minArea":0,"maxArea":0,"rooms":0,"minFloor":0,"maxFloor":0,"condition":"","category":"","deal":"","minDrop":0,"maxUnit":0,"discount":5,"areaTolerance":15,"adEvery":6}');
create table listing_price_history(
 seq bigint generated always as identity primary key, property_id uuid not null, old_price numeric,price numeric not null,currency text not null, changed_at timestamptz not null default now());
create index on listing_price_history(property_id,seq desc);
create function capture_price() returns trigger language plpgsql security definer set search_path=pg_catalog,aga_market as $$
begin
 if new.currency is not null and new.price>0 and (tg_op='INSERT' or (new.price,new.currency) is distinct from (old.price,old.currency)) then
 insert into listing_price_history(property_id,old_price,price,currency) values(new.id,
 case when tg_op='UPDATE' and old.currency=new.currency then old.price end,new.price,new.currency);
 end if;
 return new;
end $$;
create trigger aga_market_price after insert or update of price,currency on public.properties for each row execute function capture_price();
create table deal_scores(property_id uuid primary key, price numeric, old_price numeric, unit numeric, median numeric, peers int, discount numeric, drop_pct numeric, score numeric, computed_at timestamptz default now());
create view eligible as
select p.*, coalesce(published_at,created_at) as since_date from public.properties p
where is_published and status='published' and coalesce(published_at,created_at)+interval '2 months'>now()
and coalesce(published_at,created_at)<=now() and price>0;
create view candidates as
select * from (
 select p.*,price::numeric/area as unit,
 row_number() over(partition by district,category,deal_type,rooms,area,floor,total_floors,
 case when nullif(trim(address),'') is not null then lower(trim(address)) else lower(trim(title)) end
 order by since_date desc,id) as duplicate_rank
 from eligible p where currency='USD' and area>0 and rooms>0 and floor is not null
 and nullif(trim(district),'') is not null and district not in ('Другой','Не указан')
 and nullif(trim(condition),'') is not null and lower(trim(condition)) not in ('не указано','неизвестно','-')
) d where duplicate_rank=1;
create function refresh_scores() returns void language plpgsql set search_path=pg_catalog,aga_market as $$
declare c jsonb;
begin
 perform pg_advisory_xact_lock(200101);
 select config into c from settings;
 delete from deal_scores;
 with pool as materialized (select * from candidates where since_date>=now()-make_interval(days=>(c->>'maxAge')::int)),
 matched as (
 select a.id,a.price,a.unit,h.old_price,
 case when h.old_price>a.price then 100*(h.old_price-a.price)/h.old_price else 0 end as reduction,
 m.mid,m.n from pool a
 left join lateral(select old_price from listing_price_history where property_id=a.id order by seq desc limit 1) h on true
 cross join lateral (
 select percentile_cont(.5) within group(order by b.unit)::numeric as mid,count(*) as n
 from pool b where b.id<>a.id and (a.district,a.category,a.deal_type,a.rooms,lower(trim(a.condition)))=
 (b.district,b.category,b.deal_type,b.rooms,lower(trim(b.condition)))
 and abs(b.area-a.area)<=a.area*(c->>'areaTolerance')::numeric/100
 and abs(b.floor-a.floor)<=2 and (a.floor=1)=(b.floor=1) and (a.floor=a.total_floors)=(b.floor=b.total_floors)
 ) m
 where (c->>'district'='' or a.district=c->>'district')
 and not(a.district=any(regexp_split_to_array(c->>'exclude','\s*,\s*')))
 and (c->>'category'='' or a.category=c->>'category')
 and (c->>'deal'='' or a.deal_type=c->>'deal')
 and (c->>'condition'='' or lower(a.condition)=lower(c->>'condition'))
 and ((c->>'rooms')::int=0 or a.rooms=(c->>'rooms')::int)
 and a.price >= (c->>'minPrice')::numeric and ((c->>'maxPrice')::numeric=0 or a.price<=(c->>'maxPrice')::numeric)
 and a.area >= (c->>'minArea')::numeric and ((c->>'maxArea')::numeric=0 or a.area<=(c->>'maxArea')::numeric)
 and a.floor >= (c->>'minFloor')::int and ((c->>'maxFloor')::int=0 or a.floor<=(c->>'maxFloor')::int)
 and ((c->>'maxUnit')::numeric=0 or a.unit<=(c->>'maxUnit')::numeric)
 )
 insert into deal_scores(property_id,price,old_price,unit,median,peers,discount,drop_pct,score)
 select id,price,old_price,round(unit,2),round(mid,2),n,round(100*(1-unit/mid),1),round(reduction,1),100*(1-unit/mid)
 from matched where n>=greatest(3,(c->>'minPeers')::int) and reduction>=(c->>'minDrop')::numeric
 and mid>unit and 100*(1-unit/mid)>=(c->>'discount')::numeric;
end $$;
create table promotion_plans (
 code text primary key, price bigint not null default 0 check(price between 0 and 1000000000),
 days int not null default 7 check(days between 1 and 365), cap int not null default 0 check(cap>=0),
 hours int not null default 24 check(hours between 1 and 8760), slots int not null default 1 check(slots between 1 and 100),
 enabled boolean not null default false);
insert into promotion_plans(code,slots) select code,case when code='BUSINESS_PACK' then 5 else 1 end
from unnest(array['BUMP','AUTO_BUMP','TOP','VIP','PREMIUM','TURBO','SOCIAL_BOOST','BUSINESS_PACK']) code;
create table listing_promotions(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null, property_id uuid not null,
 plan text references promotion_plans, starts_at timestamptz default now(), ends_at timestamptz not null,
 bumped_at timestamptz, cap int not null, impressions int not null default 0, pinned boolean default false,
 cost bigint not null default 0,request_id uuid not null, unique(request_id,property_id));
create index on listing_promotions(property_id,ends_at);
create table promotion_jobs(promotion_id uuid primary key references listing_promotions, kind text not null,
 due timestamptz not null, hours int not null,done boolean default false);
create table wallets(owner_id uuid primary key,created_at timestamptz default now());
create table wallet_ledger(
 id bigint generated always as identity primary key,owner_id uuid not null references wallets,
 cash bigint not null default 0,bonus bigint not null default 0,kind text not null,
 reference text unique not null,created_at timestamptz default now(),check(cash<>0 or bonus<>0));
create index on wallet_ledger(owner_id,created_at);
create view balances as select owner_id,coalesce(sum(cash),0) cash,coalesce(sum(bonus),0) bonus from wallet_ledger group by owner_id;
create table payment_orders(id uuid primary key,owner_id uuid not null, provider text not null check(provider in ('payme','click')),
 amount bigint not null check(amount between 1000 and 10000000),currency text not null default 'UZS' check(currency='UZS'),
 state text not null default 'pending' check(state in ('pending','prepared','paid','cancelled','refunded')),
 created_at timestamptz default now(),sandbox boolean not null default true check(sandbox));
create table payment_transactions(prepare_id bigint generated always as identity unique,provider text not null,external_id text not null,order_id uuid unique references payment_orders,
 created_ms bigint not null,paid_ms bigint default 0,cancel_ms bigint default 0,reason int,
 primary key(provider,external_id));
create table promo_codes(code text primary key,bonus bigint check(bonus between 1 and 10000000) not null,remaining int not null check(remaining>=0),expires_at timestamptz not null);
create table admin_audit_logs(id bigint generated always as identity primary key,actor uuid not null,action text not null,details jsonb,created_at timestamptz default now());
create table ad_events(property_id uuid not null,visitor text not null,kind text not null check(kind in ('impression','view','phone','telegram','inquiry')),
 created_at timestamptz default now(),day date default (now() at time zone 'Asia/Tashkent')::date,primary key(property_id,visitor,kind,day));
create index on ad_events(created_at);
do $$declare t text;begin
 for t in select tablename from pg_tables where schemaname='aga_market' loop
 execute format('alter table aga_market.%I enable row level security',t);
 end loop;
end $$;
create function tick() returns void language plpgsql set search_path=pg_catalog,aga_market as $$
declare j record;
begin
 for j in select q.* from promotion_jobs q join listing_promotions p on p.id=q.promotion_id
 join eligible e on e.id=p.property_id where not q.done and q.kind='bump' and due<=now()
 and p.ends_at>now() and (p.cap=0 or p.impressions<p.cap) for update of q skip locked loop
 update listing_promotions set bumped_at=now() where id=j.promotion_id;
 update promotion_jobs set due=now()+make_interval(hours=>j.hours) where promotion_id=j.promotion_id;
 end loop;
end $$;
create function public.aga_market_rpc(op text,actor uuid,args jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,aga_market as $$
declare
 cfg settings%rowtype; p promotion_plans%rowtype; o payment_orders%rowtype; tx payment_transactions%rowtype;
 uid uuid; rid uuid; pid uuid; promotion uuid; amt bigint; available bigint; gift bigint;
 stamp bigint:=floor(extract(epoch from clock_timestamp())*1000); qty int; fragment bigint; result jsonb; k text; item text;
begin
 select * into cfg from settings;
 if op='feed' then
 return jsonb_build_object('top',cfg.config->'top','every',cfg.config->'adEvery',
 'leaders',coalesce((select jsonb_agg(to_jsonb(d) order by d.score desc,d.property_id)
 from deal_scores d join eligible e on e.id=d.property_id and e.price=d.price and e.currency='USD'
 where d.computed_at>now()-interval '26 hours'),'[]'),
 'ads',coalesce((select jsonb_agg(jsonb_build_object('property_id',l.property_id,'plan',l.plan,'bumped_at',l.bumped_at)
 order by l.pinned desc,l.bumped_at desc nulls last,l.starts_at desc,l.id)
 from listing_promotions l join eligible e on e.id=l.property_id
 where l.starts_at<=now() and l.ends_at>now() and (l.cap=0 or l.impressions<l.cap) and l.plan<>'SOCIAL_BOOST'
 and (l.cost=0 or (cfg.enabled and args->>'paid'='true'))),'[]'));
 elsif op='event' then
 pid:=(args->>'property')::uuid;
 if not exists(select from eligible where id=pid) then return 'false';end if;
 if actor is not null and exists(select from public.property_submissions where owner_id=actor and published_property_id=pid) then return 'false';end if;
 if (select count(*) from ad_events where visitor=args->>'visitor' and created_at>now()-interval '1 minute')>=40 then return 'false';end if;
 insert into ad_events(property_id,visitor,kind) values(pid,args->>'visitor',args->>'kind') on conflict do nothing;
 if found and args->>'kind'='impression' then
 update listing_promotions set impressions=impressions+1 where id=(
 select id from listing_promotions where property_id=pid and starts_at<=now() and ends_at>now()
 and (cap=0 or impressions<cap) and (cost=0 or (cfg.enabled and args->>'paid'='true'))
 and (plan=args->>'plan' or (args->>'plan'='VIP' and plan='TURBO')) and plan<>'SOCIAL_BOOST'
 order by pinned desc,bumped_at desc nulls last,starts_at desc,id limit 1) and (cap=0 or impressions<cap);
 end if;
 return 'true';
 elsif op='refresh' then perform refresh_scores();return 'true';
 elsif op='tick' then perform tick();return 'true';
 end if;
 if op in ('prepare','settle','cancel','check','lookup','statement') then
 if op='statement' then return coalesce((select jsonb_agg(to_jsonb(t)||to_jsonb(a) order by t.created_ms) from payment_transactions t join payment_orders a on a.id=t.order_id
 where t.provider=args->>'provider' and t.created_ms between (args->>'from')::bigint and (args->>'to')::bigint),'[]');end if;
 select * into o from payment_orders where provider=args->>'provider' and sandbox and id=coalesce((args->>'order')::uuid,
 (select order_id from payment_transactions where provider=args->>'provider' and external_id=args->>'external')) for update;
 if not found then raise exception 'order_missing';end if;
 select * into tx from payment_transactions where order_id=o.id;
 if args->>'currency' is distinct from 'UZS' or (args ? 'amount' and (args->>'amount')::bigint is distinct from o.amount) then raise exception 'amount_mismatch';end if;
 if op not in ('check','lookup') and (nullif(args->>'external','') is null or (tx.order_id is not null and tx.external_id<>args->>'external')) then raise exception 'tx_conflict';end if;
 if op='prepare' and o.state='pending' then
 if o.created_at<now()-interval '12 hours' then raise exception 'expired';end if;
 insert into payment_transactions(provider,external_id,order_id,created_ms) values(o.provider,args->>'external',o.id,coalesce((args->>'time')::bigint,stamp));
 update payment_orders set state='prepared' where id=o.id;
 elsif op='settle' and o.state='prepared' then
 if o.created_at<now()-interval '12 hours' then raise exception 'expired';end if;
 perform 1 from wallets where owner_id=o.owner_id for update;
 insert into wallet_ledger(owner_id,cash,kind,reference) values(o.owner_id,o.amount,'topup','pay:'||o.id);
 update payment_orders set state='paid' where id=o.id;
 update payment_transactions set paid_ms=stamp where order_id=o.id;
 elsif op='cancel' and o.state in ('prepared','paid') then
 if o.state='paid' then
 perform 1 from wallets where owner_id=o.owner_id for update;
 if (select cash from balances where owner_id=o.owner_id)<o.amount then raise exception 'insufficient';end if;
 insert into wallet_ledger(owner_id,cash,kind,reference) values(o.owner_id,-o.amount,'refund','refund:'||o.id);
 end if;
 update payment_orders set state=case when o.state='paid' then 'refunded' else 'cancelled' end where id=o.id;
 update payment_transactions set cancel_ms=stamp,reason=(args->>'reason')::int where order_id=o.id;
 end if;
 return (select to_jsonb(a)||coalesce(to_jsonb(t),'{}') from payment_orders a left join payment_transactions t on t.order_id=a.id where a.id=o.id);
 end if;
 if actor is null then raise exception 'unauthorized';end if;
 if op='admin' then
 return jsonb_build_object('settings',to_jsonb(cfg),'plans',(select jsonb_agg(x order by code) from promotion_plans x),
 'payments',(select jsonb_agg(x) from (select * from payment_orders order by created_at desc limit 100)x),
 'revenue',(select coalesce(-sum(cash),0) from wallet_ledger where kind='purchase'),
 'codes',(select jsonb_agg(x) from promo_codes x),'audit',(select jsonb_agg(x) from (select * from admin_audit_logs order by id desc limit 50)x),
 'jobs',(select jsonb_agg(x) from (select j.*,l.property_id from promotion_jobs j join listing_promotions l on l.id=j.promotion_id where kind='social' and not done and ends_at>now())x),
 'promotions',(select jsonb_agg(x) from (select * from listing_promotions where ends_at>now() order by starts_at desc limit 100)x));
 elsif op='wallet' then
 return jsonb_build_object('balance',(select to_jsonb(b) from balances b where owner_id=actor),
 'enabled',cfg.enabled,'plans',(select jsonb_agg(x order by code) from promotion_plans x where enabled),
 'ledger',(select jsonb_agg(x) from (select * from wallet_ledger where owner_id=actor order by id desc limit 200)x),
 'orders',(select jsonb_agg(x) from (select * from payment_orders where owner_id=actor order by created_at desc limit 100)x),
 'promotions',(select jsonb_agg(x order by starts_at desc) from listing_promotions x where owner_id=actor),
 'listings',(select jsonb_agg(jsonb_build_object('id',e.id,'title',e.title,'favorites',(select count(*) from public.property_favorites f where f.property_id=e.id),
 'stats',(select jsonb_agg(to_jsonb(y)) from (select kind,count(*) total,
 count(*) filter(where created_at>=a.start-interval '7 days' and created_at<a.start) before,
 count(*) filter(where created_at>=a.start and created_at<a.start+interval '7 days') after
 from ad_events where property_id=e.id group by kind)y)))
 from public.property_submissions s join eligible e on e.id=s.published_property_id
 cross join lateral(select max(starts_at) as start from listing_promotions where property_id=e.id)a
 where s.owner_id=actor and s.status='published'));
 end if;
 if op in ('configure','plan','grant','code','bonus','refund','pin','done') then
 insert into admin_audit_logs(actor,action,details) values(actor,op,args);
 end if;
 if op='configure' then
 for k in select jsonb_object_keys(cfg.config) loop
 if jsonb_typeof(args->'config'->k) is distinct from jsonb_typeof(cfg.config->k)
 or (jsonb_typeof(cfg.config->k)='number' and (args->'config'->>k)!~'^[0-9]{1,9}$') then raise exception 'invalid_config'; end if;
 end loop;
 if (args->'config'->>'top')::int not between 1 and 50 or (args->'config'->>'minPeers')::int not between 3 and 500
 or (args->'config'->>'adEvery')::int not between 1 and 100 or (args->'config'->>'areaTolerance')::int not between 1 and 30
 or (args->'config'->>'maxAge')::int not between 1 and 62 then raise exception 'invalid_config';end if;
 update settings set config=args->'config',enabled=(args->>'enabled')::boolean;
 perform refresh_scores();
 elsif op='plan' then
 update promotion_plans set price=(args->>'price')::bigint,days=(args->>'days')::int,cap=(args->>'cap')::int,
 hours=(args->>'hours')::int,slots=(args->>'slots')::int,enabled=(args->>'enabled')::boolean where code=args->>'code';
 if not found then raise exception 'invalid_plan';end if;
 elsif op='code' then
 if (args->>'code')!~'^[A-Z0-9_-]{3,32}$' then raise exception 'invalid_code';end if;
 insert into promo_codes values(args->>'code',(args->>'bonus')::bigint,(args->>'remaining')::int,(args->>'expires_at')::timestamptz)
 on conflict(code) do update set remaining=excluded.remaining,expires_at=excluded.expires_at,bonus=excluded.bonus;
 elsif op='done' then update promotion_jobs set done=true where kind='social' and promotion_id=(args->>'id')::uuid;
 elsif op='pin' then update listing_promotions set pinned=(args->>'pinned')::boolean where id=(args->>'id')::uuid;
 elsif op='refund' then
 select * into o from payment_orders where id=(args->>'id')::uuid and state='paid' for update;
 if not found then raise exception 'not_paid';end if;
 return public.aga_market_rpc('cancel',actor,jsonb_build_object('provider',o.provider,'currency','UZS','order',o.id,'external',(select external_id from payment_transactions where order_id=o.id),'reason',5));
 else
 uid:=case when op='bonus' then (args->>'owner')::uuid else actor end;
 rid:=(args->>'request')::uuid;
 insert into wallets values(uid) on conflict do nothing;
 perform 1 from wallets where owner_id=uid for update;
 if op='order' then
 insert into payment_orders(id,owner_id,provider,amount) values(rid,actor,args->>'provider',(args->>'amount')::bigint) on conflict do nothing;
 if not exists(select from payment_orders where id=rid and owner_id=actor and amount=(args->>'amount')::bigint and provider=args->>'provider') then raise exception 'order_conflict';end if;
 return jsonb_build_object('id',rid);
 elsif op='bonus' then
 amt:=(args->>'amount')::bigint;
 if amt not between 1 and 10000000 then raise exception 'invalid_amount';end if;
 insert into wallet_ledger(owner_id,bonus,kind,reference) values(uid,amt,'bonus','bonus:'||rid) on conflict do nothing;
 elsif op='redeem' then
 if exists(select from wallet_ledger where reference='promo:'||actor||':'||(args->>'code')) then raise exception 'redeemed'; end if;
 update promo_codes set remaining=remaining-1 where code=args->>'code' and remaining>0 and expires_at>now() returning bonus into amt;
 if not found then raise exception 'invalid_code';end if;
 insert into wallet_ledger(owner_id,bonus,kind,reference) values(actor,amt,'promo','promo:'||actor||':'||(args->>'code'));
 elsif op in ('buy','grant') then
 if exists(select from listing_promotions where request_id=rid and owner_id=actor) then return 'true';end if;
 select * into p from promotion_plans where code=args->>'plan' for share;
 qty:=jsonb_array_length(args->'ids');
 if p.code is null or qty is null or qty<1 or qty>(case when p.code='BUSINESS_PACK' then p.slots else 1 end) then raise exception 'invalid_plan';end if;
 if op='grant' and p.code not in ('TOP','VIP','PREMIUM') then raise exception 'invalid_grant';end if;
 amt:=0;
 if op='buy' then
 if not p.enabled or not cfg.enabled or p.price<=0 or p.price is distinct from (args->>'price')::bigint then raise exception 'disabled';end if;
 amt:=p.price;
 select cash,bonus into available,gift from balances where owner_id=actor;
 if coalesce(available+gift,0)<amt then raise exception 'insufficient';end if;
 gift:=least(amt,gift);
 insert into wallet_ledger(owner_id,cash,bonus,kind,reference) values(actor,gift-amt,-gift,'purchase','buy:'||rid);
 end if;
 fragment:=amt/qty;
 for item in select jsonb_array_elements_text(args->'ids') loop
 pid:=item::uuid;
 perform pg_advisory_xact_lock(hashtext(pid::text));
 if not exists(select from eligible where id=pid) or (op='buy' and not exists(select from public.property_submissions where published_property_id=pid and status='published' and owner_id=actor)) then raise exception 'not_owner';end if;
 if exists(select from listing_promotions where property_id=pid and ends_at>now() and plan=p.code and (cap=0 or impressions<cap)) then raise exception 'already_active';end if;
 insert into listing_promotions(owner_id,property_id,plan,ends_at,bumped_at,cap,cost,request_id)
 values(case when op='grant' then coalesce((select owner_id from public.property_submissions where published_property_id=pid and status='published' limit 1),actor) else actor end,pid,p.code,now()+make_interval(days=>p.days),case when p.code in ('BUMP','AUTO_BUMP','TURBO') then now() end,p.cap,
 case when qty=1 then amt else fragment end,rid) returning id into promotion;
 amt:=amt-fragment;qty:=qty-1;
 if p.code in ('AUTO_BUMP','TURBO','SOCIAL_BOOST') then
 insert into promotion_jobs(promotion_id,kind,due,hours) values(promotion,case when p.code='SOCIAL_BOOST' then 'social' else 'bump' end,
 case when p.code='SOCIAL_BOOST' then now() else now()+make_interval(hours=>p.hours) end,p.hours);
 end if;
 end loop;
 else raise exception 'invalid_action';end if;
 end if;
 return 'true';
end $$;
revoke all on function public.aga_market_rpc(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.aga_market_rpc(text,uuid,jsonb) to service_role;
revoke all on all functions in schema aga_market from public,anon,authenticated;
commit;
