---
title: Cloudflare's cache ignored my max-age
date: 2026-12-10
summary: The GitHub activity card was supposed to refresh every five minutes. It refreshed every four hours, because the cache had its own idea of how long to keep things.
topic: cloudflare
tags: [cloudflare, caching, workers]
---

The Playground on this site has a GitHub activity card: a contribution calendar and my latest commits across every public repo. A Worker builds it from the GitHub API and caches the answer, so visitors never call GitHub directly. I set the cache to five minutes.

After pushing a commit, I'd check the card and it wouldn't show up. An hour later, still nothing. The card was refreshing about every four hours.

## What was happening

The Worker stored its answer with the Cache API and a header of `Cache-Control: public, max-age=300`. I expected the edge to drop the entry after five minutes.

Two things got in the way:

1. **The Cache API doesn't promise to expire entries on your schedule.** Cloudflare decides how long to keep cached objects, and `max-age` isn't treated as a hard deadline. In practice my entries stayed far longer than five minutes.
2. **On a cache hit, Cloudflare rewrote the response's `Cache-Control`** to the zone's Browser Cache TTL, which was four hours. So even when a visitor got a fresh-enough copy, their browser was told to keep it for four hours.

## The fix

Stop relying on the cache to decide what's fresh, and check the age in code.

- When the Worker stores an answer, it adds its own header, `x-stored-at`, set to the current time.
- On every request it reads that header. If the entry is older than five minutes, it treats it as a miss and fetches fresh data from GitHub, whatever the cache thinks.
- Before returning a cached copy, it sets `Cache-Control` explicitly, so browsers keep it for one minute, not four hours.
- Errors are cached too, for 60 seconds, so a GitHub outage can't turn every visit into a new GitHub call.

The same pattern now runs the Last.fm card on the Playground.

## The lesson

A cache's expiry settings are a request, not a guarantee. If freshness matters, write down when you stored something and check it yourself.
