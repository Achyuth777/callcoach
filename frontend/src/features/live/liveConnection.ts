import { LIVE_BASE_URL } from '../../api/baseUrl'
import { api } from '../../api/client'
import { parseServerMessage, type ClientMessage, type ServerMessage } from './protocol'

export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting' | 'closed' | 'replaced' | 'signedOut' | 'lost'

export interface ConnectionHandlers {
  onMessage(message: ServerMessage): void
  onStatus(status: ConnectionStatus): void
}

/** The server keeps a dropped session for 2 minutes (contract §4); after that there is nothing to rejoin. */
export const RESUME_WINDOW_MS = 2 * 60_000
export const PING_INTERVAL_MS = 15_000
/** Nothing from the server this long after a ping: the connection is dead, even if the browser has not noticed. */
export const PONG_TIMEOUT_MS = 10_000
const CLOSE_NORMAL = 1000
const CLOSE_REPLACED = 4001
const CLOSE_SIGNED_OUT = 4002

/** The socket URL: on `VITE_API_BASE_URL` when set, else the page's own origin (Vite proxies it in development). */
export function liveUrl(interviewId: string, location: Location = window.location): string {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
  // https -> wss, http -> ws
  const origin = LIVE_BASE_URL ? LIVE_BASE_URL.replace(/^http/, 'ws') : `${scheme}://${location.host}`
  return `${origin}/api/v1/interviews/${encodeURIComponent(interviewId)}/live`
}

/** The socket URL with a new one-time ticket, which signs the socket in where the session cookie cannot. */
export async function ticketedUrl(interviewId: string): Promise<string> {
  const { ticket } = await api<{ ticket: string }>(`/interviews/${encodeURIComponent(interviewId)}/live-ticket`,
    { method: 'POST' })
  return `${liveUrl(interviewId)}?ticket=${encodeURIComponent(ticket)}`
}

/**
 * One live interview socket: pings every 15 s, and reconnects with backoff while the server can still resume the
 * session. A ping without an answer counts as a drop: a phone that changes networks often never closes the old socket. The server sends a snapshot after every (re)connect, so no client state has to be replayed.
 */
export class LiveConnection {
  private socket: WebSocket | null = null
  private pingTimer: ReturnType<typeof setInterval> | undefined
  private pongTimer: ReturnType<typeof setTimeout> | undefined
  /** Set only while waiting to connect. */
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private droppedAt: number | null = null
  private attempt = 0
  private stopped = false
  private ended = false
  private asking = 0
  private readonly url: string | (() => Promise<string>)
  private readonly handlers: ConnectionHandlers

  /** @param url fixed, or asked for again before every connect. */
  constructor(url: string | (() => Promise<string>), handlers: ConnectionHandlers) {
    this.url = url
    this.handlers = handlers
  }

  /**
   * Connects on the next tick, so a mount that is undone at once (React StrictMode, a quick navigation) never opens
   * a socket: two sockets for one interview would replace each other (close code 4001).
   */
  open(): void {
    this.stopped = false
    this.handlers.onStatus('connecting')
    window.addEventListener('online', this.onOnline)
    this.connectIn(0)
  }

  /** Sends if connected; returns false when the message could not be sent. */
  send(message: ClientMessage): boolean {
    if (this.socket?.readyState !== WebSocket.OPEN) return false
    this.socket.send(JSON.stringify(message))
    return true
  }

  /** Leaves the room. The server keeps the session for the resume window, so coming back is still possible. */
  close(): void {
    this.stopped = true
    window.removeEventListener('online', this.onOnline)
    this.stopPinging()
    clearTimeout(this.retryTimer)
    this.socket?.close(CLOSE_NORMAL)
    this.socket = null
  }

  /** The network is back, or is another one: do not wait for the next ping or retry to find out. */
  private readonly onOnline = () => {
    if (this.socket) this.ping()
    else if (this.retryTimer !== undefined) this.connectIn(0)
  }

  private connectIn(ms: number): void {
    clearTimeout(this.retryTimer)
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined
      this.connect()
    }, ms)
  }

  private ping(): void {
    if (!this.send({ type: 'ping' })) return
    this.pongTimer ??= setTimeout(() => {
      const dead = this.socket
      this.socket = null // its late events are ignored
      this.stopPinging()
      dead?.close()
      this.retry()
    }, PONG_TIMEOUT_MS)
  }

  private heardFromServer(): void {
    clearTimeout(this.pongTimer)
    this.pongTimer = undefined
  }

  private stopPinging(): void {
    clearInterval(this.pingTimer)
    this.heardFromServer()
  }

  private connect(): void {
    if (typeof this.url === 'string') {
      this.openSocket(this.url)
      return
    }
    const attempt = ++this.asking
    this.url().then(
      (url) => {
        if (!this.stopped && attempt === this.asking) this.openSocket(url)
      },
      () => {
        if (!this.stopped && attempt === this.asking) this.retry()
      },
    )
  }

  private openSocket(url: string): void {
    const socket = new WebSocket(url)
    this.socket = socket
    socket.onopen = () => {
      this.attempt = 0
      this.droppedAt = null
      this.handlers.onStatus('open')
      this.pingTimer = setInterval(() => this.ping(), PING_INTERVAL_MS)
    }
    socket.onmessage = (event: MessageEvent) => {
      if (socket !== this.socket) return
      this.heardFromServer()
      const message = parseServerMessage(event.data)
      if (!message) return
      if (message.type === 'session.ended') this.ended = true
      this.handlers.onMessage(message)
    }
    socket.onclose = (event: CloseEvent) => {
      if (socket !== this.socket) return
      this.stopPinging()
      this.socket = null
      if (this.stopped) return
      if (this.ended || event.code === CLOSE_NORMAL) {
        this.handlers.onStatus('closed')
        return
      }
      if (event.code === CLOSE_REPLACED) {
        this.handlers.onStatus('replaced')
        return
      }
      if (event.code === CLOSE_SIGNED_OUT) {
        this.handlers.onStatus('signedOut')
        return
      }
      this.retry()
    }
  }

  private retry(): void {
    this.droppedAt ??= Date.now()
    if (Date.now() - this.droppedAt >= RESUME_WINDOW_MS) {
      this.handlers.onStatus('lost')
      return
    }
    this.handlers.onStatus('reconnecting')
    const delay = Math.min(10_000, 1_000 * 2 ** this.attempt++)
    this.connectIn(delay)
  }
}
