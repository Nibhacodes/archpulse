import type { Node } from "@xyflow/react";

export type ComponentKind =
  | "users"
  | "firewall"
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
  | "blocking";

export type PanelTab = "settings" | "advisor" | "logs";

export type SystemNodeData = {
  kind: ComponentKind;
  name: string;
  limit: number;
  load: number;
  blocked?: number;
  status: HealthStatus;
  killed?: boolean;
};

export type SystemNode = Node<SystemNodeData, "system">;

export const VALID_KINDS: ComponentKind[] = [
  "users",
  "firewall",
  "balancer",
  "server",
  "cache",
  "database",
];