import type { Brick } from '@/types/renko'

/** X é sempre o índice absoluto do tijolo — o mesmo eixo usado pelo gráfico. */
export type IndicatorPoint = {
  readonly index: number
  readonly value: number
}

export type IndicatorStyle = 'line' | 'dashed' | 'histogram'

export type IndicatorSeries = {
  readonly id: string
  readonly label: string
  readonly color: string
  readonly style: IndicatorStyle
  readonly data: readonly IndicatorPoint[]
}

/** Marcador pontual sobre um tijolo (ex.: climax de volume). */
export type IndicatorMarker = {
  readonly index: number
  readonly color: string
  readonly text: string
  readonly position: 'above' | 'below'
}

export type IndicatorOutput = {
  readonly series: readonly IndicatorSeries[]
  readonly markers?: readonly IndicatorMarker[]
}

/**
 * Contrato único de indicador. Um indicador é uma função pura de tijolos para
 * séries — não conhece React, não conhece Lightweight Charts, e adicionar um
 * novo não toca em nenhuma linha do RenkoEngine.
 */
export type IndicatorDefinition = {
  readonly id: string
  readonly label: string
  /** `overlay` desenha sobre os tijolos; `separate` vai para um painel próprio. */
  readonly pane: 'overlay' | 'separate'
  /** Escala fixa do painel separado (ex.: RSI em 0–100). */
  readonly range?: readonly [number, number]
  /** Linhas de referência do painel separado (ex.: 30 e 70 no RSI). */
  readonly guides?: readonly number[]
  readonly compute: (bricks: readonly Brick[]) => IndicatorOutput
}
