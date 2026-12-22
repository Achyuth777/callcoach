/**
 * Phones are not supported in v1 (PRD §10). Only a notice, and only for touch screens: a zoomed-in desktop window is
 * just as narrow and must keep working (WCAG 1.4.10).
 *
 * Light pages use ink on an amber wash. The live room is `studio-dark`, where ink would disappear, so the same notice
 * switches to amber-50 on a darker amber wash. Both pairs, and the borders, stay at or above WCAG AA.
 */
export function PhoneNotice() {
  return (
    <p
      role="note"
      className="hidden border-b-2 border-ink bg-vivid-amber/25 px-6 py-2 text-sm text-ink pointer-coarse:max-md:block in-[.studio-dark]:border-vivid-amber in-[.studio-dark]:bg-vivid-amber/20 in-[.studio-dark]:text-amber-50"
    >
      CallCoach is made for computers. On a phone, answering by voice and the animated interviewer may not work.
    </p>
  )
}
