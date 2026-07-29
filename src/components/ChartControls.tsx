import { memo, type ComponentType } from 'react'
import { Crosshair, Layers, Maximize2, RotateCcw } from 'lucide-react'
import { BRICK_SIZES, type BrickSize } from '@/types/renko'
import { useChartStore } from '@/stores/chartStore'
import { useMarketStore } from '@/stores/marketStore'
import { formatPercent, formatPrice } from '@/utils/format'
import { cn } from '@/utils/cn'
import { Tooltip } from './ui/primitives'

/** Cartão do ativo sobreposto ao canto superior esquerdo do gráfico. */
export const SymbolChip = memo(() => {
  const symbol = useMarketStore((state) => state.symbol)
  const ticker = useMarketStore((state) => state.ticker)
  const precision = useMarketStore((state) => state.symbolInfo?.pricePrecision ?? 2)
  const brickSize = useChartStore((state) => state.brickSize)

  const up = (ticker?.changePercent ?? 0) >= 0

  return (
    <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-3 rounded border border-line bg-panel/90 px-3 py-2 backdrop-blur-sm">
      <div className="flex flex-col">
        <span className="text-sm font-semibold leading-tight text-fg">{symbol}</span>
        <span className="text-[10px] uppercase tracking-wide text-fg-muted">
          Renko · {brickSize}
        </span>
      </div>
      <div className="flex flex-col items-end">
        <span className={cn('num text-sm font-semibold leading-tight', up ? 'text-up' : 'text-down')}>
          {ticker ? formatPrice(ticker.last, precision) : '—'}
        </span>
        <span className={cn('num text-[10px]', up ? 'text-up' : 'text-down')}>
          {ticker ? formatPercent(ticker.changePercent) : '—'}
        </span>
      </div>
    </div>
  )
})
SymbolChip.displayName = 'SymbolChip'

type ToolProps = {
  readonly icon: ComponentType<{ className?: string }>
  readonly label: string
  readonly active?: boolean
  readonly onClick: () => void
}

const Tool = memo(({ icon: Icon, label, active, onClick }: ToolProps) => (
  <Tooltip label={label}>
    <button
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        'flex size-9 items-center justify-center rounded-full border transition-colors',
        active
          ? 'border-accent/50 bg-accent/15 text-accent'
          : 'border-line bg-panel/90 text-fg-muted hover:text-fg',
      )}
    >
      <Icon className="size-4" />
    </button>
  </Tooltip>
))
Tool.displayName = 'Tool'

/** Botões circulares flutuantes na borda esquerda do gráfico. */
export const ChartTools = memo(({ onResetView }: { onResetView: () => void }) => {
  const volumeProfile = useChartStore((state) => state.volumeProfile)
  const setVolumeProfile = useChartStore((state) => state.setVolumeProfile)
  const reversalBricks = useChartStore((state) => state.reversalBricks)
  const setReversalBricks = useChartStore((state) => state.setReversalBricks)

  return (
    <div className="absolute bottom-4 left-3 z-10 flex flex-col gap-2">
      <Tool
        icon={Layers}
        label="Volume Profile"
        active={volumeProfile.visible}
        onClick={() => setVolumeProfile({ visible: !volumeProfile.visible })}
      />
      <Tool
        icon={RotateCcw}
        label={`Reversão de ${reversalBricks} tijolo${reversalBricks > 1 ? 's' : ''}`}
        active={reversalBricks === 2}
        onClick={() => setReversalBricks(reversalBricks === 1 ? 2 : 1)}
      />
      <Tool icon={Crosshair} label="Voltar ao último tijolo" onClick={onResetView} />
      <Tool
        icon={Maximize2}
        label="Tela cheia"
        onClick={() => {
          if (document.fullscreenElement) void document.exitFullscreen()
          else void document.documentElement.requestFullscreen()
        }}
      />
    </div>
  )
})
ChartTools.displayName = 'ChartTools'

/**
 * Barra segmentada de tamanho de tijolo, na posição em que a referência coloca
 * os timeframes. Trocar o valor reconstrói todo o histórico.
 */
export const BrickSizeBar = memo(() => {
  const brickSize = useChartStore((state) => state.brickSize)
  const setBrickSize = useChartStore((state) => state.setBrickSize)

  return (
    <div className="flex h-9 shrink-0 items-stretch border-t border-line bg-panel">
      <span className="flex items-center px-3 text-[10px] uppercase tracking-wide text-fg-muted">
        Brick
      </span>
      {BRICK_SIZES.map((size: BrickSize) => (
        <button
          key={size}
          onClick={() => setBrickSize(size)}
          aria-pressed={size === brickSize}
          className={cn(
            'num flex-1 text-xs transition-colors',
            size === brickSize
              ? 'bg-panel-alt font-semibold text-fg'
              : 'text-fg-muted hover:bg-panel-alt/50 hover:text-fg',
          )}
        >
          {size}
        </button>
      ))}
    </div>
  )
})
BrickSizeBar.displayName = 'BrickSizeBar'
