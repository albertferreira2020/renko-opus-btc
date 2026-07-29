import type { Brick } from '@/types/renko'

export type ProfileBin = {
  /** Preço central da faixa. */
  readonly price: number
  readonly low: number
  readonly high: number
  readonly volume: number
  readonly buyVolume: number
  readonly sellVolume: number
}

export type VolumeProfile = {
  readonly bins: readonly ProfileBin[]
  readonly maxVolume: number
  /** Point of Control: faixa com maior volume negociado. */
  readonly pocIndex: number
  readonly binHeight: number
}

const EMPTY: VolumeProfile = { bins: [], maxVolume: 0, pocIndex: -1, binHeight: 0 }

/**
 * Distribui o volume dos tijolos em faixas horizontais de preço.
 *
 * Um tijolo cobre um intervalo contínuo (`open`→`close`), não um preço único,
 * então seu volume é rateado proporcionalmente entre todas as faixas que ele
 * atravessa. Isso evita a distorção de concentrar tudo no fechamento — que é o
 * erro mais comum ao montar volume profile a partir de Renko.
 */
export const buildVolumeProfile = (
  bricks: readonly Brick[],
  buckets: number,
): VolumeProfile => {
  if (bricks.length === 0 || buckets < 1) return EMPTY

  let min = Infinity
  let max = -Infinity
  for (const brick of bricks) {
    const low = Math.min(brick.open, brick.close)
    const high = Math.max(brick.open, brick.close)
    if (low < min) min = low
    if (high > max) max = high
  }

  const span = max - min
  if (!Number.isFinite(span) || span <= 0) return EMPTY

  const binHeight = span / buckets
  const volumes = new Float64Array(buckets)
  const buys = new Float64Array(buckets)
  const sells = new Float64Array(buckets)

  for (const brick of bricks) {
    const low = Math.min(brick.open, brick.close)
    const high = Math.max(brick.open, brick.close)

    const first = Math.min(buckets - 1, Math.max(0, Math.floor((low - min) / binHeight)))
    const last = Math.min(buckets - 1, Math.max(0, Math.floor((high - min) / binHeight)))
    const covered = last - first + 1
    const share = 1 / covered

    for (let i = first; i <= last; i += 1) {
      volumes[i]! += brick.volume * share
      buys[i]! += brick.buyVolume * share
      sells[i]! += brick.sellVolume * share
    }
  }

  let maxVolume = 0
  let pocIndex = -1
  const bins: ProfileBin[] = new Array(buckets)

  for (let i = 0; i < buckets; i += 1) {
    const low = min + i * binHeight
    bins[i] = {
      price: low + binHeight / 2,
      low,
      high: low + binHeight,
      volume: volumes[i]!,
      buyVolume: buys[i]!,
      sellVolume: sells[i]!,
    }
    if (volumes[i]! > maxVolume) {
      maxVolume = volumes[i]!
      pocIndex = i
    }
  }

  return { bins, maxVolume, pocIndex, binHeight }
}
