import type { Brick } from '@/types/renko'
import { brickDelta } from '@/types/renko'
import { CHART_COLORS } from '@/chart/theme'
import { cumulative, diff, ema, rollingStd, sma } from './math'
import type { IndicatorDefinition, IndicatorPoint, IndicatorSeries } from './types'

/**
 * Fórmulas portadas do notebook de referência, aplicadas sobre tijolos Renko
 * em vez de candles. Um tijolo não tem sombra, então:
 *   high = max(open, close), low = min(open, close), close = close.
 */
const closes = (bricks: readonly Brick[]): number[] => bricks.map((b) => b.close)
const highs = (bricks: readonly Brick[]): number[] =>
  bricks.map((b) => Math.max(b.open, b.close))
const lows = (bricks: readonly Brick[]): number[] =>
  bricks.map((b) => Math.min(b.open, b.close))

/** Descarta o aquecimento (NaN) mantendo o índice absoluto de cada tijolo. */
const toPoints = (bricks: readonly Brick[], values: readonly number[]): IndicatorPoint[] => {
  const points: IndicatorPoint[] = []
  for (let i = 0; i < values.length; i += 1) {
    const value = values[i]!
    if (Number.isFinite(value)) points.push({ index: bricks[i]!.index, value })
  }
  return points
}

const line = (
  id: string,
  label: string,
  color: string,
  bricks: readonly Brick[],
  values: readonly number[],
  style: IndicatorSeries['style'] = 'line',
): IndicatorSeries => ({ id, label, color, style, data: toPoints(bricks, values) })

const emaIndicator = (span: number, color: string): IndicatorDefinition => ({
  id: `ema${span}`,
  label: `EMA ${span}`,
  pane: 'overlay',
  compute: (bricks) => ({
    series: [line(`ema${span}`, `EMA ${span}`, color, bricks, ema(closes(bricks), span))],
  }),
})

const bollinger: IndicatorDefinition = {
  id: 'bollinger',
  label: 'Bollinger 20 · 2σ',
  pane: 'overlay',
  compute: (bricks) => {
    const source = closes(bricks)
    const middle = sma(source, 20)
    const deviation = rollingStd(source, 20)

    const upper = middle.map((value, i) => value + 2 * deviation[i]!)
    const lower = middle.map((value, i) => value - 2 * deviation[i]!)

    return {
      series: [
        line('bb_high', 'BB Alta', CHART_COLORS.lines, bricks, upper, 'dashed'),
        line('bb_low', 'BB Baixa', CHART_COLORS.lines, bricks, lower, 'dashed'),
      ],
    }
  },
}

/**
 * VWAP com reset diário (00:00 UTC).
 *
 * O notebook usa `cumsum` sobre toda a série, o que em uma série contínua de
 * cripto transformaria o VWAP em uma média de todo o histórico. O reset diário
 * é o comportamento padrão em terminais; `vwap_anchored` preserva a versão
 * cumulativa original.
 */
const vwapFrom = (bricks: readonly Brick[], anchored: boolean): number[] => {
  const high = highs(bricks)
  const low = lows(bricks)

  if (anchored) {
    const typicalVolume = bricks.map((b, i) => ((high[i]! + low[i]! + b.close) / 3) * b.volume)
    const volumes = bricks.map((b) => b.volume)
    const numerator = cumulative(typicalVolume)
    const denominator = cumulative(volumes)
    return numerator.map((value, i) => (denominator[i]! > 0 ? value / denominator[i]! : Number.NaN))
  }

  const out = new Array<number>(bricks.length)
  let day = -1
  let numerator = 0
  let denominator = 0

  for (let i = 0; i < bricks.length; i += 1) {
    const brick = bricks[i]!
    const currentDay = Math.floor(brick.closeTime / 86_400_000)
    if (currentDay !== day) {
      day = currentDay
      numerator = 0
      denominator = 0
    }
    numerator += ((high[i]! + low[i]! + brick.close) / 3) * brick.volume
    denominator += brick.volume
    out[i] = denominator > 0 ? numerator / denominator : Number.NaN
  }
  return out
}

const vwap: IndicatorDefinition = {
  id: 'vwap',
  label: 'VWAP (diário)',
  pane: 'overlay',
  compute: (bricks) => ({
    series: [line('vwap', 'VWAP', CHART_COLORS.amber, bricks, vwapFrom(bricks, false))],
  }),
}

const vwapAnchored: IndicatorDefinition = {
  id: 'vwap_anchored',
  label: 'VWAP (cumulativo)',
  pane: 'overlay',
  compute: (bricks) => ({
    series: [line('vwap_anchored', 'VWAP cum.', CHART_COLORS.bronze, bricks, vwapFrom(bricks, true))],
  }),
}

/** RSI conforme o notebook: médias móveis simples de 14 sobre ganhos e perdas. */
const rsi: IndicatorDefinition = {
  id: 'rsi',
  label: 'RSI 14',
  pane: 'separate',
  range: [0, 100],
  guides: [30, 70],
  compute: (bricks) => {
    const delta = diff(closes(bricks))
    const gains = delta.map((d) => (Number.isFinite(d) && d > 0 ? d : 0))
    const losses = delta.map((d) => (Number.isFinite(d) && d < 0 ? -d : 0))

    const avgGain = sma(gains, 14)
    const avgLoss = sma(losses, 14)

    const values = avgGain.map((gain, i) => {
      const loss = avgLoss[i]!
      if (!Number.isFinite(gain) || !Number.isFinite(loss)) return Number.NaN
      if (loss === 0) return 100
      return 100 - 100 / (1 + gain / loss)
    })

    return { series: [line('rsi', 'RSI', CHART_COLORS.orange, bricks, values)] }
  },
}

const macd: IndicatorDefinition = {
  id: 'macd',
  label: 'MACD 12/26/9',
  pane: 'separate',
  guides: [0],
  compute: (bricks) => {
    const source = closes(bricks)
    const fast = ema(source, 12)
    const slow = ema(source, 26)
    const macdLine = fast.map((value, i) => value - slow[i]!)
    const signal = ema(macdLine, 9)
    const histogram = macdLine.map((value, i) => value - signal[i]!)

    return {
      series: [
        line('macd_hist', 'Histograma', CHART_COLORS.faint, bricks, histogram, 'histogram'),
        line('macd', 'MACD', CHART_COLORS.foreground, bricks, macdLine),
        line('macd_signal', 'Sinal', CHART_COLORS.amber, bricks, signal),
      ],
    }
  },
}

/** Volume por tijolo, com destaque para os picos institucionais do notebook. */
const volume: IndicatorDefinition = {
  id: 'volume',
  label: 'Volume',
  pane: 'separate',
  compute: (bricks) => ({
    series: [
      line('volume', 'Volume', CHART_COLORS.faint, bricks, bricks.map((b) => b.volume), 'histogram'),
    ],
  }),
}

const delta: IndicatorDefinition = {
  id: 'delta',
  label: 'Delta (compra − venda)',
  pane: 'separate',
  guides: [0],
  compute: (bricks) => ({
    series: [
      line('delta', 'Delta', CHART_COLORS.lines, bricks, bricks.map(brickDelta), 'histogram'),
    ],
  }),
}

/** `Volume > 2.5 × SMA20(Volume)` — o filtro de clímax do notebook. */
const volumeClimax: IndicatorDefinition = {
  id: 'volume_climax',
  label: 'Clímax de volume',
  pane: 'overlay',
  compute: (bricks) => {
    const average = sma(bricks.map((b) => b.volume), 20)

    return {
      series: [],
      markers: bricks.flatMap((brick, i) => {
        const mean = average[i]
        if (mean === undefined || !Number.isFinite(mean) || brick.volume <= mean * 2.5) {
          return []
        }
        const buying = brick.direction === 1
        return [
          {
            index: brick.index,
            color: buying ? CHART_COLORS.green : CHART_COLORS.red,
            text: buying ? 'Acumulação' : 'Capitulação',
            position: buying ? ('above' as const) : ('below' as const),
          },
        ]
      }),
    }
  },
}

/**
 * Registro central. Adicionar um indicador é acrescentar uma entrada aqui —
 * nenhum componente e nenhuma parte do motor precisa mudar.
 */
export const INDICATORS: readonly IndicatorDefinition[] = [
  emaIndicator(50, CHART_COLORS.orange),
  emaIndicator(200, CHART_COLORS.foreground),
  bollinger,
  vwap,
  vwapAnchored,
  volumeClimax,
  rsi,
  macd,
  volume,
  delta,
]

const byId = new Map(INDICATORS.map((indicator) => [indicator.id, indicator]))

export const getIndicator = (id: string): IndicatorDefinition | undefined => byId.get(id)

export const overlayIndicators = (ids: readonly string[]): IndicatorDefinition[] =>
  ids.flatMap((id) => {
    const found = byId.get(id)
    return found && found.pane === 'overlay' ? [found] : []
  })

export const paneIndicators = (ids: readonly string[]): IndicatorDefinition[] =>
  ids.flatMap((id) => {
    const found = byId.get(id)
    return found && found.pane === 'separate' ? [found] : []
  })
