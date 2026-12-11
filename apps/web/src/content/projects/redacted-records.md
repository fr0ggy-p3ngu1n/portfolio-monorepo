---
title: Redacted Records
summary: A booking and portfolio site for a Phoenix mixing, mastering and production engineer.
role: Designer and developer (client work)
period: Launched October 2026
url: https://theredactedrecords.com
repo:
releases: false
image: https://theredactedrecords.com/img/og/default.jpg
imageAlt: The Redacted Records site, with Kyle Kupczyk's name and photo in black and white.
stack: [Astro, TypeScript, Cloudflare Workers, D1, Resend]
order: 3
---

## The brief

Kyle Kupczyk mixes, masters and produces music in Phoenix. His brief was short: his name, his services, a way to book him, and a page where people can hear his work. The site needed to look like him, so the design starts from the black-and-white "redacted" idea in the name.

## What I built

- **A player that keeps playing across pages.** You can start a track and keep browsing. It has previous and next, and it shows up on phone lock screens with the cover art.
- **Visuals that move with the music.** The logo turns into a level meter while a track plays. The loudness of every track is measured ahead of time, so this works without the Web Audio API, which would stop playback on iPhones when the screen locks.
- **Share pages for each track**, with their own link-preview images.
- **Public play counts**, counted after 30 seconds of real listening, once per track per visit.
- **A booking form** that emails Kyle and sends the person a confirmation. The confirmation deliberately doesn't repeat what they wrote, so the form can't be used to send spam.
- **Colors taken from the album cover**, used sparingly for glows and accents.

## How it's built

Astro on Cloudflare Workers: static pages, plus two small API routes for booking and play counts. D1 stores the play counts, Resend sends the email, and both routes are rate limited. Fonts and the logo are inlined or preloaded, so nothing pops in when you move between pages.

The site went live in October 2026.
