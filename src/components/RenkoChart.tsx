import { memo, useEffect, useImperativeHandle, useRef, type Ref } from "react";
import {
  CandlestickSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  CrosshairMode,
  LineSeries,
  LineStyle,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { THEME } from "@/chart/theme";
import { overlayIndicators } from "@/chart/indicators/registry";
import { useCrosshairStore } from "@/stores/crosshairStore";
import {
  bricksToCandles,
  brickToCandle,
  indexToTime,
  pointsToLine,
  timeToIndex,
} from "@/chart/renkoSeries";
import { createVolumeProfilePrimitive } from "@/volume-profile/primitive";
import { useRenkoEngine } from "@/hooks/useRenkoEngine";
import { useChartStore } from "@/stores/chartStore";
import { createRafBatcher } from "@/utils/rafBatch";
import { formatDateTime, formatTime } from "@/utils/format";
import type { Brick } from "@/types/renko";

/**
 * Ponte imperativa entre o RenkoEngine e o Lightweight Charts.
 *
 * O componente renderiza um único `<div>` e nunca re-renderiza em resposta a
 * ticks: todo o fluxo de dados entra pelo listener do motor e sai por
 * `series.update()`. Os efeitos abaixo existem só para reagir a mudanças de
 * configuração (indicadores ativos, volume profile), não a preço.
 */
export type RenkoChartHandle = {
  /** Reencaixa a visão nos tijolos mais recentes. */
  readonly resetView: () => void;
};

export const RenkoChart = memo(({ ref }: { ref?: Ref<RenkoChartHandle> }) => {
  const container = useRef<HTMLDivElement>(null);
  const engine = useRenkoEngine();

  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick", Time> | null>(null);
  const markersRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const profileRef = useRef<ReturnType<
    typeof createVolumeProfilePrimitive
  > | null>(null);
  const priceLineRef = useRef<IPriceLine | null>(null);
  const overlaysRef = useRef(new Map<string, ISeriesApi<"Line", Time>>());

  const activeIndicators = useChartStore((state) => state.activeIndicators);
  const volumeProfile = useChartStore((state) => state.volumeProfile);

  useImperativeHandle(
    ref,
    () => ({
      resetView: () => {
        chartRef.current?.timeScale().scrollToRealTime();
        seriesRef.current?.priceScale().applyOptions({ autoScale: true });
      },
    }),
    [],
  );

  // --- Criação do gráfico (uma única vez) ---------------------------------
  useEffect(() => {
    const element = container.current;
    if (!element) return;

    /**
     * O eixo X carrega o índice do tijolo, não o tempo. Estes dois formatadores
     * traduzem o índice de volta para o horário real de fechamento — é o que
     * faz o eixo inferior exibir hora de verdade sob tijolos igualmente
     * espaçados.
     */
    const closeTimeAt = (time: Time): number | null => {
      const bricks = engine.getBricks();
      const brick =
        bricks[timeToIndex(time as UTCTimestamp) - engine.getOffset()];
      return brick?.closeTime ?? null;
    };

    const chart = createChart(element, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: THEME.background },
        textColor: THEME.textMuted,
        fontSize: 11,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: THEME.grid, style: LineStyle.Solid },
        horzLines: { color: THEME.grid, style: LineStyle.Solid },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: THEME.crosshair,
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: THEME.border,
        },
        horzLine: {
          color: THEME.crosshair,
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: THEME.border,
        },
      },
      rightPriceScale: {
        borderColor: THEME.border,
        scaleMargins: { top: 0.08, bottom: 0.08 },
        autoScale: true,
      },
      timeScale: {
        borderColor: THEME.border,
        rightOffset: 6,
        barSpacing: 6,
        minBarSpacing: 0.5,
        fixLeftEdge: false,
        lockVisibleTimeRangeOnResize: true,
        tickMarkFormatter: (time: Time) => {
          const closeTime = closeTimeAt(time);
          return closeTime === null ? "" : formatTime(closeTime);
        },
      },
      localization: {
        timeFormatter: (time: Time) => {
          const closeTime = closeTimeAt(time);
          return closeTime === null ? "" : formatDateTime(closeTime);
        },
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: {
        mouseWheel: true,
        pinch: true,
        axisPressedMouseMove: true,
      },
    });

    /**
     * Tijolos Renko são blocos sólidos: sem sombras, sem bordas. `high`/`low`
     * já coincidem com `open`/`close`, e `wickVisible: false` garante que nada
     * seja desenhado mesmo em arredondamentos de subpixel.
     */
    const series = chart.addSeries(CandlestickSeries, {
      upColor: THEME.up,
      downColor: THEME.down,
      borderVisible: false,
      wickVisible: false,
      priceLineVisible: false,
      lastValueVisible: true,
    });

    const profile = createVolumeProfilePrimitive(
      useChartStore.getState().volumeProfile,
    );
    series.attachPrimitive(profile);

    chartRef.current = chart;
    seriesRef.current = series;
    profileRef.current = profile;
    markersRef.current = createSeriesMarkers(series, []);

    series.setData(bricksToCandles(engine.getBricks()));
    profile.setBricks(engine.getBricks());
    chart.timeScale().scrollToRealTime();

    const setCrosshairIndex = useCrosshairStore.getState().setIndex;
    chart.subscribeCrosshairMove((param) => {
      setCrosshairIndex(
        param.time != null ? timeToIndex(param.time as UTCTimestamp) : null,
      );
    });

    return () => {
      setCrosshairIndex(null);
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      profileRef.current = null;
      markersRef.current = null;
      priceLineRef.current = null;
      overlaysRef.current.clear();
    };
  }, [engine]);

  // --- Fluxo de dados do motor -------------------------------------------
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;

    let pendingPrice: number | null = null;
    let indicatorsDirty = false;

    const redrawIndicators = (): void => {
      const bricks = engine.getBricks();
      const definitions = overlayIndicators(
        useChartStore.getState().activeIndicators,
      );
      const markers: SeriesMarker<Time>[] = [];

      for (const definition of definitions) {
        const output = definition.compute(bricks);

        for (const line of output.series) {
          const target = overlaysRef.current.get(line.id);
          if (target) target.setData(pointsToLine(line.data));
        }

        for (const marker of output.markers ?? []) {
          markers.push({
            time: indexToTime(marker.index),
            position: marker.position === "above" ? "aboveBar" : "belowBar",
            color: marker.color,
            shape: "circle",
            text: marker.text,
          });
        }
      }

      markersRef.current?.setMarkers(markers);
    };

    const batcher = createRafBatcher(() => {
      if (pendingPrice !== null) {
        updatePriceLine(pendingPrice);
        pendingPrice = null;
      }
      if (indicatorsDirty) {
        redrawIndicators();
        indicatorsDirty = false;
      }
    });

    const updatePriceLine = (price: number): void => {
      const target = seriesRef.current;
      if (!target) return;
      if (priceLineRef.current) target.removePriceLine(priceLineRef.current);
      priceLineRef.current = target.createPriceLine({
        price,
        color: THEME.textMuted,
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: "",
      });
    };

    const applyBricks = (bricks: readonly Brick[]): void => {
      for (const brick of bricks) series.update(brickToCandle(brick));
      profileRef.current?.setBricks(engine.getBricks());
      indicatorsDirty = true;
    };

    const unsubscribe = engine.subscribe((event) => {
      switch (event.type) {
        case "bricks":
          applyBricks(event.bricks);
          break;
        case "rebuilt":
          series.setData(bricksToCandles(engine.getBricks()));
          profileRef.current?.setBricks(engine.getBricks());
          indicatorsDirty = true;
          break;
        case "price":
          pendingPrice = event.price;
          break;
      }
      batcher.schedule();
    });

    redrawIndicators();

    return () => {
      unsubscribe();
      batcher.cancel();
    };
  }, [engine]);

  // --- Séries de overlay conforme os indicadores ativos -------------------
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const definitions = overlayIndicators(activeIndicators);
    const bricks = engine.getBricks();
    const wanted = new Set<string>();

    for (const definition of definitions) {
      const output = definition.compute(bricks);

      for (const line of output.series) {
        wanted.add(line.id);
        let target = overlaysRef.current.get(line.id);

        if (!target) {
          target = chart.addSeries(LineSeries, {
            color: line.color,
            lineWidth: line.style === "dashed" ? 1 : 2,
            lineStyle:
              line.style === "dashed" ? LineStyle.Dashed : LineStyle.Solid,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
          });
          overlaysRef.current.set(line.id, target);
        }

        target.setData(pointsToLine(line.data));
      }
    }

    for (const [id, target] of overlaysRef.current) {
      if (wanted.has(id)) continue;
      chart.removeSeries(target);
      overlaysRef.current.delete(id);
    }
  }, [activeIndicators, engine]);

  // --- Configuração do volume profile ------------------------------------
  useEffect(() => {
    profileRef.current?.setOptions(volumeProfile);
  }, [volumeProfile]);

  return <div ref={container} className="h-full w-full" />;
});

RenkoChart.displayName = "RenkoChart";
