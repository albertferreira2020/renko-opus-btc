import { memo } from 'react'
import { INDICATORS } from '@/chart/indicators/registry'
import { useChartStore } from '@/stores/chartStore'
import { cn } from '@/utils/cn'

/**
 * Lista de indicadores. Lê o registry — adicionar um indicador novo aparece
 * aqui sem alterar este componente.
 */
export const IndicatorList = memo(() => {
  const active = useChartStore((state) => state.activeIndicators)
  const toggle = useChartStore((state) => state.toggleIndicator)

  const renderGroup = (title: string, pane: 'overlay' | 'separate') => (
    <div className="flex flex-col">
      <span className="px-3 pb-1 pt-3 text-[10px] uppercase tracking-wide text-fg-muted">
        {title}
      </span>
      {INDICATORS.filter((item) => item.pane === pane).map((indicator) => {
        const isActive = active.includes(indicator.id)
        return (
          <button
            key={indicator.id}
            onClick={() => toggle(indicator.id)}
            className={cn(
              'flex items-center gap-2 px-3 py-1.5 text-left text-[11px] transition-colors',
              isActive
                ? 'bg-panel-alt text-fg'
                : 'text-fg-muted hover:bg-panel-alt/60 hover:text-fg',
            )}
          >
            <span
              className={cn(
                'size-1.5 shrink-0 rounded-full',
                isActive ? 'bg-accent' : 'bg-line-strong',
              )}
            />
            {indicator.label}
          </button>
        )
      })}
    </div>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-3">
      {renderGroup('Sobre o gráfico', 'overlay')}
      {renderGroup('Painéis', 'separate')}
    </div>
  )
})

IndicatorList.displayName = 'IndicatorList'
