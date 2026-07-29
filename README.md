# Renko Terminal — BTCUSDT

Terminal de análise técnica especializado em gráficos **Renko**, consumindo trades, book e ticker da Binance em tempo real via WebSocket.

![Renko Terminal](docs/screenshot.png)

## Como rodar

```bash
npm install
npm run dev
```

Abre em `http://localhost:5174`. Não precisa de chave de API — os endpoints públicos da Binance são usados direto do browser.

| Script | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | typecheck + build de produção |
| `npm test` | testes do motor Renko (Vitest) |

## Stack

React 19 · TypeScript · Vite · Zustand · TanStack Query · Lightweight Charts · TailwindCSS v4 · shadcn/ui · TanStack Virtual · Recharts (só nos painéis auxiliares)

Nenhum `any`, nenhuma classe, nenhuma biblioteca de Renko pronta.

## Arquitetura

```
src/
  renko/            motor puro — sem React, sem DOM, pronto para Web Worker
  api/              REST da Binance (klines, exchangeInfo)
  websocket/        socket único multiplexado + parsers de stream
  chart/            Lightweight Charts, tema e registry de indicadores
  volume-profile/   agregação por faixa de preço + primitive de desenho
  book/             profundidade, spread, mid, desequilíbrio
  stores/           Zustand (mercado, gráfico, book, trades)
  hooks/            ponte React ↔ motor e streams
  components/  pages/  utils/  types/
```

O cálculo do Renko **nunca** acontece dentro de um componente React.

### O motor

```ts
const engine = createRenkoEngine({ brickSize: 10, reversalBricks: 1 })

engine.seed(klines)          // reconstrói do zero
engine.pushTick(trade)       // incremental, O(1) amortizado
engine.configure({ ... })    // troca de parâmetro reconstrói o histórico retido
engine.subscribe(listener)   // 'bricks' | 'rebuilt' | 'price'
engine.replay({ speed: 4 })  // market replay sobre os ticks retidos
```

O motor retém os candles históricos e um ring buffer de ticks, então trocar o tamanho do tijolo reconstrói tudo sem novo request.

### Construção dos tijolos

```
base = floor(primeiroPreço / brickSize) × brickSize

enquanto |preço − base| ≥ brickSize:
    fecha um tijolo de altura exatamente brickSize
    base = close do tijolo
```

A **ancoragem em grade** torna a construção determinística: o mesmo histórico com o mesmo `brickSize` sempre produz exatamente os mesmos tijolos, independente de onde a série começou. Há um teste que verifica que reconstruir de 10 → 16 dá o mesmo resultado que construir direto em 16.

`reversalBricks: 2` faz a inversão exigir 2 × `brickSize` de deslocamento, com o tijolo de reversão nascendo na abertura do anterior — Renko tradicional de livro. O padrão é `1` (close-only clássico).

O volume acumulado desde o último fechamento é rateado igualmente entre os tijolos gerados no mesmo tick, então um gap de N tijolos não concentra todo o volume no primeiro.

### Eixo X indexado

Renko não tem tempo: vários tijolos podem fechar no mesmo milissegundo e horas podem passar sem nenhum fechar. Usar o timestamp real como coordenada X quebraria a exigência de valores estritamente crescentes do Lightweight Charts e produziria tijolos de largura irregular.

A coordenada X é o **índice** do tijolo; `tickMarkFormatter` e `timeFormatter` traduzem de volta para o `closeTime` real na hora de rotular. Resultado: tijolos igualmente espaçados com horário verdadeiro no eixo.

### Volume Profile

Implementado como `ISeriesPrimitive`, compartilhando o canvas do gráfico — as barras ficam sobrepostas aos tijolos, ancoradas na borda direita e crescendo para a esquerda, sem roubar largura. O perfil é recalculado sobre a faixa visível, então dar zoom redistribui a apuração.

Um tijolo cobre um intervalo contínuo de preço, não um preço único, então seu volume é rateado entre todas as faixas que ele atravessa.

### Performance

- O gráfico é **imperativo**: React monta o container uma vez e todo o fluxo entra pelo listener do motor e sai por `series.update()`. Nenhum re-render por tick.
- Book e ticker são coalescidos por `requestAnimationFrame` — só o último estado de cada frame chega ao React.
- Os tijolos nunca entram no Zustand.
- Lista de ordens recentes virtualizada com TanStack Virtual.
- Recharts carrega sob demanda (`lazy`), fora do caminho crítico.

Há um teste que processa 100.000 ticks verificando continuidade dos índices e altura exata dos tijolos.

## Indicadores

Adicionar um indicador é acrescentar uma entrada em `src/chart/indicators/registry.ts`. Nenhum componente e nenhuma parte do motor muda.

```ts
type IndicatorDefinition = {
  id: string
  label: string
  pane: 'overlay' | 'separate'
  compute: (bricks: readonly Brick[]) => IndicatorOutput
}
```

Disponíveis: EMA 50/200, Bollinger 20·2σ, VWAP (diário e cumulativo), clímax de volume, RSI 14, MACD 12/26/9, volume e delta.

O VWAP diário reseta às 00:00 UTC; a variante cumulativa preserva o `cumsum` sem reset.

## Preparado, ainda não implementado

Múltiplos ativos (a arquitetura de streams já é por símbolo), múltiplos gráficos, market replay pela UI, paper trading, envio de ordens, drawing tools, alertas e salvar layout. Os itens Replay / Análise / Mais no rail lateral estão desabilitados de propósito.
