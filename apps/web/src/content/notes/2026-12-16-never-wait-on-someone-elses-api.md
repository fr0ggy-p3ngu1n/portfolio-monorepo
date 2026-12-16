---
title: Never make a visitor wait on someone else's API
date: 2026-12-16
summary: My music and gaming cards sometimes took 2.4 seconds to load, because an expired cache made the visitor wait for Last.fm or Steam. Now an old copy answers in milliseconds while a fresh one is built behind it.
topic: cloudflare
tags: [cloudflare, caching, workers]
---

The About section on this site has two live cards: what I've been listening to on Last.fm, and what I've been playing on Steam. A Worker calls both services and caches each piece separately. "Now playing" is fresh for 90 seconds, top artists for an hour, my game library for six hours.

They usually loaded in about 0.4 seconds. But when I timed them, the first request after a piece expired took **2.4 seconds** for music and 1.2 for gaming. Because "now playing" expires every 90 seconds, that happened all the time.

## Why expiry made people wait

The cache worked like most do: if the copy is fresh, return it; if not, fetch a new one and make the visitor wait for it. That's fine when the source is fast. Last.fm and Steam aren't, and some visitor had to pay for every refresh.

## Serve the old copy, refresh behind it

The fix is a pattern called stale-while-revalidate:

- **Fresh copy:** return it, same as before.
- **Expired but not ancient:** return it right away, and rebuild it in the background with `waitUntil`, which lets the Worker keep working after it has answered.
- **Missing, or too old to trust:** only then wait for the source.

A short lock in the cache makes sure only one request per data center rebuilds a piece at a time, so an expiry doesn't turn into a burst of calls to Steam.

Serving old data has a cost: for a moment, the card can be out of date. So those answers are marked `stale: true` and the browser is told not to keep them. When the page sees that flag, it asks again four seconds later, by which time the new copy is ready. Testing locally, an expired request came back in **7 milliseconds** marked stale, and the next one was fresh.

The cache still checks ages itself, for the reason in [Cloudflare's cache ignored my max-age](/notes/cloudflare-cache-ignored-max-age).

## Then the cards stopped needing a reload

Two more pieces made the cards feel live:

- **A snapshot at build time.** The stats are baked into the page, so the cards show real numbers before any JavaScript runs. A snapshot never claims a song is playing right now; that becomes "last played".
- **Refreshing in place.** The cards update every minute while the tab is visible, and again when you come back to it, so new songs and games show up without a page reload.

## The bug it surfaced

Watching the cards update, I noticed the gaming card said I last played a game from two days earlier, not the one I'd played that morning. "Last played" came from the six-hour library, not the 90-second live data. Now it asks Steam for just the recent games' times, which is a small call.

## The lesson

When someone else's API is slow, an expired cache shouldn't be the visitor's problem. Answer with what you have, say it's stale, and fix it behind the scenes.
