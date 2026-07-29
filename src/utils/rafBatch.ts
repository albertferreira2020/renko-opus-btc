export type Flush = () => void
export type Cancel = () => void

/**
 * Agrupa atualizações de alta frequência em no máximo uma por frame.
 *
 * O book da Binance chega a 10 mensagens por segundo e os trades podem passar
 * de 100. Repassar cada uma direto ao React derrubaria o frame rate; aqui as
 * mensagens são acumuladas em fechamento e aplicadas uma vez por frame.
 */
export const createRafBatcher = (flush: Flush): { schedule: Flush; cancel: Cancel } => {
  let frame = 0

  const run = (): void => {
    frame = 0
    flush()
  }

  return {
    schedule: () => {
      if (frame !== 0) return
      frame = requestAnimationFrame(run)
    },
    cancel: () => {
      if (frame === 0) return
      cancelAnimationFrame(frame)
      frame = 0
    },
  }
}
