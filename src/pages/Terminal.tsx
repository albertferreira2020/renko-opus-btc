import { lazy, memo, Suspense, useCallback, useRef } from 'react'
import { BrickSizeBar, ChartTools, SymbolChip } from '@/components/ChartControls'
import { Inspector } from '@/components/Inspector'
import { RenkoChart, type RenkoChartHandle } from '@/components/RenkoChart'
import { Sidebar } from '@/components/Sidebar'
import { StatusBar } from '@/components/StatusBar'
import { useBinanceStreams, useRenkoHistory, useSymbolInfo } from '@/hooks/useMarketData'
import { useMarketStore } from '@/stores/marketStore'

/**
 * Recharts só é usado nos painéis auxiliares e responde pela maior parte do
 * bundle. Carregá-lo sob demanda mantém leve o caminho crítico — gráfico
 * principal, book e ordens.
 */
const IndicatorPanes = lazy(() =>
  import('@/components/IndicatorPanes').then((m) => ({ default: m.IndicatorPanes })),
)

/**
 * Sequência de inicialização: metadados e histórico primeiro, WebSocket depois.
 * Ligar o socket antes do `seed` faria os primeiros ticks serem descartados
 * pela reconstrução do histórico.
 */
export const Terminal = memo(() => {
  const symbol = useMarketStore((state) => state.symbol)
  const chart = useRef<RenkoChartHandle>(null)

  useSymbolInfo(symbol)
  const history = useRenkoHistory(symbol)
  useBinanceStreams(symbol, history.isSuccess)

  const resetView = useCallback(() => chart.current?.resetView(), [])

  return (
    <div className="flex h-full flex-col bg-bg">
      <div className="flex min-h-0 flex-1">
        <Sidebar />

        <main className="flex min-w-0 flex-1 flex-col bg-chart">
          <div className="relative min-h-0 flex-1">
            <RenkoChart ref={chart} />
            <SymbolChip />
            <ChartTools onResetView={resetView} />

            {history.isPending && <Overlay message="Carregando histórico da Binance…" />}
            {history.isError && (
              <Overlay
                message={`Falha ao carregar histórico: ${history.error.message}`}
                tone="error"
              />
            )}
          </div>

          <Suspense fallback={null}>
            <IndicatorPanes />
          </Suspense>

          <BrickSizeBar />
        </main>

        <Inspector />
      </div>

      <StatusBar />
    </div>
  )
})

Terminal.displayName = 'Terminal'

const Overlay = memo(({ message, tone }: { message: string; tone?: 'error' }) => (
  <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-bg/70">
    <span
      className={
        tone === 'error'
          ? 'rounded border border-down/40 bg-panel px-3 py-2 text-xs text-down'
          : 'text-xs text-fg-muted'
      }
    >
      {message}
    </span>
  </div>
))
Overlay.displayName = 'Overlay'
