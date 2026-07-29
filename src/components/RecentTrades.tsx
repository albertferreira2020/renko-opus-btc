import { memo, useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useMarketStore } from '@/stores/marketStore'
import { useTradesStore } from '@/stores/tradesStore'
import { formatPrice, formatQuantity, formatTime } from '@/utils/format'
import { cn } from '@/utils/cn'

const ROW_HEIGHT = 18

/**
 * Lista de negócios recentes. Virtualizada: o buffer guarda centenas de
 * registros mas só as linhas visíveis existem no DOM, o que mantém o custo de
 * render constante mesmo em mercado agitado.
 */
export const RecentTrades = memo(() => {
  const trades = useTradesStore((state) => state.trades)
  const pricePrecision = useMarketStore((state) => state.symbolInfo?.pricePrecision ?? 2)
  const quantityPrecision = useMarketStore(
    (state) => state.symbolInfo?.quantityPrecision ?? 4,
  )

  const scrollRef = useRef<HTMLDivElement>(null)

  const virtualizer = useVirtualizer({
    count: trades.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
  })

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-line px-3 py-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
        <span>Preço</span>
        <span>Quantidade</span>
        <span>Hora</span>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((row) => {
            const trade = trades[row.index]
            if (!trade) return null
            // `isBuyerMaker` = o comprador estava no book, logo a agressão foi de venda.
            const aggressiveBuy = !trade.isBuyerMaker

            return (
              <div
                key={row.key}
                className="absolute inset-x-0 flex items-center justify-between px-2 text-[11px]"
                style={{ height: ROW_HEIGHT, transform: `translateY(${row.start}px)` }}
              >
                <span className={cn('num', aggressiveBuy ? 'text-up' : 'text-down')}>
                  {formatPrice(trade.price, pricePrecision)}
                </span>
                <span className="num text-fg">
                  {formatQuantity(trade.quantity, quantityPrecision)}
                </span>
                <span className="num text-fg-muted">{formatTime(trade.time)}</span>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
})

RecentTrades.displayName = 'RecentTrades'
