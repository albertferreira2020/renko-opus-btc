/**
 * Primitivas numéricas equivalentes às usadas no notebook de referência.
 * `NaN` representa o período de aquecimento, como o `NaN` do pandas.
 */

/** `Series.ewm(span=n, adjust=False).mean()` — semente é o primeiro valor. */
export const ema = (values: readonly number[], span: number): number[] => {
  const alpha = 2 / (span + 1)
  const out = new Array<number>(values.length)
  let prev = Number.NaN

  for (let i = 0; i < values.length; i += 1) {
    const value = values[i]!
    prev = i === 0 ? value : alpha * value + (1 - alpha) * prev
    out[i] = prev
  }
  return out
}

/** `Series.rolling(window).mean()`. */
export const sma = (values: readonly number[], window: number): number[] => {
  const out = new Array<number>(values.length).fill(Number.NaN)
  let sum = 0

  for (let i = 0; i < values.length; i += 1) {
    sum += values[i]!
    if (i >= window) sum -= values[i - window]!
    if (i >= window - 1) out[i] = sum / window
  }
  return out
}

/**
 * `Series.rolling(window).std()` — desvio padrão amostral (ddof=1), que é o
 * default do pandas e difere do desvio populacional do numpy.
 */
export const rollingStd = (values: readonly number[], window: number): number[] => {
  const out = new Array<number>(values.length).fill(Number.NaN)
  if (window < 2) return out

  for (let i = window - 1; i < values.length; i += 1) {
    let sum = 0
    for (let j = i - window + 1; j <= i; j += 1) sum += values[j]!
    const mean = sum / window

    let variance = 0
    for (let j = i - window + 1; j <= i; j += 1) {
      const diff = values[j]! - mean
      variance += diff * diff
    }
    out[i] = Math.sqrt(variance / (window - 1))
  }
  return out
}

/** `Series.diff()` — o primeiro elemento é NaN. */
export const diff = (values: readonly number[]): number[] =>
  values.map((value, i) => (i === 0 ? Number.NaN : value - values[i - 1]!))

export const cumulative = (values: readonly number[]): number[] => {
  const out = new Array<number>(values.length)
  let sum = 0
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i]!
    out[i] = sum
  }
  return out
}
