'use strict';

const { getBiomeForRow } = require('./data');

// Slay the Spire-style DAG branching map with 8 rows (0 = start choices, 7 = Boss summit)
function generateSpireMap() {
  const rowCounts = [3, 4, 3, 4, 3, 4, 3, 1];
  const nodes = [];
  const byRow = [];

  for (let r = 0; r < rowCounts.length; r++) {
    const count = rowCounts[r];
    const rowNodes = [];
    const biome = getBiomeForRow(r);

    for (let i = 0; i < count; i++) {
      // Normalized coordinates (x: 10..90 left->right progression, y: 16..84 vertically spread)
      const x = 9 + (r / (rowCounts.length - 1)) * 82;
      const spread = count === 1 ? [50] : count === 3 ? [22, 50, 78] : [16, 38.5, 61.5, 84];
      const jitterY = count === 1 ? 0 : (Math.random() - 0.5) * 6;
      const y = spread[i] + jitterY;

      let type = 'monster';
      if (r === 0) {
        type = 'monster';
      } else if (r === rowCounts.length - 1) {
        type = 'boss';
      } else if (r === rowCounts.length - 2) {
        // Pre-boss row: guaranteed campfire + elite/treasure mix
        type = i === 1 ? 'campfire' : (i === 0 ? 'elite' : 'campfire');
      } else if (r === 3) {
        // Mid-spire guaranteed treasure/elite branch
        const pool = ['treasure', 'elite', 'event', 'monster'];
        type = pool[i % pool.length];
      } else {
        const roll = Math.random();
        if (roll < 0.44) type = 'monster';
        else if (roll < 0.62) type = 'event';
        else if (roll < 0.77) type = 'campfire';
        else if (roll < 0.90) type = 'elite';
        else type = 'treasure';
      }

      const node = {
        id: `n_${r}_${i}`,
        row: r,
        col: i,
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
        type,
        biomeId: biome.id,
        biomeName: biome.name,
        edges: [],
        cleared: false,
      };
      rowNodes.push(node);
      nodes.push(node);
    }
    byRow.push(rowNodes);
  }

  // Connect adjacent rows cleanly so every node has >=1 outgoing edge and every next-row node is reachable
  for (let r = 0; r < byRow.length - 1; r++) {
    const curr = byRow[r];
    const next = byRow[r + 1];
    const incoming = new Set();

    curr.forEach((n, idx) => {
      const ratio = curr.length === 1 ? 0.5 : idx / (curr.length - 1);
      const targetCenter = ratio * (next.length - 1);
      const primary = Math.round(targetCenter);
      const candidates = [primary];

      if (primary - 1 >= 0 && Math.abs(targetCenter - (primary - 1)) <= 1.15) {
        candidates.push(primary - 1);
      }
      if (primary + 1 < next.length && Math.abs(targetCenter - (primary + 1)) <= 1.15) {
        candidates.push(primary + 1);
      }

      // Connect to primary + optionally 1 neighbor for real Slay the Spire branching
      const targets = new Set([next[primary].id]);
      if (candidates.length > 1 && Math.random() < 0.72) {
        const alt = candidates.filter((c) => c !== primary);
        targets.add(next[alt[Math.floor(Math.random() * alt.length)]].id);
      }
      n.edges = Array.from(targets);
      n.edges.forEach((eid) => incoming.add(eid));
    });

    // Ensure every node in `next` has at least one incoming edge
    next.forEach((targetNode, nIdx) => {
      if (!incoming.has(targetNode.id)) {
        const ratio = next.length === 1 ? 0.5 : nIdx / (next.length - 1);
        const srcIdx = Math.round(ratio * (curr.length - 1));
        if (!curr[srcIdx].edges.includes(targetNode.id)) {
          curr[srcIdx].edges.push(targetNode.id);
        }
      }
    });
  }

  return {
    rows: rowCounts.length,
    nodes,
    currentNodeId: null,
    availableIds: byRow[0].map((n) => n.id),
    visitedIds: [],
  };
}

module.exports = { generateSpireMap };
