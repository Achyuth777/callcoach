/**
 * Phones are not supported in v1 (PRD §10). Only a notice, and only for touch screens: a zoomed-in desktop window is
 * just as narrow and must keep working (WCAG 1.4.10).
 */
export function PhoneNotice() {
  return (
    <p role="note" className="hidden bg-amber-50 px-6 py-2 text-sm text-amber-900 pointer-coarse:max-md:block">
      CallCoach is made for computers. On a phone, answering by voice and the animated interviewer may not work.
    </p>
  )
}
