---
title: ClearPath
summary: A browser extension that makes cluttered web pages easier to read and understand.
role: Creator and developer
period: 2026 – present
url: https://clearpathext.com
repo: clearpath-ext/clearpath-extension
releases: true
image: https://clearpathext.com/og.png
imageAlt: The ClearPath logo and tagline, The web, on your terms.
stack: [TypeScript, React, Manifest V3, Web Speech API, DOMPurify, Astro, Cloudflare]
order: 2
---

## Why it exists

Sprout gives kids a voice. ClearPath works the other way around: it makes the web readable for people who find most pages overwhelming, including people with dyslexia, autism, cognitive disabilities or a brain injury, people learning English, and older adults.

## What it does

- **Read aloud**, with each word highlighted as it's spoken.
- **Reading mode**, which strips a page down to the text that matters, with OpenDyslexic and four themes.
- **A reading ruler** and other focus tools.
- **AAC symbol overlays** that put ARASAAC pictures next to words, for people who read with symbols.
- **Definitions that work offline**, from a bundled dictionary of 21,881 words.
- **Text simplification** that rewrites hard passages in plainer language, using the reader's own OpenAI or Anthropic key, or a local Ollama model.
- **Shareable settings profiles**, so a teacher or caregiver can set things up once and share them.

## Privacy

ClearPath collects nothing: no analytics, no telemetry, no accounts. Settings stay in the browser. When someone uses simplification, the text goes straight from their browser to their own provider; it never passes through a ClearPath server. The extension only asks for the `storage` and `contextMenus` permissions.

## How it's built

A Manifest V3 extension in TypeScript and React. Page content is sanitized with DOMPurify before ClearPath re-renders it. Read aloud uses the browser's built-in speech engine. The site, [clearpathext.com](https://clearpathext.com), runs on Astro and Cloudflare.

v0.7.0 shipped in October 2026 with an accessibility pass of the extension itself, bundled symbols and a smaller permission set. It has 458 tests and 93% statement coverage.

## What's next

- **v0.8:** a first-run welcome that sets people up in a minute.
- **v0.9:** more polish and a security audit.
- **v1.0:** the Chrome Web Store. Firefox comes after that.
