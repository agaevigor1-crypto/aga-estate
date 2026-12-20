-- Optional, isolated database only. Requires existing pg_cron on UTC.
begin;
do $$ begin
 if coalesce(current_setting('cron.timezone',true),'GMT') not in ('UTC','GMT','Etc/UTC') then
 raise exception 'Expected UTC cron.timezone';
 end if;
end $$;
select cron.schedule('aga-market-scores','0 5,11 * * *',$job$select aga_market.refresh_scores()$job$);
select cron.schedule('aga-market-bumps','*/5 * * * *',$job$select aga_market.tick()$job$);
commit;
