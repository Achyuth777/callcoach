import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetCsrf } from '../api/client'
import { AuthProvider } from '../features/auth/AuthContext'
import { accessibilityProblems } from '../test/axe'
import { csrfRoute, fakeBackend, problem } from '../test/fakeBackend'
import { AppRoutes } from './AppRoutes'

const user = { id: 'u1', email: 'a@example.com', displayName: 'Asha', consentRequired: false, emailVerificationRequired: false, admin: false }
const emptyList = { items: [], page: 0, size: 10, totalItems: 0, totalPages: 0 }

const signedOut = () => problem(401, 'Not signed in', 'Sign in first.')

function open(path: string, me: () => Response = () => Response.json(user)) {
  fakeBackend({
    'GET /api/v1/auth/me': me,
    'GET /api/v1/auth/csrf': csrfRoute,
    'POST /api/v1/auth/login': () => problem(400, 'Invalid request', 'Check the fields.', { errors: [{ field: 'email', message: 'Enter a valid email address.' }] }),
    'GET /api/v1/interviews?page=0&size=10': () => Response.json(emptyList),
    'GET /api/v1/me/usage': () => Response.json({}),
  })
  render(<MemoryRouter initialEntries={[path]}><AuthProvider><AppRoutes /></AuthProvider></MemoryRouter>)
}

describe('accessibility of the app shell', () => {
  afterEach(() => {
    resetCsrf()
    vi.unstubAllGlobals()
  })

  it('names the tab and moves the focus to the heading when the page changes', async () => {
    open('/interviews')
    await screen.findByRole('heading', { name: 'Your interviews' })
    await waitFor(() => expect(document.title).toBe('Your interviews · CallCoach'))

    fireEvent.click(screen.getByRole('link', { name: 'Account' }))

    expect(await screen.findByRole('heading', { name: 'Account' })).toHaveFocus()
    expect(document.title).toBe('Account · CallCoach')
  })

  it('has a skip link that moves the focus past the navigation', async () => {
    open('/interviews')
    fireEvent.click(await screen.findByRole('button', { name: 'Skip to content' }))
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('moves the focus to the first field with an error', async () => {
    open('/login', signedOut)
    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'a@b' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'a password' } })
    fireEvent.submit(screen.getByRole('form', { name: 'Sign in' }))
    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveFocus())
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter a valid email address.')
  })

  it('the landing page has a skip link too', async () => {
    open('/', signedOut)
    fireEvent.click(await screen.findByRole('button', { name: 'Skip to content' }))
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it.each(['/', '/login', '/register', '/forgot-password', '/reset-password', '/verify-email'])('has no WCAG problems that axe can find on %s for visitors', async (path) => {
    open(path, signedOut)
    await screen.findByRole('heading', { level: 1 })
    expect(await accessibilityProblems()).toEqual([])
  })

  it('shows no 3D scene on the landing page, and only our own pictures, each with a description', async () => {
    open('/', signedOut)
    await screen.findByRole('heading', { level: 1 })
    expect(document.querySelectorAll('canvas')).toHaveLength(0)
    for (const image of document.querySelectorAll('img')) {
      expect(image.getAttribute('src')).toMatch(/^\/(?!\/)/)
      if (!image.closest('[aria-hidden=true], [role=img]')) expect(image.alt).not.toBe('')
    }
  })

  it('the logo leads back to the top of the landing page', async () => {
    open('/', signedOut)
    await screen.findByRole('heading', { level: 1 })
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    fireEvent.click(screen.getAllByRole('link', { name: 'CallCoach' })[0])
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
  })

  it('every section link on the landing page leads to a section', async () => {
    open('/', signedOut)
    await screen.findByRole('heading', { level: 1 })
    const links = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')!)
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) expect(document.querySelector(link), link).not.toBeNull()
  })

  it.each(['/interviews', '/account', '/nowhere'])('has no WCAG problems that axe can find on %s', async (path) => {
    open(path)
    await screen.findByRole('heading', { level: 1 })
    expect(await accessibilityProblems()).toEqual([])
  })
})
