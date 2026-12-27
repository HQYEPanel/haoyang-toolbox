/**
 * 网络流实验室：有向容量网络最大流（Edmonds–Karp 增广路）与最小割。
 * 节点编号 0..n-1，默认源点为 0、汇点为 n-1，允许重边以外的任意有向边（反向平行边允许）。
 */

export const FLOW_MAX_NODES = 8;
export const FLOW_MAX_EDGES = 15;

export interface FlowEdgeInput {
  from: number;
  to: number;
  capacity: number;
}

export interface FlowInput {
  nodeCount: number;
  source: number;
  sink: number;
  edges: FlowEdgeInput[];
}

export interface FlowEdgeResult extends FlowEdgeInput {
  index: number;
  flow: number;
  saturated: boolean;
  /** 是否为最小割中的边（源侧 → 汇侧） */
  inCut: boolean;
}

export interface FlowCutEdge {
  from: number;
  to: number;
  capacity: number;
}

export interface FlowResult {
  nodeCount: number;
  source: number;
  sink: number;
  maxFlow: number;
  augmentations: number;
  edges: FlowEdgeResult[];
  minCut: {
    sourceSide: number[];
    sinkSide: number[];
    edges: FlowCutEdge[];
    capacity: number;
  };
  /** 从源点出发按有向边的最短跳数（用于布局），不可达节点为最大层 + 1 */
  levels: number[];
}

interface ResidualEdge {
  to: number;
  rev: number;
  cap: number;
  origin: number | null;
}

export function parseFlowEdges(text: string): FlowEdgeInput[] {
  const lines = text
    .replace(/[；;]/g, "\n")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0 || lines.length > FLOW_MAX_EDGES) throw new Error("input");
  const out: FlowEdgeInput[] = [];
  for (const line of lines) {
    const parts = line
      .replace(/[，、]/g, ",")
      .replace(/-+>/g, " ")
      .replace(/→/g, " ")
      .split(/[\s,]+/)
      .filter((s) => s.length > 0);
    if (parts.length !== 3) throw new Error("input");
    const from = Number(parts[0]);
    const to = Number(parts[1]);
    const capacity = Number(parts[2]);
    if (!Number.isInteger(from) || !Number.isInteger(to)) throw new Error("input");
    if (!Number.isFinite(capacity)) throw new Error("input");
    out.push({ from, to, capacity });
  }
  return out;
}

export function solveMaxFlow(input: FlowInput): FlowResult {
  const { nodeCount, source, sink, edges } = input;
  if (!Number.isInteger(nodeCount) || nodeCount < 2 || nodeCount > FLOW_MAX_NODES) throw new Error("input");
  if (!Number.isInteger(source) || !Number.isInteger(sink)) throw new Error("input");
  if (source < 0 || source >= nodeCount || sink < 0 || sink >= nodeCount || source === sink) throw new Error("input");
  if (!Array.isArray(edges) || edges.length < 1 || edges.length > FLOW_MAX_EDGES) throw new Error("input");
  const seen = new Set<string>();
  for (const e of edges) {
    if (!e || !Number.isInteger(e.from) || !Number.isInteger(e.to)) throw new Error("input");
    if (!Number.isFinite(e.capacity)) throw new Error("input");
    if (e.from < 0 || e.from >= nodeCount || e.to < 0 || e.to >= nodeCount) throw new Error("input");
    if (e.from === e.to) throw new Error("input");
    if (e.capacity <= 0 || e.capacity > 1e6) throw new Error("input");
    const key = `${e.from}>${e.to}`;
    if (seen.has(key)) throw new Error("input");
    seen.add(key);
  }

  const adj: ResidualEdge[][] = Array.from({ length: nodeCount }, () => []);
  const forward: ResidualEdge[] = [];
  edges.forEach((e, idx) => {
    const fwd: ResidualEdge = { to: e.to, rev: adj[e.to]!.length, cap: e.capacity, origin: idx };
    const rev: ResidualEdge = { to: e.from, rev: adj[e.from]!.length, cap: 0, origin: null };
    adj[e.from]!.push(fwd);
    adj[e.to]!.push(rev);
    forward.push(fwd);
  });

  let maxFlow = 0;
  let augmentations = 0;
  const eps = 1e-9;
  while (true) {
    const parentNode = new Array<number>(nodeCount).fill(-1);
    const parentEdge = new Array<number>(nodeCount).fill(-1);
    const queue: number[] = [source];
    parentNode[source] = source;
    for (let qi = 0; qi < queue.length && parentNode[sink] === -1; qi += 1) {
      const u = queue[qi]!;
      const list = adj[u]!;
      for (let ei = 0; ei < list.length; ei += 1) {
        const edge = list[ei]!;
        if (edge.cap > eps && parentNode[edge.to] === -1) {
          parentNode[edge.to] = u;
          parentEdge[edge.to] = ei;
          queue.push(edge.to);
          if (edge.to === sink) break;
        }
      }
    }
    if (parentNode[sink] === -1) break;
    let bottleneck = Infinity;
    for (let v = sink; v !== source; v = parentNode[v]!) {
      const u = parentNode[v]!;
      bottleneck = Math.min(bottleneck, adj[u]![parentEdge[v]!]!.cap);
    }
    for (let v = sink; v !== source; v = parentNode[v]!) {
      const u = parentNode[v]!;
      const edge = adj[u]![parentEdge[v]!]!;
      edge.cap -= bottleneck;
      adj[v]![edge.rev]!.cap += bottleneck;
    }
    maxFlow += bottleneck;
    augmentations += 1;
    if (augmentations > 500) throw new Error("input");
  }

  // 残余网络可达集 → 最小割
  const reachable = new Array<boolean>(nodeCount).fill(false);
  reachable[source] = true;
  const queue = [source];
  for (let qi = 0; qi < queue.length; qi += 1) {
    const u = queue[qi]!;
    for (const edge of adj[u]!) {
      if (edge.cap > eps && !reachable[edge.to]) {
        reachable[edge.to] = true;
        queue.push(edge.to);
      }
    }
  }
  const sourceSide: number[] = [];
  const sinkSide: number[] = [];
  for (let i = 0; i < nodeCount; i += 1) {
    if (reachable[i]) sourceSide.push(i);
    else sinkSide.push(i);
  }

  const edgeResults: FlowEdgeResult[] = edges.map((e, idx) => {
    const flow = Math.max(0, e.capacity - forward[idx]!.cap);
    const inCut = reachable[e.from]! && !reachable[e.to]!;
    return {
      index: idx,
      from: e.from,
      to: e.to,
      capacity: e.capacity,
      flow: Math.abs(flow) < 1e-9 ? 0 : flow,
      saturated: Math.abs(flow - e.capacity) < 1e-7,
      inCut,
    };
  });
  const cutEdges: FlowCutEdge[] = edgeResults
    .filter((e) => e.inCut)
    .map((e) => ({ from: e.from, to: e.to, capacity: e.capacity }));
  const cutCapacity = cutEdges.reduce((s, e) => s + e.capacity, 0);
  if (Math.abs(cutCapacity - maxFlow) > 1e-6 * Math.max(1, maxFlow)) throw new Error("input");

  // 分层（有向最短跳数）
  const levels = new Array<number>(nodeCount).fill(-1);
  levels[source] = 0;
  const lq = [source];
  for (let qi = 0; qi < lq.length; qi += 1) {
    const u = lq[qi]!;
    for (const e of edges) {
      if (e.from === u && levels[e.to] === -1) {
        levels[e.to] = levels[u]! + 1;
        lq.push(e.to);
      }
    }
  }
  const maxLevel = Math.max(0, ...levels);
  for (let i = 0; i < nodeCount; i += 1) if (levels[i] === -1) levels[i] = maxLevel + 1;

  return {
    nodeCount,
    source,
    sink,
    maxFlow,
    augmentations,
    edges: edgeResults,
    minCut: { sourceSide, sinkSide, edges: cutEdges, capacity: cutCapacity },
    levels,
  };
}
