import axe from 'axe-core'

/** WCAG 2.2 A and AA problems in the rendered page. jsdom has no layout, so contrast and target size are checked in a browser. */
export async function accessibilityProblems(): Promise<string[]> {
  const result = await axe.run(document.body, {
    runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
    // Pages are tested without the layout that provides these landmarks.
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false }, 'landmark-one-main': { enabled: false } },
  })
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)
}
