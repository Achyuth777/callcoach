/** The one place for the public pages' motion. The values were measured on the Habitline site. */

/** Parts of a page coming in: a soft start, no bounce. */
export const ENTER = { type: 'spring', duration: 0.6, bounce: 0 } as const
/** Seconds between one part and the next. */
export const STEP = 0.1
/** A button's label rolling over on hover. */
export const HOVER = { type: 'spring', duration: 0.45, bounce: 0 } as const
/** Digits rolling up to their value, one just after the other. */
export const ROLL = { type: 'spring', duration: 1, bounce: 0 } as const
export const DIGIT_STEP = 0.05
/** Something that slides to a new place: the header's panels, a highlight. */
export const SLIDE = { type: 'spring', duration: 0.45, bounce: 0 } as const
/** Follows the scroll position with a little weight. */
export const FOLLOW = { stiffness: 90, damping: 22, mass: 0.6 }
/** Lines, rings and bars filling up. */
export const FILL = { type: 'spring', duration: 1.6, bounce: 0 } as const
/** Seconds between two steps of a scene that repeats. */
export const BEAT = 1.6
/** Endless rows, in pixels a second. */
export const DRIFT = 16
/** A row slowing down or picking up speed when it is paused or resumed. */
export const BRAKE = { stiffness: 60, damping: 18 }
/** The page after a turn of the mouse wheel: the share of the way left that it covers in a frame. */
export const GLIDE = 0.05
/** The way to an in-page link, however long. */
export const JOURNEY = { duration: 1.2, easing: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2) }
