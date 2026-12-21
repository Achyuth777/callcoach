# 0010: Motion of the public pages

- **One system.** Springs, delays and speeds live in `frontend/src/features/landing/timing.ts`, measured on the Habitline
  site. Components use Motion for React; the landing page has no CSS animation.
- **Lenis for smooth page scrolling** (MIT, free, 7 kB gzip). Motion can't smooth the page's own scrolling. It loads
  after the page, in its own file; if it fails, the page scrolls as usual. Touch and keyboard scrolling stay native, and any
  key press ends a glide so the focus is never pulled away.
- **Accessibility.** With reduced motion there is no gliding, drifting or rolling. One button, always on screen,
  pauses everything that keeps moving by itself (WCAG 2.2.2); the card rows also rest under the mouse and off screen. Rolling digits and labels are read out once.
- **The turning Earth is a film** (H.264, 1 MB, no sound), not a 3D scene, which would need a much larger library. It loads
  only near the screen, rests with the pause button, and stays a picture with reduced motion.
