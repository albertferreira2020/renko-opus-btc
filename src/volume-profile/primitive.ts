import type {
  IChartApi,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  PrimitivePaneViewZOrder,
  SeriesAttachedParameter,
  Time,
} from 'lightweight-charts'
import { THEME } from '@/chart/theme'
import type { Brick } from '@/types/renko'
import { buildVolumeProfile, type VolumeProfile } from './profile'

export type VolumeProfileOptions = {
  readonly visible: boolean
  readonly buckets: number
  /** Largura da maior barra como fração da largura do painel. */
  readonly widthRatio: number
}

export type VolumeProfilePrimitive = ISeriesPrimitive<Time> & {
  readonly setBricks: (bricks: readonly Brick[]) => void
  readonly setOptions: (options: VolumeProfileOptions) => void
}

type Attached = SeriesAttachedParameter<Time, 'Candlestick'>

/**
 * Histograma horizontal de volume por nível de preço, desenhado como primitive
 * do Lightweight Charts.
 *
 * Sendo um primitive, ele compartilha o canvas do gráfico: as barras ficam
 * sobrepostas aos tijolos, ancoradas na borda direita e crescendo para a
 * esquerda, sem roubar largura do gráfico — o comportamento do Profit e do
 * volume profile do TradingView.
 *
 * O perfil é calculado sobre a faixa visível, então dar zoom recalcula a
 * distribuição, como esperado de um Visible Range Volume Profile.
 */
export const createVolumeProfilePrimitive = (
  initial: VolumeProfileOptions,
): VolumeProfilePrimitive => {
  let options = initial
  let bricks: readonly Brick[] = []
  let profile: VolumeProfile | null = null

  let chart: IChartApi | null = null
  let series: ISeriesApi<'Candlestick', Time> | null = null
  let requestUpdate: (() => void) | null = null

  /** Recalcula o perfil apenas com os tijolos dentro da janela visível. */
  const recompute = (): void => {
    if (!options.visible || !chart || bricks.length === 0) {
      profile = null
      return
    }

    const range = chart.timeScale().getVisibleLogicalRange()
    const from = range ? Math.max(0, Math.floor(range.from)) : 0
    const to = range ? Math.min(bricks.length, Math.ceil(range.to) + 1) : bricks.length

    const visible = from >= to ? bricks : bricks.slice(from, to)
    profile = buildVolumeProfile(visible, options.buckets)
  }

  const renderer = (): IPrimitivePaneRenderer => ({
    draw: (target) => {
      const current = profile
      const api = series
      if (!current || !api || current.maxVolume <= 0) return

      target.useBitmapCoordinateSpace((scope) => {
        const { context: ctx, bitmapSize, horizontalPixelRatio, verticalPixelRatio } = scope

        const maxWidth = bitmapSize.width * options.widthRatio
        const rightEdge = bitmapSize.width
        // Meio pixel de folga para as barras não encostarem na escala de preços.
        const gap = 2 * horizontalPixelRatio

        for (let i = 0; i < current.bins.length; i += 1) {
          const bin = current.bins[i]!
          if (bin.volume <= 0) continue

          const topPrice = api.priceToCoordinate(bin.high)
          const bottomPrice = api.priceToCoordinate(bin.low)
          if (topPrice === null || bottomPrice === null) continue

          const top = topPrice * verticalPixelRatio
          const bottom = bottomPrice * verticalPixelRatio
          const height = Math.max(1, bottom - top - verticalPixelRatio)
          if (bottom < 0 || top > bitmapSize.height) continue

          const width = (bin.volume / current.maxVolume) * maxWidth
          if (width < 1) continue

          ctx.fillStyle = i === current.pocIndex ? THEME.profilePoc : THEME.profile
          ctx.fillRect(rightEdge - gap - width, top, width, height)
        }
      })
    },
  })

  const paneView: IPrimitivePaneView = {
    // `bottom` mantém o histograma atrás dos tijolos: contexto, não ruído.
    zOrder: (): PrimitivePaneViewZOrder => 'bottom',
    renderer,
  }

  const views = [paneView] as const

  return {
    attached: (param: Attached) => {
      chart = param.chart
      series = param.series
      requestUpdate = param.requestUpdate
      recompute()
    },

    detached: () => {
      chart = null
      series = null
      requestUpdate = null
      profile = null
    },

    updateAllViews: recompute,

    paneViews: () => views,

    setBricks: (next) => {
      bricks = next
      recompute()
      requestUpdate?.()
    },

    setOptions: (next) => {
      options = next
      recompute()
      requestUpdate?.()
    },
  }
}
