---
title: My server couldn't read Monkeytype. Your browser can.
date: 2026-12-10
summary: A public API that worked on my laptop returned 429 from Cloudflare. The fix was to stop using a server at all.
topic: cloudflare
tags: [cloudflare, apis, rate limits]
---

I wanted my [Monkeytype](https://monkeytype.com) typing stats on this site. Monkeytype has a public profile endpoint that needs no API key, so the plan looked simple: add a route to my API on Cloudflare Workers, fetch the profile, keep the fields I need, and cache the answer for an hour so visitors never touch Monkeytype directly.

It worked on my laptop. In production, every request came back **429 Too Many Requests**.

## Why

Monkeytype allows 100 profile requests per hour, and it counts them **per IP address**. When my laptop made the request, it used my home connection's IP, which had made two requests all day.

A Worker doesn't have an IP of its own. Outbound requests leave from addresses Cloudflare shares across a huge number of customers. Somebody else's Worker had already spent that address's 100 requests for the hour, so mine was rejected before it could make its first call. Caching didn't help: you can't cache an answer you never got.

I'd already hit this once. The CI badge on this site's live status card asks GitHub for workflow runs, and GitHub's unauthenticated limit is also per IP. That one ended up running in the browser for the same reason.

## The fix

Monkeytype's API sends `Access-Control-Allow-Origin: *`, so any website may call it from a browser. Each visitor's browser uses its own IP and its own 100 requests. Nobody visits my site 100 times an hour, so the limit stops mattering.

The page now fetches the profile once, shares that one request between the Playground card and the line on the Gamer card, and trims the response in the browser. I deleted the Worker route and added `api.monkeytype.com` to the site's `connect-src` Content Security Policy.

There are trade-offs. There's no shared cache anymore, and the full profile reaches the browser, not just the fields I show. That's fine here because everything in it is already public on Monkeytype's own profile page. If I needed private data, I'd use a Monkeytype API key on the server, since keyed requests are limited per account rather than per IP.

## What I check now

Before putting a public API behind a Worker, I look for two things in its docs:

- **Is the rate limit per IP or per key?** Per-IP limits and shared egress IPs don't mix.
- **Does it allow cross-origin requests?** If it does and the data is public, the browser may be the better place to call it.
