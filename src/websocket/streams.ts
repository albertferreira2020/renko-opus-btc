import type { BookLevel, OrderBook, SymbolId, Ticker, Tick } from '@/types/market'

/** Nomes de stream da Binance. Centralizados para suportar múltiplos ativos. */
export const streamNames = {
  aggTrade: (symbol: SymbolId) => `${symbol.toLowerCase()}@aggTrade`,
  depth: (symbol: SymbolId, levels: 5 | 10 | 20 = 20) =>
    `${symbol.toLowerCase()}@depth${levels}@100ms`,
  ticker: (symbol: SymbolId) => `${symbol.toLowerCase()}@ticker`,
} as const

export const streamsFor = (symbol: SymbolId): readonly string[] => [
  streamNames.aggTrade(symbol),
  streamNames.depth(symbol),
  streamNames.ticker(symbol),
]

/** Extrai o ativo de um nome de stream (`btcusdt@aggTrade` → `BTCUSDT`). */
export const symbolFromStream = (stream: string): SymbolId =>
  (stream.split('@')[0] ?? '').toUpperCase()

/** Tudo após o primeiro `@`: `btcusdt@depth20@100ms` → `depth20@100ms`. */
export const streamKind = (stream: string): string => stream.slice(stream.indexOf('@') + 1)

type RawAggTrade = { p: string; q: string; T: number; m: boolean }
type RawDepth = { bids: readonly [string, string][]; asks: readonly [string, string][] }
type RawTicker = {
  s: string
  c: string
  o: string
  h: string
  l: string
  v: string
  q: string
  P: string
  p: string
}

const toLevels = (raw: readonly [string, string][]): readonly BookLevel[] =>
  raw.map(([price, quantity]) => ({ price: Number(price), quantity: Number(quantity) }))

export const parseAggTrade = (data: unknown): Tick => {
  const raw = data as RawAggTrade
  return {
    price: Number(raw.p),
    quantity: Number(raw.q),
    time: raw.T,
    isBuyerMaker: raw.m,
  }
}

export const parseDepth = (data: unknown): OrderBook => {
  const raw = data as RawDepth
  return {
    bids: toLevels(raw.bids ?? []),
    asks: toLevels(raw.asks ?? []),
    updatedAt: Date.now(),
  }
}

export const parseTicker = (data: unknown): Ticker => {
  const raw = data as RawTicker
  return {
    symbol: raw.s,
    last: Number(raw.c),
    open: Number(raw.o),
    high: Number(raw.h),
    low: Number(raw.l),
    volume: Number(raw.v),
    quoteVolume: Number(raw.q),
    changePercent: Number(raw.P),
    change: Number(raw.p),
  }
}
