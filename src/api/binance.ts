import type { Kline, SymbolId, SymbolInfo } from '@/types/market'

const REST_BASE = 'https://api.binance.com'

/** Formato bruto de /api/v3/klines: array posicional. */
type RawKline = readonly [
  openTime: number,
  open: string,
  high: string,
  low: string,
  close: string,
  volume: string,
  closeTime: number,
  ...rest: unknown[],
]

type RawFilter = { readonly filterType: string; readonly tickSize?: string; readonly stepSize?: string }

type RawSymbol = {
  readonly symbol: string
  readonly baseAsset: string
  readonly quoteAsset: string
  readonly filters: readonly RawFilter[]
}

export type BinanceApiError = Error & { readonly status: number }

/** `status: 0` indica falha de rede antes de qualquer resposta HTTP. */
const apiError = (message: string, status: number, cause?: unknown): BinanceApiError =>
  Object.assign(new Error(message, cause === undefined ? undefined : { cause }), {
    name: 'BinanceApiError',
    status,
  })

const request = async <T>(path: string, params: Record<string, string | number>): Promise<T> => {
  const query = new URLSearchParams(
    Object.entries(params).map(([key, value]) => [key, String(value)]),
  )
  const url = `${REST_BASE}${path}?${query}`

  let response: Response
  try {
    response = await fetch(url)
  } catch (cause) {
    throw apiError(`Falha de rede ao consultar ${path}`, 0, cause)
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '')
    throw apiError(
      `Binance respondeu ${response.status} em ${path}${body ? `: ${body}` : ''}`,
      response.status,
    )
  }

  return (await response.json()) as T
}

/** Baixa o histórico usado para semear o Renko. */
export const fetchKlines = async (
  symbol: SymbolId,
  interval = '1m',
  limit = 1000,
): Promise<readonly Kline[]> => {
  const raw = await request<readonly RawKline[]>('/api/v3/klines', {
    symbol: symbol.toUpperCase(),
    interval,
    limit,
  })

  return raw.map((k) => ({
    openTime: k[0],
    open: Number(k[1]),
    high: Number(k[2]),
    low: Number(k[3]),
    close: Number(k[4]),
    volume: Number(k[5]),
    closeTime: k[6],
  }))
}

const precisionOf = (step: string | undefined): number => {
  if (!step) return 2
  const value = Number(step)
  if (!Number.isFinite(value) || value <= 0) return 2
  return Math.max(0, Math.round(-Math.log10(value)))
}

/** Metadados de precisão do ativo — necessários para formatar preço e quantidade. */
export const fetchSymbolInfo = async (symbol: SymbolId): Promise<SymbolInfo> => {
  const data = await request<{ readonly symbols: readonly RawSymbol[] }>(
    '/api/v3/exchangeInfo',
    { symbol: symbol.toUpperCase() },
  )

  const found = data.symbols[0]
  if (!found) throw apiError(`Ativo ${symbol} não encontrado`, 404)

  const tick = found.filters.find((f) => f.filterType === 'PRICE_FILTER')?.tickSize
  const step = found.filters.find((f) => f.filterType === 'LOT_SIZE')?.stepSize

  return {
    symbol: found.symbol,
    base: found.baseAsset,
    quote: found.quoteAsset,
    tickSize: Number(tick ?? '0.01'),
    stepSize: Number(step ?? '0.00001'),
    pricePrecision: precisionOf(tick),
    quantityPrecision: precisionOf(step),
  }
}
