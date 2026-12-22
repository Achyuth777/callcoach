import { BUTTON_SM } from '../features/landing/styles'

/** Class names shared by the signed-in pages, so that they do not repeat raw colours. */
export const CARD = 'rounded-card bg-white p-6 shadow-float'
export const PILL_PRIMARY = `${BUTTON_SM} hover:bg-ink-soft disabled:opacity-60`
export const PILL_SECONDARY =
  'inline-flex items-center justify-center rounded-full border border-ink/20 bg-white px-5 py-3 text-sm font-semibold whitespace-nowrap text-ink hover:bg-mist disabled:opacity-60'
export const CHIP = 'rounded-full bg-mist px-3 py-1 text-xs font-medium text-charcoal'
export const CHIP_ACTIVE = 'rounded-full bg-vivid-amber/25 px-3 py-1 text-xs font-medium text-ink'
export const LINK = 'font-medium text-ink underline decoration-vivid-orange decoration-2 underline-offset-4 hover:text-charcoal'
export const SELECT = 'rounded-xl border border-silver bg-white px-4 py-2.5 text-sm text-ink'
export const H2 = 'font-display text-lg font-semibold tracking-tight'
