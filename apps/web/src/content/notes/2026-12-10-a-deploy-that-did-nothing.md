---
title: A deploy that silently did nothing for seven months
date: 2026-12-10
summary: Every push to ClearPath's website "deployed". None of them went live. The settings screen looked perfect the whole time.
topic: cloudflare
tags: [cloudflare pages, ci/cd, debugging]
---

In September 2026 I sat down to update [clearpathext.com](https://clearpathext.com), ClearPath's website. I pushed a change and waited for it to go live. It didn't. Then I noticed the live site didn't match what was in the repo either. Nothing I'd pushed since early in the year was there.

## Everything looked fine

The site was set up with Cloudflare Pages' built-in GitHub integration: push to `main`, and Pages builds and deploys. The settings screen said exactly that: production branch `main`, automatic deployments enabled. No warnings, no failed-build emails that I'd noticed.

The **Deployments** tab told the real story. Each push had triggered a build, and each build had failed in about three seconds with "Output directory dist not found".

## The cause

The **Build command** field in the Pages dashboard was blank. With no build command, Pages skipped straight to looking for the build output, didn't find a `dist` folder, and gave up. No build had actually run in about seven months.

Meanwhile, deploying by hand with `wrangler pages deploy` worked perfectly, which is part of why it went unnoticed. Only the automatic path was broken.

There was one more trap. I first tried to put the build command in the repo's `wrangler.toml`. A Pages project with a `wrangler.toml` switches to reading its settings from that file, but Pages configs don't support a `[build]` section; that's Workers only. The whole config then fails validation before anything runs. The build command has to be set in the dashboard.

## The fix, and the change after it

Setting the build command to `pnpm run build` fixed ClearPath's site.

For this site, I went further. It deploys with GitHub Actions instead: the workflow builds the site and deploys it with `wrangler`, and every step's log is right there in the Actions tab. If a deploy fails, the commit gets a red mark on GitHub, where I'll actually see it.

## What I check now

- **Don't trust the settings page; check the last deploy.** If the newest deployment is older than your newest commit, something's wrong.
- **Prefer a pipeline you can see.** A failure that shows up next to your commit is much harder to miss than one buried in a dashboard.
