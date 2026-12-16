---
title: Workers won't compile WebAssembly, so I handed it a 31-byte module
date: 2026-12-16
summary: A security upgrade broke the link-preview cards on my Playground. The new version of the image library compiles WebAssembly at runtime, which Cloudflare Workers forbid. The fix was a module small enough to read byte by byte.
topic: embedded
tags: [webassembly, workers, security]
---

The Playground has a link-preview card maker: type a title and a Cloudflare Worker renders a 1200×630 PNG. It uses satori to lay out the card as SVG and resvg to turn that into an image, both running as WebAssembly.

During a security pass I patched every dependency advisory, which meant moving satori to version 0.33. When I ran the Worker locally, the card maker stopped working.

## What changed

satori 0.33 shapes text with HarfBuzz, the same text engine browsers use, compiled to WebAssembly. Its loader assumes a normal environment: it reads its `.wasm` file from disk when imported, looks up its own folder, and builds small pieces of WebAssembly as it goes.

A Worker has none of that. There's no filesystem, no page URL to look up, and one hard rule: **you can't compile WebAssembly from bytes at runtime.** Workers only run modules that were compiled when the Worker was deployed.

## Most of it was plumbing

I replaced the package entry with a shim (Wrangler can alias one module to another). It:

- hands HarfBuzz the `.wasm` file pre-compiled, through the loader's `instantiateWasm` hook, the same way resvg already gets its module;
- waits to load until satori first asks for it, so nothing runs while the Worker starts up;
- gives the loader a placeholder folder for the one moment it looks for its own, then takes it away again.

## The interesting part

HarfBuzz lets JavaScript pass it callbacks. To store a JS function in a WebAssembly function table, the loader wraps it in a tiny WebAssembly module that it **compiles on the spot**. That's the forbidden step, and no setting turns it off.

But satori's text shaping only uses one kind of callback: a function that takes a single integer and returns nothing. So I wrote that wrapper by hand. It imports one JavaScript function and exports it again as a WebAssembly function. Compiled, it's **31 bytes**, and it ships with the Worker like any other module.

The shim swaps that pre-built wrapper in for the runtime compiler. If anything ever asks for a different kind of callback, it throws a clear error instead of failing somewhere deep inside HarfBuzz.

## The trade-off

This only covers what satori uses today. A future version could need another callback type, so the project notes say to render a card locally after any satori or HarfBuzz upgrade, before pushing. It also adds about 150 KB to a Worker that's already close to the free plan's 3 MB limit.

## The lesson

"This platform doesn't allow X" often means "this library does X in one place". Find that place, and you may only need to do that one piece ahead of time.
