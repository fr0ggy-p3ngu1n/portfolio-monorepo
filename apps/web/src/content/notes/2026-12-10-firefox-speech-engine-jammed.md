---
title: Firefox's speech engine jammed, and only my browser could tell me why
date: 2026-12-10
summary: Read aloud on this site broke in one browser on one machine. Two fixes based on common advice failed before a small diagnostic found the real cause.
topic: accessibility
tags: [debugging, web speech api, firefox, accessibility]
---

This site has a read-aloud button, part of the reading tools I brought over from [ClearPath](https://clearpathext.com). It reads the section on screen and highlights each word as it's spoken. It worked in Chrome and Safari. In Firefox on my Mac, it worked once. After I pressed Stop, it never spoke again until I reloaded the page.

## Two fixes that didn't work

The Web Speech API has a reputation for quirks, and the internet has plenty of advice for them: resume the engine before speaking, add a short delay after cancelling, re-create the utterance, re-select the voice. I tried the two most common fixes. Neither changed anything, and I was guessing, because I couldn't see what the engine was doing.

## Making the browser tell me

So I stopped guessing. I added a diagnostic mode: open the site with `?debug-speech` in the URL and it logs every step of read aloud to the console, including each utterance's start, end and error events, and the engine's `speaking` and `pending` flags before and after each call.

The log showed what was happening. When Stop called `speechSynthesis.cancel()`, the audio stopped, but the engine never finished stopping. The interrupted utterance fired no `end` event and no `error` event, `speaking` stayed `true`, and every utterance queued after that sat in `pending` forever. The engine was jammed, and nothing short of a reload cleared it.

To be sure, I wrote a small self-running test that tried six different ways of stopping and restarting speech, then printed a table of which ones recovered. On my Firefox, none did. Once an utterance was interrupted, the engine was done.

## The fix

If you can't safely interrupt speech, don't. In Firefox, Stop no longer calls `cancel()`.

- Read aloud now speaks one short phrase at a time instead of handing the engine a whole section.
- In Firefox, Stop simply stops queuing phrases. The current phrase finishes, which takes a moment, and the highlight follows it to the end.
- The Read button shows "Finishing…" until that phrase ends, so you can't start a new read on top of a stopping one.
- Other browsers still cancel instantly.

The diagnostic stayed. `?debug-speech` still works, because the next speech bug will probably also only happen on someone else's machine.

## What I took from it

When a bug only shows up in one environment, folklore is a poor guide. A diagnostic that runs in the failing browser and prints exactly what happened found the cause faster than any amount of reading.
