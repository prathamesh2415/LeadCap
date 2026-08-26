"use client";

import { useEffect, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
} from "lightweight-charts";
import { fetchIndexOhlcv, fetchOhlcv, type ChartLevel, type OhlcvBar } from "@/lib/ohlcv";

type Props = {
  symbol: string;
  height?: number;
  days?: number;
  /** equity stock or market index (NIFTY50) */
  kind?: "equity" | "index";
  /** Horizontal reference lines (entry / stop / targets / 52w high) */
  levels?: ChartLevel[];
  className?: string;
};

function toUnix(date: string): string {
  // Business-day string works with lightweight-charts
  return date.slice(0, 10);
}

export function PriceChart({
  symbol,
  height = 340,
  days = 252,
  kind = "equity",
  levels = [],
  className,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const levelsKey = JSON.stringify(levels);

  useEffect(() => {
    let cancelled = false;
    let chart: IChartApi | null = null;
    const parsedLevels = JSON.parse(levelsKey) as ChartLevel[];

    async function mount() {
      if (!wrapRef.current) return;
      setStatus("loading");
      setError(null);

      let bars: OhlcvBar[] = [];
      try {
        const data =
          kind === "index" ? await fetchIndexOhlcv(symbol, days) : await fetchOhlcv(symbol, days);
        bars = data.bars;
        if (!bars.length) throw new Error("No bars returned");
      } catch (err) {
        if (!cancelled) {
          setStatus("error");
          setError(err instanceof Error ? err.message : "Chart load failed");
        }
        return;
      }
      if (cancelled || !wrapRef.current) return;

      wrapRef.current.replaceChildren();
      const el = document.createElement("div");
      el.style.width = "100%";
      el.style.height = `${height}px`;
      wrapRef.current.appendChild(el);

      chart = createChart(el, {
        height,
        layout: {
          background: { type: ColorType.Solid, color: "#ffffff" },
          textColor: "#6b7a8d",
          fontFamily: "var(--font-sans), ui-sans-serif, system-ui",
        },
        grid: {
          vertLines: { color: "#eef1f5" },
          horzLines: { color: "#eef1f5" },
        },
        crosshair: { mode: CrosshairMode.Normal },
        rightPriceScale: { borderColor: "#dde3eb" },
        timeScale: { borderColor: "#dde3eb", timeVisible: false },
      });
      chartRef.current = chart;

      const candles = chart.addSeries(CandlestickSeries, {
        upColor: "#0d7a4f",
        downColor: "#c0392b",
        borderUpColor: "#0d7a4f",
        borderDownColor: "#c0392b",
        wickUpColor: "#0d7a4f",
        wickDownColor: "#c0392b",
      });

      candles.setData(
        bars.map((b) => ({
          time: toUnix(b.date),
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
        })),
      );

      const addSma = (key: "sma50" | "sma150" | "sma200", color: string, title: string) => {
        const series = chart!.addSeries(LineSeries, {
          color,
          lineWidth: key === "sma150" ? 1 : 2,
          title,
          lastValueVisible: false,
          priceLineVisible: false,
        });
        series.setData(
          bars
            .filter((b) => b[key] != null)
            .map((b) => ({ time: toUnix(b.date), value: b[key] as number })),
        );
      };
      addSma("sma50", "#0f6e56", "50");
      addSma("sma150", "#b7791f", "150");
      addSma("sma200", "#6b7a8d", "200");

      const volume = chart.addSeries(HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "vol",
      });
      chart.priceScale("vol").applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
      });
      chart.priceScale("right").applyOptions({
        scaleMargins: { top: 0.05, bottom: 0.22 },
      });
      volume.setData(
        bars.map((b) => ({
          time: toUnix(b.date),
          value: b.volume,
          color: b.close >= b.open ? "rgba(13,122,79,0.28)" : "rgba(192,57,43,0.28)",
        })),
      );

      const last = bars[bars.length - 1];
      if (last?.high52w) {
        candles.createPriceLine({
          price: last.high52w,
          color: "#6b7a8d",
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
          title: "52w high",
        });
      }

      for (const lvl of parsedLevels) {
        candles.createPriceLine({
          price: lvl.price,
          color: lvl.color,
          lineWidth: 2,
          lineStyle: lvl.lineStyle ?? LineStyle.Dashed,
          axisLabelVisible: true,
          title: lvl.label,
        });
      }

      chart.timeScale().fitContent();

      const ro = new ResizeObserver(() => {
        if (wrapRef.current && chart) {
          chart.applyOptions({ width: wrapRef.current.clientWidth });
        }
      });
      ro.observe(wrapRef.current);
      chart.applyOptions({ width: wrapRef.current.clientWidth });

      if (!cancelled) setStatus("ready");

      return () => {
        ro.disconnect();
      };
    }

    let cleanupRo: (() => void) | undefined;
    mount().then((fn) => {
      cleanupRo = fn;
    });

    return () => {
      cancelled = true;
      cleanupRo?.();
      chart?.remove();
      chartRef.current = null;
    };
  }, [symbol, height, days, kind, levelsKey]);

  return (
    <div className={className}>
      <div className="mb-2 flex flex-wrap items-center gap-3 text-xs text-slate-soft">
        <span className="font-medium text-slate-body">{symbol}</span>
        <span className="inline-flex items-center gap-1">
          <i className="inline-block h-0.5 w-3 bg-brand" /> 50-day
        </span>
        <span className="inline-flex items-center gap-1">
          <i className="inline-block h-0.5 w-3 bg-warn" /> 150-day
        </span>
        <span className="inline-flex items-center gap-1">
          <i className="inline-block h-0.5 w-3 bg-slate-soft" /> 200-day
        </span>
      </div>
      <div className="relative overflow-hidden rounded-xl border border-slate-line bg-white">
        {(status === "loading" || status === "error") && (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center bg-white/95 px-4 text-center text-sm text-slate-soft"
            style={{ minHeight: height }}
          >
            {status === "loading" ? "Loading chart…" : (error ?? "Chart unavailable")}
          </div>
        )}
        <div ref={wrapRef} style={{ minHeight: height }} />
      </div>
    </div>
  );
}
