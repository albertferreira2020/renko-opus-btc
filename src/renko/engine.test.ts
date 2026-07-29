import { describe, expect, it } from 'vitest'
import { createRenkoEngine } from './engine'
import type { Kline, Tick } from '@/types/market'
import type { RenkoConfig } from '@/types/renko'

const tick = (price: number, quantity = 1, isBuyerMaker = false, time = 0): Tick => ({
  price,
  quantity,
  time,
  isBuyerMaker,
})

const kline = (close: number, i = 0): Kline => ({
  openTime: i * 60_000,
  open: close,
  high: close,
  low: close,
  close,
  volume: 1,
  closeTime: i * 60_000 + 59_999,
})

const feed = (prices: readonly number[], config: Partial<RenkoConfig> = {}) => {
  const engine = createRenkoEngine({ brickSize: 10, ...config })
  engine.seed([kline(prices[0]!)])
  prices.slice(1).forEach((price, i) => engine.pushTick(tick(price, 1, false, i + 1)))
  return engine
}

describe('createRenkoEngine', () => {
  it('ancora a base na grade do brick size', () => {
    const engine = feed([1004.7])
    expect(engine.getBricks()).toHaveLength(0)

    // base = floor(1004.7 / 10) * 10 = 1000, então 1010 fecha o primeiro tijolo.
    engine.pushTick(tick(1010))
    expect(engine.getBricks()).toEqual([
      expect.objectContaining({ open: 1000, close: 1010, direction: 1 }),
    ])
  })

  it('não fecha tijolo antes do deslocamento completo', () => {
    expect(feed([1000, 1009.99]).getBricks()).toHaveLength(0)
  })

  it('mantém altura exatamente igual ao brick size', () => {
    const bricks = feed([1000, 1010, 1020, 1030]).getBricks()
    expect(bricks).toHaveLength(3)
    for (const brick of bricks) {
      expect(Math.abs(brick.close - brick.open)).toBeCloseTo(10, 10)
    }
  })

  it('gera múltiplos tijolos num único gap de preço', () => {
    const bricks = feed([1000, 1035]).getBricks()
    expect(bricks.map((b) => [b.open, b.close])).toEqual([
      [1000, 1010],
      [1010, 1020],
      [1020, 1030],
    ])
  })

  it('rateia o volume acumulado entre os tijolos do mesmo gap', () => {
    const engine = createRenkoEngine({ brickSize: 10 })
    engine.seed([kline(1000)])
    engine.pushTick(tick(1035, 30))

    const bricks = engine.getBricks()
    expect(bricks).toHaveLength(3)
    // 30 do tick + 1 do candle de seed, rateados igualmente.
    for (const brick of bricks) expect(brick.volume).toBeCloseTo(31 / 3, 10)
    expect(bricks.reduce((sum, b) => sum + b.volume, 0)).toBeCloseTo(31, 10)
  })

  it('separa volume comprador de vendedor para o delta', () => {
    const engine = createRenkoEngine({ brickSize: 10 })
    engine.seed([kline(1000)])
    engine.pushTick(tick(1002, 4, false))
    engine.pushTick(tick(1010, 6, true))

    const [brick] = engine.getBricks()
    expect(brick?.buyVolume).toBeCloseTo(5, 10) // 1 do seed + 4
    expect(brick?.sellVolume).toBeCloseTo(6, 10)
  })

  describe('reversalBricks: 1', () => {
    it('inverte com um único brick size', () => {
      const bricks = feed([1000, 1010, 1000], { reversalBricks: 1 }).getBricks()
      expect(bricks.map((b) => [b.direction, b.open, b.close])).toEqual([
        [1, 1000, 1010],
        [-1, 1010, 1000],
      ])
    })
  })

  describe('reversalBricks: 2', () => {
    it('ignora recuo de apenas um brick size', () => {
      const bricks = feed([1000, 1010, 1000], { reversalBricks: 2 }).getBricks()
      expect(bricks).toHaveLength(1)
    })

    it('abre o tijolo de reversão na abertura do tijolo anterior', () => {
      const bricks = feed([1000, 1010, 990], { reversalBricks: 2 }).getBricks()
      expect(bricks.map((b) => [b.direction, b.open, b.close])).toEqual([
        [1, 1000, 1010],
        [-1, 1000, 990],
      ])
    })

    it('volta a exigir um único brick size após a inversão', () => {
      const bricks = feed([1000, 1010, 990, 980], { reversalBricks: 2 }).getBricks()
      expect(bricks).toHaveLength(3)
      expect(bricks[2]).toMatchObject({ direction: -1, open: 990, close: 980 })
    })
  })

  it('registra o horário de fechamento de cada tijolo', () => {
    const engine = createRenkoEngine({ brickSize: 10 })
    engine.seed([kline(1000)])
    engine.pushTick(tick(1010, 1, false, 1_700_000_000_000))
    expect(engine.getBricks()[0]?.closeTime).toBe(1_700_000_000_000)
  })

  it('reconstrói de forma determinística ao trocar o brick size', () => {
    const prices = [1000, 1012, 1028, 1005, 1041, 1033, 1060]

    const engine = feed(prices, { brickSize: 10 })
    engine.configure({ brickSize: 16 })
    const rebuilt = engine.getBricks()

    const direct = feed(prices, { brickSize: 16 }).getBricks()

    expect(rebuilt).toEqual(direct)
  })

  it('emite rebuilt ao trocar o brick size e bricks ao fechar tijolo', () => {
    const engine = createRenkoEngine({ brickSize: 10 })
    engine.seed([kline(1000)])

    const events: string[] = []
    engine.subscribe((event) => events.push(event.type))

    engine.pushTick(tick(1001))
    engine.pushTick(tick(1010))
    engine.configure({ brickSize: 12 })

    expect(events).toEqual(['price', 'bricks', 'rebuilt'])
  })

  it('ignora configure redundante ou inválido', () => {
    const engine = createRenkoEngine({ brickSize: 10 })
    engine.seed([kline(1000)])

    let rebuilds = 0
    engine.subscribe((event) => {
      if (event.type === 'rebuilt') rebuilds += 1
    })

    engine.configure({ brickSize: 10 })
    engine.configure({ brickSize: 0 })
    expect(rebuilds).toBe(0)
  })

  it('descarta tijolos antigos mantendo o offset coerente', () => {
    const engine = createRenkoEngine({ brickSize: 10, maxBricks: 5 })
    engine.seed([kline(1000)])
    for (let i = 1; i <= 20; i += 1) engine.pushTick(tick(1000 + i * 10))

    const bricks = engine.getBricks()
    expect(bricks).toHaveLength(5)
    expect(engine.getOffset()).toBe(15)
    expect(bricks[0]?.index).toBe(engine.getOffset())
    expect(bricks.at(-1)?.index).toBe(19)
  })

  it('decompõe candles em ticks intra-candle quando source é highLow', () => {
    const candle: Kline = {
      openTime: 0,
      open: 1000,
      high: 1030,
      low: 995,
      close: 1025,
      volume: 9,
      closeTime: 59_999,
    }

    const closeOnly = createRenkoEngine({ brickSize: 10, source: 'close' })
    closeOnly.seed([candle])

    const highLow = createRenkoEngine({ brickSize: 10, source: 'highLow' })
    highLow.seed([candle])

    expect(closeOnly.getBricks()).toHaveLength(0)
    expect(highLow.getBricks().length).toBeGreaterThan(2)
  })

  it('produz sequência estável para 100k ticks', () => {
    const engine = createRenkoEngine({ brickSize: 10 })
    engine.seed([kline(50_000)])

    let price = 50_000
    for (let i = 0; i < 100_000; i += 1) {
      price += Math.sin(i / 7) * 6
      engine.pushTick(tick(price, 0.01, i % 2 === 0, i))
    }

    const bricks = engine.getBricks()
    expect(bricks.length).toBeGreaterThan(0)
    for (let i = 1; i < bricks.length; i += 1) {
      expect(bricks[i]!.index).toBe(bricks[i - 1]!.index + 1)
      expect(Math.abs(bricks[i]!.close - bricks[i]!.open)).toBeCloseTo(10, 8)
    }
  })
})
