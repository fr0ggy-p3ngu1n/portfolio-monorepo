---
title: Audio-reactive visuals without the Web Audio API
date: 2026-12-10
summary: On Redacted Records, the logo pulses with the music. The obvious way to build that would have stopped playback on every locked iPhone.
topic: browsers
tags: [audio, ios, astro, redacted records]
---

[Redacted Records](https://theredactedrecords.com) is a site I built for Kyle Kupczyk, a mixing and mastering engineer in Phoenix. While a track plays, the logo's square brackets turn into a level meter, and the player's cover art and playhead glow with the music. It's a small touch, and it makes the site feel alive.

## The obvious way

The usual approach is the Web Audio API. Route the audio element through an `AnalyserNode`, read its loudness every frame, and drive the visuals from that. It takes a few lines.

The catch is on iPhones. Once an audio element is connected to a Web Audio graph, Safari stops treating it like a normal media player. When you lock the screen or switch apps, playback stops. On a music site, where people start a track and put the phone in their pocket, that's not a trade I was willing to make.

## Measure it ahead of time

The visuals don't need to analyze the audio live. They only need to know how loud the track is at any moment, and that never changes. So the build measures it once.

The asset script reads each master WAV file and computes its loudness (RMS) in 25 ms windows, which is 40 values per second. Each value fits in a single byte, so even a long track's envelope is tiny, small enough to fetch alongside the audio.

In the browser, a `requestAnimationFrame` loop reads the player's `currentTime`, finds the two nearest envelope values, blends between them and writes the result to a CSS variable on the page:

```ts
const pos = audio.currentTime * envelope.hz;
const i = Math.floor(pos);
const a = envelope.data[i] ?? 0;
const b = envelope.data[i + 1] ?? a;
target = Math.min(1, ((a + (b - a) * (pos - i)) / 255) ** 1.25 * 1.1);
```

Everything visual reads `--level` from CSS: the brackets' scale, the glow's opacity, the playhead. JavaScript publishes one number per frame, and CSS does the drawing.

## What this gets right

- **Playback is untouched.** The audio element is never connected to anything, so lock-screen playback and the phone's media controls work normally.
- **It's in sync.** The envelope is indexed by the player's own clock, so it can't drift from the audio.
- **It respects reduced motion.** With the system setting on, the loop skips the envelope and the meter stays at rest.
- **It's cheap.** No audio processing happens in the browser at all.

The trade-off is that it only works for audio I have ahead of time. For a site playing a fixed set of masters, that's exactly the case.
