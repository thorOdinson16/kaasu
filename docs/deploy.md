# Deploying Kaasu

How to put Kaasu online from scratch: Supabase for accounts and data, then either Cloudflare Workers or Tailscale Funnel to serve the app. You need neither for local development; see [Run it locally](../README.md#run-it-locally).

Run commands from the repo root after `npm i`. Dashboard menu names may change over time.

## Which file holds what

Both files are gitignored. Never commit them.

| File         | Used by                                             | `DATABASE_URL` in it points at         |
| ------------ | --------------------------------------------------- | -------------------------------------- |
| `.env.local` | local development, scripts, Funnel, deploy commands | your **local** Postgres                |
| `.dev.vars`  | the source for the Cloudflare Worker's secrets      | Supabase **transaction** pooler (6543) |

Keep `DATABASE_URL` in `.env.local` local. Hosting on Funnel swaps in `SUPABASE_DB_URL` by itself.

## 1. Supabase

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard) and save the database password.
2. Add these to `.env.local`:

   ```sh
   SUPABASE_URL=https://<project-ref>.supabase.co   # the API address, not a postgres:// string
   SUPABASE_PUBLISHABLE_KEY=<publishable key>
   SUPABASE_DB_URL=<session pooler connection string, port 5432>
   ```

   The connection strings are under **Connect** in the dashboard. Percent-encode special characters in the password (`@` becomes `%40`). The app does not need the secret / service role key.

3. Apply the schema, then check it:

   ```sh
   npm run db:supabase
   npm run db:supabase -- --check
   ```

   The check should end with `Tables WITHOUT row-level security: none`. No demo content is loaded.

4. Under **Authentication**, in the sign-in settings:
   - Turn **on** anonymous sign-ins. Every new visitor starts as an anonymous user, so pages fail without this.
   - Keep the email provider and email confirmation on.
5. Under **Authentication → URL Configuration**, once you know the public address from step 2A or 2B:
   - Site URL: `<SITE_URL>`
   - Redirect URLs: `<SITE_URL>/api/auth/callback` (sign-up) and `<SITE_URL>/api/auth/recovery` (password reset)

## 2A. Cloudflare Workers

1. Create an API token in your Cloudflare profile with the **Edit Cloudflare Workers** template, and add it to `.env.local`:

   ```sh
   CLOUDFLARE_API_TOKEN=<token>
   CLOUDFLARE_ACCOUNT_ID=<account id>
   ```

   Prefer this to a Global API Key (`CLOUDFLARE_API_KEY` plus `CLOUDFLARE_EMAIL`), which gives full access to the account. If you switch, remove those two lines.

2. Deploy. This creates the Worker named in `wrangler.jsonc` and prints its `workers.dev` address:

   ```sh
   npm run deploy:cloudflare
   ```

   The site shows errors until the secrets are set in the next two steps.

3. Create `.dev.vars` with that address as `SITE_URL`:

   ```sh
   DATABASE_URL=<transaction pooler connection string, port 6543>
   AUTH_PROVIDER=supabase
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_PUBLISHABLE_KEY=<publishable key>
   SITE_URL=https://kaasu.<your-subdomain>.workers.dev
   ```

   Use port 6543 here: a Worker opens a new database connection for each query, and the transaction pooler is built for that. `MARKET_DATA_PROVIDER` is optional.

4. Upload them as Worker secrets:

   ```sh
   node --env-file=.env.local node_modules/wrangler/bin/wrangler.js secret bulk .dev.vars --name kaasu
   ```

5. Set the Supabase URLs (section 1, step 5), then go to [Check it works](#3-check-it-works).

To take the site down:

```sh
node --env-file=.env.local node_modules/wrangler/bin/wrangler.js delete --name kaasu
```

This also deletes the Worker's secrets. The Supabase data is not affected.

## 2B. Tailscale Funnel

This serves the site from your own Windows machine, so it is only up while that machine is on and online.

1. Install Tailscale. In its admin console, enable HTTPS certificates and the `funnel` node attribute.
2. Add `SITE_URL=https://<machine>.<tailnet>.ts.net` to `.env.local`.
3. Set the Supabase URLs (section 1, step 5).
4. Run `npm run host`. It builds, starts the server and publishes it. `npm run host -- -SkipBuild` reuses the last build, and `npm run host:stop` takes the site down.

On another Node host, set the same variables, then run `npm run build` and `npm run start:prod`. It listens on `127.0.0.1:3000` unless you set `HOST` and `PORT`.

## 3. Check it works

1. Open `<SITE_URL>/api/health`. It should return `"status":"ok"` and `"db":"ok"`.
2. Open the site in a private window. The feed should load, which also proves anonymous sign-in works.
3. Sign up, follow the email link, and check that you land on the community picker.
4. Post, comment and vote, then log out and back in.
5. Request a password reset and follow the link.

## Updating a live site

Apply migrations **before** deploying code that needs them; otherwise writes to new columns fail.

```sh
npm run db:supabase
npm run deploy:cloudflare   # or: npm run host
```

Worker secrets are kept between deploys. Repeat the `secret bulk` command only when a value changes.

## Moderators and verified contributors

`db:promote` and `db:verify` act on `DATABASE_URL`, so point it at Supabase for that one session. In PowerShell:

```powershell
$env:DATABASE_URL = "<SUPABASE_DB_URL value>"
npm run db:promote -- <username>
npm run db:verify -- <username> "<public note>"
Remove-Item Env:DATABASE_URL
```

## Before a public launch

- **Email:** Supabase's built-in sender is heavily limited (about 2 emails an hour when we used it). Configure custom SMTP.
- **Captcha:** there is none, so scripts can create guest accounts. Only the per-address rate limit slows them down.
- **Account deletion:** deleting an account in the app leaves its Supabase Auth user behind. Remove it in the dashboard.
- **Market data:** Yahoo Finance is unofficial and for prototyping only. Use a licensed provider, or set `MARKET_DATA_PROVIDER=none`.
- **Legal pages:** `/terms` and `/privacy` are drafts with placeholders.

## Common problems

| Symptom                                          | Likely cause                                                                         |
| ------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `/api/health` says `"db":"down"`                 | Wrong `DATABASE_URL`, an unencoded password, or a paused or deleted Supabase project |
| "Couldn't start a session"                       | Anonymous sign-ins are off, or Supabase is rate limiting them                        |
| "SUPABASE_URL must be the project's API address" | A `postgres://` string was used instead of `https://<project-ref>.supabase.co`       |
| Email link opens the wrong site or fails         | Site URL or redirect URLs don't match `SITE_URL`                                     |
| "Too many sign-up emails right now"              | The Supabase email limit; configure SMTP                                             |
| The site has demo sign-in instead of email login | `AUTH_PROVIDER=supabase` is missing from the Worker's secrets                        |
