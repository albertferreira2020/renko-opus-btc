import type { Kline, Tick } from '@/types/market'
import type { RenkoSource } from '@/types/renko'

/**
 * Decompõe um candle histórico nos ticks sintéticos que alimentam o motor.
 *
 * `close`   — apenas o fechamento. Reproduz o Renko clássico de séries diárias.
 * `highLow` — percorre o candle na ordem provável em que o preço se moveu
 *             (low→high em candle de alta, high→low em candle de baixa) e
 *             termina no fechamento, gerando tijolos intra-candle.
 *
 * O volume do candle é dividido igualmente entre os ticks sintéticos, e a
 * classificação agressora usa a direção do candle — é uma aproximação, já que
 * a Binance não expõe delta em /klines.
 */
export const klineToTicks = (kline: Kline, source: RenkoSource): readonly Tick[] => {
  const isBuyerMaker = kline.close < kline.open

  if (source === 'close') {
    return [
      {
        price: kline.close,
        quantity: kline.volume,
        time: kline.closeTime,
        isBuyerMaker,
      },
    ]
  }

  const path = kline.close >= kline.open
    ? [kline.low, kline.high, kline.close]
    : [kline.high, kline.low, kline.close]

  const span = Math.max(1, kline.closeTime - kline.openTime)
  const share = kline.volume / path.length

  return path.map((price, i) => ({
    price,
    quantity: share,
    time: kline.openTime + Math.round((span * (i + 1)) / path.length),
    isBuyerMaker,
  }))
}
