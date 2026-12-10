// The two charts above the market board: a heatmap of the products (box size = kilograms matched,
// colour = price move) and the supply offered against the demand waiting, per product.
import { useEffect, useMemo, useRef, useState } from "react";
import type { ECharts } from "echarts/core";
import type { CropStat } from "../model/prices";
import { kg } from "../ui/format";

type Palette = { bg: string; up: string; down: string; flat: string; ink: string; muted: string; line: string };

// Read from CSS so the charts follow the board's colours (see MarketBoard.css).
function readPalette(element: HTMLElement): Palette {
  const style = getComputedStyle(element);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return { bg: read("--mb-bg"), up: read("--mb-up"), down: read("--mb-down"), flat: read("--mb-flat"), ink: read("--mb-ink"), muted: read("--mb-muted"), line: read("--mb-line") };
}

const esc = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
const signed = (value: number, digits = 2) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}%`;
const tonnes = (value: number) => (value >= 1000 ? `${+(value / 1000).toFixed(1)}t` : `${value}`);

type Rgb = [number, number, number];
const mix = (from: Rgb, to: Rgb, t: number) => `rgb(${from.map((channel, index) => Math.round(channel + (to[index] - channel) * t)).join(",")})`;

/** Box colour for a price move: grey when still, deeper green or red the bigger the move (full at ±2%, since sessions move produce prices by a percent or so). */
function heat(pct: number) {
  if (Math.abs(pct) < 0.05) return "#34453a";
  const t = Math.min(Math.abs(pct) / 2, 1);
  return pct > 0 ? mix([31, 92, 58], [34, 197, 94], t) : mix([92, 35, 35], [240, 82, 82], t);
}

/** An ECharts chart that loads on demand and redraws when `build` changes (keep it memoised). */
function EChart({ build, onPick, label }: { build: (colors: Palette) => Record<string, unknown>; onPick?: (index: number) => void; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<ECharts | null>(null);
  const pick = useRef(onPick);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    pick.current = onPick;
  });

  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | undefined;
    import("./marketChart")
      .then(({ init }) => {
        if (cancelled || !host.current) return;
        const instance = init(host.current);
        instance.on("click", (params: unknown) => {
          const { dataIndex } = params as { dataIndex?: number };
          if (typeof dataIndex === "number") pick.current?.(dataIndex);
        });
        chart.current = instance;
        observer = new ResizeObserver(() => instance.resize());
        observer.observe(host.current);
        setReady(true);
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      observer?.disconnect();
      chart.current?.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    if (ready && chart.current && host.current) chart.current.setOption(build(readPalette(host.current)), true);
  }, [build, ready]);

  return (
    <div className="mb-chart" role="img" aria-label={label}>
      {failed ? <p className="mb-chart-empty">The chart could not load.</p> : <div ref={host} className="mb-chart-canvas" />}
    </div>
  );
}

export function MarketOverview({ stats, onPick }: { stats: CropStat[]; onPick: (crop: string) => void }) {
  const heatmap = useMemo(
    () => (colors: Palette) => ({
      tooltip: {
        backgroundColor: "rgba(10, 18, 13, 0.95)",
        borderColor: colors.line,
        textStyle: { color: colors.ink },
        formatter: (params: { dataIndex: number }) => {
          const stat = stats[params.dataIndex];
          return [
            `<strong>${esc(stat.crop)}</strong>`,
            stat.last ? `Last ${stat.last.toLocaleString("en-GB")} ₫/kg (${signed(stat.changePct)})` : "No session price yet",
            `Matched ${kg(stat.volume)}`,
            `Offered ${kg(stat.supply)} · Waiting ${kg(stat.demand)}`,
          ].join("<br/>");
        },
      },
      series: [
        {
          type: "treemap",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          squareRatio: 1,
          itemStyle: { borderColor: colors.bg, borderWidth: 2, gapWidth: 2 },
          label: {
            show: true,
            position: "inside",
            formatter: (params: { data: { name: string; pct: number; last?: number } }) =>
              `{name|${params.data.name}}\n{pct|${signed(params.data.pct)}}${params.data.last ? `\n{last|${params.data.last.toLocaleString("en-GB")}}` : ""}`,
            rich: {
              name: { color: "#fff", fontSize: 15, fontWeight: 700, lineHeight: 22 },
              pct: { color: "#fff", fontSize: 13, fontWeight: 600, lineHeight: 18 },
              last: { color: "rgba(255,255,255,0.75)", fontSize: 11, lineHeight: 16 },
            },
          },
          // Sized by kilograms matched; a product with no session yet still gets a small box.
          data: stats.map((stat) => ({
            name: stat.crop,
            value: stat.volume || Math.max(stat.supply * 0.15, 1),
            pct: stat.changePct,
            last: stat.last,
            itemStyle: { color: heat(stat.changePct) },
          })),
        },
      ],
    }),
    [stats],
  );

  const balance = useMemo(
    () => (colors: Palette) => ({
      legend: { top: 0, right: 0, itemWidth: 12, itemHeight: 8, textStyle: { color: colors.muted } },
      grid: { left: 48, right: 8, top: 34, bottom: 28 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "rgba(10, 18, 13, 0.95)",
        borderColor: colors.line,
        textStyle: { color: colors.ink },
        formatter: (items: { dataIndex: number }[]) => {
          const stat = stats[items[0].dataIndex];
          return [
            `<strong>${esc(stat.crop)}</strong>`,
            `Offered ${kg(stat.supply)} (${stat.offers} offer${stat.offers === 1 ? "" : "s"})`,
            `Waiting to buy ${kg(stat.demand)}`,
            stat.ratio === undefined ? "No buyer waiting" : `Supply ÷ demand ${stat.ratio.toFixed(2)}${stat.ratio < 1 ? " · scarce" : stat.ratio > 1.5 ? " · plentiful" : ""}`,
          ].join("<br/>");
        },
      },
      xAxis: { type: "category", data: stats.map((stat) => stat.crop), axisLabel: { color: colors.muted, interval: 0 }, axisLine: { lineStyle: { color: colors.line } } },
      yAxis: { type: "value", axisLabel: { color: colors.muted, formatter: tonnes }, splitLine: { lineStyle: { color: colors.line } } },
      series: [
        { name: "Offered (kg)", type: "bar", data: stats.map((stat) => stat.supply), itemStyle: { color: "#2dd4bf", borderRadius: [3, 3, 0, 0] }, barMaxWidth: 26 },
        { name: "Waiting to buy (kg)", type: "bar", data: stats.map((stat) => stat.demand), itemStyle: { color: "#a78bfa", borderRadius: [3, 3, 0, 0] }, barMaxWidth: 26 },
      ],
    }),
    [stats],
  );

  const pick = (index: number) => stats[index] && onPick(stats[index].crop);

  return (
    <div className="mb-overview">
      <section className="mb-panel" aria-label="Products by volume and price move">
        <header>
          <h3>What is moving</h3>
          <span className="mb-legend" aria-hidden="true">
            <i style={{ background: heat(-2) }} /> −2%
            <i style={{ background: heat(0) }} /> 0
            <i style={{ background: heat(2) }} /> +2%
          </span>
        </header>
        <small className="mb-panel-sub">Box size = kg matched. Colour = price move since the previous session. Click a box to filter.</small>
        <EChart build={heatmap} onPick={pick} label="Heatmap of products: size is kilograms matched, colour is the price move" />
      </section>
      <section className="mb-panel" aria-label="Supply and demand by product">
        <header>
          <h3>Supply and demand</h3>
        </header>
        <small className="mb-panel-sub">Kilograms offered by sellers against kilograms buyers are waiting to buy. Below 1× the product is scarce.</small>
        <EChart build={balance} onPick={pick} label="Kilograms offered against kilograms waiting to be bought, per product" />
      </section>
    </div>
  );
}
