import { useEffect, useState } from 'react'
import { useRenkoEngine } from './useRenkoEngine'
import { createRafBatcher } from '@/utils/rafBatch'
import type { Brick } from '@/types/renko'

/**
 * Snapshot dos tijolos para consumidores React (painéis auxiliares).
 *
 * O gráfico principal NÃO usa este hook — ele desenha imperativamente. Aqui o
 * re-render só ocorre quando um tijolo fecha, o que é raro comparado à taxa de
 * ticks, e `limit` corta a janela para manter os gráficos auxiliares baratos.
 */
export const useBricks = (limit = 300): readonly Brick[] => {
  const engine = useRenkoEngine()
  const [bricks, setBricks] = useState<readonly Brick[]>(() => engine.getBricks().slice(-limit))

  useEffect(() => {
    const sync = () => setBricks(engine.getBricks().slice(-limit))
    const batcher = createRafBatcher(sync)

    sync()

    const unsubscribe = engine.subscribe((event) => {
      if (event.type === 'bricks' || event.type === 'rebuilt') batcher.schedule()
    })

    return () => {
      unsubscribe()
      batcher.cancel()
    }
  }, [engine, limit])

  return bricks
}
