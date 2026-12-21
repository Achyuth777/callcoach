import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../api/client'
import { AuthContext, type AuthValue } from './authState'
import { GuestButton } from './GuestButton'

function open(continueAsGuest: () => Promise<void>) {
  render(
    <AuthContext value={{ continueAsGuest } as unknown as AuthValue}>
      <MemoryRouter>
        <Routes>
          <Route index element={<GuestButton label="Continue as Guest" className="" />} />
          <Route path="interviews/new" element={<h1>Setup</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthContext>,
  )
  return fireEvent.click(screen.getByRole('button', { name: 'Continue as Guest' }))
}

describe('GuestButton', () => {
  it('starts the demo and opens the interview setup', async () => {
    const start = vi.fn(() => Promise.resolve())
    await open(start)
    expect(start).toHaveBeenCalledOnce()
    expect(await screen.findByRole('heading', { name: 'Setup' })).toBeInTheDocument()
  })

  it('explains a rate limit and stays usable', async () => {
    await open(() => Promise.reject(new ApiError(429, 'Too many requests', 'Slow down')))
    expect(await screen.findByRole('alert')).toHaveTextContent('All demo places are taken for now.')
    expect(screen.getByRole('button', { name: 'Continue as Guest' })).toBeEnabled()
  })
})
