"use client";

import React from "react";
import {
  Handle,
  Position,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";
import { PowerOff } from "lucide-react";
import type {
  ComponentKind,
  HealthStatus,
  SystemNode,
} from "../types/arch";

const SERVICE_TAGS: Record<ComponentKind, string> = {
  users: "INGRESS",
  firewall: "CLOUD WAF",
  queue: "KAFKA / SQS",
  balancer: "L7 ALB",
  server: "COMPUTE",
  cache: "REDIS",
  database: "POSTGRES",
};

function ServiceBadgeIcon({ kind }: { kind: ComponentKind }) {
  switch (kind) {
    case "users":
      return (
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none">
          <circle cx="12" cy="12" r="9" fill="#0284c7" fillOpacity="0.25" stroke="#38bdf8" strokeWidth="1.7" />
          <ellipse cx="12" cy="12" rx="4" ry="9" stroke="#38bdf8" strokeWidth="1.4" />
          <path d="M3.5 12H20.5" stroke="#38bdf8" strokeWidth="1.4" />
        </svg>
      );
    case "firewall":
      return (
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none">
          <path
            d="M12 2.5L19.5 5.5V11.5C19.5 16.5 16.2 20.4 12 21.8C7.8 20.4 4.5 16.5 4.5 11.5V5.5L12 2.5Z"
            fill="#06b6d4"
            fillOpacity="0.25"
            stroke="#22d3ee"
            strokeWidth="1.7"
          />
          <path d="M9 12L11 14L15.5 9.5" stroke="#ecfeff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "queue":
      return (
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none">
          <rect x="3.5" y="5" width="4" height="14" rx="1.2" fill="#a855f7" fillOpacity="0.35" stroke="#c084fc" strokeWidth="1.5" />
          <rect x="10" y="5" width="4" height="14" rx="1.2" fill="#a855f7" fillOpacity="0.35" stroke="#c084fc" strokeWidth="1.5" />
          <rect x="16.5" y="5" width="4" height="14" rx="1.2" fill="#a855f7" fillOpacity="0.35" stroke="#c084fc" strokeWidth="1.5" />
        </svg>
      );
    case "balancer":
      return (
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none">
          <rect x="3" y="9" width="5" height="6" rx="1.5" fill="#f59e0b" fillOpacity="0.3" stroke="#fbbf24" strokeWidth="1.6" />
          <rect x="16" y="4" width="5" height="5" rx="1.5" fill="#f59e0b" fillOpacity="0.3" stroke="#fbbf24" strokeWidth="1.6" />
          <rect x="16" y="15" width="5" height="5" rx="1.5" fill="#f59e0b" fillOpacity="0.3" stroke="#fbbf24" strokeWidth="1.6" />
          <path d="M8 12H12M12 12L16 6.5M12 12L16 17.5" stroke="#fde68a" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "server":
      return (
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none">
          <rect x="3.5" y="4" width="17" height="6.5" rx="1.8" fill="#10b981" fillOpacity="0.25" stroke="#34d399" strokeWidth="1.6" />
          <rect x="3.5" y="13.5" width="17" height="6.5" rx="1.8" fill="#10b981" fillOpacity="0.25" stroke="#34d399" strokeWidth="1.6" />
          <circle cx="7" cy="7.2" r="1" fill="#6ee7b7" />
          <circle cx="7" cy="16.7" r="1" fill="#6ee7b7" />
          <path d="M12 7.2H17M12 16.7H17" stroke="#6ee7b7" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "cache":
      return (
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none">
          <path
            d="M12 3L20.5 7.5L12 12L3.5 7.5L12 3Z"
            fill="#f97316"
            fillOpacity="0.35"
            stroke="#fb923c"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M3.5 12L12 16.5L20.5 12" stroke="#fb923c" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M3.5 16.5L12 21L20.5 16.5" stroke="#fdba74" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "database":
      return (
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none">
          <ellipse cx="12" cy="6" rx="7.5" ry="3" fill="#6366f1" fillOpacity="0.35" stroke="#818cf8" strokeWidth="1.6" />
          <path d="M4.5 6V18C4.5 19.65 7.86 21 12 21C16.14 21 19.5 19.65 19.5 18V6" fill="#6366f1" fillOpacity="0.15" stroke="#818cf8" strokeWidth="1.6" />
          <path d="M4.5 12C4.5 13.65 7.86 15 12 15C16.14 15 19.5 13.65 19.5 12" stroke="#a5b4fc" strokeWidth="1.5" />
        </svg>
      );
  }
}

export function SystemNodeCard({ data, selected }: NodeProps<SystemNode>) {
  const cardTheme: Record<HealthStatus, string> = {
    idle: "border-zinc-800 border-l-zinc-600 bg-[#111520] hover:border-zinc-600",
    healthy:
      "border-zinc-800 border-l-emerald-400 bg-[#10181B] shadow-[0_8px_24px_rgba(0,0,0,0.45)]",
    warning:
      "border-amber-500/40 border-l-amber-400 bg-[#17150F] shadow-[0_8px_24px_rgba(0,0,0,0.45)]",
    blocking:
      "border-cyan-500/40 border-l-cyan-400 bg-[#0D171E] shadow-[0_8px_24px_rgba(0,0,0,0.45)]",
    buffering:
      "border-purple-500/45 border-l-purple-400 bg-[#150F1E] shadow-[0_8px_24px_rgba(0,0,0,0.45)]",
    crashed:
      "border-red-500/60 border-l-red-500 bg-[#1C0E11] shadow-[0_0_24px_rgba(239,68,68,0.28)]",
    killed:
      "border-dashed border-zinc-800 border-l-zinc-700 bg-zinc-950 opacity-55 grayscale",
  };

  const dotColor: Record<HealthStatus, string> = {
    idle: "bg-zinc-500",
    healthy: "bg-emerald-400",
    warning: "bg-amber-400",
    blocking: "bg-cyan-400",
    buffering: "bg-purple-400 animate-pulse",
    crashed: "bg-red-500 animate-ping",
    killed: "bg-red-600",
  };

  const badgeStyle: Record<HealthStatus, string> = {
    idle: "bg-zinc-800 text-zinc-400 border-zinc-700",
    healthy: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
    warning: "bg-amber-500/10 text-amber-300 border-amber-500/30",
    blocking: "bg-cyan-500/10 text-cyan-300 border-cyan-500/30",
    buffering: "bg-purple-500/15 text-purple-300 border-purple-500/35",
    crashed: "bg-red-600 text-white border-red-500",
    killed: "bg-zinc-900 text-red-400 border-red-500/30",
  };

  const iconBg: Record<ComponentKind, string> = {
    users: "bg-sky-500/10 border-sky-400/25",
    firewall: "bg-cyan-500/10 border-cyan-400/25",
    queue: "bg-purple-500/10 border-purple-400/25",
    balancer: "bg-amber-500/10 border-amber-400/25",
    server: "bg-emerald-500/10 border-emerald-400/25",
    cache: "bg-orange-500/10 border-orange-400/25",
    database: "bg-indigo-500/10 border-indigo-400/25",
  };

  const subtitle = data.killed
    ? "INSTANCE OFFLINE"
    : data.kind === "users"
    ? `${data.load > 0 ? data.load : data.limit} req/s ingress`
    : data.kind === "firewall"
    ? `Limit: ${data.limit} req/s`
    : data.kind === "queue"
    ? `Drain: ${data.limit} req/s`
    : data.kind === "balancer"
    ? "L7 Traffic Splitter"
    : data.kind === "cache"
    ? `${data.limit}% cache hit`
    : `Cap: ${data.limit} req/s`;

  const hasBar =
    !data.killed &&
    data.status !== "idle" &&
    (data.kind === "server" || data.kind === "database");

  const pct = hasBar
    ? Math.round((data.load / Math.max(1, data.limit)) * 100)
    : 0;

  const queueMax = Math.max(1, data.limit * 8);
  const queuePct = Math.min(100, Math.round(((data.queued ?? 0) / queueMax) * 100));

  const barColor =
    data.status === "crashed"
      ? "bg-red-500"
      : data.status === "warning"
      ? "bg-amber-400"
      : "bg-emerald-400";

  return (
    <div
      className={`min-w-[222px] rounded-lg border border-l-[3px] p-3 text-zinc-100 transition-all ${
        cardTheme[data.status]
      } ${selected ? "ring-2 ring-white/75 ring-offset-2 ring-offset-[#07090F]" : ""}`}
    >
      {data.kind !== "users" && (
        <Handle
          type="target"
          position={Position.Left}
          className="!h-2.5 !w-2.5 !border-2 !border-[#07090F] !bg-zinc-300"
        />
      )}

      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-[9px] font-bold tracking-widest text-zinc-500">
          {SERVICE_TAGS[data.kind]}
        </span>
        {data.status !== "idle" && (
          <span
            className={`whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${
              badgeStyle[data.status]
            }`}
          >
            {data.status === "crashed"
              ? "CRITICAL"
              : data.status === "killed"
              ? "OFFLINE"
              : data.status === "blocking"
              ? "MITIGATING"
              : data.status === "buffering"
              ? "BUFFERING"
              : data.status}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${
            iconBg[data.kind]
          }`}
        >
          {data.killed ? (
            <PowerOff className="h-4 w-4 text-red-500" />
          ) : (
            <ServiceBadgeIcon kind={data.kind} />
          )}
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${dotColor[data.status]}`} />
            <p
              className={`whitespace-nowrap text-[13px] font-semibold leading-none ${
                data.killed ? "line-through text-zinc-500" : "text-zinc-100"
              }`}
            >
              {data.name}
            </p>
          </div>
          <p className="mt-1 whitespace-nowrap font-mono text-[11px] text-zinc-400">
            {subtitle}
          </p>
        </div>
      </div>

      {data.status !== "idle" && data.kind !== "users" && !data.killed && (
        <div className="mt-2.5 border-t border-white/10 pt-2">
          {data.kind === "firewall" ? (
            <div className="space-y-1 font-mono text-[11px] tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">ALLOWED</span>
                <span className="font-semibold text-emerald-400">
                  {Math.min(data.load, data.limit)} req/s
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">DROPPED</span>
                <span
                  className={`font-semibold ${
                    (data.blocked ?? 0) > 0 ? "text-cyan-300" : "text-zinc-500"
                  }`}
                >
                  {data.blocked ?? 0} req/s
                </span>
              </div>
            </div>
          ) : data.kind === "queue" ? (
            <div className="space-y-1 font-mono text-[11px] tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">QUEUED</span>
                <span
                  className={`font-semibold ${
                    data.status === "crashed"
                      ? "text-red-400"
                      : (data.queued ?? 0) > 0
                      ? "text-purple-300"
                      : "text-emerald-400"
                  }`}
                >
                  {data.queued ?? 0} msgs
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    data.status === "crashed" ? "bg-red-500" : "bg-purple-400"
                  }`}
                  style={{ width: `${queuePct}%` }}
                />
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                <span className="text-zinc-400">
                  {hasBar ? `UTIL ${pct}%` : "THROUGHPUT"}
                </span>
                <span
                  className={`whitespace-nowrap font-semibold ${
                    data.status === "crashed" ? "text-red-400" : "text-zinc-200"
                  }`}
                >
                  {data.load} req/s
                </span>
              </div>

              {hasBar && (
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
              )}
            </>
          )}
        </div>
      )}

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-2 !border-[#07090F] !bg-zinc-300"
      />
    </div>
  );
}

export const nodeTypes = {
  system: SystemNodeCard,
} satisfies NodeTypes;