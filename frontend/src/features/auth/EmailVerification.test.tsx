import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { resetCsrf } from '../../api/client'
import { AppRoutes } from '../../app/AppRoutes'
import { csrfRoute, fakeBackend, noContent } from '../../test/fakeBackend'
import { AuthProvider } from './AuthContext'

const unconfirmed = {
  id: 'u1', email: 'asha@example.com', displayName: 'Asha', consentRequired: false, emailVerificationRequired: true,
  admin: false,
}

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider><AppRoutes /></AuthProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => resetCsrf())

describe('email verification', () => {
  it('holds an unconfirmed account back and can send the link again', async () => {
    let resent = 0
    fakeBackend({
      'GET /api/v1/auth/csrf': csrfRoute,
      'GET /api/v1/auth/me': () => Response.json(unconfirmed),
      'POST /api/v1/me/verification-email': () => {
        resent++
        return new Response(null, { status: 202 })
      },
    })
    open('/interviews')

    fireEvent.click(await screen.findByRole('button', { name: 'Send it again' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Sent')
    expect(resent).toBe(1)

    fireEvent.click(screen.getByRole('button', { name: 'I have confirmed it' }))
    expect(await screen.findByText('Not confirmed yet. Open the link in the email first.')).toBeInTheDocument()
  })

  it('confirms only when the button is pressed, with the token from the link', async () => {
    const sent: unknown[] = []
    fakeBackend({
      'GET /api/v1/auth/csrf': csrfRoute,
      'GET /api/v1/auth/me': () => Response.json({ ...unconfirmed, emailVerificationRequired: sent.length === 0 }),
      'POST /api/v1/auth/email/verify': (init) => {
        sent.push(JSON.parse(String(init.body)))
        return noContent()
      },
    })
    open('/verify-email#token=abc123')
    const confirm = await screen.findByRole('button', { name: 'Confirm my email' })
    expect(sent).toEqual([])

    fireEvent.click(confirm)

    expect(await screen.findByRole('status')).toHaveTextContent('Your email is confirmed')
    expect(sent).toEqual([{ token: 'abc123' }])
  })
})
