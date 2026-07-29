import { create } from 'zustand'
import type { OrderBook } from '@/types/market'

const EMPTY: OrderBook = { bids: [], asks: [], updatedAt: 0 }

type BookState = {
  readonly book: OrderBook
  readonly setBook: (book: OrderBook) => void
  readonly clear: () => void
}

export const useBookStore = create<BookState>((set) => ({
  book: EMPTY,
  setBook: (book) => set({ book }),
  clear: () => set({ book: EMPTY }),
}))
