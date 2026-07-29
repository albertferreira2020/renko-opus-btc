import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { BrickSize } from '@/types/renko'

export type VolumeProfileSettings = {
  readonly visible: boolean
  /** Quantidade de faixas de preço no histograma. */
  readonly buckets: number
  /** Largura máxima da barra maior, em fração da largura do gráfico. */
  readonly widthRatio: number
}

/** Qual painel de detalhe o rail de ícones está exibindo. */
export type LeftView = 'market' | 'book' | 'trades' | 'indicators'

type ChartState = {
  readonly brickSize: BrickSize
  readonly reversalBricks: 1 | 2
  readonly activeIndicators: readonly string[]
  readonly volumeProfile: VolumeProfileSettings
  readonly leftView: LeftView
  readonly setLeftView: (view: LeftView) => void
  readonly setBrickSize: (size: BrickSize) => void
  readonly setReversalBricks: (bricks: 1 | 2) => void
  readonly toggleIndicator: (id: string) => void
  readonly setVolumeProfile: (patch: Partial<VolumeProfileSettings>) => void
}

/**
 * Preferências visuais do gráfico. Persistidas para que o layout escolhido pelo
 * trader sobreviva ao reload — base para o "salvar layout" futuro.
 */
export const useChartStore = create<ChartState>()(
  persist(
    (set) => ({
      brickSize: 10,
      reversalBricks: 1,
      activeIndicators: ['ema50', 'ema200'],
      volumeProfile: { visible: true, buckets: 90, widthRatio: 0.22 },
      leftView: 'market',

      setLeftView: (leftView) => set({ leftView }),
      setBrickSize: (brickSize) => set({ brickSize }),
      setReversalBricks: (reversalBricks) => set({ reversalBricks }),

      toggleIndicator: (id) =>
        set((state) => ({
          activeIndicators: state.activeIndicators.includes(id)
            ? state.activeIndicators.filter((item) => item !== id)
            : [...state.activeIndicators, id],
        })),

      setVolumeProfile: (patch) =>
        set((state) => ({ volumeProfile: { ...state.volumeProfile, ...patch } })),
    }),
    { name: 'renko-chart-settings' },
  ),
)
