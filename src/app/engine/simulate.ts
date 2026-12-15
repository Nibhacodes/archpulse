import type { Edge } from "@xyflow/react";
import type { HealthStatus, SystemNode } from "../types/arch";

export function calculateSimulation(
  currentNodes: SystemNode[],
  currentEdges: Edge[],
  timestamp = "READY",
  trafficMultiplier = 1
) {
  const nodeMap = new Map(currentNodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, string[]>();
  const indegree = new Map<string, number>();
  const loadMap = new Map<string, number>();
  const queuedMap = new Map<string, number>();

  const logs: string[] = [];
  const fixes: string[] = [];

  currentNodes.forEach((n) => {
    outgoing.set(n.id, []);
    indegree.set(n.id, 0);
    const initialTraffic =
      n.data.kind === "users" && !n.data.killed
        ? Math.max(10, Math.round(n.data.limit * trafficMultiplier))
        : 0;
    loadMap.set(n.id, initialTraffic);
    queuedMap.set(n.id, 0);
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

    let outgoingTraffic = incoming;
    if (node.data.killed) {
      outgoingTraffic = 0;
      logs.push(`${timestamp} [DOWN] ${node.data.name} unreachable (0 req/s).`);
    } else if (node.data.kind === "firewall") {
      outgoingTraffic = Math.min(incoming, node.data.limit);
    } else if (node.data.kind === "queue") {
      const prevQueued = node.data.queued ?? 0;
      const totalWaiting = incoming + prevQueued;
      outgoingTraffic = Math.min(totalWaiting, node.data.limit);
      queuedMap.set(node.id, Math.max(0, totalWaiting - outgoingTraffic));
    } else if (node.data.kind === "cache") {
      outgoingTraffic = Math.round(incoming * (1 - node.data.limit / 100));
    }

    if (targets.length > 0) {
      if (node.data.kind === "balancer" && !node.data.killed) {
        const aliveTargets = targets.filter((tid) => !nodeMap.get(tid)?.data.killed);
        if (aliveTargets.length > 0) {
          const perTarget = Math.round(outgoingTraffic / aliveTargets.length);
          if (incoming > 0) {
            logs.push(
              `${timestamp} [ROUTE] ${node.data.name} balanced ${incoming} req/s -> ${aliveTargets.length} targets (${perTarget}/ea).`
            );
          }
          aliveTargets.forEach((tid) => {
            loadMap.set(tid, (loadMap.get(tid) ?? 0) + perTarget);
          });
        } else if (incoming > 0) {
          logs.push(`${timestamp} [CRIT] ${node.data.name}: 503 No healthy upstream.`);
          fixes.push(`${node.data.name}: Restore an offline instance or attach a Compute Node.`);
        }
      } else {
        if (targets.length > 1 && outgoingTraffic > 0 && !node.data.killed) {
          fixes.push(
            `${node.data.name} splits to ${targets.length} targets without a Load Balancer — insert an Application LB.`
          );
        }
        targets.forEach((tid) => {
          loadMap.set(tid, (loadMap.get(tid) ?? 0) + outgoingTraffic);
        });
      }

      targets.forEach((targetId) => {
        const nextDeg = (indegree.get(targetId) ?? 1) - 1;
        indegree.set(targetId, nextDeg);
        if (nextDeg <= 0) queue.push(targetId);
      });
    } else if (node.data.kind === "balancer" && !node.data.killed && incoming > 0) {
      logs.push(`${timestamp} [CRIT] ${node.data.name} has 0 connected servers.`);
      fixes.push(`${node.data.name}: Connect at least one Compute Node to its right port.`);
    }
  }

  // Detect circular loop wires (cycles)
  if (visited.size < currentNodes.length) {
    logs.push(`${timestamp} [WARN] Circular loop detected in routing wires.`);
    fixes.push("Circular loop detected: Remove backward wire creating a cycle.");
  }

  const updatedNodes: SystemNode[] = currentNodes.map((n) => {
    const load = loadMap.get(n.id) ?? 0;
    const queued = queuedMap.get(n.id) ?? 0;
    let blocked = 0;
    let status: HealthStatus = "idle";

    if (n.data.killed) {
      status = "killed";
      if (load > 0) {
        fixes.push(`${n.data.name} is offline and dropping ${load} req/s. Click Restore.`);
      }
    } else if (n.data.kind === "users") {
      status = "healthy";
    } else if (load === 0 && queued === 0) {
      status = "idle";
    } else if (n.data.kind === "firewall") {
      blocked = Math.max(0, load - n.data.limit);
      status = blocked > 0 ? "blocking" : "healthy";
      if (blocked > 0) {
        logs.push(
          `${timestamp} [SHIELD] ${n.data.name} dropped ${blocked} req/s (limit ${n.data.limit}).`
        );
      } else {
        logs.push(`${timestamp} [WAF] ${n.data.name} passed ${load} req/s.`);
      }
    } else if (n.data.kind === "queue") {
      const maxBuffer = n.data.limit * 8;
      if (queued > maxBuffer) {
        status = "crashed";
        logs.push(
          `${timestamp} [CRIT] ${n.data.name} buffer overflow (${queued}/${maxBuffer} msgs).`
        );
        fixes.push(
          `${n.data.name}: Increase consumer drain rate above ${load} req/s.`
        );
      } else if (queued > 0) {
        status = "buffering";
        logs.push(
          `${timestamp} [QUEUE] ${n.data.name} buffering ${queued} msgs (draining ${n.data.limit}/s).`
        );
      } else {
        status = "healthy";
        logs.push(`${timestamp} [QUEUE] ${n.data.name} draining ${load} req/s (0 backlog).`);
      }
    } else if (n.data.kind === "balancer") {
      const aliveTargets = (outgoing.get(n.id) ?? []).filter(
        (tid) => !nodeMap.get(tid)?.data.killed
      );
      status = aliveTargets.length === 0 ? "crashed" : "healthy";
    } else if (n.data.kind === "cache") {
      status = "healthy";
      logs.push(
        `${timestamp} [CACHE] ${n.data.name} hit ${n.data.limit}% (${Math.round(
          load * (1 - n.data.limit / 100)
        )} req/s miss).`
      );
    } else {
      if (load > n.data.limit) {
        status = "crashed";
        logs.push(
          `${timestamp} [CRIT] ${n.data.name} saturated at ${load}/${n.data.limit} req/s.`
        );
        if (n.data.kind === "server") {
          fixes.push(
            `${n.data.name}: Place Kafka Queue / Edge WAF upstream, or scale to ${load}+ req/s.`
          );
        } else {
          fixes.push(
            `${n.data.name}: Add Redis read-cache or scale DB IOPS to ${load}+ req/s.`
          );
        }
      } else if (load >= n.data.limit * 0.8) {
        status = "warning";
        logs.push(`${timestamp} [WARN] ${n.data.name} load at ${load}/${n.data.limit} req/s.`);
      } else {
        status = "healthy";
      }
    }

    return { ...n, data: { ...n.data, load, blocked, queued, status } };
  });

  if (fixes.length === 0 && logs.length > 0) {
    logs.push(`${timestamp} [OK] All services operating within SLA targets.`);
  }

  const updatedMap = new Map(updatedNodes.map((n) => [n.id, n]));
  const updatedEdges: Edge[] = currentEdges.map((e) => {
    const src = updatedMap.get(e.source);
    const tgt = updatedMap.get(e.target);

    if (src?.data.killed || tgt?.data.killed) {
      return {
        ...e,
        animated: false,
        style: { stroke: "#3f3f46", strokeWidth: 1.8, strokeDasharray: "5 5" },
      };
    }

    const targetStatus = tgt?.data.status;
    const stroke =
      targetStatus === "crashed"
        ? "#ef4444"
        : targetStatus === "buffering"
        ? "#a855f7"
        : targetStatus === "blocking"
        ? "#06b6d4"
        : targetStatus === "warning"
        ? "#f59e0b"
        : targetStatus === "healthy"
        ? "#10b981"
        : "#52525b";
    return { ...e, animated: true, style: { stroke, strokeWidth: 2 } };
  });

  let worstRatio = 0;
  let crashedCount = 0;
  let deadDroppedCount = 0;
  let warningCount = 0;

  updatedNodes.forEach((n) => {
    if (n.data.status === "crashed") crashedCount++;
    if (n.data.killed && n.data.load > 0) deadDroppedCount++;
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
    deadDroppedCount > 0
      ? 999
      : crashedCount > 0
      ? Math.round(350 + worstRatio * 220)
      : warningCount > 0
      ? Math.round(75 + worstRatio * 40)
      : Math.round(20 + updatedNodes.length * 4 + Math.round((trafficMultiplier - 1) * 40));

  return { updatedNodes, updatedEdges, logs, fixes, latencyMs };
}