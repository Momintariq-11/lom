# LOM: how it runs

Everyone opens the same address, **https://lom.solviqx.cloud**, on a Windows laptop, Mac or phone. All of them read and write one database.

| Name on Cloudflare | What it is |
| --- | --- |
| `lom-textile` (Pages) | The app and its API |
| `lom-textile-db` (D1) | The live factory database |
| `log-textile-db` (D1) | Old database, not used by this app |

## Publish an update
```bash
npm run publish:live
```
Within about 5 minutes, open screens show an orange **Update** button. Tapping it loads the new version. Publishing never touches the factory data.

If the update adds a file to `d1/migrations/`, run `npm run database:update` first.

## People and passwords
- **Add a cashier:** the Admin does this in the app, under **Admin > Staff > Add a cashier**. Each person has their own email, and picks their own password at first sign-in.
- **Forgotten password, or a new Admin:** run this. It prints a new temporary password. Use `employee` for a cashier.
  ```bash
  npm run user:add -- "Full Name" name@example.com admin
  ```
- Logins live only in the database, and passwords are stored scrambled, so nobody can read them back. Ten wrong passwords pause that login for 15 minutes. One internet connection gets 20 tries in 15 minutes, and 5 for any one login.

## Put it on a device
- **Windows laptop (Edge or Chrome):** open the address, then use the install icon in the address bar.
- **Android (Chrome):** menu > Add to Home screen.
- **iPhone (Safari):** Share > Add to Home Screen.
- **Mac:** the LOM app already opens the same address.

## First-time setup (once)
```bash
npx wrangler login
npx wrangler d1 create lom-textile-db   # copy the database_id into wrangler.jsonc
npm run database:update
npm run user:add -- "Owner Name" owner@example.com admin
npm run publish:live
```

## Secrets
Set these in Cloudflare under **Workers & Pages > lom-textile > Settings > Variables and Secrets**, as type **Secret**. Both come from **Turnstile** in the Cloudflare dashboard. Nobody can sign in until both are set.

| Name | What it is |
| --- | --- |
| `TURNSTILE_SITE_KEY` | The widget's site key |
| `TURNSTILE_SECRET` | The widget's secret key |

## Try changes without touching live data
Put the same two names in a file called `.dev.vars` (never uploaded), using the test keys from Cloudflare's Turnstile testing page. Then:
```bash
npm run dev
npm run user:add -- "Test" test@example.com admin --local   # once, in a second terminal
```
This uses a separate practice database on your own computer.

## What each file does

| File | What it does |
| --- | --- |
| `src/pages/` | The screens: login, home, buying and selling, production, accounts, staff |
| `src/lib/factoryEngine.ts` | All the sums: stock, costs, sales, khata |
| `src/lib/factoryStore.tsx` | Saves entries and picks up other people's |
| `src/lib/serverConnection.ts` | Talks to the server |
| `src/lib/passwordKey.ts` | Scrambles a typed password before it leaves the device |
| `src/i18n/` | English and Urdu words |
| `server/apiRoutes.ts` | Sign-in, staff and data requests |
| `server/passwords.ts` | Checks passwords |
| `server/loginProtection.ts` | Blocks bots, password guessing and requests from other sites |
| `public/_headers` | Security rules the browser follows |
| `server/sharedRecords.ts` | Reads and saves the shared factory data |
| `d1/migrations/` | Sets up the database tables |
| `desktop/appWindow.ts` | The Mac app's window, which opens the live address |
| `desktop/tellAppWhichComputer.ts` | Lets the app know it is running on a Mac |
| `scripts/` | Add a person; finish the Mac app build |
| `tests/` | Automatic checks, run with `npm test` |

These names are fixed by the tools that read them, so they must stay: `package.json`, `package-lock.json`, `index.html`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `wrangler.jsonc`, `electron-builder.yml`, `functions/api/[[path]].ts`.
