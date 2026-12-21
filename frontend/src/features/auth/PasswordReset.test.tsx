import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { resetCsrf } from '../../api/client'
import { AppRoutes } from '../../app/AppRoutes'
import { csrfRoute, fakeBackend, noContent, problem } from '../../test/fakeBackend'
import { AuthProvider } from './AuthContext'

function CurrentAddress() {
  const { pathname, hash } = useLocation()
  return <span data-testid="address">{pathname + hash}</span>
}

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
        <CurrentAddress />
      </AuthProvider>
    </MemoryRouter>,
  )
}

function backend(reset = noContent) {
  const sent: unknown[] = []
  fakeBackend({
    'GET /api/v1/auth/csrf': csrfRoute,
    'GET /api/v1/auth/me': () => problem(401, 'Sign-in required', 'Sign in to continue.'),
    'POST /api/v1/auth/password/forgot': (init) => {
      sent.push(JSON.parse(String(init.body)))
      return new Response(null, { status: 202 })
    },
    'POST /api/v1/auth/password/reset': (init) => {
      sent.push(JSON.parse(String(init.body)))
      return reset()
    },
  })
  return sent
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

beforeEach(() => resetCsrf())

describe('forgot password', () => {
  it('is reached from sign in, and answers without saying whether the account exists', async () => {
    const sent = backend()
    open('/login')
    fireEvent.click(await screen.findByRole('link', { name: 'Forgot password?' }))
    type('Email', 'asha@example.com')
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))

    expect(await screen.findByRole('status')).toHaveTextContent('If that address has an account')
    expect(sent).toEqual([{ email: 'asha@example.com' }])
  })

  it('takes the token out of the address, sends it with the new password and returns to sign in', async () => {
    const sent = backend()
    open('/reset-password#token=abc123')
    await screen.findByRole('button', { name: 'Change password' })
    expect(screen.getByTestId('address').textContent).toBe('/reset-password')

    type('New password', 'a brand new passphrase')
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Your password was changed')
    expect(sent).toEqual([{ token: 'abc123', password: 'a brand new passphrase' }])
  })

  it('says when the link is no longer valid', async () => {
    backend(() => problem(400, 'Link not valid', 'This reset link has expired or was already used. Ask for a new one.'))
    open('/reset-password#token=old')
    await screen.findByRole('button', { name: 'Change password' })
    type('New password', 'a brand new passphrase')
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('expired or was already used')
  })

  it('cannot be submitted without a token', async () => {
    backend()
    open('/reset-password')

    expect(await screen.findByRole('button', { name: 'Change password' })).toBeDisabled()
  })
})
