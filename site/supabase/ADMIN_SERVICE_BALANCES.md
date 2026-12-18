# Service balance administration

The administrator panel links to `/admin/balances`. The page requires the `aga_moderator` app metadata flag. All writes and reports are checked again inside PostgreSQL. Ordinary users cannot read the ledger or invoke its write functions.

## Setup

1. Review and apply `migrations/202612181200_admin_service_balances.sql` to an isolated Supabase project first. Check migration history before any production rollout.
2. Deploy the updated `telegram-sms-hook` only after applying the migration and agreeing on the release. Existing secrets and authentication settings remain unchanged.
3. Open the balances page as an administrator. Record known historical top-ups or a reconciled opening balance. Choose the correct unit before entering the first record.
4. Test moderator and ordinary-user access. Use mocked Gateway responses for testing. No paid verification is needed.

## Accounting

Each service has its own unit. A budget is a planning amount maintained by the administrator. Enter top-ups, expenses, refunds and dated balance reconciliations manually. A reconciliation replaces the opening amount for subsequent entries. Entries are immutable, and corrections can be made with a new reconciliation. Do not combine different currencies.

The Telegram hook stores a hash of the request ID and the billing fields returned by successful requests. It never stores phone numbers, codes or tokens. The last reported balance is shown in provider credits with its observation time. The 30-day cost covers observed responses and may omit later refunds. Telegram returns a balance only when a charge occurs. External top-ups, refunds and other services require manual reconciliation. No new billable request is made to refresh the page.

For the provider details, see the [Telegram Gateway API](https://core.telegram.org/gateway/api) and [Supabase background tasks](https://supabase.com/docs/guides/functions/background-tasks).
