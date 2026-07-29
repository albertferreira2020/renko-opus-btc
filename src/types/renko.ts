import type { Kline, Tick } from './market'

/** Tamanhos de tijolo expostos na toolbar. */
export const BRICK_SIZES = [10, 12, 14, 16] as const
export type BrickSize = (typeof BRICK_SIZES)[number]

export type BrickDirection = 1 | -1

/**
 * Tijolo Renko fechado. Renko não possui sombras: `open` e `close` são as
 * únicas fronteiras e a altura é sempre exatamente `brickSize`.
 *
 * `index` é monotônico e nunca reutilizado dentro de uma mesma construção —
 * é ele que serve de coordenada X no gráfico.
 */
export type Brick = {
  readonly index: number
  readonly direction: BrickDirection
  readonly open: number
  readonly close: number
  /** Instante do primeiro tick que contribuiu para este tijolo. */
  readonly openTime: number
  /** Instante em que o tijolo fechou — é o que o eixo inferior exibe. */
  readonly closeTime: number
  readonly volume: number
  readonly buyVolume: number
  readonly sellVolume: number
  readonly trades: number
}

export const brickDelta = (brick: Brick): number => brick.buyVolume - brick.sellVolume

export type RenkoSource = 'close' | 'highLow'

export type RenkoConfig = {
  readonly brickSize: number
  /**
   * Quantos tijolos de movimento são necessários para inverter a direção.
   * 1 = Renko clássico close-only. 2 = Renko tradicional de livro.
   */
  readonly reversalBricks: 1 | 2
  /** Como os candles históricos são decompostos em ticks sintéticos. */
  readonly source: RenkoSource
  /** Limite de tijolos retidos em memória (os mais antigos são descartados). */
  readonly maxBricks: number
  /** Limite de ticks retidos para permitir troca de brick size sem refetch. */
  readonly maxTicks: number
}

export const DEFAULT_RENKO_CONFIG: RenkoConfig = {
  brickSize: 10,
  reversalBricks: 1,
  source: 'close',
  maxBricks: 20_000,
  maxTicks: 200_000,
}

export type RenkoEvent =
  /** Um ou mais tijolos fecharam. Sempre em ordem cronológica. */
  | { readonly type: 'bricks'; readonly bricks: readonly Brick[] }
  /** Histórico inteiro reconstruído — o consumidor deve refazer o setData. */
  | { readonly type: 'rebuilt' }
  /** Preço corrente mudou sem fechar tijolo. */
  | { readonly type: 'price'; readonly price: number; readonly time: number }

export type RenkoListener = (event: RenkoEvent) => void
export type Unsubscribe = () => void

export type RenkoEngine = {
  /** Reconstrói do zero a partir de candles históricos. Emite `rebuilt`. */
  readonly seed: (klines: readonly Kline[]) => void
  /** Processa um negócio em tempo real. O(1) amortizado. */
  readonly pushTick: (tick: Tick) => void
  /**
   * Altera a configuração e reconstrói todo o histórico retido.
   * Ignora patches que não mudam nada, evitando rebuild desnecessário.
   */
  readonly configure: (patch: Partial<RenkoConfig>) => void
  readonly getConfig: () => RenkoConfig
  readonly getBricks: () => readonly Brick[]
  /** Índice do primeiro tijolo retido — necessário para mapear X → tijolo. */
  readonly getOffset: () => number
  readonly getLastPrice: () => number
  readonly getTicks: () => readonly Tick[]
  readonly subscribe: (listener: RenkoListener) => Unsubscribe
  /** Reprocessa os ticks retidos em velocidade controlada (market replay). */
  readonly replay: (options?: ReplayOptions) => Unsubscribe
  readonly reset: () => void
}

export type ReplayOptions = {
  readonly speed?: number
  readonly onEnd?: () => void
}
