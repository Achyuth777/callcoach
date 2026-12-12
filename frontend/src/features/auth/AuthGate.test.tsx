import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetCsrf } from '../../api/client'
import { csrfRoute, fakeBackend, noContent, problem } from '../../test/fakeBackend'
import { AuthProvider } from './AuthContext'
import { AuthGate } from './AuthGate'
import { CONSENT_VERSION } from './consentText'

const asha = { id: 'u1', email: 'asha@example.com', displayName: 'Asha', consentRequired: false, admin: false }

function renderApp() {
  // Starts on the account page: these tests are about the session, not the interview pages.
  render(
    <MemoryRouter initialEntries={['/account']}>
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
    </MemoryRouter>,
  )
}

/** A fake backend that remembers whether the browser is signed in. */
function statefulBackend(options: { consentRequired?: boolean } = {}) {
  let signedIn = false
  let consentRequired = options.consentRequired ?? false
  const consentBodies: unknown[] = []
  fakeBackend({
    'GET /api/v1/auth/csrf': csrfRoute,
    'GET /api/v1/auth/me': () =>
      signedIn ? Response.json({ ...asha, consentRequired }) : problem(401, 'Sign-in required', 'Sign in to continue.'),
    'POST /api/v1/auth/login': (init) => {
      const body = JSON.parse(String(init.body)) as { password: string }
      if (body.password !== 'correct horse battery') {
        return problem(401, 'Sign-in failed', 'Invalid email or password.')
      }
      signedIn = true
      return noContent()
    },
    'POST /api/v1/auth/logout': () => {
      signedIn = false
      return noContent()
    },
    'POST /api/v1/me/consent': (init) => {
      consentBodies.push(JSON.parse(String(init.body)))
      consentRequired = false
      return noContent()
    },
    'GET /actuator/health': () => Response.json({ status: 'UP' }),
  })
  return { consentBodies }
}

function type(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } })
}

async function signIn(password = 'correct horse battery') {
  const form = await screen.findByRole('form', { name: 'Sign in' })
  type(within(form).getByLabelText('Email'), 'asha@example.com')
  type(within(form).getByLabelText('Password'), password)
  fireEvent.click(within(form).getByRole('button', { name: 'Sign in' }))
}

describe('AuthGate', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    resetCsrf()
  })

  it('shows the sign-in form when there is no session', async () => {
    statefulBackend()
    renderApp()
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('signs in and shows the account page', async () => {
    statefulBackend()
    renderApp()

    await signIn()

    expect(await screen.findByText(/Signed in as/)).toHaveTextContent('Asha')
  })

  it('shows the server message when sign-in fails', async () => {
    statefulBackend()
    renderApp()

    await signIn('wrong password!!')

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.')
  })

  it('asks for consent first, and sends the current consent version', async () => {
    const { consentBodies } = statefulBackend({ consentRequired: true })
    renderApp()
    await signIn()

    expect(await screen.findByRole('heading', { name: /Before your first interview/ })).toBeInTheDocument()
    const agree = screen.getByRole('button', { name: 'Agree and continue' })
    expect(agree).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(agree)

    expect(await screen.findByText(/Signed in as/)).toBeInTheDocument()
    expect(consentBodies).toEqual([{ consentVersion: CONSENT_VERSION }])
  })

  it('signs out back to the sign-in form', async () => {
    statefulBackend()
    renderApp()
    await signIn()

    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('shows the server message when registration fails', async () => {
    fakeBackend({
      'GET /api/v1/auth/csrf': csrfRoute,
      'GET /api/v1/auth/me': () => problem(401, 'Sign-in required', 'Sign in to continue.'),
      'POST /api/v1/auth/register': () =>
        problem(409, 'Email already registered', 'An account with this email already exists.'),
    })
    renderApp()

    fireEvent.click(await screen.findByRole('button', { name: 'Create an account' }))
    const form = screen.getByRole('form', { name: 'Create account' })
    type(within(form).getByLabelText('Name'), 'Asha')
    type(within(form).getByLabelText('Email'), 'asha@example.com')
    type(within(form).getByLabelText('Password'), 'correct horse battery')
    fireEvent.click(within(form).getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('An account with this email already exists.')
  })
})
