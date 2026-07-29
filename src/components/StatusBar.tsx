import { memo, useEffect, useState } from 'react'
import { useMarketStore } from '@/stores/marketStore'
import { cn } from '@/utils/cn'
import type { ConnectionStatus } from '@/types/market'

const STATUS: Record<ConnectionStatus, { label: string; className: string }> = {
  idle: { label: 'Ocioso', className: 'bg-line-strong text-fg' },
  connecting: { label: 'Conectando', className: 'bg-warn text-black' },
  open: { label: 'Ao vivo', className: 'bg-up text-black' },
  reconnecting: { label: 'Reconectando', className: 'bg-warn text-black' },
  closed: { label: 'Desconectado', className: 'bg-down text-white' },
}

const utcFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
  timeZone: 'UTC',
})

const useClock = (): string => {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  return utcFormatter.format(now)
}

/** Rodapé fixo: estado da conexão à esquerda, relógio UTC à direita. */
export const StatusBar = memo(() => {
  const status = useMarketStore((state) => state.status)
  const symbol = useMarketStore((state) => state.symbol)
  const clock = useClock()

  return (
    <footer className="flex h-7 shrink-0 items-center gap-3 border-t border-line bg-bg pr-3 text-[10px]">
      <span
        className={cn(
          'flex h-full items-center px-3 font-semibold uppercase tracking-wide',
          STATUS[status].className,
        )}
      >
        {STATUS[status].label}
      </span>

      <span className="uppercase tracking-wide text-fg-muted">
        {symbol} · Renko · Binance
      </span>

      <span className="num ml-auto uppercase tracking-wide text-fg-muted">
        Hora atual: {clock} (UTC)
      </span>
    </footer>
  )
})

StatusBar.displayName = 'StatusBar'
