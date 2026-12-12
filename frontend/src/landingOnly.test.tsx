import { render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
  window.history.pushState(null, '', '/')
})

async function open(path: string) {
  vi.resetModules()
  vi.stubEnv('VITE_LANDING_ONLY', 'true')
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  window.history.pushState(null, '', path)
  const { default: App } = await import('./App')
  render(<App />)
  return fetch
}

it('the public preview never calls a backend or links to pages that need one', async () => {
  const fetch = await open('/')
  expect(screen.getByRole('heading', { level: 1 })).toBeVisible()
  expect(screen.getByText('Preview: interviews aren’t online yet')).toBeVisible()
  const addresses = screen.getAllByRole('link').map((link) => link.getAttribute('href'))
  expect(addresses.filter((href) => !/^(\/$|#|https:\/\/github\.com\/)/.test(href!))).toEqual([])
  expect(fetch).not.toHaveBeenCalled()
})

it('the public preview has no sign-in page', async () => {
  await open('/login')
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeVisible()
})
