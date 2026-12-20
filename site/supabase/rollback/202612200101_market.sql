-- Disable all market flags first. Preserve data for reconciliation and recovery.
begin;
do $$ begin if to_regclass('cron.job') is not null then
 perform cron.unschedule(jobid) from cron.job where jobname in ('aga-market-scores','aga-market-bumps') and username=current_user;
 end if;end $$;
drop trigger if exists aga_market_price on public.properties;
revoke execute on function public.aga_market_rpc(text,uuid,jsonb) from service_role;
alter schema aga_market rename to aga_market_archived_202612200101;
commit;
