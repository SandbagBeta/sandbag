# End-to-end tests

Playwright specs live in `e2e/`. The suite supports a local Supabase stack and a read-only smoke run against a deployed URL.

## Local setup

Install Node.js 24 or newer, pnpm, Docker, and the Supabase CLI. Start Docker, then run these commands from the repository root in Bash, Windows PowerShell, or Command Prompt:

```text
pnpm install
pnpm exec playwright install chromium
supabase start
```

In Windows PowerShell, use `pnpm.cmd` for the two commands above if the execution policy blocks `pnpm.ps1`.

Print the local Supabase credentials using the names the app expects. This command works in all three shells. The flags were verified with Supabase CLI 3.1.0.

```text
supabase status -o env --override-name api.url=NEXT_PUBLIC_SUPABASE_URL --override-name auth.anon_key=NEXT_PUBLIC_SUPABASE_ANON_KEY --override-name auth.service_role_key=SUPABASE_SERVICE_ROLE_KEY
```

Copy the three lines named above into `.env.local` in the repository root. Replace any existing entries for those keys, keep your other local settings, and leave the double quotes around the values. Make sure the URL points to your local stack. If your shell already has these variables or `BASE_URL` set for a hosted run, use a fresh shell or clear those values first. Existing environment variables take precedence over the file.

Seed the database, then run Playwright. The seed script reads `.env.local` directly. Pass the file to Node to load it into the Playwright process, which starts the dev server automatically.

```text
pnpm seed
node --env-file=.env.local node_modules/@playwright/test/cli.js test
```

In Windows PowerShell, use `pnpm.cmd seed` if the execution policy blocks `pnpm.ps1`.

If you only want the read-only local smoke tests, run `pnpm e2e:smoke` (`pnpm.cmd e2e:smoke` in Windows PowerShell if needed). The smoke tests do not need Supabase credentials.

Run the full E2E suite only against the local stack because it creates and deletes users with the service-role key. The Supabase `--remote` flag targets a linked hosted project for specific migration commands. See [README troubleshooting](../README.md#troubleshooting).

## Against a deployed URL (no custom domain needed)

`@smoke` specs need no secrets and write nothing. Set `BASE_URL` and run only those specs:

```bash
BASE_URL=https://<your-deployment>.vercel.app pnpm e2e:smoke
```

In PowerShell, set it with `$env:BASE_URL = "https://<your-deployment>.vercel.app"`. In Command Prompt, use `set "BASE_URL=https://<your-deployment>.vercel.app"`.

## How tests sign in

Sign-in is GitHub/Google OAuth, which the test browser cannot drive directly. `e2e/support/auth.ts` creates a throwaway user through the Supabase admin API, mints a magic-link token, exchanges it for a session, and writes the `@supabase/ssr` cookie. It adds no test-only login path to the production app. The service-role key is required, so run the full suite only against a database you own.

## Writing specs

- Tag specs safe to run on a deployed site with `@smoke`.
- Anything that can show a location must assert that coordinates do not leak (`e2e/privacy.spec.ts`).
- The planned next flow is upload → QC (`POST /api/qc/run`, `QC_RUN_SECRET`) → review → publish → annotate → grade vote → export.

## In CI

- The `e2e` job in `.github/workflows/ci.yml` starts the local Supabase stack, seeds it, builds the app, serves the production bundle (`E2E_SERVER=start`), and runs the full suite. It uploads the Playwright report and traces on failure. It is not a required check yet (#150).
- `.github/workflows/smoke.yml` runs `@smoke` against the repository variable `SMOKE_BASE_URL`. It runs after CI passes on `main`, manually from the Actions tab (with an optional `url` input), and in a daily watchdog. If the variable and input are unset, it skips.
- The smoke workflow does not use GitHub deployment events because Vercel does not create GitHub deployments for this repository. If the site uses Vercel Deployment Protection, add the `VERCEL_AUTOMATION_BYPASS_SECRET` repository secret (Vercel: Project Settings → Deployment Protection → Protection Bypass for Automation).
- Next.js 16 also needs `DEV_ALLOWED_ORIGINS` to include the local dev-server host. The Playwright config sets it from `BASE_URL`.

## Troubleshooting

- **The viewer spec times out even though the page text looks fine:** Next.js 16 serves no client JavaScript to hosts missing from `allowedDevOrigins`. The Playwright config sets `DEV_ALLOWED_ORIGINS` from `BASE_URL`; keep the test host and `BASE_URL` in sync.
