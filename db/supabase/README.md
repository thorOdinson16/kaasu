# Supabase schema

The SQL that is specific to Supabase. To set up a project, follow [`docs/deploy.md`](../../docs/deploy.md).

`npm run db:supabase` applies `db/migrations/*` and then the files here, in order and once each. It reads `SUPABASE_DB_URL`, never drops the database, loads no demo content and refuses any host that is not Supabase. Add `-- --check` for a read-only report.

| File                              | What it does                                                                                  |
| --------------------------------- | --------------------------------------------------------------------------------------------- |
| `0001_auth_profiles.sql`          | Ties `users.id` to `auth.users.id`, drops the demo `sessions` table, adds the sign-up trigger |
| `0002_rls.sql`                    | Row-level security policies and triggers that protect privileged columns                      |
| `0003_no_default_communities.sql` | New accounts join nothing; people choose on `/welcome`                                        |
| `0004_protect_verified.sql`       | Adds `verified_note` to the protected columns                                                 |

## Local and Supabase modes

`AUTH_PROVIDER=supabase` switches modes. Without it the app uses the local demo sign-in.

|          | Local (default)               | Supabase                                        |
| -------- | ----------------------------- | ----------------------------------------------- |
| Sessions | `sessions` table and a cookie | Supabase Auth cookies                           |
| Guests   | Row created on first visit    | Anonymous sign-in                               |
| Accounts | Pick a name, no password      | Email and password, with confirmation and reset |
| Code     | `src/server/auth.server.ts`   | `src/server/supabase-auth.server.ts`            |

Avatars are stored in Postgres in both modes, not in Supabase Storage.

## Notes

- The server connects to Postgres directly and enforces the rules itself. RLS is defence in depth for calls made straight to Supabase's API. `src/server/rls.test.ts` checks the policies against a throwaway database.
- Privileged columns (`is_moderator`, `banned_at`, `verified_note`, `locked`, `removed_*`, scores) are protected by triggers as well as policies, because `with check` can't compare old and new values.
- `users_auth_fk` is `not valid`, so existing rows don't block the migration. New rows must have an auth user.
- Never load the demo seed into Supabase: its contributors have no auth users. `db:reset` refuses non-local databases.
- Add new Supabase-only SQL as the next numbered file. Don't edit one that has been applied, because it won't run again.
