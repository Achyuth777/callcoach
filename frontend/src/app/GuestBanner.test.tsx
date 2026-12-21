import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthValue } from '../features/auth/authState'
import { AppLayout } from './AppLayout'

function open(guest: boolean) {
  const signOut = vi.fn(() => Promise.resolve())
  const user = { id: 'u1', email: 'g@guest.invalid', displayName: 'Guest', consentRequired: false,
    emailVerificationRequired: false, admin: false, guest }
  render(
    <AuthContext value={{ signOut, state: { status: 'signedIn', user } } as unknown as AuthValue}>
      <MemoryRouter initialEntries={['/interviews']}>
        <Routes>
          <Route element={<AppLayout />}><Route path="interviews" element={null} /></Route>
          <Route path="register" element={<h1>Register</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthContext>,
  )
  return signOut
}

describe('the demo banner', () => {
  it('lets a guest leave the demo to create an account', async () => {
    const signOut = open(true)
    expect(screen.getByText(/Demo mode/)).toHaveTextContent('Demo mode: one 10-minute interview.')
    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }))
    expect(await screen.findByRole('heading', { name: 'Register' })).toBeInTheDocument()
    expect(signOut).toHaveBeenCalledOnce()
  })

  it('is not shown to account holders', () => {
    open(false)
    expect(screen.queryByText(/Demo mode/)).not.toBeInTheDocument()
  })
})
