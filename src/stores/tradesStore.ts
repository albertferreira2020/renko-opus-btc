import { create } from 'zustand'
import type { Tick } from '@/types/market'

/** A lista de ordens recentes só precisa da janela visível mais folga. */
const MAX_TRADES = 200

type TradesState = {
  readonly trades: readonly Tick[]
  /** Anexa um lote já agrupado por frame — nunca um tick por vez. */
  readonly append: (batch: readonly Tick[]) => void
  readonly clear: () => void
}

export const useTradesStore = create<TradesState>((set) => ({
  trades: [],

  append: (batch) =>
    set((state) => {
      if (batch.length === 0) return state
      const next = [...batch].reverse().concat(state.trades)
      return { trades: next.length > MAX_TRADES ? next.slice(0, MAX_TRADES) : next }
    }),

  clear: () => set({ trades: [] }),
}))
