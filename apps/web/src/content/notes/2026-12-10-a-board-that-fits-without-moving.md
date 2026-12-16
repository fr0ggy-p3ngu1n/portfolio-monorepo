---
title: Making a board fit any screen without moving a button
date: 2026-12-10
summary: In an AAC app, a button that moves is a bug. Here's how Sprout's board got cut off in landscape, and why the fix had to change size but never position.
topic: accessibility
tags: [flutter, accessibility, aac, sprout]
---

Kids using an AAC app learn where words are the way you learn where keys are on a keyboard. After a while they stop looking; their hand just goes there. Speech therapists call this motor planning, and it's why [Sprout](https://sproutaac.org) has a rule: **once a button is placed, it never moves.**

## The bug

Sprout's board is a grid of square buttons. Each button's size came from the screen's width: take the width, subtract the gaps, divide by the number of columns.

That's fine in portrait. In landscape, a 4×4 board sized from the width is taller than the screen, so the bottom row was cut off. On a Mac you can drag the window wide; on an iPad you just rotate it. Sprout asks iOS for portrait only, but iPadOS ignores that request when multitasking is turned on, so families would have seen this.

## The fix

Work out the largest square that fits both directions, and use the smaller of the two:

```dart
final byWidth = (box.maxWidth - spacing * (columns - 1)) / columns;
final byHeight = (box.maxHeight - spacing * (rows - 1)) / rows;
final cell = math.max(0.0, math.min(byWidth, byHeight));
```

The grid is then centered in whatever space is left. Buttons get smaller in landscape, but every button stays in the same row and column. That's the part that matters for motor planning: the layout scales, but it never rearranges.

The same sizing is used in the editor, so what a caregiver edits looks like what the child sees.

## The other thing that moved buttons

While checking this, I noticed a word-suggestion chip appear above the board after a few taps. It was an early piece of the prediction feature planned for the next version. When it appeared, it pushed the entire grid down by 44 points, which moved every button.

For v0.1.1 the suggestion strip is turned off; the app keeps learning from taps in the background. When it comes back in v0.2, it always takes its full height, even when it has nothing to suggest, so the grid underneath can't shift. There's a test for it: tap a word, wait for suggestions to appear, and check that the same button is still at exactly the same position.

## The rule I'm keeping

Anything that can change the board's layout, like rotation, window size, new features or settings, may change how big the buttons are, but never where they are.
