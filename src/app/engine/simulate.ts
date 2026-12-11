import type { Edge } from "@xyflow/react";
import type { HealthStatus, SystemNode } from "../types/arch";

export function calculateSimulation(currentNodes: SystemNode[], currentEdges: Edge[]) {
  const nodeMap = new Map(currentNodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, string[]>();
  const indegree = new Map<string, number>();
  const loadMap = new Map<string, number>();

  const logs: string[] = [];
  const fixes: string[] = [];

  currentNodes.forEach((n) => {
    outgoing.set(n.id, []);
    indegree.set(n.id, 0);
    loadMap.set(n.id, n.data.kind === "users" && !n.data.killed ? n.data.limit : 0);
  });

  currentEdges.forEach((e) => {
    if (nodeMap.has(e.source) && nodeMap.has(e.target)) {
      outgoing.get(e.source)!.push(e.target);
      indegree.set(e.target, (indegree.get(e.target) ?? 0) + 1);
    }
  });

  const queue: string[] = [];
  indegree.forEach((deg, id) => {
    if (deg === 0) queue.push(id);
  });

  const visited = new Set<string>();
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);

    const node = nodeMap.get(id)!;
    const incoming = loadMap.get(id) ?? 0;
    const targets = outgoing.get(id) ?? [];

    const outgoingTraffic = node.data.killed
      ? 0
      : node.data.kind === "firewall"
      ? Math.min(incoming, node.data.limit)
      : node.data.kind === "cache"
      ? Math.round(incoming * (1 - node.data.limit / 100))
      : incoming;

    if (node.data.killed) {
      logs.push(`💀 ${node.data.name} TERMINATED — 0 req/s forwarded.`);
    }

    if (targets.length > 0) {
      if (node.data.kind === "balancer" && !node.data.killed) {
        const aliveTargets = targets.filter((tid) => !nodeMap.get(tid)?.data.killed);
        if (aliveTargets.length > 0) {
          const perTarget = Math.round(outgoingTraffic / aliveTargets.length);
          if (incoming > 0) {
            logs.push(
              `⚖️ ${node.data.name} distributed ${incoming} req/s → ${aliveTargets.length} node(s) (${perTarget} each).`
            );
          }
          aliveTargets.forEach((tid) => {
            loadMap.set(tid, (loadMap.get(tid) ?? 0) + perTarget);
          });
        } else if (incoming > 0) {
          logs.push(`🚨 ${node.data.name} has NO healthy upstream targets!`);
          fixes.push("Revive an instance or attach a new Backend Server.");
        }
      } else {
        targets.forEach((tid) => {
          loadMap.set(tid, (loadMap.get(tid) ?? 0) + outgoingTraffic);
        });
      }

      targets.forEach((targetId) => {
        const nextDeg = (indegree.get(targetId) ?? 1) - 1;
        indegree.set(targetId, nextDeg);
        if (nextDeg <= 0) queue.push(targetId);
      });
    }
  }

  const updatedNodes: SystemNode[] = currentNodes.map((n) => {
    const load = loadMap.get(n.id) ?? 0;
    let blocked = 0;
    let status: HealthStatus = "idle";

    if (n.data.killed) {
      status = "killed";
    } else if (n.data.kind === "users") {
      status = "healthy";
    } else if (load === 0) {
      status = "idle";
    } else if (n.data.kind === "firewall") {
      blocked = Math.max(0, load - n.data.limit);
      status = blocked > 0 ? "blocking" : "healthy";
      if (blocked > 0) {
        logs.push(
          `🛡️ ${n.data.name} MITIGATED ${blocked} excess req/s (forwarded ${n.data.limit} req/s).`
        );
      } else {
        logs.push(`🛡️ ${n.data.name} passed ${load} valid req/s.`);
      }
    } else if (n.data.kind === "balancer") {
      const aliveTargets = (outgoing.get(n.id) ?? []).filter(
        (tid) => !nodeMap.get(tid)?.data.killed
      );
      status = aliveTargets.length === 0 ? "crashed" : "healthy";
    } else if (n.data.kind === "cache") {
      status = "healthy";
      logs.push(
        `⚡ ${n.data.name} hit ${n.data.limit}% (forwarded ${Math.round(
          load * (1 - n.data.limit / 100)
        )} req/s).`
      );
    } else {
      if (load > n.data.limit) {
        status = "crashed";
        logs.push(
          `🔥 OUTAGE: ${n.data.name} overloaded at ${load} req/s (Cap: ${n.data.limit}).`
        );
        if (n.data.kind === "server") {
          fixes.push(
            `${n.data.name}: Place an Edge WAF in front, add +1 Server, or scale to ${load}+ req/s.`
          );
        } else {
          fixes.push(
            `${n.data.name}: Add Redis Cache in front or scale DB capacity to ${load}+ req/s.`
          );
        }
      } else if (load >= n.data.limit * 0.8) {
        status = "warning";
        logs.push(`⚠️ HIGH LOAD: ${n.data.name} at ${load}/${n.data.limit} req/s.`);
      } else {
        status = "healthy";
      }
    }

    return { ...n, data: { ...n.data, load, blocked, status } };
  });

  if (fixes.length === 0 && logs.length > 0) {
    logs.push("✅ All services operating within SLA latency thresholds.");
  }

  const updatedMap = new Map(updatedNodes.map((n) => [n.id, n]));
  const updatedEdges: Edge[] = currentEdges.map((e) => {
    const src = updatedMap.get(e.source);
    const tgt = updatedMap.get(e.target);

    if (src?.data.killed || tgt?.data.killed) {
      return {
        ...e,
        animated: false,
        style: { stroke: "#3f3f46", strokeWidth: 2, strokeDasharray: "5 5" },
      };
    }

    const targetStatus = tgt?.data.status;
    const stroke =
      targetStatus === "crashed"
        ? "#ef4444"
        : targetStatus === "blocking"
        ? "#06b6d4"
        : targetStatus === "warning"
        ? "#f59e0b"
        : targetStatus === "healthy"
        ? "#10b981"
        : "#52525b";
    return { ...e, animated: true, style: { stroke, strokeWidth: 2.5 } };
  });

  let worstRatio = 0;
  let crashedCount = 0;
  let warningCount = 0;
  updatedNodes.forEach((n) => {
    if (n.data.status === "crashed") crashedCount++;
    if (n.data.status === "warning") warningCount++;
    if (
      !n.data.killed &&
      (n.data.kind === "server" || n.data.kind === "database") &&
      n.data.load > 0
    ) {
      const ratio = n.data.load / Math.max(1, n.data.limit);
      if (ratio > worstRatio) worstRatio = ratio;
    }
  });

  const latencyMs =
    crashedCount > 0
      ? Math.round(350 + worstRatio * 220)
      : warningCount > 0
      ? Math.round(75 + worstRatio * 40)
      : Math.round(22 + updatedNodes.length * 4);

  return { updatedNodes, updatedEdges, logs, fixes, latencyMs };
}