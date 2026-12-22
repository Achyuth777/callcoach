import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PhoneNotice } from './PhoneNotice'

function lin(channel: number): number {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function luminance([r, g, b]: [number, number, number]): number {
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function contrast(a: [number, number, number], b: [number, number, number]): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (lighter + 0.05) / (darker + 0.05)
}

function hex(value: string): [number, number, number] {
  const n = value.replace('#', '')
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)]
}

function blend(fg: [number, number, number], bg: [number, number, number], alpha: number): [number, number, number] {
  return fg.map((channel, i) => Math.round(alpha * channel + (1 - alpha) * bg[i])) as [number, number, number]
}

const INK = hex('131515')
const PAPER = hex('f7f7f7')
const AMBER = hex('ff9803')
const AMBER_50 = hex('fffbeb')

describe('PhoneNotice', () => {
  it('keeps the phone warning and uses contrast-safe colours on light and dark surfaces', () => {
    render(<PhoneNotice />)
    const notice = screen.getByRole('note')
    expect(notice).toHaveTextContent('CallCoach is made for computers.')
    expect(notice.className).toContain('text-ink')
    expect(notice.className).toContain('bg-vivid-amber/25')
    expect(notice.className).toContain('border-ink')
    expect(notice.className).toContain('in-[.studio-dark]:text-amber-50')
    expect(notice.className).toContain('in-[.studio-dark]:bg-vivid-amber/20')
    expect(notice.className).toContain('in-[.studio-dark]:border-vivid-amber')
  })

  it('meets WCAG AA contrast for text and borders on paper and in the dark interview room', () => {
    const lightBg = blend(AMBER, PAPER, 0.25)
    const darkBg = blend(AMBER, INK, 0.2)

    expect(contrast(INK, lightBg)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(INK, PAPER)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(AMBER_50, darkBg)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(AMBER, darkBg)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(AMBER, INK)).toBeGreaterThanOrEqual(4.5)
  })
})
