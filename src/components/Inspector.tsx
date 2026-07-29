import { memo } from 'react'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { BRICK_SIZES, type BrickSize } from '@/types/renko'
import { useChartStore } from '@/stores/chartStore'
import { useMarketStore } from '@/stores/marketStore'
import { formatCompact, formatPercent, formatPrice } from '@/utils/format'
import { cn } from '@/utils/cn'
import { Stepper } from './ui/primitives'

const REVERSALS = [1, 2] as const
const BUCKETS = [40, 60, 90, 120, 180] as const

const Row = memo(({ label, value }: { label: string; value: string }) => (
  <div className="flex items-baseline justify-between gap-2 px-3 py-1.5">
    <span className="text-[10px] uppercase tracking-wide text-fg-muted">{label}</span>
    <span className="num text-[11px] text-fg">{value}</span>
  </div>
))
Row.displayName = 'Row'

/**
 * Coluna direita: cotação em destaque, controles do Renko no formato dos
 * campos com stepper da referência, e a ação primária em laranja.
 */
export const Inspector = memo(() => {
  const ticker = useMarketStore((state) => state.ticker)
  const symbol = useMarketStore((state) => state.symbol)
  const precision = useMarketStore((state) => state.symbolInfo?.pricePrecision ?? 2)

  const brickSize = useChartStore((state) => state.brickSize)
  const setBrickSize = useChartStore((state) => state.setBrickSize)
  const reversalBricks = useChartStore((state) => state.reversalBricks)
  const setReversalBricks = useChartStore((state) => state.setReversalBricks)
  const volumeProfile = useChartStore((state) => state.volumeProfile)
  const setVolumeProfile = useChartStore((state) => state.setVolumeProfile)

  const queryClient = useQueryClient()
  const reloading = useIsFetching({ queryKey: ['klines', symbol] }) > 0
  const up = (ticker?.changePercent ?? 0) >= 0

  return (
    // Abaixo de 1024px o inspector sai; a barra inferior mantém o brick acessível.
    <aside className="hidden w-56 shrink-0 flex-col border-l border-line bg-panel lg:flex">
      <div className="flex flex-col items-end gap-1 border-b border-line px-3 py-4">
        <span className="text-[10px] uppercase tracking-wide text-fg-muted">Variação 24h</span>
        <span className={cn('num text-4xl font-light leading-none', up ? 'text-up' : 'text-down')}>
          {ticker ? formatPercent(ticker.changePercent) : '—'}
        </span>
        <span className={cn('num text-sm', up ? 'text-up' : 'text-down')}>
          {ticker ? formatPrice(ticker.change, precision) : '—'}
        </span>
      </div>

      <div className="flex flex-col gap-2 border-b border-line p-3">
        <Stepper
          label="Tamanho do tijolo"
          value={brickSize}
          values={BRICK_SIZES}
          format={(size) => `$ ${size}`}
          onChange={(size: BrickSize) => setBrickSize(size)}
        />
        <Stepper
          label="Reversão"
          value={reversalBricks}
          values={REVERSALS}
          format={(value) => `${value} tijolo${value > 1 ? 's' : ''}`}
          onChange={setReversalBricks}
        />
        <Stepper
          label="Faixas do profile"
          value={volumeProfile.buckets}
          values={BUCKETS}
          format={(value) => String(value)}
          onChange={(buckets) => setVolumeProfile({ buckets })}
        />
      </div>

      <div className="flex flex-col border-b border-line py-1">
        <Row label="Último" value={ticker ? formatPrice(ticker.last, precision) : '—'} />
        <Row label="Máx 24h" value={ticker ? formatPrice(ticker.high, precision) : '—'} />
        <Row label="Mín 24h" value={ticker ? formatPrice(ticker.low, precision) : '—'} />
        <Row label="Vol 24h" value={ticker ? formatCompact(ticker.volume) : '—'} />
      </div>

      <div className="mt-auto p-3">
        <button
          onClick={() => void queryClient.invalidateQueries({ queryKey: ['klines', symbol] })}
          disabled={reloading}
          className="flex w-full flex-col items-center gap-1.5 rounded bg-accent px-3 py-4 text-white transition-[filter] hover:brightness-110 disabled:opacity-60"
        >
          <RefreshCw className={cn('size-5', reloading && 'animate-spin')} />
          <span className="text-[11px] font-semibold uppercase tracking-wide">
            {reloading ? 'Recarregando' : 'Recarregar histórico'}
          </span>
        </button>
      </div>
    </aside>
  )
})

Inspector.displayName = 'Inspector'
