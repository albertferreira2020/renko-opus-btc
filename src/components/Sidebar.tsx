import { memo, type ComponentType } from 'react'
import {
  BarChart3,
  CandlestickChart,
  LayoutList,
  MoreHorizontal,
  PlayCircle,
  Receipt,
  Wallet,
} from 'lucide-react'
import { useBricks } from '@/hooks/useBricks'
import { useChartStore, type LeftView } from '@/stores/chartStore'
import { useMarketStore } from '@/stores/marketStore'
import { brickDelta } from '@/types/renko'
import { formatCompact, formatPercent, formatPrice, formatTime } from '@/utils/format'
import { cn } from '@/utils/cn'
import { IndicatorList } from './IndicatorList'
import { OrderBook } from './OrderBook'
import { RecentTrades } from './RecentTrades'

type RailItem = {
  readonly view: LeftView
  readonly icon: ComponentType<{ className?: string }>
  readonly label: string
}

const RAIL: readonly RailItem[] = [
  { view: 'market', icon: Wallet, label: 'Mercado' },
  { view: 'book', icon: LayoutList, label: 'Book' },
  { view: 'trades', icon: Receipt, label: 'Ordens' },
  { view: 'indicators', icon: BarChart3, label: 'Indicadores' },
]

/** Destinos ainda não implementados — desabilitados em vez de falsamente ativos. */
const RAIL_SOON: readonly { icon: ComponentType<{ className?: string }>; label: string }[] = [
  { icon: PlayCircle, label: 'Replay' },
  { icon: CandlestickChart, label: 'Análise' },
  { icon: MoreHorizontal, label: 'Mais' },
]

const IconRail = memo(() => {
  const view = useChartStore((state) => state.leftView)
  const setView = useChartStore((state) => state.setLeftView)

  return (
    <nav className="flex w-16 shrink-0 flex-col items-stretch border-r border-line bg-bg py-1">
      {RAIL.map(({ view: target, icon: Icon, label }) => {
        const isActive = view === target
        return (
          <button
            key={target}
            onClick={() => setView(target)}
            aria-label={label}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'relative flex flex-col items-center gap-1 px-1 py-3 transition-colors',
              isActive ? 'text-fg' : 'text-fg-muted hover:text-fg',
            )}
          >
            {isActive && <span className="absolute inset-y-1 left-0 w-0.5 bg-accent" />}
            <Icon className="size-5" />
            <span className="text-[8px] uppercase leading-tight tracking-wide">{label}</span>
          </button>
        )
      })}

      <div className="mt-auto flex flex-col">
        {RAIL_SOON.map(({ icon: Icon, label }) => (
          <button
            key={label}
            disabled
            title={`${label} — em breve`}
            className="flex cursor-not-allowed flex-col items-center gap-1 px-1 py-3 text-line-strong"
          >
            <Icon className="size-5" />
            <span className="text-[8px] uppercase leading-tight tracking-wide">{label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
})
IconRail.displayName = 'IconRail'

const Stat = memo(
  ({ label, value, tone }: { label: string; value: string; tone?: string }) => (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-[9px] uppercase tracking-wide text-fg-muted">{label}</span>
      <span className={cn('num truncate text-sm', tone ?? 'text-fg')}>{value}</span>
    </div>
  ),
)
Stat.displayName = 'Stat'

/**
 * Painel "Mercado": resumo do ativo e o log dos últimos tijolos fechados —
 * o equivalente Renko da tabela de operações da referência.
 */
const MarketPanel = memo(() => {
  const ticker = useMarketStore((state) => state.ticker)
  const precision = useMarketStore((state) => state.symbolInfo?.pricePrecision ?? 2)
  const bricks = useBricks(60)

  const recent = [...bricks].reverse()
  const delta = bricks.reduce((sum, brick) => sum + brickDelta(brick), 0)
  const up = (ticker?.changePercent ?? 0) >= 0

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid grid-cols-3 gap-3 border-b border-line px-3 py-3">
        <Stat label="Tijolos" value={String(bricks.length)} />
        <Stat
          label="Delta acum."
          value={formatCompact(delta)}
          tone={delta >= 0 ? 'text-up' : 'text-down'}
        />
        <Stat
          label="Variação 24h"
          value={ticker ? formatPercent(ticker.changePercent) : '—'}
          tone={up ? 'text-up' : 'text-down'}
        />
      </div>

      <div className="grid grid-cols-3 gap-3 border-b border-line px-3 py-3">
        <Stat label="Máx 24h" value={ticker ? formatPrice(ticker.high, precision) : '—'} />
        <Stat label="Mín 24h" value={ticker ? formatPrice(ticker.low, precision) : '—'} />
        <Stat label="Vol 24h" value={ticker ? formatCompact(ticker.volume) : '—'} />
      </div>

      <div className="grid grid-cols-[1fr_auto_auto] gap-3 border-b border-line px-3 py-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
        <span>Hora</span>
        <span className="text-right">Fechamento</span>
        <span className="text-right">Volume</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {recent.map((brick) => (
          <div
            key={brick.index}
            className="grid grid-cols-[1fr_auto_auto] gap-3 px-3 py-1 text-[11px]"
          >
            <span className="num text-fg-muted">{formatTime(brick.closeTime)}</span>
            <span
              className={cn('num flex items-center justify-end gap-1', brick.direction === 1 ? 'text-up' : 'text-down')}
            >
              <span className="inline-block size-1.5 rounded-[1px] bg-current" />
              {formatPrice(brick.close, precision)}
            </span>
            <span className="num text-right text-fg-muted">{formatCompact(brick.volume)}</span>
          </div>
        ))}
      </div>
    </div>
  )
})
MarketPanel.displayName = 'MarketPanel'

const TITLES: Record<LeftView, string> = {
  market: 'Mercado',
  book: 'Book de ofertas',
  trades: 'Ordens recentes',
  indicators: 'Indicadores',
}

export const Sidebar = memo(() => {
  const view = useChartStore((state) => state.leftView)

  return (
    <div className="flex shrink-0">
      <IconRail />

      {/*
        Desktop primeiro: abaixo de 1280px o painel de detalhe sai para o
        gráfico não ser espremido. O rail permanece, então nenhuma navegação
        se perde — só o painel expandido.
      */}
      <aside className="hidden w-[340px] shrink-0 flex-col border-r border-line bg-panel xl:flex">
        <header className="flex h-9 shrink-0 items-center border-b border-line px-3">
          <h2 className="text-[11px] font-medium uppercase tracking-wide text-fg">
            {TITLES[view]}
          </h2>
        </header>

        {view === 'market' && <MarketPanel />}
        {view === 'book' && <OrderBook />}
        {view === 'trades' && <RecentTrades />}
        {view === 'indicators' && <IndicatorList />}
      </aside>
    </div>
  )
})

Sidebar.displayName = 'Sidebar'
