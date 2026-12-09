# DoW IV Explorer

A private site for learning what is in Dawn of War IV multiplayer: every faction's build menu, buildings and their tiers, units, research, upgrades, abilities and stratagems, all linked to each other. The game data comes from your own install, through `dow4_extract.py` and `dow4_normalize.py`. On top of it you keep your own layer: the name the game actually shows for each thing, and notes.

One Cloudflare Worker serves the page, the game data file and a small API. Your names and notes are saved in D1. Sign-in is Cloudflare Access, and the API checks the Access token itself as well, so it stays closed if Access is ever turned off.

It's a pnpm workspace in TypeScript, laid out like the matchup library: `core` holds the shared types and text rules, `api` is the Worker, `web` is the React page.

## How it fits together

The game data and your names are kept apart on purpose.

The game data is one static file, `multiplayer.json` from the normalizer, shipped with the page as an asset. It is read only. A patch means a new file, nothing else. It never goes into git: `pnpm data:import` copies it into `packages/web/public/data`, which git ignores, and it is only reachable after sign-in.

Your names and notes live in D1, in a `notes` table keyed by the internal id (for example `bdg_spm_hq_s1`). Internal ids survive patches, so your names carry over to every new build. Every change also goes into `note_history`, so an earlier version is never lost.

The page joins the two in the browser. A thing shows your name if you gave it one, then the editor label from the data, then a tidied version of the id. Names you haven't set show with a dashed underline, so you can see what is left to learn.

The export at Names, **Export names for the normalizer**, downloads `dow4-names.json` in the shape `dow4_normalize.py --names` reads. That puts your names into the data files themselves, for anything else you build on them later.

## What's in the repo

`packages/core/src/types.ts` describes the normalized data (schema version 1). `catalog.ts` is the in-memory index over it: what each faction builds, building tier chains, names, search. `describe.ts` turns conditions, effects and costs into readable lines. `notes.ts` holds the rules for names and notes and the export format. `db/migrations` is the D1 schema. `packages/core/test` has the tests (`pnpm test`); the ones against real data run once a build has been imported.

`packages/api/src/worker.ts` is the Worker (Hono): `/api/health`, `/api/notes` to read, save and delete, `/api/notes/export`, and `/api/notes/<id>/history`. Everything else is the page. `auth.ts` is the Access token check.

`packages/web/src` is the page (React and Vite): `pages` for the screens (home, faction tabs, one page per thing, Names, search), `components` for the shared pieces, `data` for loading the game file and the API, `styles/global.css` for the colours and shared styles.

`scripts/import-data.mjs` copies a normalized build into the page. `data` is a spare folder for your own copies, kept out of git.

## Deploy

Run everything in PowerShell. Each step ends with what you should see before moving on.

### 1. Rebuild the game data with the updated normalizer

This version of `dow4_normalize.py` links listening post tiers and the neutral points each faction turns into its own, which the Buildings tab relies on. Save it over the old one in `C:\Users\andre\Documents\dow4`, then:

```powershell
cd C:\Users\andre\Documents\dow4
```

```powershell
py dow4_normalize.py
```

It should print `Build 27144697: 1453 multiplayer entities, 2592 in total` and the paths it wrote.

### 2. Put the repo on GitHub

Unzip into `C:\Users\andre\Documents\dow4-explorer`. On github.com, create an empty repository called `dow4-explorer` (no README, no .gitignore). Public is fine, since no game data goes into git, but private works the same.

```powershell
cd C:\Users\andre\Documents\dow4-explorer
```

```powershell
git init -b main
```

```powershell
git add .
```

```powershell
git status
```

`git status` should list `packages`, `scripts`, `data/README.md`, `README.md` and the config files. It should not list any JSON in `packages/web/public/data`, nor `.dev.vars`, `node_modules` or a `dist` folder.

```powershell
git commit -m "DoW IV Explorer v1"
```

```powershell
git remote add origin https://github.com/Osiris1316/dow4-explorer.git
```

```powershell
git push -u origin main
```

### 3. Install and sign in to Cloudflare

```powershell
pnpm install
```

```powershell
npx wrangler whoami
```

`pnpm install` should end with `Done`. `whoami` should show your Cloudflare account; if it says you're not logged in, run `npx wrangler login` first.

### 4. Create the database

```powershell
npx wrangler d1 create dow4-explorer
```

It prints a `database_id`. Open `wrangler.jsonc` and paste it over `REPLACE_WITH_YOUR_DATABASE_ID`. Answer no to "Would you like Wrangler to add it on your behalf?" and no to connecting to the remote resource for local dev. If it added an entry anyway, copy its id into the `DB` entry and delete the added one, so `d1_databases` holds exactly one entry: binding `DB`, name `dow4-explorer`, your id, and `migrations_dir` `packages/core/src/db/migrations`.

### 5. Create the tables

```powershell
pnpm migrate:remote
```

It asks to confirm, then shows `0001_notes.sql` with a tick.

### 6. Bring in the game data

```powershell
pnpm data:import "C:\Users\andre\Documents\dow4\dow4-extract\27144697\normalized"
```

It should print `Imported build 27144697: 1453 entities -> packages/web/public/data/multiplayer-27144697.json`.

### 7. Deploy the Worker

```powershell
pnpm run deploy
```

Use `pnpm run deploy`, not `pnpm deploy`, which is a different pnpm command. It builds the page, deploys the Worker with it, and prints the address, `https://dow4-explorer.andrei-35b.workers.dev`. If it fails with "binding DB of type d1 failed to generate" (code 10021), the new database isn't ready yet: wait a few minutes and run it again. If you open the address now, the page loads but says **Sign-in is not set up yet**. That's expected until the next two steps are done.

### 8. Put it behind Cloudflare Access

In the Cloudflare dashboard, go to **Workers & Pages**, open **dow4-explorer**, and open the **Access** tab.

Choose **Protect this Worker behind Access**, then **All traffic**, so the workers.dev address, preview URLs and the game data file are all covered. Create a policy just for this app: action Allow, an Include rule on Emails with your address, and a session duration of 2 weeks. The modal's own session duration tops out at 7 days; the policy's is more specific and wins. Apply it.

### 9. Tell the Worker which Access app to trust

You need the team domain (in Zero Trust, under Settings, the same `https://<your-team>.cloudflareaccess.com` as the matchup library) and this app's audience tag (in Zero Trust, Access, Applications, open dow4-explorer, the **AUD tag** under Additional settings, about 64 characters of digits and a to f).

```powershell
npx wrangler secret put TEAM_DOMAIN
```

```powershell
npx wrangler secret put POLICY_AUD
```

Type both exactly as written: they are the secret names. Wrangler then asks for the value: paste the team domain (with `https://`) for the first and the audience tag for the second. Nothing shows while you paste, and secrets take effect without another deploy.

### 10. Check it

Open the address in a browser. You should get the Access sign-in, then the four factions. Give something a name, reload, and it should still be there. To confirm the API is closed to anyone not signed in:

```powershell
curl.exe -s -o NUL -w "%{http_code}" https://dow4-explorer.andrei-35b.workers.dev/api/notes
```

Expect `302` or `403`, never `200`.

## After a game patch

Extract, normalize, import, deploy. Your names and notes are untouched, because they're keyed by internal id.

```powershell
cd C:\Users\andre\Documents\dow4
```

```powershell
py dow4_extract.py dump
```

```powershell
py dow4_normalize.py
```

Read `normalize-report.txt` in the new build's `normalized` folder for anything new the script didn't understand. Then, from the repo folder, with the new build number in the path:

```powershell
pnpm data:import "C:\Users\andre\Documents\dow4\dow4-extract\<new build>\normalized"
```

```powershell
pnpm run deploy
```

The footer shows which build the site is on. Older builds' files stay in `packages/web/public/data` until you delete them; only the one named in `manifest.json` is loaded.

## Local development

```powershell
Copy-Item .dev.vars.example .dev.vars
```

```powershell
pnpm migrate:local
```

```powershell
pnpm dev
```

`pnpm dev` starts the Worker on port 8787 and the page on port 5173. Open http://localhost:5173: the page reloads as you edit it, and `/api` goes to the local Worker and its own local D1, separate from the real one. `.dev.vars` turns sign-in off locally. It's ignored by git and never deployed. Never set `ALLOW_NO_AUTH` on the real Worker. The page needs a build imported with `pnpm data:import` first.

Before you push a change:

```powershell
pnpm typecheck
```

```powershell
pnpm test
```

## What to know about the data

Names in the data are editor labels written by the developers, not the localized names the game shows. That's the gap the Names page is for. The localized text is in encrypted files the extractor deliberately doesn't open.

A few readings are inferred rather than stated by the data. "Within 120 of" a building assumes the one distance comparison type in the data means "closer than". Placement phases count from 1 (marker, construction site, finished), going by a research named "skipmarker" that picks phase 2. A "locked preview" is an option listed with a condition plus a hidden copy of that condition turned around, which can never be met on that tier; the same option appears without conditions on the next tier. If the game ever shows otherwise, the wording is in `packages/core/src/describe.ts`.
