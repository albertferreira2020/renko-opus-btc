import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchKlines, fetchSymbolInfo } from '@/api/binance'
import { createStreamClient } from '@/websocket/streamClient'
import {
  parseAggTrade,
  parseDepth,
  parseTicker,
  streamKind,
  streamsFor,
} from '@/websocket/streams'
import { useBookStore } from '@/stores/bookStore'
import { useMarketStore } from '@/stores/marketStore'
import { useTradesStore } from '@/stores/tradesStore'
import { createRafBatcher } from '@/utils/rafBatch'
import { useRenkoEngine } from './useRenkoEngine'
import type { OrderBook, SymbolId, Tick, Ticker } from '@/types/market'

const HISTORY_INTERVAL = '1m'
const HISTORY_LIMIT = 1000

export const useSymbolInfo = (symbol: SymbolId) => {
  const setSymbolInfo = useMarketStore((state) => state.setSymbolInfo)

  const query = useQuery({
    queryKey: ['symbolInfo', symbol],
    queryFn: () => fetchSymbolInfo(symbol),
    staleTime: Infinity,
  })

  useEffect(() => {
    if (query.data) setSymbolInfo(query.data)
  }, [query.data, setSymbolInfo])

  return query
}

/**
 * Baixa ~1000 candles e semeia o motor. O WebSocket só deve ser ligado depois
 * que isso resolver, senão os primeiros ticks seriam descartados pelo `seed`.
 */
export const useRenkoHistory = (symbol: SymbolId) => {
  const engine = useRenkoEngine()

  const query = useQuery({
    queryKey: ['klines', symbol, HISTORY_INTERVAL, HISTORY_LIMIT],
    queryFn: () => fetchKlines(symbol, HISTORY_INTERVAL, HISTORY_LIMIT),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  })

  useEffect(() => {
    if (query.data) engine.seed(query.data)
  }, [query.data, engine])

  return query
}

/**
 * Liga trades, book e ticker num único socket.
 *
 * Cada categoria tem uma política de repasse diferente:
 * - trades vão direto ao motor (é ele que decide se nasce um tijolo) e, em
 *   lote por frame, para a lista de ordens recentes;
 * - book e ticker são coalescidos por frame — só o último estado importa.
 */
export const useBinanceStreams = (symbol: SymbolId, enabled: boolean) => {
  const engine = useRenkoEngine()

  useEffect(() => {
    if (!enabled) return

    const { setBook, clear: clearBook } = useBookStore.getState()
    const { append, clear: clearTrades } = useTradesStore.getState()
    const { setTicker, setStatus } = useMarketStore.getState()

    clearBook()
    clearTrades()

    let pendingBook: OrderBook | null = null
    let pendingTicker: Ticker | null = null
    let pendingTrades: Tick[] = []

    const batcher = createRafBatcher(() => {
      if (pendingBook) {
        setBook(pendingBook)
        pendingBook = null
      }
      if (pendingTicker) {
        setTicker(pendingTicker)
        pendingTicker = null
      }
      if (pendingTrades.length > 0) {
        append(pendingTrades)
        pendingTrades = []
      }
    })

    const client = createStreamClient({
      onStatus: setStatus,
      onMessage: (stream, data) => {
        switch (streamKind(stream)) {
          case 'aggTrade': {
            const trade = parseAggTrade(data)
            engine.pushTick(trade)
            pendingTrades.push(trade)
            break
          }
          case 'depth20@100ms':
            pendingBook = parseDepth(data)
            break
          case 'ticker':
            pendingTicker = parseTicker(data)
            break
          default:
            return
        }
        batcher.schedule()
      },
    })

    client.setStreams(streamsFor(symbol))

    return () => {
      batcher.cancel()
      client.close()
    }
  }, [symbol, enabled, engine])
}
