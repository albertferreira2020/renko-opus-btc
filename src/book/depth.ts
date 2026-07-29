import type { BookLevel, OrderBook } from '@/types/market'

/** Maior quantidade visível — dimensiona as barras de profundidade. */
export const maxDepth = (book: OrderBook): number => {
  let max = 0
  for (const level of book.bids) if (level.quantity > max) max = level.quantity
  for (const level of book.asks) if (level.quantity > max) max = level.quantity
  return max
}

export const spread = (book: OrderBook): number | null => {
  const bid = book.bids[0]?.price
  const ask = book.asks[0]?.price
  return bid === undefined || ask === undefined ? null : ask - bid
}

export const midPrice = (book: OrderBook): number | null => {
  const bid = book.bids[0]?.price
  const ask = book.asks[0]?.price
  return bid === undefined || ask === undefined ? null : (bid + ask) / 2
}

/**
 * Desequilíbrio do topo do book: +1 = só compradores, −1 = só vendedores.
 * Base para o painel de order flow.
 */
export const imbalance = (book: OrderBook, levels = 5): number => {
  const sum = (side: readonly BookLevel[]): number =>
    side.slice(0, levels).reduce((total, level) => total + level.quantity, 0)

  const bidVolume = sum(book.bids)
  const askVolume = sum(book.asks)
  const total = bidVolume + askVolume
  return total === 0 ? 0 : (bidVolume - askVolume) / total
}
