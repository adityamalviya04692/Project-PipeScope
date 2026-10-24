---
name: motion-system
description: How PipeScope moves. Read before adding or changing any animation, transition or landing-page effect in this repo.
---

# PipeScope motion system

Motion here has a job: show what the product does, or confirm what the user just did. Decoration that
moves on its own is the exception, and there is exactly one of it per page.

## The signature moment
The landing hero replays stage 13 of the bundled nightly_orders_etl demo (src/components/StageReplay.tsx): executor task bars race, one straggler keeps running, the doctor pins its skew finding on it, then the tuned run replays with even bars. Every number comes from the two sample event logs in public/sample (20.4 min -> 4.5 min; one task 4.2 GB / 13.5 min vs a 26 MB / 3.4 s median; 7.3 GB spilled). Recompute them if the samples change.

Keep it a pure function of elapsed time (derive every state from `t`), pause it when off-screen
(IntersectionObserver), and show its most telling frame, static, under `prefers-reduced-motion`.

## Where motion lives
- Landing: StageReplay (signature). The hero copy and the rest of the page stay still.
- App: Spark Doctor findings, lineage graph selection and path highlighting (React Flow), view switches, button press feedback.

## Tokens
Warm editorial palette in :root of src/styles.css (--bg cream, --accent burnt orange, --critical, --good, --c1..--c7 series colours, --layer-* for medallion layers). Plus Jakarta Sans headings with the serif italic accent only where it is already used. Ease tokens: --ease-out, --ease-in-out.

## Rules
- Animate `transform` and `opacity` only (`clip-path` and SVG `stroke-dashoffset` are fine). Never `width`, `height`, `top`, `left` or `transition: all`.
- Curves: entering/exiting `cubic-bezier(0.23, 1, 0.32, 1)`; moving on screen `cubic-bezier(0.77, 0, 0.175, 1)`; colour/hover `ease`; constant motion `linear`. Never `ease-in` on UI.
- Durations: press 100-160 ms, popovers 150-250 ms, panels 200-400 ms. Explanatory landing motion may be longer.
- Enter from `scale(0.95-0.97)` + `opacity: 0`, never `scale(0)`. Exit the way you entered.
- Hover motion only inside `@media (hover: hover) and (pointer: fine)`. Buttons get press feedback (`scale(0.97)` on `:active`).
- No fade-and-slide-up on every section and no hover lift on every card: that is the generic look this project avoids.
- Anything a user can trigger repeatedly uses transitions (they retarget), not keyframes (they restart).
- Every animation ships with its `prefers-reduced-motion` variant: fewer and gentler, opacity instead of movement.
- Check the result in a browser: watch it at 2-5x slower, and on a phone width.
