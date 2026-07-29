const cache = new Map<string, Intl.NumberFormat>()

const formatter = (min: number, max: number): Intl.NumberFormat => {
  const key = `${min}:${max}`
  let found = cache.get(key)
  if (!found) {
    found = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: min,
      maximumFractionDigits: max,
    })
    cache.set(key, found)
  }
  return found
}

export const formatPrice = (value: number, precision = 2): string =>
  Number.isFinite(value) ? formatter(precision, precision).format(value) : '—'

export const formatQuantity = (value: number, precision = 4): string =>
  Number.isFinite(value) ? formatter(0, precision).format(value) : '—'

/** Volumes em notação compacta (1.2K, 3.4M) para caber nas colunas estreitas. */
export const formatCompact = (value: number): string => {
  if (!Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  if (abs >= 1e9) return `${(value / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${(value / 1e6).toFixed(2)}M`
  if (abs >= 1e3) return `${(value / 1e3).toFixed(2)}K`
  return value.toFixed(2)
}

export const formatPercent = (value: number): string =>
  `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`

const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

export const formatTime = (ms: number): string =>
  Number.isFinite(ms) ? timeFormatter.format(ms) : '—'

export const formatDateTime = (ms: number): string =>
  Number.isFinite(ms) ? dateTimeFormatter.format(ms) : '—'
