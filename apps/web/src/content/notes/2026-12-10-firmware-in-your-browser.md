---
title: Firmware in your browser
date: 2026-12-10
summary: The LED panel on my Playground is driven by C written like microcontroller code, compiled to a 2.7 KB WebAssembly module. Here's why, and how it's built.
topic: embedded
tags: [webassembly, c, embedded]
---

I started my career writing software for networking hardware, where the code runs on devices with no operating system to lean on. The Playground on this site has a 32×8 LED panel that shows off that background: it scrolls text, sweeps a scanner, draws bars, and runs Conway's Game of Life. You can click LEDs to draw cells.

The animation logic is C, written the way I'd write it for a microcontroller, and it runs in your browser as WebAssembly.

## Rules I kept

- **No standard library.** It's compiled with `-nostdlib -ffreestanding`, so there's no `printf`, no `malloc`, no `string.h`.
- **No dynamic memory.** The framebuffer is a fixed array of 256 bytes, one brightness value per LED. Everything else is fixed-size too.
- **A fixed timestep.** The page calls `tick(elapsedMs)` every animation frame, and the C code advances its state in fixed 16 ms steps, about 60 per second, however fast your screen refreshes. That's how you keep animation timing stable on hardware with an unreliable clock.
- **Integer math.** Randomness comes from xorshift32, a few lines of bit shifts. The scrolling text uses a 5×7 font table holding only the glyphs it needs.

## How it's built

```sh
clang --target=wasm32 -O2 -nostdlib -ffreestanding \
  -Wl,--no-entry -Wl,--strip-all \
  -Wl,-z,stack-size=8192 -Wl,--initial-memory=65536 -Wl,--max-memory=65536 \
  -o leds.wasm leds.c
```

The module gets exactly one 64 KB page of memory with an 8 KB stack, and it can't grow. The result is 2,766 bytes.

## How the page draws it

The C code exports a few functions: `tick`, `set_mode`, `poke` for clicks, and `framebuffer`, which returns a pointer into the module's memory. The page wraps that memory in a `Uint8Array` and draws straight from it each frame. Nothing is copied between C and JavaScript. It's the same idea as a display driver reading a framebuffer.

It also behaves like a good citizen: the panel pauses when it scrolls off screen, and it starts paused if you've asked your system to reduce motion.

## Why bother

It would be easy to animate 256 dots in JavaScript. Writing it this way shows that the habits from embedded work, like fixed memory, deterministic timing and small binaries, carry over to the web. WebAssembly made that possible without changing how I'd write the C.
