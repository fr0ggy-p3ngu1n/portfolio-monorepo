---
title: Sprout AAC
summary: A free, open-source communication app for kids who can't rely on speech.
role: Founder and lead developer
period: December 2025 – present
url: https://sproutaac.org
repo: sproutaac/app
releases: true
image: https://sproutaac.org/screenshots/board-1200.webp
imageAlt: A Sprout communication board with sixteen color-coded symbol buttons. The sentence bar reads I want, with two suggested next words, play and eat, below it.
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
- **A caregiver Edit Mode** behind a PIN for each child, so kids can't change their board by accident. Caregivers can add a word in two taps, move or swap buttons, and add favorites picked during setup.
- **Word suggestions** that learn from taps on the device and show the likely next words above the board.
- **Local backup and restore** to a single file, so boards survive a lost or replaced device without any cloud account.
- **Profile photos** so each child can find their own board on a shared device.

## How it's built

Flutter for one codebase across iPad, iPhone, Android and macOS. Drift (SQLite) holds everything locally, and Riverpod connects the database to the screens. The marketing site, [sproutaac.org](https://sproutaac.org), is static HTML on Cloudflare Pages with a D1-backed waitlist and an interactive demo board.

The app has 365 tests at 92% line coverage (not counting generated code), and CI runs analysis and tests on every push.

## What I learned shipping v0.1.1 and v0.2.0

Taking real screenshots for the website turned up two bugs that tests had missed: a button at the end of setup that did nothing on a fresh install, and an editor that stayed blank on macOS after setting a PIN. I wrote up the first one in [The button that did nothing](/notes/the-button-that-did-nothing). Now I walk the real first-run path in a release build before every tag.

For v0.2.0 I added an upgrade test: install the last release, use it like a family would, then upgrade. It found eleven issues before the tag, from favorites picked in setup never reaching the board to a color picker that had saved every button near-black since v0.1.0. All of them shipped fixed in v0.2.0.

## What's next

- **v0.3:** sharing boards in the Open Board Format, so speech therapists can send boards to families.
- **v0.4:** switch scanning, larger grids and Spanish.
- **v1.0:** iPad, iPhone and Android test builds, a beta with families and speech therapists, then the App Store and Google Play.

The full plan is on the [roadmap](https://github.com/sproutaac/app#roadmap).
