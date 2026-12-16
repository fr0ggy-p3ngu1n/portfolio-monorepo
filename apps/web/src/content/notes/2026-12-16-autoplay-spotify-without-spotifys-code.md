---
title: Autoplaying Spotify without loading Spotify's code
date: 2026-12-16
summary: Spotify's official way to control its player would have meant weakening this site's security policy everywhere. Its player already understood two messages, so I sent them myself.
topic: browsers
tags: [security, csp, javascript]
---

The About section has a card for *Barren and Bewitched*, the debut album from my solo project, Bewitched Cadaver. Press play and a Spotify player opens inside the card. Nothing from Spotify loads until you press it.

I wanted one press to start the music. A plain embedded player doesn't do that: it opens, and you press play a second time.

## The official way

Spotify publishes an iFrame API, a script that creates the player for you and gives you `play()` and `pause()`. I added it, and the site's Content Security Policy blocked it.

The policy is strict on purpose: scripts only come from this site, plus a few named exceptions. I allowed Spotify's script, and it was blocked again, this time for using `eval`. Allowing that means adding `'unsafe-eval'` to the policy, and a policy can't allow it for one script only. It would apply to the whole site, to cover one button on one card.

## What the script was doing

Instead of loosening the policy, I read what the library actually does. The player itself is an ordinary iframe from `open.spotify.com`, and the library talks to it with `postMessage`, the browser's standard way for a page and an embedded frame to message each other. The conversation is short:

1. The page loads the player URL with `utm_source=iframe-api`, which tells the player it will be controlled.
2. The player posts `{type: "ready"}` when it has loaded.
3. The page replies `{command: "load_complete_ack"}`, then `{command: "play"}`.

That's a few lines of code. The card does it directly, with two checks on every incoming message: it must come from Spotify's exact origin, and from this card's own iframe. Anything else is ignored.

If the "ready" message never arrives, the player still appears once it has loaded, so the worst case is the old behavior: press play twice.

## What the policy ended up allowing

Only `frame-src https://bandcamp.com https://open.spotify.com`, so the two players can be embedded. No new script sources, and no `unsafe-eval`. The Bandcamp player, the other option on the card, gets its `autoplay` setting in its URL and needs nothing else.

## Testing it for real

Both policy blocks showed up only on the live site. The local dev server doesn't apply the headers file, so everything worked there. Now any feature that depends on the policy gets checked on the deployed site before I call it done.

## The lesson

An official library can be the most expensive way to use a feature. When it asks for more trust than the feature needs, look at what it sends over the wire. Sometimes it's two messages you can send yourself.
