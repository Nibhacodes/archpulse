import type { Edge } from "@xyflow/react";
import type { ComponentKind, SystemNode } from "../types/arch";

export const DEFAULT_LIMITS: Record<ComponentKind, { name: string; limit: number }> = {
  users: { name: "Ingress Traffic", limit: 300 },
  firewall: { name: "Edge WAF", limit: 450 },
  queue: { name: "Kafka Queue", limit: 450 },
  balancer: { name: "Load Balancer", limit: 1000 },
  server: { name: "Compute Node", limit: 160 },
  cache: { name: "Redis Cache", limit: 85 },
  database: { name: "Primary DB", limit: 80 },
};

export const PRESETS: Record<
  "crash" | "scaled" | "spike" | "ddos" | "queue",
  { nodes: SystemNode[]; edges: Edge[] }
> = {
  crash: {
    nodes: [
      {
        id: "users-1",
        type: "system",
        position: { x: 60, y: 180 },
        data: { kind: "users", name: "Client Ingress", limit: 400, load: 0, status: "idle" },
      },
      {
        id: "server-1",
        type: "system",
        position: { x: 350, y: 180 },
        data: { kind: "server", name: "Core API Node", limit: 120, load: 0, status: "idle" },
      },
      {
        id: "db-1",
        type: "system",
        position: { x: 640, y: 180 },
        data: { kind: "database", name: "Primary RDS", limit: 80, load: 0, status: "idle" },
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
        position: { x: 40, y: 180 },
        data: { kind: "users", name: "Client Ingress", limit: 360, load: 0, status: "idle" },
      },
      {
        id: "lb1",
        type: "system",
        position: { x: 300, y: 180 },
        data: { kind: "balancer", name: "Application LB", limit: 1000, load: 0, status: "idle" },
      },
      {
        id: "s1",
        type: "system",
        position: { x: 560, y: 40 },
        data: { kind: "server", name: "API Cluster 01", limit: 160, load: 0, status: "idle" },
      },
      {
        id: "s2",
        type: "system",
        position: { x: 560, y: 180 },
        data: { kind: "server", name: "API Cluster 02", limit: 160, load: 0, status: "idle" },
      },
      {
        id: "s3",
        type: "system",
        position: { x: 560, y: 320 },
        data: { kind: "server", name: "API Cluster 03", limit: 160, load: 0, status: "idle" },
      },
      {
        id: "c1",
        type: "system",
        position: { x: 820, y: 180 },
        data: { kind: "cache", name: "Redis Cluster", limit: 85, load: 0, status: "idle" },
      },
      {
        id: "d1",
        type: "system",
        position: { x: 1080, y: 180 },
        data: { kind: "database", name: "Primary RDS", limit: 80, load: 0, status: "idle" },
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
        position: { x: 40, y: 170 },
        data: { kind: "users", name: "Peak Traffic Surge", limit: 900, load: 0, status: "idle" },
      },
      {
        id: "lb1",
        type: "system",
        position: { x: 300, y: 170 },
        data: { kind: "balancer", name: "Application LB", limit: 1000, load: 0, status: "idle" },
      },
      {
        id: "s1",
        type: "system",
        position: { x: 560, y: 90 },
        data: { kind: "server", name: "Order Service 01", limit: 300, load: 0, status: "idle" },
      },
      {
        id: "s2",
        type: "system",
        position: { x: 560, y: 250 },
        data: { kind: "server", name: "Order Service 02", limit: 300, load: 0, status: "idle" },
      },
      {
        id: "c1",
        type: "system",
        position: { x: 820, y: 170 },
        data: { kind: "cache", name: "Redis Cluster", limit: 85, load: 0, status: "idle" },
      },
      {
        id: "d1",
        type: "system",
        position: { x: 1080, y: 170 },
        data: { kind: "database", name: "Orders RDS", limit: 120, load: 0, status: "idle" },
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
        position: { x: 20, y: 180 },
        data: { kind: "users", name: "Botnet Ingress", limit: 3000, load: 0, status: "idle" },
      },
      {
        id: "fw1",
        type: "system",
        position: { x: 265, y: 180 },
        data: { kind: "firewall", name: "Edge WAF", limit: 450, load: 0, status: "idle" },
      },
      {
        id: "lb1",
        type: "system",
        position: { x: 510, y: 180 },
        data: { kind: "balancer", name: "Application LB", limit: 1000, load: 0, status: "idle" },
      },
      {
        id: "s1",
        type: "system",
        position: { x: 755, y: 30 },
        data: { kind: "server", name: "API Cluster 01", limit: 200, load: 0, status: "idle" },
      },
      {
        id: "s2",
        type: "system",
        position: { x: 755, y: 180 },
        data: { kind: "server", name: "API Cluster 02", limit: 200, load: 0, status: "idle" },
      },
      {
        id: "s3",
        type: "system",
        position: { x: 755, y: 330 },
        data: { kind: "server", name: "API Cluster 03", limit: 200, load: 0, status: "idle" },
      },
      {
        id: "c1",
        type: "system",
        position: { x: 1000, y: 180 },
        data: { kind: "cache", name: "Redis Cluster", limit: 85, load: 0, status: "idle" },
      },
      {
        id: "d1",
        type: "system",
        position: { x: 1245, y: 180 },
        data: { kind: "database", name: "Primary RDS", limit: 100, load: 0, status: "idle" },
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
  queue: {
    nodes: [
      {
        id: "u1",
        type: "system",
        position: { x: 20, y: 170 },
        data: { kind: "users", name: "Flash Burst", limit: 700, load: 0, status: "idle" },
      },
      {
        id: "q1",
        type: "system",
        position: { x: 265, y: 170 },
        data: { kind: "queue", name: "Kafka Queue", limit: 450, load: 0, queued: 0, status: "idle" },
      },
      {
        id: "lb1",
        type: "system",
        position: { x: 510, y: 170 },
        data: { kind: "balancer", name: "Application LB", limit: 1000, load: 0, status: "idle" },
      },
      {
        id: "s1",
        type: "system",
        position: { x: 755, y: 85 },
        data: { kind: "server", name: "Worker 01", limit: 300, load: 0, status: "idle" },
      },
      {
        id: "s2",
        type: "system",
        position: { x: 755, y: 255 },
        data: { kind: "server", name: "Worker 02", limit: 300, load: 0, status: "idle" },
      },
      {
        id: "c1",
        type: "system",
        position: { x: 1000, y: 170 },
        data: { kind: "cache", name: "Redis Cluster", limit: 85, load: 0, status: "idle" },
      },
      {
        id: "d1",
        type: "system",
        position: { x: 1245, y: 170 },
        data: { kind: "database", name: "Orders RDS", limit: 100, load: 0, status: "idle" },
      },
    ],
    edges: [
      { id: "e-u-q", source: "u1", target: "q1" },
      { id: "e-q-lb", source: "q1", target: "lb1" },
      { id: "e-lb-s1", source: "lb1", target: "s1" },
      { id: "e-lb-s2", source: "lb1", target: "s2" },
      { id: "e-s1-c", source: "s1", target: "c1" },
      { id: "e-s2-c", source: "s2", target: "c1" },
      { id: "e-c-d", source: "c1", target: "d1" },
    ],
  },
};