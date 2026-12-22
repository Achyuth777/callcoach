import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetCsrf } from '../../api/client'
import { AppRoutes } from '../../app/AppRoutes'
import { csrfRoute, fakeBackend, noContent, problem } from '../../test/fakeBackend'
import { AuthProvider } from './AuthContext'
import { CONSENT_VERSION } from './consentText'

const asha = { id: 'u1', email: 'asha@example.com', displayName: 'Asha', consentRequired: false, emailVerificationRequired: false, admin: false }

function CurrentPath() {
  const { pathname, search } = useLocation()
  return <output data-testid="path">{pathname + search}</output>
}

const currentPath = () => screen.getByTestId('path').textContent

/** Starts on the account page by default: these tests are about the session, not the interview pages. */
function renderApp(path = '/account') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
        <CurrentPath />
      </AuthProvider>
    </MemoryRouter>,
  )
}

/** A fake backend that remembers whether the browser is signed in. */
function statefulBackend(options: { consentRequired?: boolean; signedIn?: boolean } = {}) {
  let signedIn = options.signedIn ?? false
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
    'POST /api/v1/auth/guest': () => {
      signedIn = true
      return new Response(null, { status: 201 })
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

describe('signing in and protected pages', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    resetCsrf()
  })

  it('shows visitors the landing page, with links to sign in and register', async () => {
    statefulBackend()
    renderApp('/')
    expect(await screen.findByRole('heading', { level: 1, name: /real interview/ })).toBeInTheDocument()
    expect(currentPath()).toBe('/')

    fireEvent.click(screen.getAllByRole('link', { name: 'Sign in' })[0])
    fireEvent.click(await screen.findByRole('link', { name: 'Create an account' }))
    expect(await screen.findByRole('form', { name: 'Create account' })).toBeInTheDocument()
    expect(currentPath()).toBe('/register')
  })

  it('"Start Mock Interview" leads to the interview setup, with signing in on the way', async () => {
    statefulBackend()
    renderApp('/')
    fireEvent.click((await screen.findAllByRole('link', { name: 'Start Mock Interview' }))[0])
    expect(currentPath()).toBe('/login')
    await signIn()
    expect(await screen.findByRole('heading', { name: 'New interview' })).toBeInTheDocument()
    expect(currentPath()).toBe('/interviews/new')
  })

  it('still shows the landing page when the backend cannot be reached', async () => {
    fakeBackend({ 'GET /api/v1/auth/me': () => problem(503, 'Unavailable', 'Try later.') })
    renderApp('/')
    expect(await screen.findByRole('heading', { level: 1, name: /real interview/ })).toBeInTheDocument()
  })

  it.each(['/', '/login', '/register'])('sends a signed-in user from %s to their interviews', async (path) => {
    statefulBackend({ signedIn: true })
    renderApp(path)
    expect(await screen.findByRole('heading', { name: 'Your interviews' })).toBeInTheDocument()
    expect(currentPath()).toBe('/interviews')
  })

  it.each(['/interviews', '/interviews/new', '/interviews/i1/live', '/progress', '/account'])(
    'asks visitors to sign in before %s', async (path) => {
      statefulBackend()
      renderApp(path)
      expect(await screen.findByRole('form', { name: 'Sign in' })).toBeInTheDocument()
      expect(currentPath()).toBe('/login')
    })

  it('returns to the requested page after signing in, query included', async () => {
    statefulBackend()
    renderApp('/progress?type=HR')
    await signIn()
    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(currentPath()).toBe('/progress?type=HR')
  })

  it('remembers the requested page when the visitor switches to registering and back', async () => {
    statefulBackend()
    renderApp()
    fireEvent.click(await screen.findByRole('link', { name: 'Create an account' }))
    fireEvent.click(within(await screen.findByRole('form', { name: 'Create account' })).getByRole('link', { name: 'Sign in' }))
    await signIn()
    expect(await screen.findByText(/Signed in as/)).toBeInTheDocument()
    expect(currentPath()).toBe('/account')
  })

  it('shows an unknown address as not found, without asking to sign in', async () => {
    statefulBackend()
    renderApp('/nowhere')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Back to home' }))
    expect(currentPath()).toBe('/')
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

  it('signs out to the landing page, and the next person does not land on the last page', async () => {
    statefulBackend()
    renderApp()
    await signIn()

    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('heading', { level: 1, name: /real interview/ })).toBeInTheDocument()
    expect(currentPath()).toBe('/')
    fireEvent.click(screen.getAllByRole('link', { name: 'Sign in' })[0])
    await signIn()
    expect(await screen.findByRole('heading', { name: 'Your interviews' })).toBeInTheDocument()
  })

  it('sends a new user to sign in when the account was made but signing in failed', async () => {
    fakeBackend({
      'GET /api/v1/auth/csrf': csrfRoute,
      'GET /api/v1/auth/me': () => problem(401, 'Sign-in required', 'Sign in to continue.'),
      'POST /api/v1/auth/register': () => Response.json(asha, { status: 201 }),
      'POST /api/v1/auth/login': () => problem(429, 'Too many requests', 'Wait a moment.'),
    })
    renderApp('/register')

    const form = await screen.findByRole('form', { name: 'Create account' })
    type(within(form).getByLabelText('Name'), 'Asha')
    type(within(form).getByLabelText('Email'), 'asha@example.com')
    type(within(form).getByLabelText('Password'), 'correct horse battery')
    fireEvent.click(within(form).getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Your account was created. Please sign in.')).toBeInTheDocument()
    expect(currentPath()).toBe('/login')
  })

  it('asks to sign in again when the session runs out, then returns to the same page', async () => {
    let signedIn = true
    let expired = true
    fakeBackend({
      'GET /api/v1/auth/csrf': csrfRoute,
      'GET /api/v1/auth/me': () => (signedIn ? Response.json(asha) : problem(401, 'Sign-in required', 'Sign in to continue.')),
      'POST /api/v1/auth/login': () => {
        signedIn = true
        expired = false
        return noContent()
      },
      'GET /api/v1/interviews?page=0&size=10&type=HR': () => {
        if (!expired) return Response.json({ items: [], page: 0, size: 10, totalItems: 0, totalPages: 0 })
        signedIn = false
        return problem(401, 'Sign-in required', 'Sign in to continue.')
      },
    })
    renderApp('/interviews?type=HR')

    await signIn()

    expect(await screen.findByText('No interviews of this type yet.')).toBeInTheDocument()
    expect(currentPath()).toBe('/interviews?type=HR')
  })

  it.each([
    ['the header', false],
    ['the consent page', true],
  ])('says so when signing out from %s fails, and lets the user try again', async (_, consentRequired) => {
    fakeBackend({
      'GET /api/v1/auth/csrf': csrfRoute,
      'GET /api/v1/auth/me': () => Response.json({ ...asha, consentRequired }),
      'POST /api/v1/auth/logout': () => problem(503, 'Unavailable', 'Try later.'),
      'GET /actuator/health': () => Response.json({ status: 'UP' }),
    })
    renderApp()

    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not sign out. Please try again.')
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeEnabled()
  })

  it('shows the server message when registration fails', async () => {
    fakeBackend({
      'GET /api/v1/auth/csrf': csrfRoute,
      'GET /api/v1/auth/me': () => problem(401, 'Sign-in required', 'Sign in to continue.'),
      'POST /api/v1/auth/register': () =>
        problem(400, 'Registration failed', 'Could not create an account with those details.'),
    })
    renderApp('/register')

    const form = await screen.findByRole('form', { name: 'Create account' })
    type(within(form).getByLabelText('Name'), 'Asha')
    type(within(form).getByLabelText('Email'), 'asha@example.com')
    type(within(form).getByLabelText('Password'), 'correct horse battery')
    fireEvent.click(within(form).getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not create an account with those details.')
    expect(screen.getByRole('alert')).not.toHaveTextContent(/already exists/i)
  })
})

describe('continuing as a guest', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('lands on the interview setup, not on the interview list', async () => {
    resetCsrf()
    statefulBackend()
    renderApp('/login')

    fireEvent.click(await screen.findByRole('button', { name: 'Continue as Guest' }))

    expect(await screen.findByRole('heading', { name: 'New interview' })).toBeInTheDocument()
    expect(currentPath()).toBe('/interviews/new')
  })
})
