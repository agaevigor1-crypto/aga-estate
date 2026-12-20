-- Run via psql on isolated DB from a private directory with statement.csv.
-- Complete statement since inception, normalized to integer UZS. No customer data.
-- provider,order_id,external_id,amount,currency,state
\set ON_ERROR_STOP on
begin;
create temporary table provider_rows(
 provider text not null,order_id uuid not null,external_id text not null,
 amount bigint not null,currency text not null,state text not null
);
\copy provider_rows from 'statement.csv' with (format csv,header true)
with actual as (
 select t.provider,t.order_id,t.external_id,o.amount,o.currency,o.state,
 coalesce(sum(l.cash),0) as net
 from aga_market.payment_transactions t join aga_market.payment_orders o on o.id=t.order_id
 left join aga_market.wallet_ledger l on l.reference in ('pay:'||o.id,'refund:'||o.id)
 where t.external_id not like 'demo-%'
 group by t.provider,t.order_id,t.external_id,o.id
), reported as (
 select *,count(*) over(partition by provider,external_id) as copies from provider_rows
)
select coalesce(a.provider,r.provider) as provider,coalesce(a.order_id,r.order_id) as order_id,
 a.state as recorded,r.state as reported,a.amount as expected,r.amount as received,a.net,r.copies
from actual a full join reported r using(provider,order_id,external_id)
where (a.amount,a.currency,a.state) is distinct from (r.amount,r.currency,r.state)
 or r.copies>1 or a.net<>case when a.state='paid' then a.amount else 0 end;
rollback;
