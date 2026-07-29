/** Identificador de ativo na Binance, ex.: "BTCUSDT". */
export type SymbolId = string

/** Metadados de precisão retornados por /api/v3/exchangeInfo. */
export type SymbolInfo = {
  readonly symbol: SymbolId
  readonly base: string
  readonly quote: string
  readonly tickSize: number
  readonly stepSize: number
  readonly pricePrecision: number
  readonly quantityPrecision: number
}

/** Candle normalizado vindo de /api/v3/klines. */
export type Kline = {
  readonly openTime: number
  readonly open: number
  readonly high: number
  readonly low: number
  readonly close: number
  readonly volume: number
  readonly closeTime: number
}

/**
 * Negócio individual. Alimenta o RenkoEngine, o Volume Profile e o delta.
 * `isBuyerMaker === true` significa venda agressora (bateu no bid).
 */
export type Tick = {
  readonly price: number
  readonly quantity: number
  readonly time: number
  readonly isBuyerMaker: boolean
}

export type BookLevel = {
  readonly price: number
  readonly quantity: number
}

export type OrderBook = {
  readonly bids: readonly BookLevel[]
  readonly asks: readonly BookLevel[]
  readonly updatedAt: number
}

export type Ticker = {
  readonly symbol: SymbolId
  readonly last: number
  readonly open: number
  readonly high: number
  readonly low: number
  readonly volume: number
  readonly quoteVolume: number
  readonly changePercent: number
  readonly change: number
}

export type ConnectionStatus = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed'
