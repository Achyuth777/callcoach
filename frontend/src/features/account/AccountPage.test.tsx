import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeBackend } from '../../test/fakeBackend'
import { AuthContext, type AuthValue } from '../auth/authState'
import { AccountPage } from './AccountPage'
import type { AdminUsage } from './usageApi'

const usage: AdminUsage = {
  requestsToday: 120, dailyRequestBudget: 400, quotaUsedUp: true, resetsAt: '2026-12-13T08:00:00Z',
  days: [{ day: '2026-12-12', interviews: 4, requests: 120, inputTokens: 250000, outputTokens: 9000 }],
}

function open(admin: boolean) {
  const backend = fakeBackend({
    'GET /actuator/health': () => Response.json({ status: 'UP' }),
    'GET /api/v1/admin/usage': () => Response.json(usage),
  })
  render(
    <AuthContext value={{} as AuthValue}>
      <AccountPage user={{ id: 'u1', email: 'asha@example.com', displayName: 'Asha', consentRequired: false, emailVerificationRequired: false, admin, guest: false }} />
    </AuthContext>,
  )
  return backend
}

afterEach(() => vi.unstubAllGlobals())

describe('AccountPage', () => {
  it('shows admins the AI usage against the budget', async () => {
    open(true)
    expect(await screen.findByText('120 of 400')).toBeInTheDocument()
    expect(screen.getByText(/free quota is used up/)).toBeInTheDocument()
    expect(screen.getByRole('row', { name: '2026-12-12 4 120 250,000 9,000' })).toBeInTheDocument()
  })

  it('neither shows nor requests it for other users', async () => {
    const backend = open(false)
    expect(await screen.findByRole('heading', { name: 'Delete account' })).toBeInTheDocument()
    expect(screen.queryByText(/AI usage/)).not.toBeInTheDocument()
    expect(backend.mock.calls.some(([url]) => String(url).includes('admin'))).toBe(false)
  })
})
