import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import type { ReactNode } from 'react'

/** Primitivas no padrão shadcn/ui — Radix sem estilo — reduzidas ao que o terminal usa. */

export const TooltipProvider = TooltipPrimitive.Provider

export const Tooltip = ({
  label,
  children,
  side = 'right',
}: {
  label: string
  children: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
}) => (
  <TooltipPrimitive.Root>
    <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        side={side}
        sideOffset={8}
        className="z-50 rounded border border-line-strong bg-panel-alt px-2 py-1 text-[11px] text-fg shadow-lg"
      >
        {label}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  </TooltipPrimitive.Root>
)

/**
 * Campo com incremento/decremento empilhados à direita, no formato dos campos
 * "Amount"/"Expiration" da referência. Percorre uma lista discreta de valores.
 */
export const Stepper = <T,>({
  label,
  value,
  values,
  format,
  onChange,
}: {
  label: string
  value: T
  values: readonly T[]
  format: (value: T) => string
  onChange: (value: T) => void
}) => {
  const index = values.indexOf(value)
  const step = (delta: number) => {
    const next = values[index + delta]
    if (next !== undefined) onChange(next)
  }

  return (
    <div className="flex overflow-hidden rounded border border-line bg-panel-alt">
      <div className="flex min-w-0 flex-1 flex-col justify-center px-2.5 py-1.5">
        <span className="text-[10px] uppercase tracking-wide text-fg-muted">{label}</span>
        <span className="num truncate text-sm text-fg">{format(value)}</span>
      </div>
      <div className="flex w-7 shrink-0 flex-col border-l border-line">
        <button
          type="button"
          aria-label={`Aumentar ${label}`}
          disabled={index >= values.length - 1}
          onClick={() => step(1)}
          className="flex flex-1 items-center justify-center text-fg-muted transition-colors hover:bg-line hover:text-fg disabled:opacity-30 disabled:hover:bg-transparent"
        >
          +
        </button>
        <button
          type="button"
          aria-label={`Diminuir ${label}`}
          disabled={index <= 0}
          onClick={() => step(-1)}
          className="flex flex-1 items-center justify-center border-t border-line text-fg-muted transition-colors hover:bg-line hover:text-fg disabled:opacity-30 disabled:hover:bg-transparent"
        >
          −
        </button>
      </div>
    </div>
  )
}
