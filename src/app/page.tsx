"use client";

import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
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
  getNodesBounds,
  getViewportForBounds,
  type Edge,
  type OnConnect,
} from "@xyflow/react";
import { toPng } from "html-to-image";
import "@xyflow/react/style.css";
import {
  Users,
  Shield,
  Scale,
  Server,
  Zap,
  Database,
  Layers,
  Trash2,
  Play,
  Pause,
  Radio,
  AlertTriangle,
  CheckCircle2,
  Flame,
  ShieldCheck,
  Gauge,
  PowerOff,
  RotateCcw,
  Terminal,
  Lightbulb,
  Sliders,
  Sparkles,
  Loader2,
  Download,
  Wrench,
  Maximize2,
  Move,
  Plus,
  Globe,
  ChevronRight,
} from "lucide-react";

import { VALID_KINDS, type ComponentKind, type SystemNode } from "./types/arch";
import { DEFAULT_LIMITS, PRESETS } from "./data/presets";
import { calculateSimulation } from "./engine/simulate";
import { LatencyAreaChart } from "./components/LatencyChart";
import { nodeTypes } from "./components/SystemNodeCard";

const INITIAL_SIM = calculateSimulation(PRESETS.scaled.nodes, PRESETS.scaled.edges);

const QUICK_AI_PROMPTS = [
  { label: "Zomato 900", prompt: "Zomato backend for 900 req/s" },
  { label: "Netflix WAF", prompt: "DDoS protected Netflix API 1500 req/s" },
  { label: "UPI Gateway", prompt: "High availability UPI payment backend 2000 req/s" },
  { label: "Broken API", prompt: "Broken single server app 500 req/s" },
];

const SIDEBAR_COMPONENTS: {
  kind: ComponentKind;
  title: string;
  desc: string;
  iconBg: string;
  hoverBorder: string;
  icon: React.ReactNode;
}[] = [
  {
    kind: "users",
    title: "Client Ingress",
    desc: "Traffic source",
    iconBg: "bg-sky-500/15 border-sky-400/30",
    hoverBorder: "hover:border-sky-400/45 hover:bg-sky-500/[0.06]",
    icon: <Users className="h-3.5 w-3.5 text-sky-400" />,
  },
  {
    kind: "firewall",
    title: "Edge WAF",
    desc: "Rate limiter & DDoS",
    iconBg: "bg-cyan-500/15 border-cyan-400/30",
    hoverBorder: "hover:border-cyan-400/45 hover:bg-cyan-500/[0.06]",
    icon: <Shield className="h-3.5 w-3.5 text-cyan-300" />,
  },
  {
    kind: "queue",
    title: "Kafka Queue",
    desc: "Async spike buffer",
    iconBg: "bg-purple-500/15 border-purple-400/30",
    hoverBorder: "hover:border-purple-400/45 hover:bg-purple-500/[0.06]",
    icon: <Layers className="h-3.5 w-3.5 text-purple-300" />,
  },
  {
    kind: "balancer",
    title: "Application LB",
    desc: "L7 load distribution",
    iconBg: "bg-amber-500/15 border-amber-400/30",
    hoverBorder: "hover:border-amber-400/45 hover:bg-amber-500/[0.06]",
    icon: <Scale className="h-3.5 w-3.5 text-amber-400" />,
  },
  {
    kind: "server",
    title: "Compute Node",
    desc: "API microservice",
    iconBg: "bg-emerald-500/15 border-emerald-400/30",
    hoverBorder: "hover:border-emerald-400/45 hover:bg-emerald-500/[0.06]",
    icon: <Server className="h-3.5 w-3.5 text-emerald-400" />,
  },
  {
    kind: "cache",
    title: "Redis Cluster",
    desc: "In-memory cache",
    iconBg: "bg-orange-500/15 border-orange-400/30",
    hoverBorder: "hover:border-orange-400/45 hover:bg-orange-500/[0.06]",
    icon: <Zap className="h-3.5 w-3.5 text-orange-400" />,
  },
  {
    kind: "database",
    title: "Primary RDS",
    desc: "Relational database",
    iconBg: "bg-indigo-500/15 border-indigo-400/30",
    hoverBorder: "hover:border-indigo-400/45 hover:bg-indigo-500/[0.06]",
    icon: <Database className="h-3.5 w-3.5 text-indigo-400" />,
  },
];

function subscribeMobile(cb: () => void) {
  const mq = window.matchMedia("(max-width: 1023px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const getIsMobile = () => window.matchMedia("(max-width: 1023px)").matches;
const getIsMobileServer = () => false;

function EnterpriseDashboard() {
  const [nodes, setNodes, onNodesChange] = useNodesState<SystemNode>(
    INITIAL_SIM.updatedNodes
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState(INITIAL_SIM.updatedEdges);
  const [isRunning, setIsRunning] = useState(true);
  const [liveStream, setLiveStream] = useState(true);
  const [region, setRegion] = useState("ap-south-1");
  const [activePreset, setActivePreset] = useState<
    "crash" | "scaled" | "spike" | "ddos" | "queue" | null
  >("scaled");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [rightMode, setRightMode] = useState<"advisor" | "settings">("advisor");
  const [incidentLogs, setIncidentLogs] = useState<string[]>(INITIAL_SIM.logs);
  const [autoFixes, setAutoFixes] = useState<string[]>(INITIAL_SIM.fixes);
  const [latencyHistory, setLatencyHistory] = useState<number[]>([
    34, 38, 36, 44, 48, INITIAL_SIM.latencyMs,
  ]);

  const [aiPrompt, setAiPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [justGenerated, setJustGenerated] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const isMobile = useSyncExternalStore(subscribeMobile, getIsMobile, getIsMobileServer);
  const [mobilePan, setMobilePan] = useState(false);
  const { fitView, getNodes } = useReactFlow();

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const anyKilled = useMemo(() => nodes.some((n) => n.data.killed), [nodes]);

  const resilience = useMemo(() => {
    if (nodes.length === 0) {
      return {
        score: 0,
        grade: "--",
        color: "text-zinc-400 border-zinc-700 bg-zinc-900",
      };
    }
    let score = 20;
    const hasWaf = nodes.some((n) => n.data.kind === "firewall" && !n.data.killed);
    const hasQueue = nodes.some((n) => n.data.kind === "queue" && !n.data.killed);
    const aliveServers = nodes.filter(
      (n) => n.data.kind === "server" && !n.data.killed
    ).length;
    const hasBalancer = nodes.some(
      (n) => n.data.kind === "balancer" && !n.data.killed
    );
    const hasCache = nodes.some((n) => n.data.kind === "cache" && !n.data.killed);
    const crashed = nodes.filter(
      (n) => n.data.status === "crashed" || (n.data.killed && n.data.load > 0)
    ).length;

    if (hasWaf) score += 15;
    if (hasQueue) score += 15;
    if (hasBalancer && aliveServers >= 2) score += 20;
    else if (aliveServers >= 1) score += 10;
    if (hasCache) score += 15;
    if (crashed === 0) score += 15;
    score = Math.min(100, Math.max(10, score - crashed * 25));

    const grade =
      score >= 90 ? "A+" : score >= 80 ? "A" : score >= 65 ? "B" : score >= 50 ? "C" : "F";
    const color =
      score >= 80
        ? "text-emerald-300 border-emerald-500/35 bg-emerald-500/10"
        : score >= 60
        ? "text-amber-300 border-amber-500/35 bg-amber-500/10"
        : "text-red-300 border-red-500/40 bg-red-500/15";

    return { score, grade, color };
  }, [nodes, isRunning]);

  const telemetry = useMemo(() => {
    const totalTraffic = nodes
      .filter((n) => n.data.kind === "users" && !n.data.killed)
      .reduce((sum, n) => sum + (n.data.load > 0 ? n.data.load : n.data.limit), 0);

    const totalBlocked = nodes
      .filter((n) => n.data.kind === "firewall" && !n.data.killed)
      .reduce((sum, n) => sum + (n.data.blocked ?? 0), 0);

    const totalQueued = nodes
      .filter((n) => n.data.kind === "queue" && !n.data.killed)
      .reduce((sum, n) => sum + (n.data.queued ?? 0), 0);

    const crashedNodes = nodes.filter(
      (n) => n.data.status === "crashed" || (n.data.killed && n.data.load > 0)
    );
    const deadDropNodes = nodes.filter((n) => n.data.killed && n.data.load > 0);
    const killedNodes = nodes.filter((n) => n.data.killed);
    const warningNodes = nodes.filter((n) => n.data.status === "warning");

    if (!isRunning) {
      return {
        totalTraffic,
        totalBlocked: 0,
        totalQueued: 0,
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

    const deadDroppedLoad = deadDropNodes.reduce((s, n) => s + n.data.load, 0);
    const successRate =
      deadDropNodes.length > 0 && totalTraffic > 0
        ? `${Math.max(0, Math.round(((totalTraffic - deadDroppedLoad) / totalTraffic) * 100))}%`
        : crashedNodes.length > 0
        ? `${Math.max(10, Math.round((1 / Math.max(1, worstRatio)) * 100))}%`
        : "100%";
    const latencyMs =
      deadDropNodes.length > 0
        ? 999
        : crashedNodes.length > 0
        ? Math.round(350 + worstRatio * 220)
        : warningNodes.length > 0
        ? Math.round(75 + worstRatio * 40)
        : Math.round(22 + nodes.length * 4);

    const chartStatus =
      crashedNodes.length > 0
        ? ("crashed" as const)
        : warningNodes.length > 0 || deadDropNodes.length > 0
        ? ("warning" as const)
        : ("healthy" as const);

    return {
      totalTraffic,
      totalBlocked,
      totalQueued,
      latency: `${latencyMs} ms`,
      successRate,
      crashedCount: crashedNodes.length,
      chartStatus,
    };
  }, [nodes, isRunning]);

  const runSimulation = useCallback(
    (
      nextNodes?: SystemNode[],
      nextEdges?: Edge[],
      customNote?: string,
      trafficMultiplier = 1,
      isAutoTick = false
) => {
      const targetNodes = nextNodes ?? nodes;
      if (targetNodes.length === 0) {
        setIncidentLogs(["[INFO] Add a service node or pick a scenario before running."]);
        return;
      }
      const ts = new Date().toTimeString().slice(0, 8);
      const { updatedNodes, updatedEdges, logs, fixes, latencyMs } =
        calculateSimulation(
          targetNodes,
          nextEdges ?? edges,
          ts,
          trafficMultiplier
        );
      setNodes(updatedNodes);
      setEdges(updatedEdges);
      if (!isAutoTick) {
        setIncidentLogs(customNote ? [`${ts} ${customNote}`, ...logs] : logs);
      }
      setAutoFixes(fixes);
      setLatencyHistory((prev) => [...prev.slice(-11), latencyMs]);
      setIsRunning(true);
    },
    [nodes, edges, setNodes, setEdges]
  );

  // Live 1.3-Second Streaming Simulation Loop
  useEffect(() => {
    if (!isRunning || !liveStream || nodes.length === 0) return;
    const timer = setTimeout(() => {
      const jitter = 0.94 + Math.random() * 0.12;
      runSimulation(undefined, undefined, undefined, jitter, true);
    }, 1300);
    return () => clearTimeout(timer);
  }, [isRunning, liveStream, nodes.length, runSimulation]);

  const stopSimulation = () => {
    const ts = new Date().toTimeString().slice(0, 8);
    setIsRunning(false);
    setNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: {
          ...n.data,
          load: 0,
          blocked: 0,
          queued: 0,
          status: n.data.killed ? "killed" : "idle",
        },
      }))
    );
    setEdges((eds) =>
      eds.map((e) => ({ ...e, animated: false, style: undefined }))
    );
    setIncidentLogs([`${ts} [INFO] Simulation engine paused.`]);
  };

  const loadPreset = (key: "crash" | "scaled" | "spike" | "ddos" | "queue") => {
    const preset = PRESETS[key];
    setActivePreset(key);
    setSelectedNodeId(null);
    setAiError(null);
    runSimulation(
      preset.nodes,
      preset.edges,
      `[LOAD] Switched to "${key.toUpperCase()}" blueprint.`
    );
    if (key === "crash" || key === "spike") setRightMode("advisor");
    setTimeout(() => fitView({ padding: 0.22, duration: 400 }), 100);
  };

  const runAIPrompt = async (promptText: string) => {
    if (!promptText.trim() || isGenerating) return;

    setIsGenerating(true);
    setAiError(null);
    setActivePreset(null);
    setSelectedNodeId(null);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: promptText }),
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
              x: typeof n.x === "number" ? n.x : 80 + idx * 250,
              y: typeof n.y === "number" ? n.y : 180,
            },
            data: {
              kind: safeKind,
              name: String(n.name || safeKind),
              limit: Math.max(20, Number(n.limit) || 100),
              load: 0,
              queued: 0,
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

      runSimulation(aiNodes, aiEdges, `[AI] ${data.summary}`);
      setAiPrompt("");
      setJustGenerated(true);
      setTimeout(() => setJustGenerated(false), 1200);
      setTimeout(() => fitView({ padding: 0.22, duration: 400 }), 100);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setIsGenerating(false);
    }
  };

  const autoScaleFix = () => {
    let workingNodes = nodes.map((n) =>
      n.data.killed ? { ...n, data: { ...n.data, killed: false } } : n
    );

    for (let pass = 0; pass < 4; pass++) {
      const sim = calculateSimulation(workingNodes, edges);
      const hasCrash = sim.updatedNodes.some((n) => n.data.status === "crashed");
      if (!hasCrash) {
        workingNodes = sim.updatedNodes;
        break;
      }
      workingNodes = sim.updatedNodes.map((n) => {
        if (
          n.data.status === "crashed" &&
          (n.data.kind === "server" ||
            n.data.kind === "database" ||
            n.data.kind === "queue")
        ) {
          const safeLimit =
            Math.ceil((Math.max(n.data.load, n.data.limit) * 1.4) / 20) * 20;
          return { ...n, data: { ...n.data, limit: safeLimit, queued: 0 } };
        }
        return n;
      });
    }

    runSimulation(
      workingNodes,
      edges,
      "[AUTOSCALE] Restored & provisioned safe capacity across all layers."
    );
  };

  const exportDiagramPNG = async () => {
    try {
      const currentNodes = getNodes();
      if (currentNodes.length === 0) return;

      const viewportEl = document.querySelector(
        ".react-flow__viewport"
      ) as HTMLElement | null;
      if (!viewportEl) return;

      const imageWidth = 1400;
      const imageHeight = 800;
      const nodesBounds = getNodesBounds(currentNodes);
      const viewport = getViewportForBounds(
        nodesBounds,
        imageWidth,
        imageHeight,
        0.2,
        2,
        0.15
      );

      const dataUrl = await toPng(viewportEl, {
        backgroundColor: "#080A0F",
        width: imageWidth,
        height: imageHeight,
        pixelRatio: 2,
        style: {
          width: `${imageWidth}px`,
          height: `${imageHeight}px`,
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
        },
      });

      const a = document.createElement("a");
      a.download = `archpulse-${region}.png`;
      a.href = dataUrl;
      a.click();
    } catch (err) {
      console.error("PNG export failed:", err);
    }
  };

  const triggerTrafficSpike = () => {
    setActivePreset(null);
    const nextNodes = nodes.map((n) =>
      n.data.kind === "users"
        ? { ...n, data: { ...n.data, limit: Math.min(4000, n.data.limit + 300) } }
        : n
    );
    runSimulation(nextNodes, edges, "[SPIKE] Injected +300 req/s burst.");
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
      `[FAULT] Terminated ${victim.data.name} to test failover.`
    );
  };

  const reviveAllNodes = () => {
    const nextNodes = nodes.map((n) => ({
      ...n,
      data: { ...n.data, killed: false },
    }));
    runSimulation(nextNodes, edges, "[RESTORE] All offline nodes recovered.");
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
        x: 340 + (nodes.length % 5) * 45,
        y: 140 + (nodes.length % 5) * 45,
      },
      data: {
        kind,
        name: kind === "users" || kind === "balancer" ? tpl.name : `${tpl.name} 0${count}`,
        limit: tpl.limit,
        load: 0,
        queued: 0,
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
    const ts = new Date().toTimeString().slice(0, 8);
    setIsRunning(false);
    setActivePreset(null);
    setSelectedNodeId(null);
    setNodes([]);
    setEdges([]);
    setIncidentLogs([`${ts} [INFO] Topology cleared.`]);
    setAutoFixes([]);
  };

  const bgGlow = isGenerating || justGenerated
    ? "bg-[radial-gradient(ellipse_at_50%_45%,_rgba(56,189,248,0.14),_rgba(168,85,247,0.08),_transparent_65%)]"
    : telemetry.chartStatus === "crashed"
    ? "bg-[radial-gradient(ellipse_at_50%_45%,_rgba(220,38,38,0.12),_transparent_62%)]"
    : "bg-transparent";

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-[#080A0F] text-zinc-100 lg:h-screen lg:w-screen lg:overflow-hidden">
      <div className="h-[2px] w-full shrink-0 ai-gradient-border" />

      {/* 1. RESPONSIVE HEADER */}
      <header className="z-30 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-800/90 bg-[#0B0E14] px-3 py-2.5 lg:h-14 lg:flex-nowrap lg:px-4 lg:py-0">
        <div className="flex flex-wrap items-center gap-2 whitespace-nowrap">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-gradient-to-br from-emerald-500/20 via-teal-500/15 to-sky-500/20 shadow-md shadow-emerald-500/15">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
              <path
                d="M6.5 18H17.5C19.7 18 21.5 16.2 21.5 14C21.5 11.9 19.9 10.2 17.9 10C17.2 6.8 14.4 4.5 11 4.5C7.1 4.5 4 7.6 4 11.5C2.8 12.1 2 13.3 2 14.8C2 16.6 3.5 18 5.3 18H6.5Z"
                fill="#10b981"
                fillOpacity="0.22"
                stroke="#34d399"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M7 13H9.5L11 9.5L13 15.5L14.5 12H17"
                stroke="#ffffff"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div>
            <div className="flex items-center gap-1.5">
              <span className="ai-text-shimmer text-base font-black leading-none tracking-tight">
                ArchPulse
              </span>
              <Sparkles className="h-3.5 w-3.5 animate-pulse text-sky-400" />
            </div>
            <p className="mt-0.5 text-[10.5px] font-medium leading-none text-zinc-400">
              AI System Design &amp; Chaos Simulator
            </p>
          </div>

          <ChevronRight className="hidden h-3.5 w-3.5 text-zinc-700 xl:block" />

          <div className="hidden items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900/80 px-2 py-1 text-[11px] xl:flex">
            <Globe className="h-3 w-3 text-zinc-400" />
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="bg-transparent font-mono text-[11px] text-zinc-200 outline-none"
            >
              <option value="ap-south-1" className="bg-zinc-900">
                ap-south-1
              </option>
              <option value="us-east-1" className="bg-zinc-900">
                us-east-1
              </option>
              <option value="eu-west-1" className="bg-zinc-900">
                eu-west-1
              </option>
            </select>
          </div>

          <div
            className={`flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[10px] font-bold ${resilience.color}`}
            title="Live Architecture Resilience Score"
          >
            <span>SCORE {resilience.score}/100</span>
            <span className="rounded bg-black/30 px-1">{resilience.grade}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
          <button
            onClick={() => loadPreset("crash")}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
              activePreset === "crash"
                ? "bg-red-500/15 text-red-400"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Single
          </button>
          <button
            onClick={() => loadPreset("scaled")}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
              activePreset === "scaled"
                ? "bg-emerald-500/15 text-emerald-300"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            HA Cluster
          </button>
          <button
            onClick={() => loadPreset("spike")}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
              activePreset === "spike"
                ? "bg-amber-500/15 text-amber-300"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Peak Load
          </button>
          <button
            onClick={() => loadPreset("ddos")}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
              activePreset === "ddos"
                ? "bg-cyan-500/15 text-cyan-300"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            DDoS WAF
          </button>
          <button
            onClick={() => loadPreset("queue")}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
              activePreset === "queue"
                ? "bg-purple-500/15 text-purple-300"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Kafka Queue
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 whitespace-nowrap">
          <button
            onClick={exportDiagramPNG}
            disabled={nodes.length === 0}
            className="flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[10px] font-semibold text-zinc-300 transition hover:border-zinc-700 hover:text-white disabled:opacity-40"
            title="Export Diagram as PNG"
          >
            <Download className="h-3 w-3" />
            PNG
          </button>

          <button
            onClick={clearBoard}
            className="flex items-center justify-center rounded-md border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 transition hover:border-red-500/40 hover:text-red-400"
            title="Reset Canvas"
          >
            <Trash2 className="h-3 w-3" />
          </button>

          <button
            onClick={() => setLiveStream((s) => !s)}
            className={`flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[10px] font-bold transition ${
              liveStream && isRunning
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-zinc-800 bg-zinc-900 text-zinc-400"
            }`}
            title="Toggle Live 1-Second Streaming"
          >
            <Radio className={`h-3 w-3 ${liveStream && isRunning ? "animate-pulse" : ""}`} />
            Live
          </button>

          {isRunning && (
            <>
              <button
                onClick={killRandomServer}
                className="flex items-center gap-1 rounded-md border border-red-500/35 bg-red-500/10 px-2 py-1 text-[11px] font-semibold text-red-400 transition hover:bg-red-500/20"
              >
                <PowerOff className="h-3 w-3" />
                Fault
              </button>

              {anyKilled && (
                <button
                  onClick={reviveAllNodes}
                  className="flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restore
                </button>
              )}

              <button
                onClick={triggerTrafficSpike}
                className="flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/20"
              >
                <Flame className="h-3 w-3" />
                +300
              </button>
            </>
          )}

          {!isRunning ? (
            <button
              onClick={() => runSimulation()}
              className="flex items-center gap-1 rounded-md bg-emerald-500 px-3 py-1 text-[11px] font-bold text-zinc-950 transition hover:bg-emerald-400"
            >
              <Play className="h-3 w-3 fill-current" />
              Run
            </button>
          ) : (
            <button
              onClick={stopSimulation}
              className="flex items-center gap-1 rounded-md bg-red-600 px-3 py-1 text-[11px] font-bold text-white transition hover:bg-red-500"
            >
              <Pause className="h-3 w-3 fill-current" />
              Pause
            </button>
          )}
        </div>
      </header>

      {/* 2. 3-ZONE BODY */}
      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        {/* LEFT SIDEBAR */}
        <aside className="order-3 flex w-full shrink-0 flex-col gap-3 border-t border-zinc-800/90 bg-[#0B0E14] p-3 pb-8 lg:order-1 lg:w-64 lg:overflow-y-auto lg:border-t-0 lg:border-r lg:pb-12">
          <div>
            <p className="mb-2 px-1 font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Service Catalog
            </p>
            <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
              {SIDEBAR_COMPONENTS.map((item) => (
                <button
                  key={item.kind}
                  onClick={() => addComponent(item.kind)}
                  className={`group flex w-full items-center justify-between rounded-lg border border-zinc-800/90 bg-[#111520] px-2.5 py-1.5 text-left transition ${item.hoverBorder}`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${item.iconBg}`}
                    >
                      {item.icon}
                    </span>
                    <div>
                      <p className="text-xs font-semibold leading-tight text-zinc-100">
                        {item.title}
                      </p>
                      <p className="text-[10px] leading-tight text-zinc-500">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                  <span className="hidden h-5 w-5 items-center justify-center rounded border border-zinc-800 bg-zinc-900 text-zinc-400 transition group-hover:border-zinc-600 group-hover:text-white sm:flex">
                    <Plus className="h-3 w-3" />
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div
            className={`rounded-xl p-[1.5px] transition-all duration-300 ${
              isGenerating
                ? "ai-gradient-border-fast shadow-[0_0_28px_rgba(56,189,248,0.45)]"
                : "ai-gradient-border shadow-[0_0_16px_rgba(99,102,241,0.18)]"
            }`}
          >
            <div className="rounded-[10.5px] bg-[#0B0F1A] p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <Sparkles
                    className={`h-3.5 w-3.5 ${
                      isGenerating
                        ? "animate-spin text-cyan-300"
                        : "text-sky-400"
                    }`}
                  />
                  AI Architect
                </span>
                <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-2 py-0.5 font-mono text-[9px] font-bold text-sky-300">
                  {isGenerating ? "THINKING..." : "COPILOT"}
                </span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAIPrompt(aiPrompt);
                }}
                className="mt-2 space-y-2"
              >
                <textarea
                  rows={2}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder='e.g. "Zomato API 900 req/s with WAF"'
                  className="w-full resize-none rounded-lg border border-zinc-800 bg-black/60 p-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-sky-400/60"
                />
                <button
                  type="submit"
                  disabled={isGenerating || !aiPrompt.trim()}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold text-zinc-950 transition disabled:opacity-50 ${
                    isGenerating
                      ? "ai-gradient-border-fast text-white"
                      : "bg-gradient-to-r from-sky-400 via-indigo-300 to-amber-300 hover:brightness-110"
                  }`}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Synthesizing...
                    </>
                  ) : (
                    <>
                      <Zap className="h-3.5 w-3.5 fill-current" />
                      Generate Architecture
                    </>
                  )}
                </button>
              </form>

              {aiError && (
                <p className="mt-2 rounded-lg border border-red-500/40 bg-red-950/80 p-2 text-[11px] text-red-300">
                  {aiError}
                </p>
              )}

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {QUICK_AI_PROMPTS.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => runAIPrompt(q.prompt)}
                    className="truncate rounded-md border border-zinc-800 bg-zinc-900/90 px-2 py-1 text-[10px] text-zinc-300 transition hover:border-sky-400/40 hover:text-white"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* CENTER CANVAS */}
        <main className="relative order-1 h-[340px] w-full shrink-0 bg-[#080A0F] lg:order-2 lg:h-auto lg:min-w-0 lg:flex-1">
          <div
            className={`pointer-events-none absolute inset-0 transition-all duration-700 ${bgGlow}`}
          />

          <div className="pointer-events-none absolute top-3 right-3 left-3 z-10 flex items-center justify-between gap-2 lg:right-4 lg:left-4">
            <div className="flex items-center gap-2 rounded-md border border-zinc-800 bg-[#0B0E14]/90 px-2.5 py-1 backdrop-blur-md">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              <span className="font-mono text-[10px] font-semibold tracking-wider text-zinc-300">
                {region.toUpperCase()} • {nodes.length} SERVICES • {edges.length} ROUTES
              </span>
            </div>

            <div className="hidden items-center gap-2 rounded-full border border-zinc-800 bg-[#0B0E14]/90 px-3.5 py-1 text-[11px] font-medium text-zinc-300 backdrop-blur-md xl:flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  telemetry.crashedCount > 0
                    ? "bg-red-500"
                    : activePreset === "queue"
                    ? "bg-purple-400"
                    : activePreset === "ddos"
                    ? "bg-cyan-400"
                    : activePreset === "spike"
                    ? "bg-amber-400"
                    : "bg-emerald-400"
                }`}
              />
              <span>
                {telemetry.crashedCount > 0
                  ? `Incident Active: ${telemetry.crashedCount} Service(s) Overloaded — Click Auto-Scale`
                  : activePreset === "queue"
                  ? "Kafka Queue Active — Buffering Burst Traffic Safely"
                  : activePreset === "ddos"
                  ? "Edge WAF Active — Mitigating 3,000 req/s Botnet Flood"
                  : activePreset === "spike"
                  ? "Peak Traffic Surge — Evaluating 900 req/s Cache Shield"
                  : activePreset === "scaled"
                  ? "Multi-Node HA Cluster — Balanced & Fault-Tolerant"
                  : "Custom Cloud Topology — Live Traffic Simulation"}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {isMobile && (
                <button
                  onClick={() => setMobilePan((p) => !p)}
                  className={`pointer-events-auto flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[10px] font-semibold backdrop-blur-md transition ${
                    mobilePan
                      ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                      : "border-zinc-800 bg-[#0B0E14]/90 text-zinc-300"
                  }`}
                >
                  <Move className="h-3 w-3" />
                  {mobilePan ? "Lock Scroll" : "Pan Map"}
                </button>
              )}

              <button
                onClick={() => fitView({ padding: 0.22, duration: 350 })}
                className="pointer-events-auto flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#0B0E14]/90 px-2.5 py-1 font-mono text-[10px] font-semibold text-zinc-300 backdrop-blur-md transition hover:border-zinc-600 hover:text-white"
              >
                <Maximize2 className="h-3 w-3" />
                Fit View
              </button>
            </div>
          </div>

          {isGenerating && (
            <div className="pointer-events-none absolute top-14 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full p-[1.5px] ai-gradient-border-fast shadow-[0_0_30px_rgba(56,189,248,0.5)]">
              <div className="flex items-center gap-2 rounded-full bg-[#090D18] px-4 py-1.5 text-xs font-semibold text-white">
                <Sparkles className="h-3.5 w-3.5 animate-pulse text-sky-300" />
                AI Architect is synthesizing cloud topology...
              </div>
            </div>
          )}

          <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-zinc-800 bg-[#0B0E14]/85 px-2.5 py-1 font-mono text-[10px] text-zinc-500 backdrop-blur-md sm:block">
            Drag services • Connect ports • Backspace to remove
          </div>

          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            minZoom={0.25}
            maxZoom={2}
            preventScrolling={false}
            panOnDrag={!isMobile || mobilePan}
            zoomOnPinch={!isMobile || mobilePan}
            className={!isMobile || mobilePan ? "" : "[&_.react-flow__pane]:!touch-pan-y"}
            defaultEdgeOptions={{
              style: { stroke: "#52525b", strokeWidth: 2 },
            }}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodesDelete={(deleted) => {
              if (!isRunning) return;
              const deletedIds = new Set(deleted.map((d) => d.id));
              const remainingNodes = nodes.filter((n) => !deletedIds.has(n.id));
              const remainingEdges = edges.filter(
                (e) => !deletedIds.has(e.source) && !deletedIds.has(e.target)
              );
              if (remainingNodes.length === 0) stopSimulation();
              else runSimulation(remainingNodes, remainingEdges, "[EDIT] Removed service node.");
            }}
            onEdgesDelete={(deleted) => {
              if (!isRunning) return;
              const deletedIds = new Set(deleted.map((d) => d.id));
              const remainingEdges = edges.filter((e) => !deletedIds.has(e.id));
              runSimulation(nodes, remainingEdges, "[EDIT] Removed route connection.");
            }}
            onConnect={onConnect}
            onNodeClick={(_, node) => {
              setSelectedNodeId(node.id);
              setRightMode("settings");
            }}
            onPaneClick={() => setSelectedNodeId(null)}
            style={{ background: "transparent" }}
            fitView
            fitViewOptions={{ padding: 0.22 }}
          >
            <Background
              id="minor-grid"
              gap={24}
              color="#121620"
              variant={BackgroundVariant.Lines}
            />
            <Background
              id="major-grid"
              gap={120}
              color="#1B2130"
              variant={BackgroundVariant.Lines}
            />
            <Controls className="!bottom-3 !left-3 !rounded-lg !border !border-zinc-800 !bg-[#0B0E14]/95 [&>button]:!border-zinc-800 [&>button]:!bg-transparent [&>button]:!text-zinc-300 hover:[&>button]:!bg-zinc-800" />
          </ReactFlow>
        </main>

        {/* RIGHT SIDEBAR */}
        <aside className="order-2 flex w-full shrink-0 flex-col border-t border-zinc-800/90 bg-[#0B0E14] lg:order-3 lg:w-76 lg:border-t-0 lg:border-l">
          <div className="border-b border-zinc-800/90 p-3.5">
            <div className="flex items-center justify-between pb-2.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                Observability
              </span>
              {!isRunning ? (
                <span className="rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 font-mono text-[10px] font-bold text-zinc-400">
                  PAUSED
                </span>
              ) : telemetry.crashedCount > 0 ? (
                <span className="flex items-center gap-1 rounded bg-red-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                  <AlertTriangle className="h-3 w-3" />
                  {telemetry.crashedCount} CRITICAL
                </span>
              ) : (
                <span className="flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                  SLA 99.98%
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-lg border border-zinc-800 bg-[#111520] p-2.5 tabular-nums">
              <div>
                <p className="font-mono text-[10px] text-zinc-500">THROUGHPUT</p>
                <p className="whitespace-nowrap font-mono text-sm font-bold text-white">
                  {telemetry.totalTraffic} req/s
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                  <ShieldCheck className="h-3 w-3" />
                  {telemetry.crashedCount > 0
                    ? "AVAILABILITY"
                    : telemetry.totalBlocked > 0
                    ? "MITIGATED"
                    : telemetry.totalQueued > 0
                    ? "QUEUED"
                    : "AVAILABILITY"}
                </p>
                <p
                  className={`whitespace-nowrap font-mono text-sm font-bold ${
                    telemetry.crashedCount > 0
                      ? "text-red-400"
                      : telemetry.totalBlocked > 0
                      ? "text-cyan-400"
                      : telemetry.totalQueued > 0
                      ? "text-purple-300"
                      : "text-emerald-400"
                  }`}
                >
                  {telemetry.crashedCount > 0
                    ? telemetry.successRate
                    : telemetry.totalBlocked > 0
                    ? `${telemetry.totalBlocked} req/s`
                    : telemetry.totalQueued > 0
                    ? `${telemetry.totalQueued} msgs`
                    : telemetry.successRate}
                </p>
              </div>
            </div>

            <div className="mt-2.5 rounded-lg border border-zinc-800 bg-[#111520] p-2.5">
              <div className="flex items-center justify-between tabular-nums">
                <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                  <Gauge className="h-3 w-3" /> P95 LATENCY
                </span>
                <span
                  className={`whitespace-nowrap font-mono text-xs font-bold ${
                    telemetry.crashedCount > 0 ? "text-red-400" : "text-emerald-400"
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

          <div className="grid grid-cols-2 border-b border-zinc-800/90 bg-zinc-950/60 p-1">
            <button
              onClick={() => setRightMode("advisor")}
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 font-mono text-[11px] font-semibold transition ${
                rightMode === "advisor"
                  ? "bg-zinc-800 text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
              Diagnostics
            </button>
            <button
              onClick={() => setRightMode("settings")}
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 font-mono text-[11px] font-semibold transition ${
                rightMode === "settings"
                  ? "bg-zinc-800 text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Sliders className="h-3.5 w-3.5 text-sky-400" />
              Node Config
            </button>
          </div>

          <div className="max-h-48 overflow-y-auto border-b border-zinc-800/90 p-3.5">
            {rightMode === "advisor" ? (
           <div className="space-y-2">
             {!isRunning ? (
               <div className="rounded-lg border border-zinc-700 bg-zinc-900/70 p-2.5 text-xs leading-relaxed text-zinc-400">
                 Simulation paused. Click <strong>Run</strong> to test live traffic.
               </div>
             ) : autoFixes.length === 0 ? (
                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2.5 text-xs leading-relaxed text-emerald-300">
                    All services healthy. Try <strong>Kafka Queue</strong> or{" "}
                    <strong>Fault</strong> to test resilience.
                  </div>
                ) : (
                  <>
                    <button
                      onClick={autoScaleFix}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      Auto-Scale Capacity
                    </button>
                    <ul className="space-y-1.5">
                      {autoFixes.map((fix, i) => (
                        <li
                          key={i}
                          className="rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-[11px] text-red-200"
                        >
                          {fix}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            ) : !selectedNode ? (
              <p className="text-xs leading-relaxed text-zinc-400">
                Select any service node on the topology canvas to adjust capacity or
                simulate instance failure.
              </p>
            ) : (
              <div className="space-y-2.5">
                <p className="font-mono text-xs font-bold text-white">
                  {selectedNode.data.name}
                </p>

                {selectedNode.data.kind !== "balancer" && (
                  <div>
                    <label className="block font-mono text-[10px] text-zinc-400">
                      {selectedNode.data.kind === "users"
                        ? "INGRESS RATE"
                        : selectedNode.data.kind === "firewall"
                        ? "WAF RATE LIMIT"
                        : selectedNode.data.kind === "queue"
                        ? "QUEUE DRAIN RATE"
                        : selectedNode.data.kind === "cache"
                        ? "CACHE HIT RATIO"
                        : "MAX CAPACITY"}
                    </label>
                    <div className="mt-0.5 font-mono text-xl font-bold text-emerald-400 tabular-nums">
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
                          ? Math.max(4000, selectedNode.data.limit)
                          : Math.max(2000, selectedNode.data.limit)
                      }
                      step={selectedNode.data.kind === "cache" ? 5 : 20}
                      value={selectedNode.data.limit}
                      onChange={(e) =>
                        updateSelectedLimit(Number(e.target.value))
                      }
                      className="mt-1.5 w-full accent-emerald-400"
                    />
                  </div>
                )}

                {selectedNode.data.kind !== "users" && (
                  <button
                    onClick={toggleSelectedKill}
                    className={`flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-xs font-bold transition ${
                      selectedNode.data.killed
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                        : "border-red-500/40 bg-red-600/15 text-red-400 hover:bg-red-600/25"
                    }`}
                  >
                    {selectedNode.data.killed ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" /> Restore Instance
                      </>
                    ) : (
                      <>
                        <PowerOff className="h-3.5 w-3.5" /> Terminate Instance
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex min-h-[160px] flex-1 flex-col p-3.5 lg:min-h-0">
            <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              <Terminal className="h-3.5 w-3.5 text-emerald-400" />
              System Event Stream
            </p>
            <div className="flex-1 space-y-1.5 overflow-y-auto rounded-lg border border-zinc-800 bg-black/60 p-2.5 font-mono text-[10.5px] leading-relaxed">
              {incidentLogs.map((log, idx) => {
                const logColor =
                  log.includes("[CRIT]") || log.includes("[DOWN]") || log.includes("[FAULT]")
                    ? "text-red-400"
                    : log.includes("[QUEUE]")
                    ? "text-purple-300"
                    : log.includes("[SHIELD]") || log.includes("[WAF]")
                    ? "text-cyan-300"
                    : log.includes("[AI]")
                    ? "text-sky-300"
                    : log.includes("[WARN]") || log.includes("[SPIKE]")
                    ? "text-amber-300"
                    : log.includes("[OK]") || log.includes("[AUTOSCALE]") || log.includes("[RESTORE]")
                    ? "text-emerald-400"
                    : "text-zinc-300";
                return (
                  <p key={idx} className={logColor}>
                    {log}
                  </p>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <ReactFlowProvider>
      <EnterpriseDashboard />
    </ReactFlowProvider>
  );
}