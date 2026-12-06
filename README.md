# Electoral-Bet

React/Vite client with Supabase Auth and Vercel serverless endpoints for a Nigeria-only cash betting platform. Election events and odds are deliberately not seeded. Markets stay unavailable until an approved feed supplies real markets and prices.

## Required deployment configuration

Set the client Supabase variables in local `.env.local` and in the Vercel project:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Set these server-only variables in Vercel. Never expose a service role, Paystack, or Prembly key through a `VITE_` variable:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` (or reuse the publishable key in this server variable)
- `SUPABASE_SERVICE_ROLE_KEY`
- `APP_URL` (the deployed public site origin)
- `PAYSTACK_SECRET_KEY`
- `PAYSTACK_WEBHOOK_SECRET` (Paystack `whsec_` signing secret)
- `PREMBLY_API_KEY`
- `PAYSTACK_TRANSFERS_ENABLED=true` only after Paystack activates transfers for the business

Keep the Paystack webhook URL set to `https://YOUR_DOMAIN/api/paystack-webhook` and enable charge-success plus transfer-success, transfer-failed, and transfer-reversed events. The server verifies Paystack transaction status, NGN currency, amount, and webhook signature before crediting deposits or reconciling withdrawals.

## Supabase setup

Review and apply `supabase/migrations/20261206000000_cash_betting_core.sql` to the project before using wallet or betting operations. New users start with a zero daily deposit limit; configure the applicable account limit from the Supabase SQL editor after setting the operator policy. No product-specific deposit/stake cap is assumed in this repository.

The migration uses RLS, atomic wallet/bet functions, server-only deposit/bet RPCs, age/KYC gates, Nigeria IP-country checks for deposits and bets, and an audit trail. A newly verified 18+ user receives the explicitly requested ₦100,000 daily deposit limit; unverified accounts stay at zero. Admins can then adjust limits in `/admin`. Assign the first admin only through a trusted Supabase SQL session; for example, replace the email below with your account email:

```sql
update public.profiles
set role = 'ADMIN'
where id = (select id from auth.users where email = 'YOUR_ACCOUNT_EMAIL');
```

Never add a public admin signup path.

Market settlement requires the winning outcome, a named INEC Returning Officer, the declaration reference, and an `inecnigeria.org` source URL. To load verified event/candidate records, run `supabase/seed_2027_markets.sql` after the migration. It creates suspended markets with no prices; administrators set operator odds and explicitly open markets from `/admin`.

## Local development

```sh
npm install
npm run dev
```

The `api/` endpoints run as Vercel functions when deployed. Local API development requires Vercel CLI (`vercel dev`) and server environment variables. The Vite-only dev server does not provide those API functions.

## Odds feed

The odds integration has not been connected. Do not open markets until a provider has confirmed licensed redistribution, Nigeria 2027 market coverage, price freshness, and compatibility with settlement exclusively on INEC Returning Officer declarations.
