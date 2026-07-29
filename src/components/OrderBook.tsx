import { memo, useMemo } from 'react'
import { maxDepth as computeMaxDepth, midPrice, spread as computeSpread } from '@/book/depth'
import { useBookStore } from '@/stores/bookStore'
import { useMarketStore } from '@/stores/marketStore'
import { formatPrice, formatQuantity } from '@/utils/format'
import { cn } from '@/utils/cn'
import type { BookLevel } from '@/types/market'

/** O stream `depth20` entrega 20 níveis por lado; a coluna comporta todos. */
const ROWS = 20

type SideProps = {
  readonly levels: readonly BookLevel[]
  readonly maxDepth: number
  readonly side: 'bid' | 'ask'
  readonly pricePrecision: number
  readonly quantityPrecision: number
}

/**
 * Um lado do book. A barra de profundidade é um gradiente no fundo da linha,
 * dimensionado pela maior quantidade visível — sem elemento extra no DOM.
 */
const BookSide = memo(
  ({ levels, maxDepth, side, pricePrecision, quantityPrecision }: SideProps) => {
    const isBid = side === 'bid'
    const rows = isBid ? levels.slice(0, ROWS) : levels.slice(0, ROWS).reverse()

    return (
      <div className={cn('flex flex-col', isBid ? 'justify-start' : 'justify-end')}>
        {rows.map((level, i) => {
          const ratio = maxDepth > 0 ? (level.quantity / maxDepth) * 100 : 0
          return (
            <div
              key={`${level.price}-${i}`}
              className="relative flex h-[18px] items-center justify-between px-2 text-[11px]"
            >
              <span
                aria-hidden
                className={cn(
                  'absolute inset-y-0 right-0 opacity-15',
                  isBid ? 'bg-up' : 'bg-down',
                )}
                style={{ width: `${ratio}%` }}
              />
              <span className={cn('num relative', isBid ? 'text-up' : 'text-down')}>
                {formatPrice(level.price, pricePrecision)}
              </span>
              <span className="num relative text-fg-muted">
                {formatQuantity(level.quantity, quantityPrecision)}
              </span>
            </div>
          )
        })}
      </div>
    )
  },
)
BookSide.displayName = 'BookSide'

export const OrderBook = memo(() => {
  const book = useBookStore((state) => state.book)
  const pricePrecision = useMarketStore((state) => state.symbolInfo?.pricePrecision ?? 2)
  const quantityPrecision = useMarketStore(
    (state) => state.symbolInfo?.quantityPrecision ?? 4,
  )

  const maxDepth = useMemo(() => computeMaxDepth(book), [book])
  const spread = useMemo(() => computeSpread(book), [book])
  const mid = useMemo(() => midPrice(book), [book])

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-line px-3 py-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
        <span>Preço</span>
        <span>Quantidade</span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-center overflow-hidden">
        <BookSide
          levels={book.asks}
          maxDepth={maxDepth}
          side="ask"
          pricePrecision={pricePrecision}
          quantityPrecision={quantityPrecision}
        />

        <div className="flex items-center justify-between border-y border-line bg-panel-alt px-2 py-1">
          <span className="num text-xs font-semibold text-fg">
            {mid === null ? '—' : formatPrice(mid, pricePrecision)}
          </span>
          <span className="num text-[10px] text-fg-muted">
            spread {spread === null ? '—' : formatPrice(spread, pricePrecision)}
          </span>
        </div>

        <BookSide
          levels={book.bids}
          maxDepth={maxDepth}
          side="bid"
          pricePrecision={pricePrecision}
          quantityPrecision={quantityPrecision}
        />
      </div>
    </section>
  )
})

OrderBook.displayName = 'OrderBook'
