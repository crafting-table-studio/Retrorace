import {
  BIOME_ORDER,
  BiomeId,
  GameSimulation,
  ROAD_CONSTANTS,
  RoadNode,
  RoadProp,
} from './types';

/** Deterministic fast PRNG (Mulberry32) so tests and procedural worlds stay clean & predictable. */
export function nextRandom(sim: GameSimulation): number {
  let t = (sim.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function getBiomeAtDistance(distanceM: number): BiomeId {
  const idx = Math.floor(Math.max(0, distanceM) / ROAD_CONSTANTS.BIOME_DISTANCE_M) % BIOME_ORDER.length;
  return BIOME_ORDER[idx];
}

export interface RoadSample {
  centerX: number;
  lanes: number;
  halfWidth: number;
  curve: number;
  tangentX: number; // dCenterX / dy
  biome: BiomeId;
  isBridge: boolean;
}

/** Smoothly samples the road geometry at any world Y coordinate. */
export function sampleRoadAt(nodes: RoadNode[], y: number): RoadSample {
  if (nodes.length === 0) {
    const halfWidth = (3 * ROAD_CONSTANTS.LANE_WIDTH) / 2;
    return {
      centerX: 0,
      lanes: 3,
      halfWidth,
      curve: 0,
      tangentX: 0,
      biome: 'valley',
      isBridge: false,
    };
  }

  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (y <= first.y) {
    return {
      centerX: first.centerX,
      lanes: first.lanes,
      halfWidth: (first.lanes * ROAD_CONSTANTS.LANE_WIDTH) / 2,
      curve: first.curve,
      tangentX: 0,
      biome: first.biome,
      isBridge: first.isBridge,
    };
  }
  if (y >= last.y) {
    return {
      centerX: last.centerX,
      lanes: last.lanes,
      halfWidth: (last.lanes * ROAD_CONSTANTS.LANE_WIDTH) / 2,
      curve: last.curve,
      tangentX: 0,
      biome: last.biome,
      isBridge: last.isBridge,
    };
  }

  const step = ROAD_CONSTANTS.SEGMENT_LENGTH;
  const approxIdx = Math.floor((y - first.y) / step);
  const idx = Math.max(0, Math.min(nodes.length - 2, approxIdx));
  const a = nodes[idx];
  const b = nodes[idx + 1];
  const span = b.y - a.y || step;
  const t = Math.max(0, Math.min(1, (y - a.y) / span));

  const centerX = a.centerX + (b.centerX - a.centerX) * t;
  const lanes = a.lanes + (b.lanes - a.lanes) * t;
  const halfWidth = (lanes * ROAD_CONSTANTS.LANE_WIDTH) / 2;
  const curve = a.curve + (b.curve - a.curve) * t;
  const tangentX = (b.centerX - a.centerX) / span;

  return {
    centerX,
    lanes,
    halfWidth,
    curve,
    tangentX,
    biome: t < 0.5 ? a.biome : b.biome,
    isBridge: t < 0.5 ? a.isBridge : b.isBridge,
  };
}

/** Returns the X coordinate of the center of a given fractional or integer lane index. */
export function getLaneCenterX(sample: RoadSample, laneIndex: number): number {
  const laneCount = Math.max(1, sample.lanes);
  const clamped = Math.max(0, Math.min(laneCount - 1, laneIndex));
  const half = (laneCount * ROAD_CONSTANTS.LANE_WIDTH) / 2;
  return sample.centerX - half + (clamped + 0.5) * ROAD_CONSTANTS.LANE_WIDTH;
}

/** Generates new road nodes and roadside props out past targetMaxY and prunes old ones. */
export function extendRoadAhead(sim: GameSimulation, targetMaxY: number, minKeepY: number): void {
  const segLen = ROAD_CONSTANTS.SEGMENT_LENGTH;

  while (true) {
    const nextY = sim.genNextIndex * segLen;
    if (nextY > targetMaxY) break;

    const distM = Math.max(0, nextY / ROAD_CONSTANTS.PIXELS_PER_METER);
    const biome = getBiomeAtDistance(distM);

    // Keep the opening stretch straight and wide for a welcoming start!
    if (sim.genNextIndex < 16) {
      sim.genTargetCurve = 0;
      sim.genCurrentCurve = 0;
      sim.genCurrentLanes = 3;
      sim.genTargetLanes = 3;
      sim.genPatternRemaining = 6;
      sim.genBridgeRemaining = 0;
    } else if (sim.genPatternRemaining <= 0) {
      const r = nextRandom(sim);
      if (r < 0.28) {
        // Straightaway
        sim.genTargetCurve = 0;
        sim.genPatternRemaining = 8 + Math.floor(nextRandom(sim) * 10);
      } else if (r < 0.6) {
        // Gentle sweeping bend
        const dir = nextRandom(sim) < 0.5 ? -1 : 1;
        sim.genTargetCurve = dir * (0.28 + nextRandom(sim) * 0.25);
        sim.genPatternRemaining = 10 + Math.floor(nextRandom(sim) * 12);
      } else if (r < 0.86) {
        // Tighter arcade curve (capped so steering stays super fun on mobile)
        const dir = sim.genCurrentCurve >= 0 ? -1 : 1;
        sim.genTargetCurve = dir * (0.48 + nextRandom(sim) * 0.22);
        sim.genPatternRemaining = 9 + Math.floor(nextRandom(sim) * 9);
      } else {
        // Brief straight before S-curve flip
        sim.genTargetCurve = 0;
        sim.genPatternRemaining = 6;
      }

      // Periodically shift lane count (2 ↔ 3 ↔ 4) for fresh road pacing
      if (sim.genLaneShiftHold <= 0 && nextRandom(sim) < 0.42) {
        const options = [2, 3, 4].filter((l) => l !== sim.genTargetLanes);
        sim.genTargetLanes = options[Math.floor(nextRandom(sim) * options.length)];
        sim.genLaneShiftHold = 26 + Math.floor(nextRandom(sim) * 20);
      }

      // Occasional water causeway bridge in coastal biome
      if (biome === 'coast' && sim.genBridgeRemaining <= 0 && nextRandom(sim) < 0.35) {
        sim.genBridgeRemaining = 18 + Math.floor(nextRandom(sim) * 14);
      }
    }

    sim.genPatternRemaining -= 1;
    sim.genLaneShiftHold -= 1;
    if (sim.genBridgeRemaining > 0) {
      sim.genBridgeRemaining -= 1;
    }

    // Smooth curvature interpolation and gentle world-X recentering so coordinates stay tidy
    sim.genCurrentCurve += (sim.genTargetCurve - sim.genCurrentCurve) * 0.14;
    const centerPull = -sim.genCurrentX * 0.0022;
    const appliedCurve = sim.genCurrentCurve + centerPull;
    sim.genCurrentX += appliedCurve * segLen * 0.6;

    // Smooth integer-free lane transition (0.125 lanes per segment -> ~8 segments to merge cleanly)
    const laneDiff = sim.genTargetLanes - sim.genCurrentLanes;
    if (Math.abs(laneDiff) > 0.01) {
      sim.genCurrentLanes += Math.sign(laneDiff) * Math.min(Math.abs(laneDiff), 0.1);
    } else {
      sim.genCurrentLanes = sim.genTargetLanes;
    }

    const isBridge = biome === 'coast' && sim.genBridgeRemaining > 0;
    const hasChevron =
      Math.abs(appliedCurve) > 0.36 && sim.genNextIndex % 4 === 0
        ? appliedCurve > 0
          ? 'right'
          : 'left'
        : null;

    const node: RoadNode = {
      index: sim.genNextIndex,
      y: nextY,
      centerX: sim.genCurrentX,
      lanes: sim.genCurrentLanes,
      curve: appliedCurve,
      biome,
      isBridge,
      hasChevron,
    };

    sim.roadNodes.push(node);
    spawnPropsForNode(sim, node);

    sim.genNextIndex += 1;
  }

  // Prune behind camera
  while (sim.roadNodes.length > 0 && sim.roadNodes[0].y < minKeepY) {
    sim.roadNodes.shift();
  }
  while (sim.props.length > 0 && sim.props[0].y < minKeepY - 120) {
    sim.props.shift();
  }
  while (sim.features.length > 0 && sim.features[0].y < minKeepY - 120) {
    sim.features.shift();
  }
}

function spawnPropsForNode(sim: GameSimulation, node: RoadNode): void {
  if (node.isBridge) {
    // Bridges only carry crisp lampposts along outer rails
    if (node.index % 5 === 0) {
      for (const side of [-1, 1] as const) {
        sim.props.push({
          id: sim.nextEntityId++,
          y: node.y,
          side,
          offsetFromEdge: 32,
          kind: 'lamp',
          scale: 1,
          biome: node.biome,
        });
      }
    }
    return;
  }

  // Dusk boulevard gets regular warm amber streetlights
  if (node.biome === 'dusk' && node.index % 5 === 0) {
    for (const side of [-1, 1] as const) {
      sim.props.push({
        id: sim.nextEntityId++,
        y: node.y,
        side,
        offsetFromEdge: 44,
        kind: 'lamp',
        scale: 1,
        biome: node.biome,
      });
    }
  }

  // Milepost markers every ~25 segments (~67m)
  if (node.index > 0 && node.index % 14 === 0) {
    sim.props.push({
      id: sim.nextEntityId++,
      y: node.y,
      side: 1,
      offsetFromEdge: 38,
      kind: 'milepost',
      scale: 1,
      biome: node.biome,
    });
  }

  // Organic scattered roadside scenery props — denser near road plus scenic outer groves for desktop wings
  for (const side of [-1, 1] as const) {
    if (nextRandom(sim) < 0.72) {
      const r = nextRandom(sim);
      let kind: RoadProp['kind'] = 'pine';
      if (node.biome === 'valley') {
        kind = r < 0.62 ? 'pine' : r < 0.85 ? 'bush' : 'rock';
      } else if (node.biome === 'coast') {
        kind = r < 0.66 ? 'palm' : r < 0.84 ? 'bush' : 'rock';
      } else if (node.biome === 'canyon') {
        kind = r < 0.45 ? 'cactus' : 'rock';
      } else {
        kind = r < 0.56 ? 'pine' : r < 0.82 ? 'bush' : 'rock';
      }

      sim.props.push({
        id: sim.nextEntityId++,
        y: node.y + (nextRandom(sim) - 0.5) * 32,
        side,
        offsetFromEdge: 64 + nextRandom(sim) * 210,
        kind,
        scale: 0.88 + nextRandom(sim) * 0.55,
        biome: node.biome,
      });
    }

    // Outer scenic wing props so 1440px desktop views feel lush and crafted
    if (nextRandom(sim) < 0.58) {
      const r2 = nextRandom(sim);
      let outerKind: RoadProp['kind'] = 'pine';
      if (node.biome === 'valley') {
        outerKind = r2 < 0.72 ? 'pine' : 'bush';
      } else if (node.biome === 'coast') {
        outerKind = r2 < 0.62 ? 'palm' : 'bush';
      } else if (node.biome === 'canyon') {
        outerKind = r2 < 0.42 ? 'cactus' : 'rock';
      } else {
        outerKind = r2 < 0.68 ? 'pine' : 'rock';
      }

      sim.props.push({
        id: sim.nextEntityId++,
        y: node.y + (nextRandom(sim) - 0.5) * 38,
        side,
        offsetFromEdge: 270 + nextRandom(sim) * 310,
        kind: outerKind,
        scale: 0.95 + nextRandom(sim) * 0.62,
        biome: node.biome,
      });
    }
  }
}
