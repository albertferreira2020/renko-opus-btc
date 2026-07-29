import { create } from 'zustand'
import type { ConnectionStatus, SymbolId, SymbolInfo, Ticker } from '@/types/market'

type MarketState = {
  readonly symbol: SymbolId
  /** Ativos abertos no terminal — base para múltiplos gráficos. */
  readonly watchlist: readonly SymbolId[]
  readonly symbolInfo: SymbolInfo | null
  readonly ticker: Ticker | null
  readonly status: ConnectionStatus
  readonly setSymbol: (symbol: SymbolId) => void
  readonly addToWatchlist: (symbol: SymbolId) => void
  readonly setSymbolInfo: (info: SymbolInfo | null) => void
  readonly setTicker: (ticker: Ticker) => void
  readonly setStatus: (status: ConnectionStatus) => void
}

export const useMarketStore = create<MarketState>((set) => ({
  symbol: 'BTCUSDT',
  watchlist: ['BTCUSDT'],
  symbolInfo: null,
  ticker: null,
  status: 'idle',

  setSymbol: (symbol) =>
    set((state) => ({
      symbol,
      ticker: null,
      symbolInfo: null,
      watchlist: state.watchlist.includes(symbol)
        ? state.watchlist
        : [...state.watchlist, symbol],
    })),

  addToWatchlist: (symbol) =>
    set((state) =>
      state.watchlist.includes(symbol)
        ? state
        : { watchlist: [...state.watchlist, symbol] },
    ),

  setSymbolInfo: (symbolInfo) => set({ symbolInfo }),
  setTicker: (ticker) => set({ ticker }),
  setStatus: (status) => set({ status }),
}))

export const selectPricePrecision = (state: MarketState): number =>
  state.symbolInfo?.pricePrecision ?? 2
