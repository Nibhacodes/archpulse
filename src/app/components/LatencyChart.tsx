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
  const w = 220;
  const h = 56;

  const pointsArray = data.map((val, idx) => {
    const x = Math.round((idx / (data.length - 1)) * (w - 8));
    const y = Math.round(h - 6 - (val / maxVal) * (h - 14));
    return { x, y };
  });

  const linePoints = pointsArray.map((p) => `${p.x},${p.y}`).join(" ");
  const last = pointsArray[pointsArray.length - 1];
  const areaPoints = `0,${h} ${linePoints} ${last.x},${h}`;

  return (
    <div className="mt-2">
      <div className="flex items-center justify-between font-mono text-[9px] text-zinc-600">
        <span>{maxVal}ms</span>
        <span>-30s → Live</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-1 h-14 w-full overflow-visible">
        <defs>
          <linearGradient id="latencyAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.35" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        <line x1="0" y1="14" x2={w} y2="14" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
        <line x1="0" y1="34" x2={w} y2="34" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
        <line x1="0" y1={h} x2={w} y2={h} stroke="rgba(255,255,255,0.08)" />

        <polygon fill="url(#latencyAreaGrad)" points={areaPoints} />
        <polyline
          fill="none"
          stroke={stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={linePoints}
        />

        <circle cx={last.x} cy={last.y} r="5" fill={stroke} opacity="0.25" />
        <circle cx={last.x} cy={last.y} r="2.6" fill={stroke} />
      </svg>
    </div>
  );
}