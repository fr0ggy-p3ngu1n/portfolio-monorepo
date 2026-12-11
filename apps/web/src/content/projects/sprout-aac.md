---
title: Sprout AAC
summary: A free, open-source communication app for kids who can't rely on speech.
role: Founder and lead developer
period: December 2025 – present
url: https://sproutaac.org
repo: sproutaac/app
releases: true
image: https://sproutaac.org/screenshots/board-1200.webp
imageAlt: A Sprout communication board with sixteen color-coded symbol buttons, and the sentence bar reading I want, play.
stack: [Flutter, Dart, Riverpod, Drift (SQLite), ARASAAC symbols, Cloudflare Pages, D1]
order: 1
---

## Why it exists

AAC (augmentative and alternative communication) apps let kids who can't rely on speech talk by tapping pictures. The good ones cost up to $250, which puts them out of reach for a lot of families. Sprout is the free version, licensed under GPL v3 so it stays free.

## Three rules every decision has to pass

1. **Offline first.** The database on the device is the source of truth. A board works in the car, at the doctor's office, anywhere without Wi-Fi.
2. **Buttons never move.** Kids learn where words are by muscle memory, the way you type without looking. Once a button is placed, it stays there, on every screen size.
3. **Private by design.** A child's data never leaves the device unless the family exports it.

## What it does today

- **Starter boards picked by age:** 3×3 for ages 2 to 4, 4×4 for 5 to 7, 5×5 for 8 to 12, color-coded with the Fitzgerald Key.
- **30,000+ free ARASAAC symbols** with search, cached on the device so they keep working offline.
- **Speech that works offline**, using the phone or tablet's built-in voices. No account or API key.
- **Multiple children** on one device, each with their own boards.
- **A caregiver edit mode** behind a PIN, so kids can't change their board by accident.
- **Word prediction** that quietly learns from taps on the device. The suggestion strip ships in v0.2.

## How it's built

Flutter for one codebase across iPad, iPhone, Android and macOS. Drift (SQLite) holds everything locally, and Riverpod connects the database to the screens. The marketing site, [sproutaac.org](https://sproutaac.org), is static HTML on Cloudflare Pages with a D1-backed waitlist and an interactive demo board.

The app has 206 tests at 89% line coverage, and CI runs analysis and tests on every push.

## What I learned shipping v0.1.1

Taking real screenshots for the website turned up two bugs that tests had missed: a button at the end of setup that did nothing on a fresh install, and an editor that stayed blank on macOS after setting a PIN. I wrote up the first one in [The button that did nothing](/notes/the-button-that-did-nothing). Now I walk the real first-run path in a release build before every tag.

## What's next

- **v0.2:** iPad and iPhone through TestFlight, Android through Play testing, a beta with families and speech therapists, local backup and restore.
- **v0.3:** sharing boards in the Open Board Format, so speech therapists can send boards to families.
- **v1.0:** the App Store and Google Play.

The full plan is on the [roadmap](https://github.com/sproutaac/app#roadmap).
