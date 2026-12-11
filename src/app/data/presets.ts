import type { Edge } from "@xyflow/react";
import type { ComponentKind, SystemNode } from "../types/arch";

export const DEFAULT_LIMITS: Record<ComponentKind, { name: string; limit: number }> = {
  users: { name: "Users", limit: 300 },
  firewall: { name: "Edge WAF", limit: 450 },
  balancer: { name: "Load Balancer", limit: 1000 },
  server: { name: "Server", limit: 160 },
  cache: { name: "Redis Cache", limit: 85 },
  database: { name: "Database", limit: 80 },
};

export const PRESETS: Record<
  "crash" | "scaled" | "spike" | "ddos",
  { nodes: SystemNode[]; edges: Edge[] }
> = {
  crash: {
    nodes: [
      {
        id: "users-1",
        type: "system",
        position: { x: 80, y: 210 },
        data: { kind: "users", name: "Users", limit: 400, load: 0, status: "idle" },
      },
      {
        id: "server-1",
        type: "system",
        position: { x: 400, y: 210 },
        data: { kind: "server", name: "Server 1", limit: 120, load: 0, status: "idle" },
      },
      {
        id: "db-1",
        type: "system",
        position: { x: 720, y: 210 },
        data: { kind: "database", name: "Database 1", limit: 80, load: 0, status: "idle" },
      },
    ],
    edges: [
      { id: "e1", source: "users-1", target: "server-1" },
      { id: "e2", source: "server-1", target: "db-1" },
    ],
  },
  scaled: {
    nodes: [
      {
        id: "u1",
        type: "system",
        position: { x: 60, y: 210 },
        data: { kind: "users", name: "Users", limit: 360, load: 0, status: "idle" },
      },
      {
        id: "lb1",
        type: "system",
        position: { x: 340, y: 210 },
        data: { kind: "balancer", name: "Load Balancer", limit: 1000, load: 0, status: "idle" },
      },
      {
        id: "s1",
        type: "system",
        position: { x: 640, y: 70 },
        data: { kind: "server", name: "Server 1", limit: 160, load: 0, status: "idle" },
      },
      {
        id: "s2",
        type: "system",
        position: { x: 640, y: 210 },
        data: { kind: "server", name: "Server 2", limit: 160, load: 0, status: "idle" },
      },
      {
        id: "s3",
        type: "system",
        position: { x: 640, y: 350 },
        data: { kind: "server", name: "Server 3", limit: 160, load: 0, status: "idle" },
      },
      {
        id: "c1",
        type: "system",
        position: { x: 940, y: 210 },
        data: { kind: "cache", name: "Redis Cache", limit: 85, load: 0, status: "idle" },
      },
      {
        id: "d1",
        type: "system",
        position: { x: 1200, y: 210 },
        data: { kind: "database", name: "Database 1", limit: 80, load: 0, status: "idle" },
      },
    ],
    edges: [
      { id: "e-u-lb", source: "u1", target: "lb1" },
      { id: "e-lb-s1", source: "lb1", target: "s1" },
      { id: "e-lb-s2", source: "lb1", target: "s2" },
      { id: "e-lb-s3", source: "lb1", target: "s3" },
      { id: "e-s1-c", source: "s1", target: "c1" },
      { id: "e-s2-c", source: "s2", target: "c1" },
      { id: "e-s3-c", source: "s3", target: "c1" },
      { id: "e-c-d", source: "c1", target: "d1" },
    ],
  },
  spike: {
    nodes: [
      {
        id: "u1",
        type: "system",
        position: { x: 60, y: 200 },
        data: { kind: "users", name: "Flash Sale Traffic", limit: 900, load: 0, status: "idle" },
      },
      {
        id: "lb1",
        type: "system",
        position: { x: 350, y: 200 },
        data: { kind: "balancer", name: "Load Balancer", limit: 1000, load: 0, status: "idle" },
      },
      {
        id: "s1",
        type: "system",
        position: { x: 650, y: 115 },
        data: { kind: "server", name: "Server 1", limit: 300, load: 0, status: "idle" },
      },
      {
        id: "s2",
        type: "system",
        position: { x: 650, y: 285 },
        data: { kind: "server", name: "Server 2", limit: 300, load: 0, status: "idle" },
      },
      {
        id: "c1",
        type: "system",
        position: { x: 950, y: 200 },
        data: { kind: "cache", name: "Redis Cache", limit: 85, load: 0, status: "idle" },
      },
      {
        id: "d1",
        type: "system",
        position: { x: 1210, y: 200 },
        data: { kind: "database", name: "Database 1", limit: 120, load: 0, status: "idle" },
      },
    ],
    edges: [
      { id: "e-u-lb", source: "u1", target: "lb1" },
      { id: "e-lb-s1", source: "lb1", target: "s1" },
      { id: "e-lb-s2", source: "lb1", target: "s2" },
      { id: "e-s1-c", source: "s1", target: "c1" },
      { id: "e-s2-c", source: "s2", target: "c1" },
      { id: "e-c-d", source: "c1", target: "d1" },
    ],
  },
  ddos: {
    nodes: [
      {
        id: "u1",
        type: "system",
        position: { x: 40, y: 210 },
        data: { kind: "users", name: "DDoS Flood", limit: 3000, load: 0, status: "idle" },
      },
      {
        id: "fw1",
        type: "system",
        position: { x: 300, y: 210 },
        data: { kind: "firewall", name: "Edge WAF", limit: 450, load: 0, status: "idle" },
      },
      {
        id: "lb1",
        type: "system",
        position: { x: 560, y: 210 },
        data: { kind: "balancer", name: "Load Balancer", limit: 1000, load: 0, status: "idle" },
      },
      {
        id: "s1",
        type: "system",
        position: { x: 820, y: 70 },
        data: { kind: "server", name: "Server 1", limit: 200, load: 0, status: "idle" },
      },
      {
        id: "s2",
        type: "system",
        position: { x: 820, y: 210 },
        data: { kind: "server", name: "Server 2", limit: 200, load: 0, status: "idle" },
      },
      {
        id: "s3",
        type: "system",
        position: { x: 820, y: 350 },
        data: { kind: "server", name: "Server 3", limit: 200, load: 0, status: "idle" },
      },
      {
        id: "c1",
        type: "system",
        position: { x: 1080, y: 210 },
        data: { kind: "cache", name: "Redis Cache", limit: 85, load: 0, status: "idle" },
      },
      {
        id: "d1",
        type: "system",
        position: { x: 1340, y: 210 },
        data: { kind: "database", name: "Database 1", limit: 100, load: 0, status: "idle" },
      },
    ],
    edges: [
      { id: "e-u-fw", source: "u1", target: "fw1" },
      { id: "e-fw-lb", source: "fw1", target: "lb1" },
      { id: "e-lb-s1", source: "lb1", target: "s1" },
      { id: "e-lb-s2", source: "lb1", target: "s2" },
      { id: "e-lb-s3", source: "lb1", target: "s3" },
      { id: "e-s1-c", source: "s1", target: "c1" },
      { id: "e-s2-c", source: "s2", target: "c1" },
      { id: "e-s3-c", source: "s3", target: "c1" },
      { id: "e-c-d", source: "c1", target: "d1" },
    ],
  },
};