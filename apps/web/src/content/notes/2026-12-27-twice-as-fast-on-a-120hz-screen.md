---
title: My game ran twice as fast on a 120 Hz screen
date: 2026-12-27
summary: The runner game hidden on this site moved everything a fixed amount per frame, so on a 120 Hz display it played at double speed. A fixed timestep makes it the same game on every screen.
topic: browsers
tags: [canvas, games, javascript]
---

There's a small endless runner hidden on this site: Gandalf on the road to Mordor, jumping orc pikes. While redrawing it this week, I found it had been running at double speed on some screens all along.

## Moving things per frame

The game loop used `requestAnimationFrame`, which calls your code once before each frame the screen draws. Every call did one step of the game: move the obstacles left by the current speed, add gravity to the jump, add to the score.

That only works if every screen draws the same number of frames. Most laptops and monitors draw 60 a second. A lot of newer screens draw 120 (MacBook Pros, recent iPhones and iPads), and gaming monitors go higher. On those, the loop ran twice as often, so everything moved twice as far each second. The jump, the speed and even the score all doubled. A 120 Hz player was playing a much harder game.

It also broke the leaderboard for them. To stop made-up scores, the server only accepts a score the run's elapsed time can explain: at most about 10 points a second, plus some slack. A 120 Hz player scored 20 a second, so after a few seconds of play, every score they earned was rejected as impossible.

## A fixed timestep

The fix is to stop tying the game to frames. The game now steps at 60 times a second, whatever the screen does:

- Each frame, add the time since the last frame to a running total.
- While that total holds at least one step's worth of time (1/60 of a second), run one step and take that time off.
- Then draw.

On a 60 Hz screen, that's one step per frame, same as before. At 120 Hz, about every other frame runs a step, and the frames in between draw the same state again. At 30 Hz, each frame runs two steps. In every case, one second of play is 60 steps, so the jump arc, the speed ramp and the scores are identical.

There's one cap: if the tab was in the background, the first frame back can report seconds of elapsed time. Without a limit, the game would fast-forward through all of it at once. So a single frame can add at most a quarter of a second.

## Why not just multiply by the time?

The other common fix is to scale every movement by the time since the last frame. That's fine for smooth motion, but a jump is gravity added to speed over and over, and doing that in uneven slices gives slightly different arcs at different frame rates. With leaderboard scores on the line, I wanted every player's jump to be exactly the same. Fixed steps guarantee that.

## Sharp on high-density screens too

The same screens usually have more pixels per inch, which showed another problem: the canvas was 900 pixels wide and stretched to fit, so on a Retina display it looked soft. Now the canvas's real size is multiplied by `devicePixelRatio` (capped at 2) and the drawing scaled to match, so the game logic still works in 900 × 340 and the lines stay crisp.

## The lesson

`requestAnimationFrame` tells you when to draw, not how much time passed. If anything in your loop is meant to happen at a fixed rate, measure the time yourself.
