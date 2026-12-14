import type { Node } from "@xyflow/react";

export type ComponentKind =
  | "users"
  | "firewall"
  | "queue"
  | "balancer"
  | "server"
  | "cache"
  | "database";

export type HealthStatus =
  | "idle"
  | "healthy"
  | "warning"
  | "crashed"
  | "killed"
  | "blocking"
  | "buffering";

export type PanelTab = "settings" | "advisor" | "logs";

export type SystemNodeData = {
  kind: ComponentKind;
  name: string;
  limit: number;
  load: number;
  blocked?: number;
  queued?: number;
  status: HealthStatus;
  killed?: boolean;
};

export type SystemNode = Node<SystemNodeData, "system">;

export const VALID_KINDS: ComponentKind[] = [
  "users",
  "firewall",
  "queue",
  "balancer",
  "server",
  "cache",
  "database",
];