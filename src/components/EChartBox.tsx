"use client";

import React, { useEffect, useRef } from "react";
import * as echarts from "echarts";
import { useTheme } from "./ThemeProvider";

export default function EChartBox({
  option,
  height = 280,
  className = "",
}: {
  option: echarts.EChartsCoreOption;
  height?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inst = useRef<echarts.ECharts | null>(null);
  const { theme } = useTheme();

  useEffect(() => {
    if (!ref.current) return;
    if (inst.current) {
      inst.current.dispose();
    }
    const chart = echarts.init(ref.current, theme === "dark" ? "dark" : undefined, {
      renderer: "svg",
    });
    inst.current = chart;
    chart.setOption({
      backgroundColor: "transparent",
      ...option,
    });

    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      chart.dispose();
      inst.current = null;
    };
  }, [option, theme]);

  return (
    <div
      ref={ref}
      className={className}
      style={{ width: "100%", height: `${height}px` }}
    />
  );
}
