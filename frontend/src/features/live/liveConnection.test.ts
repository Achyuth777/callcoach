import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeWebSocket } from '../../test/fakeWebSocket'
import { LiveConnection, liveUrl, PONG_TIMEOUT_MS, RESUME_WINDOW_MS, type ConnectionStatus } from './liveConnection'

describe('LiveConnection', () => {
  let statuses: ConnectionStatus[]
  let connection: LiveConnection

  beforeEach(() => {
    vi.useFakeTimers()
    FakeWebSocket.install()
    statuses = []
    connection = new LiveConnection('ws://test/live', { onMessage: () => {}, onStatus: (s) => statuses.push(s) })
    connection.open()
    vi.advanceTimersByTime(0)
    FakeWebSocket.latest().open()
  })

  afterEach(() => {
    connection.close()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('builds the socket URL on the page origin', () => {
    expect(liveUrl('abc', { protocol: 'https:', host: 'app.example' } as Location)).toBe('wss://app.example/api/v1/interviews/abc/live')
  })

  it('pings every 15 seconds', () => {
    vi.advanceTimersByTime(15_000)
    FakeWebSocket.latest().receive({ type: 'pong' })
    vi.advanceTimersByTime(15_000)
    expect(FakeWebSocket.latest().sent).toEqual([{ type: 'ping' }, { type: 'ping' }])
  })

  it('stays connected while the server answers', () => {
    for (let i = 0; i < 10; i++) {
      vi.advanceTimersByTime(15_000)
      FakeWebSocket.latest().receive({ type: 'pong' })
    }
    expect(FakeWebSocket.instances).toHaveLength(1)
    expect(statuses.at(-1)).toBe('open')
  })

  it('reconnects when a ping gets no answer, and ignores the dead socket from then on', () => {
    const dead = FakeWebSocket.latest()
    vi.advanceTimersByTime(15_000 + PONG_TIMEOUT_MS)
    expect(statuses.at(-1)).toBe('reconnecting')
    vi.advanceTimersByTime(1_000)
    expect(FakeWebSocket.instances).toHaveLength(2)
    FakeWebSocket.latest().open()
    dead.drop()
    expect(statuses.at(-1)).toBe('open')
  })

  it('checks the connection at once when the network changes', () => {
    window.dispatchEvent(new Event('online'))
    expect(FakeWebSocket.latest().sent).toEqual([{ type: 'ping' }])
    vi.advanceTimersByTime(PONG_TIMEOUT_MS)
    expect(statuses.at(-1)).toBe('reconnecting')

    window.dispatchEvent(new Event('online')) // no need to wait for the next try
    vi.advanceTimersByTime(0)
    expect(FakeWebSocket.instances).toHaveLength(2)
  })

  it('reconnects with backoff after a drop', () => {
    FakeWebSocket.latest().drop()
    expect(statuses.at(-1)).toBe('reconnecting')
    vi.advanceTimersByTime(1_000)
    expect(FakeWebSocket.instances).toHaveLength(2)
    FakeWebSocket.latest().open()
    expect(statuses.at(-1)).toBe('open')
  })

  it('gives up once the resume window has passed', () => {
    FakeWebSocket.latest().drop()
    for (let i = 0; i < 30 && statuses.at(-1) !== 'lost'; i++) {
      vi.advanceTimersByTime(10_000)
      FakeWebSocket.latest().drop()
    }
    expect(statuses.at(-1)).toBe('lost')
    expect(Date.now()).toBeGreaterThanOrEqual(RESUME_WINDOW_MS)
  })

  it('does not reconnect when replaced by another tab or after the interview ended', () => {
    FakeWebSocket.latest().drop(4001)
    expect(statuses.at(-1)).toBe('replaced')
    vi.advanceTimersByTime(60_000)
    expect(FakeWebSocket.instances).toHaveLength(1)
  })

  it('does not reconnect after signing out', () => {
    FakeWebSocket.latest().drop(4002)
    expect(statuses.at(-1)).toBe('signedOut')
    vi.advanceTimersByTime(60_000)
    expect(FakeWebSocket.instances).toHaveLength(1)
  })

  it('opens no socket when closed straight after opening', () => {
    const other = new LiveConnection('ws://test/other', { onMessage: () => {}, onStatus: () => {} })
    other.open()
    other.close()
    vi.advanceTimersByTime(10)
    expect(FakeWebSocket.instances.map((s) => s.url)).not.toContain('ws://test/other')
  })

  it('asks for the address before every connect, and tries again when that fails', async () => {
    let asked = 0
    const other = new LiveConnection(
      () => (++asked === 1 ? Promise.reject(new Error('offline')) : Promise.resolve(`ws://test/t${asked}`)),
      { onMessage: () => {}, onStatus: () => {} },
    )
    other.open()
    await vi.advanceTimersByTimeAsync(1_100)
    expect(FakeWebSocket.latest().url).toBe('ws://test/t2')

    FakeWebSocket.latest().drop()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(FakeWebSocket.latest().url).toBe('ws://test/t3')
    other.close()
  })

  it('sends nothing while disconnected', () => {
    FakeWebSocket.latest().drop()
    expect(connection.send({ type: 'session.end' })).toBe(false)
  })
})
