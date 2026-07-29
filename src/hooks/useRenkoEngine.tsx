import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createRenkoEngine } from '@/renko/engine'
import { useChartStore } from '@/stores/chartStore'
import type { RenkoEngine } from '@/types/renko'

const RenkoContext = createContext<RenkoEngine | null>(null)

/**
 * O motor vive fora da árvore de render: é criado uma única vez e mantido em
 * ref. Nenhuma mudança de estado do React recria tijolos — o React apenas
 * observa o motor.
 */
export const RenkoProvider = ({ children }: { children: ReactNode }) => {
  const [engine] = useState<RenkoEngine>(() =>
    createRenkoEngine({
      brickSize: useChartStore.getState().brickSize,
      reversalBricks: useChartStore.getState().reversalBricks,
    }),
  )

  const brickSize = useChartStore((state) => state.brickSize)
  const reversalBricks = useChartStore((state) => state.reversalBricks)

  useEffect(() => {
    engine.configure({ brickSize, reversalBricks })
  }, [engine, brickSize, reversalBricks])

  return <RenkoContext.Provider value={engine}>{children}</RenkoContext.Provider>
}

export const useRenkoEngine = (): RenkoEngine => {
  const engine = useContext(RenkoContext)
  if (!engine) throw new Error('useRenkoEngine precisa estar dentro de <RenkoProvider>')
  return engine
}

/**
 * Assina o motor sem provocar re-render a cada tijolo.
 * O callback recebe os eventos direto; cabe ao consumidor decidir se
 * atualiza estado React ou desenha imperativamente no canvas.
 */
export const useRenkoSubscription = (
  listener: Parameters<RenkoEngine['subscribe']>[0],
): void => {
  const engine = useRenkoEngine()
  const ref = useRef(listener)
  ref.current = listener

  useEffect(() => engine.subscribe((event) => ref.current(event)), [engine])
}
