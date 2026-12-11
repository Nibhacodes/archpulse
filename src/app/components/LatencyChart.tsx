"use client";

import React from "react";

export function LatencyAreaChart({
  history,
  status,
}: {
  history: number[];
  status: "idle" | "healthy" | "warning" | "crashed";
}) {
  const stroke =
    status === "crashed"
      ? "#ef4444"
      : status === "warning"
      ? "#f59e0b"
      : status === "healthy"
      ? "#10b981"
      : "#52525b";

  const data = history.length >= 2 ? history : [30, 30];
  const maxVal = Math.max(120, ...data);
  const w = 196;
  const h = 44;

  const coords = data.map((val, idx) => {
    const x = Math.round((idx / (data.length - 1)) * w);
    const y = Math.round(h - 4 - (val / maxVal) * (h - 10));
    return `${x},${y}`;
  });

  const linePoints = coords.join(" ");
  const areaPoints = `0,${h} ${linePoints} ${w},${h}`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 h-11 w-full overflow-visible">
      <defs>
        <linearGradient id="latencyAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.4" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <polygon fill="url(#latencyAreaGrad)" points={areaPoints} />
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={linePoints}
      />
    </svg>
  );
}