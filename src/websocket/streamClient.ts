import type { ConnectionStatus } from '@/types/market'

const WS_BASE = 'wss://stream.binance.com:9443/stream'

/** Envelope do endpoint combinado: `{ stream, data }`. */
type Envelope = { readonly stream: string; readonly data: unknown }

export type StreamMessage = (stream: string, data: unknown) => void

export type StreamClientOptions = {
  readonly onMessage: StreamMessage
  readonly onStatus?: (status: ConnectionStatus) => void
  readonly maxBackoffMs?: number
}

export type StreamClient = {
  /** Define o conjunto de streams. Reconecta apenas se o conjunto mudou. */
  readonly setStreams: (streams: readonly string[]) => void
  readonly close: () => void
  readonly getStatus: () => ConnectionStatus
}

const sameStreams = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((s, i) => s === b[i])

/**
 * Uma única conexão para todos os streams do terminal.
 *
 * A Binance limita conexões por IP, então trades, book e ticker de todos os
 * ativos passam pelo mesmo socket. Trocar de ativo é reescrever a lista de
 * streams, não abrir outro socket.
 *
 * Reconexão com backoff exponencial (1s → maxBackoffMs) e jitter, para não
 * sincronizar reconexões em massa após uma queda da exchange.
 */
export const createStreamClient = ({
  onMessage,
  onStatus,
  maxBackoffMs = 30_000,
}: StreamClientOptions): StreamClient => {
  let socket: WebSocket | null = null
  let streams: readonly string[] = []
  let attempt = 0
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let disposed = false
  let status: ConnectionStatus = 'idle'

  const setStatus = (next: ConnectionStatus): void => {
    if (status === next) return
    status = next
    onStatus?.(next)
  }

  const clearRetry = (): void => {
    if (retryTimer !== null) {
      clearTimeout(retryTimer)
      retryTimer = null
    }
  }

  const teardown = (): void => {
    if (!socket) return
    socket.onopen = null
    socket.onmessage = null
    socket.onerror = null
    socket.onclose = null
    if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
      socket.close()
    }
    socket = null
  }

  const scheduleReconnect = (): void => {
    if (disposed || streams.length === 0) return
    setStatus('reconnecting')
    const base = Math.min(maxBackoffMs, 1000 * 2 ** attempt)
    const delay = base * (0.5 + Math.random() * 0.5)
    attempt += 1
    clearRetry()
    retryTimer = setTimeout(connect, delay)
  }

  const connect = (): void => {
    if (disposed || streams.length === 0) return
    teardown()
    setStatus(attempt === 0 ? 'connecting' : 'reconnecting')

    const next = new WebSocket(`${WS_BASE}?streams=${streams.join('/')}`)
    socket = next

    next.onopen = () => {
      attempt = 0
      setStatus('open')
    }

    next.onmessage = (event: MessageEvent<string>) => {
      try {
        const envelope = JSON.parse(event.data) as Envelope
        if (envelope.stream) onMessage(envelope.stream, envelope.data)
      } catch {
        // Frame malformado: descartar é preferível a derrubar a conexão.
      }
    }

    // `onerror` não traz detalhe útil no browser; o `onclose` seguinte reconecta.
    next.onerror = () => {}

    next.onclose = () => {
      if (socket !== next) return
      socket = null
      scheduleReconnect()
    }
  }

  return {
    setStreams: (next) => {
      if (sameStreams(streams, next)) return
      streams = [...next]
      attempt = 0
      clearRetry()
      if (streams.length === 0) {
        teardown()
        setStatus('closed')
        return
      }
      connect()
    },

    close: () => {
      disposed = true
      clearRetry()
      teardown()
      setStatus('closed')
    },

    getStatus: () => status,
  }
}
