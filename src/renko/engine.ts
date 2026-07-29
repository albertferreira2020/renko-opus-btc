import type { Kline, Tick } from '@/types/market'
import {
  DEFAULT_RENKO_CONFIG,
  type Brick,
  type BrickDirection,
  type RenkoConfig,
  type RenkoEngine,
  type RenkoEvent,
  type RenkoListener,
  type ReplayOptions,
} from '@/types/renko'
import { klineToTicks } from './klineToTicks'

/**
 * Motor Renko puro: sem React, sem DOM, sem timers globais.
 * Pode ser instanciado em um Web Worker sem alteração.
 *
 * Algoritmo (close-only clássico, `reversalBricks: 1`):
 *
 *   base = floor(primeiroPreço / brickSize) * brickSize
 *   enquanto |preço - base| >= brickSize:
 *     fecha um tijolo de altura exatamente brickSize
 *     base = close do tijolo
 *
 * Com `reversalBricks: 2` a inversão exige 2 × brickSize de deslocamento e o
 * tijolo de reversão nasce na abertura do tijolo anterior — Renko tradicional.
 *
 * O ancoramento em grade (`floor(p / brickSize) * brickSize`) torna a
 * construção determinística: o mesmo histórico com o mesmo brickSize sempre
 * produz exatamente os mesmos tijolos, independente de onde a série começou.
 */
export const createRenkoEngine = (
  overrides: Partial<RenkoConfig> = {},
): RenkoEngine => {
  let config: RenkoConfig = { ...DEFAULT_RENKO_CONFIG, ...overrides }

  const listeners = new Set<RenkoListener>()

  /** Candles históricos retidos para reconstrução ao trocar o brick size. */
  let klines: readonly Kline[] = []
  /** Ticks ao vivo retidos (ring buffer) para reconstrução e replay. */
  let ticks: Tick[] = []

  let bricks: Brick[] = []
  /** Índice absoluto do primeiro tijolo ainda retido em `bricks`. */
  let offset = 0
  let nextIndex = 0

  /** Fronteira de preço a partir da qual o próximo tijolo é medido. */
  let base = Number.NaN
  let direction: BrickDirection | 0 = 0
  let lastPrice = Number.NaN

  /** Acumuladores do tijolo em formação. */
  let pendingVolume = 0
  let pendingBuy = 0
  let pendingSell = 0
  let pendingTrades = 0
  let pendingOpenTime = 0

  const emit = (event: RenkoEvent): void => {
    for (const listener of listeners) listener(event)
  }

  const resetPending = (time: number): void => {
    pendingVolume = 0
    pendingBuy = 0
    pendingSell = 0
    pendingTrades = 0
    pendingOpenTime = time
  }

  const trimBricks = (): void => {
    const excess = bricks.length - config.maxBricks
    if (excess > 0) {
      bricks = bricks.slice(excess)
      offset += excess
    }
  }

  /**
   * Consome um tick e fecha quantos tijolos forem necessários.
   * O volume acumulado desde o último fechamento é rateado igualmente entre os
   * tijolos gerados nesta chamada — um gap de N tijolos não concentra todo o
   * volume no primeiro.
   */
  const consume = (price: number, time: number): Brick[] => {
    const { brickSize, reversalBricks } = config
    const closed: Brick[] = []

    for (;;) {
      const stepsUp = direction === -1 ? reversalBricks : 1
      const stepsDown = direction === 1 ? reversalBricks : 1

      let open: number
      let close: number
      let nextDirection: BrickDirection

      if (price - base >= stepsUp * brickSize) {
        open = base + (stepsUp - 1) * brickSize
        close = open + brickSize
        nextDirection = 1
      } else if (base - price >= stepsDown * brickSize) {
        open = base - (stepsDown - 1) * brickSize
        close = open - brickSize
        nextDirection = -1
      } else {
        break
      }

      closed.push({
        index: nextIndex++,
        direction: nextDirection,
        open,
        close,
        openTime: pendingOpenTime,
        closeTime: time,
        volume: 0,
        buyVolume: 0,
        sellVolume: 0,
        trades: 0,
      })

      base = close
      direction = nextDirection
    }

    if (closed.length === 0) return closed

    const share = 1 / closed.length
    const withVolume = closed.map((brick) => ({
      ...brick,
      volume: pendingVolume * share,
      buyVolume: pendingBuy * share,
      sellVolume: pendingSell * share,
      trades: Math.round(pendingTrades * share),
    }))

    bricks.push(...withVolume)
    trimBricks()
    resetPending(time)
    return withVolume
  }

  /** Aplica um tick sem emitir eventos — usado na reconstrução em lote. */
  const apply = (tick: Tick): Brick[] => {
    if (Number.isNaN(base)) {
      base = Math.floor(tick.price / config.brickSize) * config.brickSize
      resetPending(tick.time)
    }

    pendingVolume += tick.quantity
    pendingTrades += 1
    if (tick.isBuyerMaker) pendingSell += tick.quantity
    else pendingBuy += tick.quantity

    lastPrice = tick.price
    return consume(tick.price, tick.time)
  }

  const clearState = (): void => {
    bricks = []
    offset = 0
    nextIndex = 0
    base = Number.NaN
    direction = 0
    lastPrice = Number.NaN
    resetPending(0)
  }

  /** Reconstrói a partir dos candles retidos + ticks ao vivo retidos. */
  const rebuild = (): void => {
    clearState()
    for (const kline of klines) {
      for (const tick of klineToTicks(kline, config.source)) apply(tick)
    }
    for (const tick of ticks) apply(tick)
    emit({ type: 'rebuilt' })
  }

  return {
    seed: (input) => {
      klines = input
      ticks = []
      rebuild()
    },

    pushTick: (tick) => {
      ticks.push(tick)
      if (ticks.length > config.maxTicks) {
        ticks = ticks.slice(ticks.length - config.maxTicks)
      }
      const closed = apply(tick)
      if (closed.length > 0) emit({ type: 'bricks', bricks: closed })
      else emit({ type: 'price', price: tick.price, time: tick.time })
    },

    configure: (patch) => {
      const next: RenkoConfig = { ...config, ...patch }
      if (next.brickSize <= 0) return
      const changed = (Object.keys(next) as (keyof RenkoConfig)[]).some(
        (key) => next[key] !== config[key],
      )
      if (!changed) return
      config = next
      rebuild()
    },

    getConfig: () => config,
    getBricks: () => bricks,
    getOffset: () => offset,
    getLastPrice: () => lastPrice,
    getTicks: () => ticks,

    subscribe: (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },

    replay: ({ speed = 1, onEnd }: ReplayOptions = {}) => {
      const source = [...ticks]
      clearState()
      emit({ type: 'rebuilt' })

      let cursor = 0
      let frame = 0
      let cancelled = false

      const startWall = performance.now()
      const startTick = source[0]?.time ?? 0

      const step = (): void => {
        if (cancelled) return
        const elapsed = (performance.now() - startWall) * speed
        while (cursor < source.length && source[cursor]!.time - startTick <= elapsed) {
          const closed = apply(source[cursor]!)
          cursor += 1
          if (closed.length > 0) emit({ type: 'bricks', bricks: closed })
        }
        if (cursor >= source.length) {
          onEnd?.()
          return
        }
        frame = requestAnimationFrame(step)
      }

      frame = requestAnimationFrame(step)
      return () => {
        cancelled = true
        cancelAnimationFrame(frame)
      }
    },

    reset: () => {
      klines = []
      ticks = []
      clearState()
      emit({ type: 'rebuilt' })
    },
  }
}
