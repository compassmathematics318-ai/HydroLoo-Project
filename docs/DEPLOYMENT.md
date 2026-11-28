# Deploying Hydroloo

## Current project

The Cloudflare Pages project is named `hydroloo`; its public origin is `https://hydroloo.pages.dev`. Supabase supplies the backend. See `TESTING.md` for the deployment verification status. Account authentication is handled by Cloudflare’s official CLI, and no management credentials are stored in this repository.

## First deployment to a new account

1. Create free Supabase and Cloudflare accounts. Do not enable a paid subscription or purchase a domain for this demo.
2. Create a dedicated **Free** Supabase project. Run `supabase/setup.sql` once in its SQL Editor. Keep its database password private.
3. Copy `.env.example` to `.env.local`; supply the project URL and public publishable key. These are browser-safe because database permissions enforce access.
4. Run `npm ci`, `npm run check`, and the real-backend browser tests.
5. Run `npx wrangler login`. A browser opens for Cloudflare authorization. Current Wrangler supports `--device` for device-code login and `--use-keyring` for OS credential storage. For Pages-only deployment, request `--scopes account:read user:read pages:write`. The user must complete authentication personally.
6. Create a Pages project using an available name:

```sh
npx wrangler pages project create YOUR_PROJECT_NAME --production-branch main
```

Wrangler 4.169 may offer automatic conversion to Workers when creating a new Pages project. This release uses the existing static Pages platform; its supported `--force` creation option opts out of that conversion. Consult `--help` and current Cloudflare documentation when versions change. Do not deploy an automatically reconfigured architecture without reviewing its changes. Existing Pages projects do not need that creation flag on subsequent deploys.

7. Build and deploy:

```sh
npm run build
npx wrangler pages deploy dist --project-name YOUR_PROJECT_NAME --branch main
```

8. Wait for Cloudflare to return a successful deployment URL. Open that **actual** URL in a fresh browser and test `/`, `/app`, a direct nested route, and a saved record from another device. Do not treat project creation or a configuration file as deployment success.

`public/_redirects` supplies the SPA route fallback. `public/_headers` supplies CSP and security headers; `sw.js` uses no-cache for updates. No server functions or privileged secrets are required by this hosting configuration.

## Alternative: drag-and-drop upload

If CLI authorization is unavailable, build locally and use Cloudflare Dashboard → Workers & Pages → Create application → Pages / Get started → Upload assets (wording can vary). Upload the contents of `dist` or a ZIP containing those contents with `index.html` at its root. Choose a project name and deploy. Record the URL Cloudflare returns.

Because the production build embeds the public Supabase settings, a prebuilt upload needs no additional runtime variables. Never upload `.env.local`, source-control metadata, or the full source directory as web assets.

## Source code on GitHub

The source-only package is intended for `https://github.com/compassmathematics318-ai/HydroLoo-Project` on a separate branch named `Joseph_Branch`. Clone the destination repository into a new directory, check that the branch does not already exist on the remote, create it from the checked-out default branch, and copy the package contents into the new branch's working tree. Review and stage the intended changes before committing. For an exact source snapshot, remove the default branch's tracked files **only in the new branch of the fresh clone** before copying; do not remove the `.git` directory. Never force-push or push to the default branch.

```sh
git switch -c Joseph_Branch
# Copy the source package contents into the repository root, then review.
git add .
git status
git commit -m "Add HydroLoo project"
git push -u origin Joseph_Branch
```

Authenticate with GitHub’s normal credential flow. Do not put a token into the remote URL or commit environment files. `package-lock.json` pins the installed dependencies. Keep `.env.local` private; restore it from `.env.example` for local testing.

For automatic builds on future projects, Cloudflare Pages can connect to a GitHub repository. Use build command `npm run build`, output directory `dist`, Node 22.12+ (tested Node 26.13), and add the two public VITE variables as build variables. Existing Direct Upload projects cannot be converted to Git integration in place: create a separate Git-integrated project, or use the CLI from your normal release process. Keep both pointing to the same Supabase project if testing the same workspace.

## After deployment

- Visit `/app` and confirm all three seeded demo systems appear.
- Save a fictional maintenance entry from a phone and retrieve it from a laptop; repeat in reverse.
- Keep the tab visible or refocus it; fallback refresh runs every 30 seconds.
- Verify direct navigation to `/app/systems` survives a refresh.
- On an actual phone, check Add to Home Screen and launch the installed icon.
- Check Supabase project health before judging; a free project can be paused for inactivity.
- Keep the Cloudflare account on its Free plan and monitor Supabase quotas.

## Updating and resetting

Rebuild and use the same Pages deployment command for frontend changes. Never rerun the initial schema migration against an initialized database. Add a new migration for later schema changes.

To restore demo samples, an administrator runs `supabase/reset-demo.sql`, then `supabase/seed.sql`. The reset permanently removes demo systems and their child records and preserves private organizations. Seed dates are relative to the reset date. Do this outside a judging session and export any demo records you need first.

## Official references

- [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)
- [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)
- [Supabase securing the Data API](https://supabase.com/docs/guides/api/securing-your-api)
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
