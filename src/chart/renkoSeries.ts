import type { CandlestickData, LineData, UTCTimestamp } from 'lightweight-charts'
import type { Brick } from '@/types/renko'
import type { IndicatorPoint } from './indicators/types'

/**
 * Renko não tem eixo temporal: dois tijolos podem fechar no mesmo milissegundo
 * e horas podem passar sem nenhum fechar. Usar o timestamp real como coordenada
 * X quebraria a exigência de valores estritamente crescentes do Lightweight
 * Charts e produziria tijolos de largura irregular.
 *
 * Por isso a coordenada X é o índice do tijolo, e o horário real de fechamento
 * é recuperado por `tickMarkFormatter`/`timeFormatter` na hora de rotular o
 * eixo. Resultado: tijolos igualmente espaçados, como no TradingView e no
 * Profit, com horário verdadeiro embaixo.
 *
 * O deslocamento de +1 evita a coordenada 0, que o Lightweight Charts trata
 * como o epoch.
 */
export const indexToTime = (index: number): UTCTimestamp => (index + 1) as UTCTimestamp

export const timeToIndex = (time: UTCTimestamp | number): number => Number(time) - 1

/** Tijolo → candle sem sombra: high e low coincidem com as bordas do bloco. */
export const brickToCandle = (brick: Brick): CandlestickData<UTCTimestamp> => ({
  time: indexToTime(brick.index),
  open: brick.open,
  high: Math.max(brick.open, brick.close),
  low: Math.min(brick.open, brick.close),
  close: brick.close,
})

export const bricksToCandles = (
  bricks: readonly Brick[],
): CandlestickData<UTCTimestamp>[] => bricks.map(brickToCandle)

export const pointsToLine = (
  points: readonly IndicatorPoint[],
): LineData<UTCTimestamp>[] =>
  points.map((point) => ({ time: indexToTime(point.index), value: point.value }))

/**
 * Localiza um tijolo pelo índice absoluto. `offset` é o índice do primeiro
 * tijolo ainda retido, então o acesso é O(1) mesmo após descarte de histórico.
 */
export const brickAt = (
  bricks: readonly Brick[],
  offset: number,
  index: number,
): Brick | undefined => bricks[index - offset]
