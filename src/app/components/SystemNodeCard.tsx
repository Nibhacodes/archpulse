"use client";

import React from "react";
import {
  Handle,
  Position,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";
import {
  Users,
  Shield,
  Scale,
  Server,
  Zap,
  Database,
  Skull,
} from "lucide-react";
import type {
  ComponentKind,
  HealthStatus,
  SystemNode,
} from "../types/arch";

export function SystemNodeCard({ data, selected }: NodeProps<SystemNode>) {
  const cardTheme: Record<HealthStatus, string> = {
    idle: "border-white/15 bg-[#10131C]/90 hover:border-white/30",
    healthy:
      "border-emerald-500/75 bg-[#0B1714]/90 shadow-[0_0_30px_rgba(16,185,129,0.18),inset_0_1px_0_rgba(255,255,255,0.1)]",
    warning:
      "border-amber-500/85 bg-[#191409]/90 shadow-[0_0_30px_rgba(245,158,11,0.22),inset_0_1px_0_rgba(255,255,255,0.1)]",
    blocking:
      "border-cyan-400/90 bg-[#081820]/95 shadow-[0_0_30px_rgba(6,182,212,0.28),inset_0_1px_0_rgba(255,255,255,0.1)]",
    crashed:
      "border-red-500 bg-[#220808]/95 shadow-[0_0_36px_rgba(239,68,68,0.45),inset_0_1px_0_rgba(255,255,255,0.1)] animate-pulse",
    killed:
      "border-dashed border-zinc-700 bg-zinc-950/90 opacity-55 grayscale",
  };

  const dotColor: Record<HealthStatus, string> = {
    idle: "bg-zinc-500",
    healthy: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
    warning: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
    blocking: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
    crashed: "bg-red-500 shadow-[0_0_10px_#ef4444]",
    killed: "bg-red-600",
  };

  const badgeStyle: Record<HealthStatus, string> = {
    idle: "bg-white/5 text-zinc-400 border-white/10",
    healthy: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    warning: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    blocking: "bg-cyan-500/20 text-cyan-300 border-cyan-400/40",
    crashed: "bg-red-600 text-white border-red-400",
    killed: "bg-zinc-900 text-red-500 border-red-600/40",
  };

  const iconStyle: Record<ComponentKind, { wrap: string; icon: React.ReactNode }> = {
    users: {
      wrap: "bg-sky-500/15 border-sky-400/30",
      icon: <Users className="h-4 w-4 text-sky-400" />,
    },
    firewall: {
      wrap: "bg-cyan-500/15 border-cyan-400/30",
      icon: <Shield className="h-4 w-4 text-cyan-300" />,
    },
    balancer: {
      wrap: "bg-amber-500/15 border-amber-400/30",
      icon: <Scale className="h-4 w-4 text-amber-400" />,
    },
    server: {
      wrap: "bg-emerald-500/15 border-emerald-400/30",
      icon: <Server className="h-4 w-4 text-emerald-400" />,
    },
    cache: {
      wrap: "bg-orange-500/15 border-orange-400/30",
      icon: <Zap className="h-4 w-4 text-orange-400" />,
    },
    database: {
      wrap: "bg-indigo-500/15 border-indigo-400/30",
      icon: <Database className="h-4 w-4 text-indigo-400" />,
    },
  };

  const subtitle = data.killed
    ? "NODE OFFLINE"
    : data.kind === "users"
    ? `${data.limit} req/s outgoing`
    : data.kind === "firewall"
    ? `Rate Limit: ${data.limit} req/s`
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

  const barColor =
    data.status === "crashed"
      ? "bg-red-500"
      : data.status === "warning"
      ? "bg-amber-400"
      : "bg-emerald-400";

  return (
    <div
      className={`min-w-[228px] rounded-2xl border p-3.5 text-zinc-100 backdrop-blur-2xl transition-all ${
        cardTheme[data.status]
      } ${selected ? "ring-2 ring-white/80 ring-offset-2 ring-offset-[#07090F]" : ""}`}
    >
      {data.kind !== "users" && (
        <Handle
          type="target"
          position={Position.Left}
          className="!h-3 !w-3 !border-2 !border-[#07090F] !bg-zinc-200"
        />
      )}

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
              iconStyle[data.kind].wrap
            }`}
          >
            {data.killed ? (
              <Skull className="h-4 w-4 text-red-500" />
            ) : (
              iconStyle[data.kind].icon
            )}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${dotColor[data.status]}`} />
              <p
                className={`whitespace-nowrap text-sm font-bold leading-none ${
                  data.killed ? "line-through text-zinc-500" : "text-white"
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

        {data.status !== "idle" && (
          <span
            className={`whitespace-nowrap rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${
              badgeStyle[data.status]
            }`}
          >
            {data.status === "crashed"
              ? "CRASH"
              : data.status === "killed"
              ? "DEAD"
              : data.status === "blocking"
              ? "ACTIVE"
              : data.status}
          </span>
        )}
      </div>

      {data.status !== "idle" && data.kind !== "users" && !data.killed && (
        <div className="mt-3 border-t border-white/10 pt-2.5">
          {data.kind === "firewall" ? (
            <div className="space-y-1 font-mono text-[11px] tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">ALLOWED</span>
                <span className="font-bold text-emerald-400">
                  {Math.min(data.load, data.limit)} req/s
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">DROPPED</span>
                <span
                  className={`font-bold ${
                    (data.blocked ?? 0) > 0 ? "text-amber-400" : "text-zinc-500"
                  }`}
                >
                  {data.blocked ?? 0} req/s
                </span>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                <span className="text-zinc-400">
                  LOAD {hasBar ? `(${pct}%)` : ""}
                </span>
                <span
                  className={`whitespace-nowrap font-bold ${
                    data.status === "crashed" ? "text-red-400" : "text-zinc-100"
                  }`}
                >
                  {data.load} req/s
                </span>
              </div>

              {hasBar && (
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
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
        className="!h-3 !w-3 !border-2 !border-[#07090F] !bg-zinc-200"
      />
    </div>
  );
}

export const nodeTypes = {
  system: SystemNodeCard,
} satisfies NodeTypes;