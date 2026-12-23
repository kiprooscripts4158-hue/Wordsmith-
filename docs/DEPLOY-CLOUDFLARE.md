# Deploy Wordsmith to Cloudflare Pages

This project uses Cloudflare Pages, not AppDeploy or Vercel.

## Connect the repository
1. Sign in at https://dash.cloudflare.com/ and open **Workers & Pages**.
2. Choose **Create application** then **Pages** then **Connect to Git**.
3. Authorise GitHub if prompted and select `kiprooscripts4158-hue/Wordsmith-`.
4. Production branch: `main`.
5. Build command: `npm run build`.
6. Build output directory: `dist`.
7. Save and deploy.

## Environment variables
In the Pages project settings, add these for both Production and Preview as appropriate:
- `VITE_SUPABASE_URL` = `https://iqzekkiikzszwepuxrkl.supabase.co`
- `VITE_SUPABASE_PUBLISHABLE_KEY` = the Supabase **publishable** key (starts with `sb_publishable_`).

The publishable key is intended for browser use. Never add a Supabase secret/service-role key, database password, or JWT signing secret to a `VITE_*` variable or GitHub.

After adding variables, trigger a fresh deployment. Changing environment variables does not update an already-built deployment.

## Before public launch
- Confirm the deployed app can read only published works.
- Test sign-up, sign-in and sign-out.
- Test RLS with anonymous, ordinary writer and owner accounts.
- Confirm private drafts and manuscript objects cannot be fetched by another account.
- Configure a custom domain only after the Pages project is working.
