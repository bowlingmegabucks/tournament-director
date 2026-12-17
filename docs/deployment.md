# Deployment

## Frontend (GreenGeeks, FTP)

`.github/workflows/deploy.yml` runs on push to `main` (when `web/` changes) and by hand:

1. `npm ci --ignore-scripts`, lint, format check, typecheck, test, then `npm run build`. The build has no mocks: it calls the API at `API_BASE_URL` (see the API section).
2. Upload `web/dist/` over FTPS with [FTP-Deploy-Action](https://github.com/SamKirkland/FTP-Deploy-Action), pinned to a commit SHA. It keeps a state file on the server and uploads only changed files. `web/public/.htaccess` blocks web access to that file.
3. The job uses the GitHub environment `production`. Set these there:
   - Secrets: `FTP_USERNAME`, `FTP_PASSWORD`.
   - Variables: `FTP_SERVER`, `FTP_SERVER_DIR` (remote folder, must end with `/`, for example `public_html/`).
     The job runs only on `main`, and a step fails the run if `FTP_SERVER_DIR` does not end with `/`.
4. First run: use "Run workflow" with `dry_run` on to check the file list. If an upload fails midway, run the workflow again by hand.
5. The site has client-side routes (`react-router`), so `web/public/.htaccess` rewrites any address that is not a file or folder to `index.html`, and `base` in `vite.config.ts` comes from `WEB_BASE_PATH` (`/` locally; the deploy sets `/tournament-director/`, the folder the site sits in). The router reads the same value as its `basename`. Without it, assets load from the domain root and 404. **Check after the first deploy:** open a deep link such as `/tournaments/abc` directly. The "Tournament not found" page should show, not a host 404. If the host ignores `.htaccess`, switch `main.tsx` to `createHashRouter` (addresses become `/#/tournaments/abc`); nothing else changes.

The mock bundle is large (faker). That is acceptable for the throwaway demo. The real build drops it.

## API (Azure App Service)

The `deploy-api` job in `.github/workflows/deploy.yml` runs before `deploy-web` and the web job waits for it (`needs`). A failed API deploy stops the web deploy.

Azure resources (in one resource group):

- App Service plan `asp-tournamentdirector-prod` (Linux, **B1**, one worker; the owner moved off the free tier). B1 has Always On, so the first request after idle is no longer slow. F1 sleeps when idle.
- Web App `app-tournamentdirector-prod`, runtime Node 24 LTS, startup command `npm start`.
- Entra app registration with a federated credential: GitHub organization `bowlingmegabucks`, repository `tournament-director`, entity type Environment, name `production`. The app's service principal has the **Website Contributor** role on the Web App.

The job:

1. Checks out, then runs `npm ci --ignore-scripts`, lint, format check, typecheck, test, and `npm run build` in `api/`.
2. Stages `dist/`, `package.json`, and `package-lock.json` in `api-package/` and runs `npm ci --omit=dev` there, so Azure gets only what runs.
3. Signs in with [Azure/login](https://github.com/Azure/login) over OIDC (no stored password) and uploads the folder with [Azure/webapps-deploy](https://github.com/Azure/webapps-deploy). Both actions are pinned to commit SHAs. With `dry_run` on, the job builds and stages but skips the sign-in and upload.

Settings:

- GitHub `production` environment: secret `AZURE_CLIENT_ID`; variables `AZURE_WEB_APP_NAME` (`app-tournamentdirector-prod`) and `API_BASE_URL` (the API origin, for example `https://app-tournamentdirector-prod.azurewebsites.net`; copy the exact "Default domain" from the Web App overview). The web build passes `API_BASE_URL` to Vite as `VITE_API_BASE_URL`.
- GitHub organization secrets, shared to this repo: `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`.
- Web App application settings: `TRUST_PROXY` = `1` (App Service puts one proxy in front of the app; without it the rate limiter sees every caller as one address) and `CORS_ORIGIN` = `https://bowlingmegabucks.com,https://www.bowlingmegabucks.com`. The site answers on both hosts, and a page on one that is not in the list gets a CORS block (the button then says "Could not reach the API"). An origin is scheme and host only, so leave off the `/tournament-director` path. Azure sets `PORT`.
- Web App application setting `API_KEY`: the key the registration site sends in `x-api-key` (D-95), 32 characters or more. Without it the API does not start, so set it before the first deploy that needs it. At cutover it holds the vendor's current legacy key, so the vendor changes nothing (D-09). Make a new one with `openssl rand -base64 32`. Check it with `curl -H "x-api-key: <key>" <API origin>/v1/me`: a good key answers 200 with `"apiKey":true`, a wrong one 401.
- Web App application settings for email (the add-user invite; see [user-management.md](requirements/user-management.md#settings)): `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`, and `WEB_BASE_URL`. Optional: with `SMTP_HOST` empty, email is off and no user can be added. Once a host is set, the other four are required. The web build needs nothing new.
- Web App application settings `AUTH_SECRET` and `AUTH_BASE_URL` (D-98, D-99). Without them the API does not start, so set both **before** the deploy that includes the sign-in work. `AUTH_SECRET` signs the sign-in cookie: 32 characters or more, a new value (`openssl rand -base64 32`), never the same as `API_KEY`. Changing it later signs everyone out. `AUTH_BASE_URL` is the API's own address, scheme and host only: today the exact default domain, for example `https://app-tournamentdirector-prod.azurewebsites.net` (the same value as the `API_BASE_URL` variable); at 0.4.0 `https://api.bowlingmegabucks.com`. Create the sign-in tables once on the production database with `api/prisma/auth-tables.sql`, then make the first admin with `npm run users:create-admin` (both in [api-standards.md](api-standards.md#database)).
- Web App application setting `ENCRYPTION_KEY` (D-263): the text the desk app uses as its `EncryptionKey`, exactly the same, so stored SSNs open. It is required: the API does not start without it. Any length; no trim. Never make a new one while any SSN is stored: a new key leaves every stored value unreadable (Q-43). Check it from your machine: set `DATABASE_URL` (production) and `ENCRYPTION_KEY` in your shell and run `npm run encryption:check` in `api/`; it prints counts only. See [security-review-encryption.md](security-review-encryption.md).
- Web App application setting `DATABASE_URL` = `mariadb://USER:PASSWORD@HOST:3306/DATABASE`, the legacy database (D-33). Without it the API does not start. URL-encode special characters in the password (`@` is `%40`). The GreenGeeks server accepts all addresses, so the protection is a strong password and TLS: add `?ssl=true` and check that the connection works (the certificate must match the host name). Check `GET /ready` after a deploy: 200 means the API reached the database; 503 means it did not (read the cause in the logs). The deploy job runs `npm run db:generate` before the build, and stages production packages with `--omit=optional` to leave out Prisma's command-line tools.
- `main.yml` grants `id-token: write` to the deploy job. A called workflow cannot hold more permission than its caller.

If `Azure/login` fails with `AADSTS700213` (no matching federated identity), the error prints the `sub` claim GitHub sent. Make the credential's subject match it.

The live site calls the real API (`web/.env.production` is gone, so mocks are off). The web job stops early if `API_BASE_URL` is not an `https://` URL.

The web build hides the Sign in link and `/login` unless `VITE_SHOW_SIGN_IN=true` (`WEB-07`). Leave it off until the API is on `api.bowlingmegabucks.com` (0.4.0): on `azurewebsites.net` the browser blocks the cookie. The deploy sets it from the `SHOW_SIGN_IN` variable (production environment variables in GitHub). Unset or any value but `true` keeps sign-in hidden. Set `SHOW_SIGN_IN=true` once `API_BASE_URL` is `https://api.bowlingmegabucks.com` and `GET /ready` returns 200, then redeploy.

The site (`https://bowlingmegabucks.com/tournament-director/`) and the API (`*.azurewebsites.net`) are different origins. `web/` reads the API origin from `VITE_API_BASE_URL` (`apiUrl()` in `web/src/shared/apiUrl.ts`; empty in dev, where Vite proxies `/api`), and `CORS_ORIGIN` on the API must be the site's origin.

### Database script for the skip (D-235)

Run `api/prisma/score-tables.sql` once on the production database **before the deploy that ships score entry, and again before the deploy that ships live results** (it adds `SessionDnf`). It creates `SessionSkip` and `SessionDnf` (the "did not finish" flags, D-248) if they are missing, so running it again is safe, and it touches no legacy table. Without it the skip routes, recap sheets, and score entry answer `503`, and so do the results routes, which read the flags. Same way as the sign-in tables ([api-standards](api-standards.md#database)). Locally: `docker exec -i tournament-director-db mariadb -uroot -p<password> <database> < api/prisma/score-tables.sql`.

### Database script for payouts (D-281)

Run `api/prisma/payout-tables.sql` once on the production database **before the deploy that ships payouts**. It creates `Payouts` if it is missing, so running it again is safe, and it touches no legacy table. Without it the payout routes answer `503`. The results routes keep working and show no payout amounts (the read fails, the API logs `Payout amounts unavailable, so the results show none`). Same way as the other scripts. Locally: `docker exec -i tournament-director-db mariadb -uroot -p<password> <database> < api/prisma/payout-tables.sql`. The new permissions `payouts.read` and `payouts.write` need no setting: the director and admin hold them from the first request after the deploy.

### Database script for no-show moves (D-314)

Run `api/prisma/forced-advancer-column.sql` once on the production database **before the deploy that ships no-show moves**. It adds `SquadRegistration.ForcedAdvancer` if it is missing, so running it again is safe. Unlike the table scripts, it is required for existing pages: without the column, every squad and sweeper entry read fails. Locally: `docker exec -i tournament-director-db mariadb -uroot -p<password> <database> < api/prisma/forced-advancer-column.sql`. The permission `entries.override` needs no setting: the admin holds it from the first request after the deploy.

### Database script for lanes out of play (D-316)

Run `api/prisma/lanes-out-of-play-table.sql` once on the production database **before the deploy that ships lanes out of play**. It creates `LanesOutOfPlay` if it is missing, so running it again is safe, and it touches no legacy table. Without it the lane page, recap sheets, and score pages answer `503`. Same way as the other scripts. Locally: `docker exec -i tournament-director-db mariadb -uroot -p<password> <database> < api/prisma/lanes-out-of-play-table.sql`.

### Database script for admin overrides (D-318)

Run `api/prisma/admin-override-table.sql` once on the production database **before the deploy that ships sweeper refunds**. It creates `AdminOverrides` if it is missing, so running it again is safe. Without it only the refund save fails. Locally: `docker exec -i tournament-director-db mariadb -uroot -p<password> <database> < api/prisma/admin-override-table.sql`.

### Database script for SMART scholarships (D-317)

Run `api/prisma/smart-scholarship-column.sql` once on the production database **before the deploy that ships SMART scholarships**. It adds `Registrations.SmartScholarship` if it is missing, so running it again is safe. It is required for existing pages: without the column, the registrations list and desk registration fail, the payout pages answer `503`, and results show no payout amounts. The vendor routes read registrations too, so run it first. Locally: `docker exec -i tournament-director-db mariadb -uroot -p<password> <database> < api/prisma/smart-scholarship-column.sql`.

### Database script for the column rename (legacy issue #101)

Run `api/prisma/super-sweeper-ratio-column.sql` once on the production database **as you deploy 1.0.0**. It renames `Tournaments.SuperSweperCashRatio` to `SuperSweeperCashRatio`; running it again is safe. Unlike the other scripts, this one breaks the running API: the old API reads only the old name, and the new one only the new name. So run it just before the merge to `main`, outside a tournament, and expect tournament pages to fail until `deploy-api` finishes. To roll back the API, rename the column back first. Anything else that reads this column by its old name stops working. Locally: `docker exec -i tournament-director-db mariadb -uroot -p<password> <database> < api/prisma/super-sweeper-ratio-column.sql`.

### Database script for average checks (D-287)

Run `api/prisma/average-tables.sql` once on the production database **before the deploy that ships average verification**. It creates `AverageVerifications` if it is missing, so running it again is safe, and it touches no legacy table (no foreign key: our delete routes remove the row). Without it the Averages routes answer `503`, and so do the lane page, recap sheets, results, and the registrations list, which read the checks to work out handicap and the "Avg not verified" chip. So run it before the deploy, not after. Same way as the other scripts. Locally: `docker exec -i tournament-director-db mariadb -uroot -p<password> <database> < api/prisma/average-tables.sql`. The new permission `averages.verify` reaches the director and the admin with no role change (D-292). The vendor routes start refusing a handicap-division registration with no average (VC-08, D-289): send the registration site the note in [registration-api.md](requirements/registration-api.md#vendor-notes-to-send) first.

### Live updates (SSE, D-217)

The lane page keeps itself fresh over server-sent events: `GET /v1/tournaments/{id}/squads/{sessionId}/events` (and the sweeper twin). The Scores tab and score entry listen to the public `…/scores/events` the same way (D-232); both streams count against the 500. The streams go from the browser straight to the API's origin, so only the Azure settings matter, not GreenGeeks.

- **HTTP version 2.0** on the Web App (**on**, checked 2026-11-09; portal: Configuration > General settings > HTTP version; or `az webapp update -g rg-tournamentdirector-prod -n app-tournamentdirector-prod --http20-enabled true`). Without it a browser holds at most 6 connections to the API across all tabs, and each open lane page holds one stream. Keep **HTTP 2.0 Proxy** off: Express speaks HTTP/1.1 only, and Azure's front end already speaks HTTP/2 to the browser.
- **WebSockets are not needed.** SSE is plain HTTP.
- **Idle limit.** Azure's front end closes a connection that is quiet for about 4 minutes. The stream sends a `: heartbeat` comment every 25 s, so it stays open.
- **One instance only (D-224).** The hub that tells open pages about a change lives in the Node process. With two instances, a change saved on one never reaches a page connected to the other, and the plan bill doubles. Do not scale the plan out; no autoscale rule.
- **Deploys.** A deploy drops every stream. The server ends them first on SIGTERM, so shutdown does not wait out the 10 s limit, and each browser reconnects and refetches by itself.
- The API refuses a stream past 500 open connections with `503`.
- **Rate limit (D-223, D-232).** The default 100 requests a minute per address stays for every route except the live score routes, which count apart at `LIVE_RATE_LIMIT_MAX` (default 600) so a venue full of phones watching scores does not lock out the keepers. Raise `RATE_LIMIT_MAX` if more desks share one address, and `LIVE_RATE_LIMIT_MAX` if more viewers do.

### Custom domain (0.4.0)

At 0.4.0 the API moved to `api.bowlingmegabucks.com`. That DNS record now points to this API, not the legacy one, so the vendor cutover is done. The steps were:

- The plan is already Basic (B1), which allows a custom domain (the Free tier does not) and has Always On.
- Add the domain to the Web App (a CNAME to the default domain, plus the `asuid` TXT record) and bind a free App Service managed certificate.
- Set `API_BASE_URL` to `https://api.bowlingmegabucks.com` and redeploy the web app.

Sign-in needs this. The session is an `httpOnly` cookie (D-99), and the browser sends it from `bowlingmegabucks.com` only to an API on the same site. On `*.azurewebsites.net` it would be a third-party cookie, which Safari blocks. No one signs in to production before 0.4.0.

## Off season (Free tier)

Between seasons the plan can drop to F1, which saves about $12 a month (B1 Linux, East US, list price). Stopping the app saves nothing: Azure bills the plan. Run by hand, from the repo root, after `az login`:

| Command                         | Does                                                                                                              |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `npm run azure:down`            | Preview: what going down would change                                                                             |
| `npm run azure:down -- --apply` | Alert and availability test off; domain and certificate removed; Always On off; plan to F1                        |
| `npm run azure:up`              | Preview: what coming back would change                                                                            |
| `npm run azure:up -- --apply`   | Plan to B1; app settings restored; domain added with a new managed certificate; waits for `/ready`; monitoring on |

**While down, the site is broken on purpose.** The web app calls `https://api.bowlingmegabucks.com`, so its pages, sign-in, and the registration site's calls fail. Merges to `main` still deploy.

**Leave DNS alone.** `up` needs the `api` CNAME (to `app-tournamentdirector-prod-hga8gqavefcpc5b2.eastus-01.azurewebsites.net`) and the `asuid.api` TXT record at GreenGeeks. It checks the CNAME before it changes anything.

**Allow time before a tournament.** The certificate can take several minutes. Both commands are safe to run again if one stops partway.

The settings `up` restores are in `scripts/season.ts`: B1, one worker, Always On, HTTP/2, TLS 1.2, FTPS only, 32-bit, health check `/health`, startup `npm start`, WebSockets off, HTTPS only, client affinity off. Application settings and the Node runtime are not touched by either command. If you change any of the restored settings in Azure, change the script too.
