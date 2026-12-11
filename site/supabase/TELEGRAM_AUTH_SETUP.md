# Telegram code sign-in (Preview)

The account form uses Supabase Phone OTP. Supabase generates and verifies the one-time code; the Send SMS Auth Hook delivers that same code through Telegram Gateway. The Gateway token and Supabase hook secret belong only in Supabase secrets, never in the website or Git.

## Preview setup still required

1. Get a Telegram Gateway API token from the Telegram Gateway account settings. This is separate from a BotFather bot token. Gateway charges for successful delivery to other people's phone numbers; verify the current balance/pricing before enabling it. Telegram documents delivery to your own phone as free.
2. Deploy the function from `site/` to the staging Supabase project `aga-estate-staging`:
   `supabase functions deploy telegram-sms-hook --project-ref inruukmdtronotowymqn`
3. In Supabase **Edge Functions → Secrets**, add `TELEGRAM_GATEWAY_TOKEN` and `SUPABASE_SEND_SMS_HOOK_SECRET`. Create the latter as a Supabase Auth Hook secret (`v1,whsec_...`) and store the exact same value as the function secret. Do not commit either value.
4. In Supabase **Authentication → Providers → Phone**, enable phone login.
5. In **Authentication → Hooks**, add a **Send SMS** HTTP hook pointing to:
   `https://inruukmdtronotowymqn.supabase.co/functions/v1/telegram-sms-hook`
   Configure the generated webhook secret to match `SUPABASE_SEND_SMS_HOOK_SECRET`.
6. Apply the prepared migration `migrations/202612110001_phone_auth.sql` to the **staging project only**. It updates the existing listing/comment confirmation checks to accept either a confirmed email or confirmed phone. It does not alter RLS policies. This file has not been run.
7. In Vercel, set `NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED=true` for **Preview** on project `aga-estate-tashkent`, then redeploy the Preview branch. Leave this variable unset in Production for now.
8. Confirm that the staging project's Auth rate limits and allowed redirect URLs are appropriate. Test first with your own number; only real Gateway deliveries to other numbers may incur charges.

Production is not configured by this setup. Do not enable Phone OTP in Production until staging has been checked.
