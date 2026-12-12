import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BackendStatus } from './BackendStatus'

function mockFetch(impl: () => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(impl))
}

describe('BackendStatus', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows a checking state first', () => {
    mockFetch(() => new Promise(() => {}))
    render(<BackendStatus />)
    expect(screen.getByRole('status')).toHaveTextContent('Checking backend')
  })

  it('shows up when the backend reports UP', async () => {
    mockFetch(async () => Response.json({ status: 'UP' }))
    render(<BackendStatus />)
    expect(await screen.findByText('Backend is up')).toBeInTheDocument()
  })

  it('shows unhealthy when the backend reports DOWN', async () => {
    mockFetch(async () => Response.json({ status: 'DOWN' }, { status: 503 }))
    render(<BackendStatus />)
    expect(await screen.findByText(/unhealthy/)).toBeInTheDocument()
  })

  it('shows unreachable when the request fails', async () => {
    mockFetch(async () => {
      throw new TypeError('Failed to fetch')
    })
    render(<BackendStatus />)
    expect(await screen.findByText('Backend is unreachable')).toBeInTheDocument()
  })

  it('shows unreachable when the reply is not JSON', async () => {
    mockFetch(async () => new Response('Bad Gateway', { status: 502 }))
    render(<BackendStatus />)
    expect(await screen.findByText('Backend is unreachable')).toBeInTheDocument()
  })
})
