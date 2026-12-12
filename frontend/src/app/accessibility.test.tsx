import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetCsrf } from '../api/client'
import { AuthProvider } from '../features/auth/AuthContext'
import { AuthGate } from '../features/auth/AuthGate'
import { accessibilityProblems } from '../test/axe'
import { csrfRoute, fakeBackend, problem } from '../test/fakeBackend'

const user = { id: 'u1', email: 'a@example.com', displayName: 'Asha', consentRequired: false, admin: false }
const emptyList = { items: [], page: 0, size: 10, totalItems: 0, totalPages: 0 }

function open(path: string, me: () => Response = () => Response.json(user)) {
  fakeBackend({
    'GET /api/v1/auth/me': me,
    'GET /api/v1/auth/csrf': csrfRoute,
    'POST /api/v1/auth/login': () => problem(400, 'Invalid request', 'Check the fields.', { errors: [{ field: 'email', message: 'Enter a valid email address.' }] }),
    'GET /api/v1/interviews?page=0&size=10': () => Response.json(emptyList),
    'GET /api/v1/me/usage': () => Response.json({}),
  })
  render(<MemoryRouter initialEntries={[path]}><AuthProvider><AuthGate /></AuthProvider></MemoryRouter>)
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
    open('/', () => problem(401, 'Not signed in', 'Sign in first.'))
    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'a@b' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'a password' } })
    fireEvent.submit(screen.getByRole('form', { name: 'Sign in' }))
    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveFocus())
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter a valid email address.')
  })

  it.each(['/interviews', '/account', '/nowhere'])('has no WCAG problems that axe can find on %s', async (path) => {
    open(path)
    await screen.findByRole('heading', { level: 1 })
    expect(await accessibilityProblems()).toEqual([])
  })
})
