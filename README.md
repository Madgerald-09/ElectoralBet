# Electoral-Bet

React and Vite frontend with Supabase Auth for account creation and sign-in.

## Configure authentication

1. Create or select the Supabase project for Electoral-Bet.
2. Copy `.env.example` to `.env.local`.
3. In the Supabase dashboard's **Connect** dialog, copy the project URL and **publishable** key into `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. The app also accepts the older anon key through `VITE_SUPABASE_ANON_KEY`.
4. In Supabase Authentication settings, ensure email/password sign-in is enabled. Under URL Configuration, set `http://localhost:5173` as the local Site URL and add it to the allowed redirect URLs. Set the production website URL before deployment.
5. Restart Vite with `npm run dev`.

The site checks for an existing Supabase session on open. Visitors without a session see the sign-in/sign-up screen. Successful authentication opens the site; signing out returns to the auth screen. If Supabase credentials are absent, the form stays visible and explains how to configure them instead of creating a local-only account.

## Run locally

```sh
npm install
npm run dev
```

Build the production frontend with `npm run build`.
