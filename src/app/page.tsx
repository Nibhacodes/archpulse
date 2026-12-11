"use client";

import React, { useCallback, useMemo, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  useNodesState,
  useEdgesState,
  useReactFlow,
  addEdge,
  type Edge,
  type OnConnect,
} from "@xyflow/react";
import "@xyflow/react/style.css";
import {
  Users,
  Shield,
  Scale,
  Server,
  Zap,
  Database,
  Trash2,
  Play,
  Square,
  AlertTriangle,
  CheckCircle2,
  Activity,
  Flame,
  ShieldCheck,
  Gauge,
  Skull,
  RotateCcw,
  Terminal,
  Lightbulb,
  Sliders,
  Sparkles,
  Loader2,
  ChevronUp,
  ChevronDown,
} from "lucide-react";

import {
  VALID_KINDS,
  type ComponentKind,
  type PanelTab,
  type SystemNode,
} from "./types/arch";
import { DEFAULT_LIMITS, PRESETS } from "./data/presets";
import { calculateSimulation } from "./engine/simulate";
import { LatencyAreaChart } from "./components/LatencyChart";
import { nodeTypes } from "./components/SystemNodeCard";

const INITIAL_SIM = calculateSimulation(PRESETS.scaled.nodes, PRESETS.scaled.edges);

function ModernStudioApp() {
  const [nodes, setNodes, onNodesChange] = useNodesState<SystemNode>(
    INITIAL_SIM.updatedNodes
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState(INITIAL_SIM.updatedEdges);
  const [isRunning, setIsRunning] = useState(true);
  const [activePreset, setActivePreset] = useState<
    "crash" | "scaled" | "spike" | "ddos" | null
  >("scaled");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PanelTab>("advisor");
  const [panelOpen, setPanelOpen] = useState(true);
  const [incidentLogs, setIncidentLogs] = useState<string[]>(INITIAL_SIM.logs);
  const [autoFixes, setAutoFixes] = useState<string[]>(INITIAL_SIM.fixes);
  const [latencyHistory, setLatencyHistory] = useState<number[]>([
    34, 38, 36, 44, 48, INITIAL_SIM.latencyMs,
  ]);

  const [aiPrompt, setAiPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const { fitView } = useReactFlow();

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const anyKilled = useMemo(() => nodes.some((n) => n.data.killed), [nodes]);

  const telemetry = useMemo(() => {
    const totalTraffic = nodes
      .filter((n) => n.data.kind === "users" && !n.data.killed)
      .reduce((sum, n) => sum + n.data.limit, 0);

    const totalBlocked = nodes
      .filter((n) => n.data.kind === "firewall" && !n.data.killed)
      .reduce((sum, n) => sum + (n.data.blocked ?? 0), 0);

    const crashedNodes = nodes.filter((n) => n.data.status === "crashed");
    const warningNodes = nodes.filter((n) => n.data.status === "warning");
    const killedNodes = nodes.filter((n) => n.data.killed);

    if (!isRunning) {
      return {
        totalTraffic,
        totalBlocked: 0,
        latency: "--",
        successRate: "--",
        crashedCount: 0,
        chartStatus: "idle" as const,
      };
    }

    let worstRatio = 0;
    nodes.forEach((n) => {
      if (
        !n.data.killed &&
        (n.data.kind === "server" || n.data.kind === "database") &&
        n.data.load > 0
      ) {
        const ratio = n.data.load / Math.max(1, n.data.limit);
        if (ratio > worstRatio) worstRatio = ratio;
      }
    });

    const hasFailures = crashedNodes.length > 0 || killedNodes.length > 0;
    const successRate =
      crashedNodes.length > 0
        ? `${Math.max(10, Math.round((1 / worstRatio) * 100))}%`
        : "100%";

    const latencyMs =
      crashedNodes.length > 0
        ? Math.round(350 + worstRatio * 220)
        : warningNodes.length > 0
        ? Math.round(75 + worstRatio * 40)
        : Math.round(22 + nodes.length * 4);

    const chartStatus =
      crashedNodes.length > 0
        ? ("crashed" as const)
        : warningNodes.length > 0 || hasFailures
        ? ("warning" as const)
        : ("healthy" as const);

    return {
      totalTraffic,
      totalBlocked,
      latency: `${latencyMs} ms`,
      successRate,
      crashedCount: crashedNodes.length,
      chartStatus,
    };
  }, [nodes, isRunning]);

  const runSimulation = useCallback(
    (nextNodes?: SystemNode[], nextEdges?: Edge[], customNote?: string) => {
      const { updatedNodes, updatedEdges, logs, fixes, latencyMs } =
        calculateSimulation(nextNodes ?? nodes, nextEdges ?? edges);
      setNodes(updatedNodes);
      setEdges(updatedEdges);
      setIncidentLogs(customNote ? [customNote, ...logs] : logs);
      setAutoFixes(fixes);
      setLatencyHistory((prev) => [...prev.slice(-11), latencyMs]);
      setIsRunning(true);
    },
    [nodes, edges, setNodes, setEdges]
  );

  const stopSimulation = () => {
    setIsRunning(false);
    setNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: { ...n.data, load: 0, blocked: 0, status: n.data.killed ? "killed" : "idle" },
      }))
    );
    setEdges((eds) =>
      eds.map((e) => ({ ...e, animated: false, style: undefined }))
    );
    setIncidentLogs(["⏹ Simulation paused."]);
  };

  const loadPreset = (key: "crash" | "scaled" | "spike" | "ddos") => {
    const preset = PRESETS[key];
    setActivePreset(key);
    setSelectedNodeId(null);
    setAiError(null);
    runSimulation(preset.nodes, preset.edges, `▶ Loaded "${key.toUpperCase()}" scenario.`);
    if (key === "crash" || key === "spike") setActiveTab("advisor");
    if (key === "ddos") setActiveTab("logs");
    setTimeout(() => fitView({ padding: 0.48, duration: 450 }), 40);
  };

  const generateWithAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim() || isGenerating) return;

    setIsGenerating(true);
    setAiError(null);
    setActivePreset(null);
    setSelectedNodeId(null);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate architecture");
      }

      type RawNode = {
        id: string;
        kind: ComponentKind;
        name: string;
        limit: number;
        x: number;
        y: number;
      };
      type RawEdge = { id: string; source: string; target: string };

      const aiNodes: SystemNode[] = (data.nodes ?? []).map(
        (n: RawNode, idx: number) => {
          const safeKind: ComponentKind = VALID_KINDS.includes(n.kind)
            ? n.kind
            : "server";
          return {
            id: String(n.id || `ai-${idx}`),
            type: "system",
            position: {
              x: typeof n.x === "number" ? n.x : 100 + idx * 280,
              y: typeof n.y === "number" ? n.y : 200,
            },
            data: {
              kind: safeKind,
              name: String(n.name || safeKind),
              limit: Math.max(20, Number(n.limit) || 100),
              load: 0,
              status: "idle",
            },
          };
        }
      );

      const aiEdges: Edge[] = (data.edges ?? []).map(
        (ed: RawEdge, idx: number) => ({
          id: String(ed.id || `ai-e-${idx}`),
          source: String(ed.source),
          target: String(ed.target),
        })
      );

      if (aiNodes.length === 0) {
        throw new Error("AI returned empty architecture. Try a clearer prompt.");
      }

      runSimulation(aiNodes, aiEdges, `✨ AI: ${data.summary}`);
      setActiveTab("logs");
      setAiPrompt("");
      setTimeout(() => fitView({ padding: 0.45, duration: 500 }), 50);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setIsGenerating(false);
    }
  };

  const triggerTrafficSpike = () => {
    setActivePreset(null);
    const nextNodes = nodes.map((n) =>
      n.data.kind === "users"
        ? { ...n, data: { ...n.data, limit: Math.min(4000, n.data.limit + 300) } }
        : n
    );
    runSimulation(nextNodes, edges, "🔥 SPIKE: +300 req/s injected!");
  };

  const killRandomServer = () => {
    const aliveServers = nodes.filter(
      (n) => n.data.kind === "server" && !n.data.killed
    );
    if (aliveServers.length === 0) return;
    const victim = aliveServers[Math.floor(Math.random() * aliveServers.length)];
    const nextNodes = nodes.map((n) =>
      n.id === victim.id ? { ...n, data: { ...n.data, killed: true } } : n
    );
    runSimulation(
      nextNodes,
      edges,
      `💀 CHAOS EVENT: Terminated ${victim.data.name}!`
    );
  };

  const reviveAllNodes = () => {
    const nextNodes = nodes.map((n) => ({
      ...n,
      data: { ...n.data, killed: false },
    }));
    runSimulation(nextNodes, edges, "🔄 All terminated nodes restored.");
  };

  const toggleSelectedKill = () => {
    if (!selectedNodeId) return;
    const nextNodes = nodes.map((n) =>
      n.id === selectedNodeId
        ? { ...n, data: { ...n.data, killed: !n.data.killed } }
        : n
    );
    if (isRunning) runSimulation(nextNodes, edges);
    else setNodes(nextNodes);
  };

  const onConnect: OnConnect = useCallback(
    (params) => {
      const nextEdges = addEdge(params, edges);
      if (isRunning) runSimulation(nodes, nextEdges);
      else setEdges(nextEdges);
    },
    [edges, nodes, isRunning, runSimulation, setEdges]
  );

  const addComponent = (kind: ComponentKind) => {
    setActivePreset(null);
    const tpl = DEFAULT_LIMITS[kind];
    const count = nodes.filter((n) => n.data.kind === kind).length + 1;
    const newNode: SystemNode = {
      id: `${kind}-${Date.now()}`,
      type: "system",
      position: {
        x: 380 + (nodes.length % 5) * 45,
        y: 160 + (nodes.length % 5) * 45,
      },
      data: {
        kind,
        name: kind === "users" || kind === "balancer" ? tpl.name : `${tpl.name} ${count}`,
        limit: tpl.limit,
        load: 0,
        status: "idle",
      },
    };
    const nextNodes = [...nodes, newNode];
    if (isRunning) runSimulation(nextNodes, edges);
    else setNodes(nextNodes);
  };

  const updateSelectedLimit = (newLimit: number) => {
    if (!selectedNodeId) return;
    const nextNodes = nodes.map((n) =>
      n.id === selectedNodeId ? { ...n, data: { ...n.data, limit: newLimit } } : n
    );
    if (isRunning) runSimulation(nextNodes, edges);
    else setNodes(nextNodes);
  };

  const clearBoard = () => {
    setIsRunning(false);
    setActivePreset(null);
    setSelectedNodeId(null);
    setNodes([]);
    setEdges([]);
    setIncidentLogs(["Canvas cleared."]);
    setAutoFixes([]);
  };

  const bgGlow =
    telemetry.chartStatus === "crashed"
      ? "bg-[radial-gradient(ellipse_at_50%_45%,_rgba(220,38,38,0.18),_transparent_62%)]"
      : telemetry.chartStatus === "healthy"
      ? "bg-[radial-gradient(ellipse_at_50%_45%,_rgba(16,185,129,0.12),_transparent_62%)]"
      : "bg-[radial-gradient(ellipse_at_50%_45%,_rgba(255,255,255,0.04),_transparent_60%)]";

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#07090F] text-zinc-100">
      {/* Top Studio Navbar */}
      <header className="relative z-30 flex h-14 shrink-0 items-center justify-between border-b border-white/10 bg-[#0B0E17]/95 px-5 shadow-[inset_0_-1px_0_rgba(255,255,255,0.06)] backdrop-blur-2xl">
        <div className="flex items-center gap-2.5 whitespace-nowrap">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-teal-500 text-zinc-950 shadow-md shadow-emerald-500/20">
            <Activity className="h-4 w-4" strokeWidth={2.5} />
          </div>
          <span className="text-base font-extrabold tracking-tight text-white">
            Arch<span className="text-emerald-400">Pulse</span>
          </span>
          <span className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-300">
            v2.0
          </span>
        </div>

        <div className="flex items-center gap-1 whitespace-nowrap rounded-xl border border-white/10 bg-black/40 p-1">
          <button
            onClick={() => loadPreset("crash")}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              activePreset === "crash"
                ? "bg-red-600/20 text-red-400 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            💥 Monolith
          </button>
          <button
            onClick={() => loadPreset("scaled")}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              activePreset === "scaled"
                ? "bg-emerald-500/20 text-emerald-300 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            🛡️ HA Cluster
          </button>
          <button
            onClick={() => loadPreset("spike")}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              activePreset === "spike"
                ? "bg-amber-500/20 text-amber-300 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            🔥 Flash Sale
          </button>
          <button
            onClick={() => loadPreset("ddos")}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              activePreset === "ddos"
                ? "bg-cyan-500/20 text-cyan-300 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            🚨 DDoS Shield
          </button>
        </div>

        <div className="flex items-center gap-2 whitespace-nowrap">
          {isRunning && (
            <>
              <button
                onClick={killRandomServer}
                className="flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-600/15 px-3 py-1.5 font-mono text-xs font-bold text-red-400 transition hover:bg-red-600/25 active:scale-95"
              >
                <Skull className="h-3.5 w-3.5" />
                Kill Server
              </button>

              {anyKilled && (
                <button
                  onClick={reviveAllNodes}
                  className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-mono text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25 active:scale-95"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Revive
                </button>
              )}

              <button
                onClick={triggerTrafficSpike}
                className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 font-mono text-xs font-bold text-amber-300 transition hover:bg-amber-500/25 active:scale-95"
              >
                <Flame className="h-3.5 w-3.5" />
                +300 Spike
              </button>
            </>
          )}

          {!isRunning ? (
            <button
              onClick={() => runSimulation()}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-95"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Run Simulation
            </button>
          ) : (
            <button
              onClick={stopSimulation}
              className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-lg shadow-red-600/25 transition hover:bg-red-500 active:scale-95"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop Test
            </button>
          )}
        </div>
      </header>

      {/* Main Workspace */}
      <div className="relative min-h-0 flex-1">
        <div
          className={`pointer-events-none absolute inset-0 transition-all duration-700 ${bgGlow}`}
        />

        {/* Centered Headline + AI Bar */}
        <div className="pointer-events-none absolute top-3.5 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center">
          <h1 className="whitespace-nowrap bg-gradient-to-b from-white via-zinc-100 to-zinc-400 bg-clip-text text-xl font-extrabold tracking-tight text-transparent">
            Simulate Traffic Spikes &amp; Server Crashes Live
          </h1>

          <form
            onSubmit={generateWithAI}
            className="pointer-events-auto mt-2 flex w-[470px] items-center gap-2 rounded-xl border border-white/15 bg-[#0D111A]/95 p-1.5 shadow-[0_12px_35px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl"
          >
            <Sparkles className="ml-2 h-4 w-4 shrink-0 text-amber-400" />
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder='Ask AI: "Zomato backend for 800 req/s"'
              className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder-zinc-500 outline-none"
            />
            <button
              type="submit"
              disabled={isGenerating || !aiPrompt.trim()}
              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Designing...
                </>
              ) : (
                "Generate"
              )}
            </button>
          </form>

          {aiError && (
            <p className="pointer-events-auto mt-1.5 rounded-lg border border-red-500/40 bg-red-950/90 px-3 py-1 text-[11px] text-red-300">
              {aiError}
            </p>
          )}
        </div>

        {/* Canvas */}
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          defaultEdgeOptions={{
            style: { stroke: "#52525b", strokeWidth: 2 },
          }}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={(_, node) => {
            setSelectedNodeId(node.id);
            setActiveTab("settings");
            setPanelOpen(true);
          }}
          onPaneClick={() => setSelectedNodeId(null)}
          style={{ background: "transparent" }}
          fitView
          fitViewOptions={{ padding: 0.48 }}
        >
          <Background
            id="minor-grid"
            gap={24}
            color="#121622"
            variant={BackgroundVariant.Lines}
          />
          <Background
            id="major-grid"
            gap={120}
            color="#1D2436"
            variant={BackgroundVariant.Lines}
          />
          <Controls className="!bottom-14 !left-4 !rounded-xl !border !border-white/10 !bg-[#0D111A]/90 !backdrop-blur-xl [&>button]:!border-white/10 [&>button]:!bg-transparent [&>button]:!text-zinc-300 hover:[&>button]:!bg-white/10" />
        </ReactFlow>

        {/* Left Telemetry Card */}
        <div className="pointer-events-none absolute top-5 left-4 z-20 w-64 rounded-2xl border border-white/10 bg-[#0D111A]/90 p-4 shadow-[0_20px_50px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              Live Telemetry
            </span>
            {!isRunning ? (
              <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-[10px] font-bold text-zinc-400">
                PAUSED
              </span>
            ) : telemetry.crashedCount > 0 ? (
              <span className="flex items-center gap-1 rounded bg-red-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                <AlertTriangle className="h-3 w-3" />
                {telemetry.crashedCount} CRASHED
              </span>
            ) : (
              <span className="flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-400">
                <CheckCircle2 className="h-3 w-3" />
                HEALTHY
              </span>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 tabular-nums">
            <div>
              <p className="font-mono text-[10px] text-zinc-500">TRAFFIC</p>
              <p className="whitespace-nowrap font-mono text-sm font-bold text-white">
                {telemetry.totalTraffic} req/s
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                <ShieldCheck className="h-3 w-3" />
                {telemetry.totalBlocked > 0 ? "MITIGATED" : "SUCCESS"}
              </p>
              <p
                className={`whitespace-nowrap font-mono text-sm font-bold ${
                  telemetry.crashedCount > 0
                    ? "text-red-500"
                    : telemetry.totalBlocked > 0
                    ? "text-cyan-400"
                    : "text-emerald-400"
                }`}
              >
                {telemetry.totalBlocked > 0
                  ? `${telemetry.totalBlocked} req/s`
                  : telemetry.successRate}
              </p>
            </div>
          </div>

          <div className="mt-3 border-t border-white/10 pt-2.5">
            <div className="flex items-center justify-between tabular-nums">
              <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                <Gauge className="h-3 w-3" /> AVG LATENCY
              </span>
              <span
                className={`whitespace-nowrap font-mono text-xs font-bold ${
                  telemetry.crashedCount > 0 ? "text-red-500" : "text-emerald-400"
                }`}
              >
                {telemetry.latency}
              </span>
            </div>
            <LatencyAreaChart
              history={latencyHistory}
              status={telemetry.chartStatus}
            />
          </div>
        </div>

        {/* Right Collapsible Panel */}
        <div className="pointer-events-auto absolute top-5 right-4 z-20 w-76 overflow-hidden rounded-2xl border border-white/10 bg-[#0D111A]/90 shadow-[0_20px_50px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl">
          <div className="flex items-center justify-between border-b border-white/10 bg-black/30 p-1">
            <div className="grid flex-1 grid-cols-3 gap-0.5">
              <button
                onClick={() => {
                  setActiveTab("advisor");
                  setPanelOpen(true);
                }}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 font-mono text-[11px] font-semibold transition ${
                  activeTab === "advisor" && panelOpen
                    ? "bg-white/10 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                Advisor
              </button>
              <button
                onClick={() => {
                  setActiveTab("logs");
                  setPanelOpen(true);
                }}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 font-mono text-[11px] font-semibold transition ${
                  activeTab === "logs" && panelOpen
                    ? "bg-white/10 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                Logs
              </button>
              <button
                onClick={() => {
                  setActiveTab("settings");
                  setPanelOpen(true);
                }}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 font-mono text-[11px] font-semibold transition ${
                  activeTab === "settings" && panelOpen
                    ? "bg-white/10 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Sliders className="h-3.5 w-3.5 text-sky-400" />
                Edit
              </button>
            </div>
            <button
              onClick={() => setPanelOpen((o) => !o)}
              className="ml-1 rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              title={panelOpen ? "Collapse panel" : "Expand panel"}
            >
              {panelOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {panelOpen && (
            <div className="max-h-64 overflow-y-auto p-3.5">
              {activeTab === "advisor" && (
                <div>
                  {autoFixes.length === 0 ? (
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-200">
                      ✅ All systems nominal! Test <strong>🚨 DDoS Shield</strong>{" "}
                      or click <strong>Kill Server</strong> to verify failover.
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {autoFixes.map((fix, i) => (
                        <li
                          key={i}
                          className="rounded-xl border border-red-500/30 bg-red-600/10 p-2.5 text-xs text-red-200"
                        >
                          {fix}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {activeTab === "logs" && (
                <div className="space-y-1.5 rounded-xl border border-white/10 bg-black/50 p-3 font-mono text-[11px] leading-relaxed">
                  {incidentLogs.map((log, idx) => (
                    <p key={idx} className="text-zinc-300">
                      <span className="text-zinc-600">&gt; </span>
                      {log}
                    </p>
                  ))}
                </div>
              )}

              {activeTab === "settings" && (
                <div>
                  {!selectedNode ? (
                    <p className="text-xs leading-relaxed text-zinc-400">
                      Click any node on the canvas (Edge WAF, Server, Cache, or Database) to
                      tune its limit or simulate an outage.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <p className="font-mono text-xs font-bold text-white">
                        {selectedNode.data.name}
                      </p>

                      {selectedNode.data.kind !== "balancer" && (
                        <div>
                          <label className="block font-mono text-[11px] text-zinc-400">
                            {selectedNode.data.kind === "users"
                              ? "INCOMING TRAFFIC"
                              : selectedNode.data.kind === "firewall"
                              ? "WAF RATE LIMIT"
                              : selectedNode.data.kind === "cache"
                              ? "CACHE HIT RATE"
                              : "MAX CAPACITY"}
                          </label>
                          <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                            {selectedNode.data.limit}
                            <span className="ml-1 text-xs text-zinc-400">
                              {selectedNode.data.kind === "cache" ? "%" : "req/s"}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={selectedNode.data.kind === "cache" ? 0 : 20}
                            max={
                              selectedNode.data.kind === "cache"
                                ? 95
                                : selectedNode.data.kind === "users"
                                ? 4000
                                : 2000
                            }
                            step={selectedNode.data.kind === "cache" ? 5 : 20}
                            value={selectedNode.data.limit}
                            onChange={(e) =>
                              updateSelectedLimit(Number(e.target.value))
                            }
                            className="mt-2 w-full accent-emerald-400"
                          />
                        </div>
                      )}

                      {selectedNode.data.kind !== "users" && (
                        <button
                          onClick={toggleSelectedKill}
                          className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 font-mono text-xs font-bold transition ${
                            selectedNode.data.killed
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                              : "border-red-500/40 bg-red-600/20 text-red-400 hover:bg-red-600/30"
                          }`}
                        >
                          {selectedNode.data.killed ? (
                            <>
                              <RotateCcw className="h-3.5 w-3.5" /> Restore Node
                            </>
                          ) : (
                            <>
                              <Skull className="h-3.5 w-3.5" /> Terminate Node
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Dock */}
        <div className="pointer-events-auto absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-2xl border border-white/15 bg-[#0D111A]/90 px-3 py-2 shadow-[0_20px_50px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-2xl">
          <button
            onClick={() => addComponent("users")}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-semibold text-zinc-200 transition-all duration-200 hover:-translate-y-1 hover:border-sky-400/50 hover:bg-sky-500/15"
          >
            <Users className="h-4 w-4 text-sky-400" />
            Traffic
          </button>

          <button
            onClick={() => addComponent("firewall")}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-semibold text-zinc-200 transition-all duration-200 hover:-translate-y-1 hover:border-cyan-400/50 hover:bg-cyan-500/15"
          >
            <Shield className="h-4 w-4 text-cyan-300" />
            Edge WAF
          </button>

          <button
            onClick={() => addComponent("balancer")}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-semibold text-zinc-200 transition-all duration-200 hover:-translate-y-1 hover:border-amber-400/50 hover:bg-amber-500/15"
          >
            <Scale className="h-4 w-4 text-amber-400" />
            Balancer
          </button>

          <button
            onClick={() => addComponent("server")}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-semibold text-zinc-200 transition-all duration-200 hover:-translate-y-1 hover:border-emerald-400/50 hover:bg-emerald-500/15"
          >
            <Server className="h-4 w-4 text-emerald-400" />
            Server
          </button>

          <button
            onClick={() => addComponent("cache")}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-semibold text-zinc-200 transition-all duration-200 hover:-translate-y-1 hover:border-orange-400/50 hover:bg-orange-500/15"
          >
            <Zap className="h-4 w-4 text-orange-400" />
            Cache
          </button>

          <button
            onClick={() => addComponent("database")}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-semibold text-zinc-200 transition-all duration-200 hover:-translate-y-1 hover:border-indigo-400/50 hover:bg-indigo-500/15"
          >
            <Database className="h-4 w-4 text-indigo-400" />
            Database
          </button>

          <div className="mx-1 h-6 w-px bg-white/15" />

          <button
            onClick={clearBoard}
            className="flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-600/15 px-2.5 py-2 text-xs font-semibold text-red-400 transition-all duration-200 hover:-translate-y-1 hover:bg-red-600/25"
          >
            <Trash2 className="h-4 w-4" />
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <ReactFlowProvider>
      <ModernStudioApp />
    </ReactFlowProvider>
  );
}