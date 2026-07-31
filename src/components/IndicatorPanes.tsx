import { memo, useMemo } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { paneIndicators } from "@/chart/indicators/registry";
import { THEME } from "@/chart/theme";
import { useBricks } from "@/hooks/useBricks";
import { useChartStore } from "@/stores/chartStore";
import { useCrosshairStore } from "@/stores/crosshairStore";
import type { IndicatorDefinition } from "@/chart/indicators/types";

type Row = Record<string, number> & { index: number };

/**
 * Painéis auxiliares (RSI, MACD, volume, delta) em Recharts.
 *
 * O gráfico principal é sempre Lightweight Charts; Recharts só entra aqui, onde
 * a taxa de atualização é a de fechamento de tijolo e a janela é curta.
 */
const Pane = memo(({ definition }: { definition: IndicatorDefinition }) => {
  const bricks = useBricks(300);
  const crosshairIndex = useCrosshairStore((s) => s.index);

  const { rows, series } = useMemo(() => {
    const output = definition.compute(bricks);
    const byIndex = new Map<number, Row>();

    for (const line of output.series) {
      for (const point of line.data) {
        const row = byIndex.get(point.index) ?? ({ index: point.index } as Row);
        row[line.id] = point.value;
        byIndex.set(point.index, row);
      }
    }

    return {
      rows: [...byIndex.values()].sort((a, b) => a.index - b.index),
      series: output.series,
    };
  }, [definition, bricks]);

  return (
    <div className="flex h-28 shrink-0 flex-col border-t border-line bg-panel">
      <div className="flex items-center gap-2 px-2 pt-1">
        <span className="text-[10px] font-medium text-fg">
          {definition.label}
        </span>
        {series.map((line) => (
          <span
            key={line.id}
            className="text-[10px]"
            style={{ color: line.color }}
          >
            {line.label}
          </span>
        ))}
      </div>

      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={rows}
          margin={{ top: 4, right: 56, bottom: 4, left: 4 }}
        >
          <CartesianGrid stroke={THEME.grid} vertical={false} />
          <XAxis dataKey="index" hide height={0} />
          <YAxis
            orientation="right"
            width={52}
            domain={definition.range ?? ["auto", "auto"]}
            tick={{ fill: THEME.textMuted, fontSize: 9 }}
            axisLine={{ stroke: THEME.border }}
            tickLine={false}
          />
          {definition.guides?.map((value) => (
            <ReferenceLine
              key={value}
              y={value}
              stroke={THEME.border}
              strokeDasharray="3 3"
            />
          ))}
          {crosshairIndex !== null && (
            <ReferenceLine
              x={crosshairIndex}
              stroke={THEME.crosshair}
              strokeDasharray="3 3"
              ifOverflow="hidden"
            />
          )}
          {series.map((line) =>
            line.style === "histogram" ? (
              <Bar
                key={line.id}
                dataKey={line.id}
                fill={line.color}
                isAnimationActive={false}
              />
            ) : (
              <Line
                key={line.id}
                type="monotone"
                dataKey={line.id}
                stroke={line.color}
                strokeWidth={line.style === "dashed" ? 1 : 1.5}
                strokeDasharray={line.style === "dashed" ? "4 3" : undefined}
                dot={false}
                isAnimationActive={false}
              />
            ),
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
});
Pane.displayName = "IndicatorPane";

export const IndicatorPanes = memo(() => {
  const active = useChartStore((state) => state.activeIndicators);
  const definitions = useMemo(() => paneIndicators(active), [active]);

  if (definitions.length === 0) return null;

  return (
    <>
      {definitions.map((definition) => (
        <Pane key={definition.id} definition={definition} />
      ))}
    </>
  );
});

IndicatorPanes.displayName = "IndicatorPanes";
