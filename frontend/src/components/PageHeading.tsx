import { useEffect, useRef, type Ref } from 'react'

const APP = 'CallCoach'
/** The heading shown when the site was opened: the browser already starts reading there. */
let firstHeading: HTMLElement | null = null

interface Props {
  /** The heading's text, and the browser tab's title. */
  title: string
  /** Replaces the tab title when the heading alone does not say which page it is. */
  tabTitle?: string
  className?: string
  ref?: Ref<HTMLHeadingElement>
}

/**
 * The h1 of a page. Names the browser tab, and takes the focus when the page changes: without a real page load, screen
 * readers would say nothing and the keyboard focus would stay where the old page was.
 */
export function PageHeading({ title, tabTitle = title, className = 'font-display text-[1.75rem] leading-tight tracking-tight sm:text-h3', ref }: Props) {
  const heading = useRef<HTMLHeadingElement | null>(null)

  useEffect(() => {
    document.title = `${tabTitle} · ${APP}`
  }, [tabTitle])

  useEffect(() => {
    firstHeading ??= heading.current
    if (heading.current !== firstHeading) heading.current?.focus()
  }, [])

  return (
    <h1 tabIndex={-1} className={`${className} font-semibold text-slate-900 outline-none`}
      ref={(element) => {
        heading.current = element
        if (typeof ref === 'function') ref(element)
        else if (ref) ref.current = element
      }}>
      {title}
    </h1>
  )
}
