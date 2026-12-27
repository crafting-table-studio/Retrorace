import { extendRoadAhead, getLaneCenterX, nextRandom, sampleRoadAt } from './road';
import {
  BIOMES,
  FloatingText,
  GameMode,
  GameSimulation,
  HudSnapshot,
  InputState,
  Particle,
  ROAD_CONSTANTS,
  SaveData,
  SkidMark,
  SPEED_CONSTANTS,
  TrafficCar,
  TrafficKind,
  VEHICLE_SPECS,
} from './types';

const PARTICLE_POOL_SIZE = 140;
const SKID_POOL_SIZE = 90;
const TEXT_POOL_SIZE = 16;

function createParticlePool(): Particle[] {
  return Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 0.4,
    size: 4,
    color: '#fff',
    kind: 'spark',
  }));
}

function createSkidPool(): SkidMark[] {
  return Array.from({ length: SKID_POOL_SIZE }, () => ({
    active: false,
    x1: 0,
    y1: 0,
    x2: 0,
    y2: 0,
    alpha: 0,
    width: 4,
  }));
}

function createTextPool(): FloatingText[] {
  return Array.from({ length: TEXT_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    text: '',
    color: '#fff',
    life: 0,
    maxLife: 0.8,
    scale: 1,
  }));
}

export function createSimulation(seed = 20261223, mode: GameMode = 'traffic'): GameSimulation {
  const sim: GameSimulation = {
    phase: 'title',
    mode,
    time: 0,
    distanceM: 0,
    score: 0,
    combo: 0,
    comboTimer: 0,
    overtakes: 0,
    nearMisses: 0,
    bumps: 0,
    topSpeedKmh: 0,
    lastMilestoneM: 0,
    currentBiome: 'valley',
    biomeBannerTimer: 0,
    hitstopTimer: 0,
    trauma: 0,
    speedLineAlpha: 0,
    player: {
      x: 0,
      y: 220,
      vx: 0,
      speed: SPEED_CONSTANTS.CRUISE_SPEED * 0.72,
      targetSpeed: SPEED_CONSTANTS.CRUISE_SPEED,
      angle: 0,
      width: 38,
      length: 72,
      boostEnergy: 100,
      isBoosting: false,
      boostPadTimer: 0,
      oilSlipTimer: 0,
      hitCooldown: 0,
      hitFlash: 0,
      squashX: 1,
      squashY: 1,
      braking: false,
      offRoad: false,
      slowdownNotice: 0,
    },
    roadNodes: [],
    props: [],
    features: [],
    traffic: [],
    particles: createParticlePool(),
    skidMarks: createSkidPool(),
    floatingTexts: createTextPool(),
    particleCursor: 0,
    skidCursor: 0,
    textCursor: 0,
    nextEntityId: 1,
    lastTrafficSpawnY: 680,
    lastFeatureSpawnY: 750,
    rngState: seed >>> 0,
    genNextIndex: 0,
    genCurrentX: 0,
    genTargetCurve: 0,
    genCurrentCurve: 0,
    genPatternRemaining: 8,
    genCurrentLanes: 3,
    genTargetLanes: 3,
    genLaneShiftHold: 30,
    genBridgeRemaining: 0,
    pendingEvents: [],
  };

  // Pre-build starting road stretch well ahead of player
  extendRoadAhead(sim, 2600, -300);
  // Seed initial traffic cars only when traffic mode is active
  if (mode === 'traffic') {
    spawnTrafficWave(sim, 920);
    spawnTrafficWave(sim, 1340);
  }
  return sim;
}

export function resetSimulation(sim: GameSimulation, seed?: number, mode?: GameMode): void {
  const nextMode = mode ?? sim.mode;
  const fresh = createSimulation(seed ?? ((Date.now() ^ (sim.rngState << 5)) >>> 0), nextMode);
  Object.assign(sim, fresh);
}

export function setSimulationMode(sim: GameSimulation, mode: GameMode): void {
  sim.mode = mode;
  if (mode === 'free') {
    sim.traffic = [];
    sim.combo = 0;
    sim.comboTimer = 0;
  } else if (sim.traffic.length === 0) {
    spawnTrafficWave(sim, sim.player.y + 620);
    spawnTrafficWave(sim, sim.player.y + 1040);
  }
}

export function spawnParticle(
  sim: GameSimulation,
  x: number,
  y: number,
  vx: number,
  vy: number,
  size: number,
  color: string,
  life: number,
  kind: Particle['kind'] = 'spark'
): void {
  const p = sim.particles[sim.particleCursor];
  sim.particleCursor = (sim.particleCursor + 1) % PARTICLE_POOL_SIZE;
  p.active = true;
  p.x = x;
  p.y = y;
  p.vx = vx;
  p.vy = vy;
  p.size = size;
  p.color = color;
  p.life = life;
  p.maxLife = life;
  p.kind = kind;
}

export function spawnSkid(
  sim: GameSimulation,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  alpha = 0.45,
  width = 5
): void {
  const s = sim.skidMarks[sim.skidCursor];
  sim.skidCursor = (sim.skidCursor + 1) % SKID_POOL_SIZE;
  s.active = true;
  s.x1 = x1;
  s.y1 = y1;
  s.x2 = x2;
  s.y2 = y2;
  s.alpha = alpha;
  s.width = width;
}

export function spawnFloatingText(
  sim: GameSimulation,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1,
  life = 0.85
): void {
  const ft = sim.floatingTexts[sim.textCursor];
  sim.textCursor = (sim.textCursor + 1) % TEXT_POOL_SIZE;
  ft.active = true;
  ft.x = x;
  ft.y = y;
  ft.text = text;
  ft.color = color;
  ft.life = life;
  ft.maxLife = life;
  ft.scale = scale;
}

/** Spawns a random traffic wave while guaranteeing at least one clear navigable lane. */
export function spawnTrafficWave(sim: GameSimulation, spawnY: number): void {
  const sample = sampleRoadAt(sim.roadNodes, spawnY);
  const laneCount = Math.max(2, Math.round(sample.lanes));

  // Ramp density gradually with distance, always fair
  const progressFactor = Math.min(1, sim.distanceM / 2200);
  let carsToSpawn = 1;
  const roll = nextRandom(sim);
  if (laneCount === 2) {
    carsToSpawn = roll < 0.3 + progressFactor * 0.25 ? 1 : 1; // Always leave 1 open lane on 2-lane road!
  } else if (laneCount === 3) {
    carsToSpawn = roll < 0.45 + progressFactor * 0.32 ? 2 : 1;
  } else {
    carsToSpawn = roll < 0.2 + progressFactor * 0.3 ? 3 : roll < 0.72 ? 2 : 1;
  }
  carsToSpawn = Math.min(carsToSpawn, laneCount - 1);

  const laneIndices = Array.from({ length: laneCount }, (_, i) => i);
  // Shuffle available lanes
  for (let i = laneIndices.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(sim) * (i + 1));
    [laneIndices[i], laneIndices[j]] = [laneIndices[j], laneIndices[i]];
  }

  let spawned = 0;
  for (const lane of laneIndices) {
    if (spawned >= carsToSpawn) break;
    const laneX = getLaneCenterX(sample, lane);
    const kind = pickTrafficKind(sim, lane, laneCount, progressFactor);
    const spec = VEHICLE_SPECS[kind];

    // Ensure no overlap with any existing traffic car in the same band
    const overlapsExisting = sim.traffic.some(
      (car) =>
        Math.abs(car.y - spawnY) < (car.length + spec.length) * 0.85 + 75 &&
        Math.abs(car.x - laneX) < (car.width + spec.width) * 0.75 + 16
    );
    if (overlapsExisting) continue;

    const color = spec.colors[Math.floor(nextRandom(sim) * spec.colors.length)];
    const baseSpeed = spec.minSpeed + nextRandom(sim) * (spec.maxSpeed - spec.minSpeed);
    const speedScale = 1 + progressFactor * 0.14;
    const finalSpeed = baseSpeed * speedScale;

    const car: TrafficCar = {
      id: sim.nextEntityId++,
      kind,
      color,
      x: laneX,
      y: spawnY + (nextRandom(sim) - 0.5) * 44,
      width: spec.width,
      length: spec.length,
      speed: finalSpeed,
      targetSpeed: finalSpeed,
      lane,
      laneOffset: lane,
      prevLaneOffset: lane,
      angle: 0,
      blinker: 0,
      blinkerTimer: 0,
      laneChangeCooldown: 1.5 + nextRandom(sim) * 3.5,
      laneChangeIntent: 0,
      passed: false,
      nearMissed: false,
      hitFlash: 0,
      braking: false,
    };

    sim.traffic.push(car);
    spawned += 1;
  }
}

function pickTrafficKind(
  sim: GameSimulation,
  lane: number,
  laneCount: number,
  progressFactor: number
): TrafficKind {
  const r = nextRandom(sim);
  // Heavy trucks & buses prefer outer/right lanes for realistic highway readability
  const isRightLane = lane === laneCount - 1;
  if (isRightLane && r < 0.22 + progressFactor * 0.08) return 'truck';
  if (isRightLane && r < 0.34 + progressFactor * 0.06) return 'bus';
  if (r < 0.48) return 'sedan';
  if (r < 0.72) return 'taxi';
  if (r < 0.9 - progressFactor * 0.06) return 'coupe';
  return isRightLane ? 'truck' : 'sedan';
}

function spawnRoadFeature(sim: GameSimulation, spawnY: number): void {
  const sample = sampleRoadAt(sim.roadNodes, spawnY);
  const laneCount = Math.max(2, Math.round(sample.lanes));
  const lane = Math.floor(nextRandom(sim) * laneCount);
  const isBoost = nextRandom(sim) < 0.68;

  sim.features.push({
    id: sim.nextEntityId++,
    y: spawnY,
    lane,
    kind: isBoost ? 'boost' : 'oil',
    length: isBoost ? 110 : 72,
    used: false,
  });
}

/** Gentle autopilot used strictly during the live title-screen demo tour. */
function computeTitleAutopilotInput(sim: GameSimulation): InputState {
  const p = sim.player;
  const lookAheadY = p.y + 185;
  const sample = sampleRoadAt(sim.roadNodes, lookAheadY);
  const laneCount = Math.max(2, Math.round(sample.lanes));

  // Score each lane by closest blocking vehicle ahead
  let bestLane = Math.floor(laneCount / 2);
  let bestClearance = -1;
  for (let lane = 0; lane < laneCount; lane++) {
    const lx = getLaneCenterX(sample, lane);
    let clearance = 900;
    for (const car of sim.traffic) {
      const dy = car.y - p.y;
      if (dy > -30 && dy < 480 && Math.abs(car.x - lx) < 54) {
        clearance = Math.min(clearance, dy);
      }
    }
    if (clearance > bestClearance) {
      bestClearance = clearance;
      bestLane = lane;
    }
  }

  const targetX = getLaneCenterX(sample, bestLane);
  const dx = targetX - p.x;
  return {
    left: dx < -12,
    right: dx > 12,
    gas: false,
    brake: false,
    boost: false,
    steerAnalog: Math.max(-1, Math.min(1, dx / 70)),
  };
}

/** Core deterministic simulation step. Always safe with clamped dt (<= 0.05s). */
export function stepSimulation(
  sim: GameSimulation,
  rawDt: number,
  input: InputState,
  isDemoMode = false
): void {
  const dt = Math.min(0.05, Math.max(0, rawDt));
  if (dt <= 0) return;

  // Decay screen trauma & transient flashes in real time even during hitstop
  sim.trauma = Math.max(0, sim.trauma - dt * 2.2);
  sim.biomeBannerTimer = Math.max(0, sim.biomeBannerTimer - dt);
  sim.player.hitFlash = Math.max(0, sim.player.hitFlash - dt);
  sim.player.slowdownNotice = Math.max(0, sim.player.slowdownNotice - dt);

  updateParticles(sim, dt);
  updateFloatingTexts(sim, dt);
  updateSkidMarks(sim, dt);

  if (sim.hitstopTimer > 0) {
    sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
    return;
  }

  sim.time += dt;
  const activeInput = isDemoMode ? computeTitleAutopilotInput(sim) : input;
  const p = sim.player;
  const prevPlayerX = p.x;
  const prevPlayerY = p.y;

  // Recover squash & stretch smoothly
  p.squashX += (1 - p.squashX) * Math.min(1, dt * 11);
  p.squashY += (1 - p.squashY) * Math.min(1, dt * 11);
  p.hitCooldown = Math.max(0, p.hitCooldown - dt);
  p.boostPadTimer = Math.max(0, p.boostPadTimer - dt);
  p.oilSlipTimer = Math.max(0, p.oilSlipTimer - dt);

  if (sim.comboTimer > 0) {
    sim.comboTimer = Math.max(0, sim.comboTimer - dt);
    if (sim.comboTimer === 0) {
      sim.combo = 0;
    }
  }

  // Sample road at player's current position
  const roadHere = sampleRoadAt(sim.roadNodes, p.y);
  const roadAhead = sampleRoadAt(sim.roadNodes, p.y + 42);
  const shoulderLimit = roadHere.halfWidth + ROAD_CONSTANTS.CURB_WIDTH + 6;
  const maxOuterLimit = roadHere.halfWidth + ROAD_CONSTANTS.CURB_WIDTH + ROAD_CONSTANTS.SHOULDER_WIDTH + 54;
  p.offRoad = Math.abs(p.x - roadHere.centerX) > shoulderLimit;

  // Auto-gas arcade cruise pacing (Android-friendly: car always keeps going forward!)
  const hasBoostInput = activeInput.boost && p.boostEnergy > 6 && !activeInput.brake;
  p.isBoosting = hasBoostInput || p.boostPadTimer > 0;
  p.braking = activeInput.brake && !p.isBoosting;

  if (hasBoostInput && p.boostPadTimer <= 0) {
    p.boostEnergy = Math.max(0, p.boostEnergy - dt * 36);
  } else {
    // Passive boost recharge scaled by speed
    const rechargeRate = p.offRoad ? 3 : 8.5 + (p.speed / SPEED_CONSTANTS.MAX_GAS_SPEED) * 6;
    p.boostEnergy = Math.min(100, p.boostEnergy + dt * rechargeRate);
  }

  const distanceRamp = Math.min(72, (sim.distanceM / 2800) * 72);
  let targetSpeed = SPEED_CONSTANTS.CRUISE_SPEED + distanceRamp;
  if (activeInput.gas) {
    targetSpeed = SPEED_CONSTANTS.MAX_GAS_SPEED + distanceRamp * 0.45;
  }
  if (p.braking) {
    targetSpeed = SPEED_CONSTANTS.MIN_SPEED + 25;
  }
  if (p.isBoosting) {
    targetSpeed = SPEED_CONSTANTS.MAX_BOOST_SPEED;
  }
  if (p.offRoad && !p.isBoosting) {
    targetSpeed = Math.min(targetSpeed, SPEED_CONSTANTS.OFFROAD_MAX);
  }
  p.targetSpeed = targetSpeed;

  // Accelerate / decelerate smoothly
  const accelRate = p.isBoosting ? 420 : activeInput.gas ? 245 : p.braking ? 380 : 175;
  if (p.speed < p.targetSpeed) {
    p.speed = Math.min(p.targetSpeed, p.speed + accelRate * dt);
  } else {
    const decelRate = p.braking ? 440 : p.offRoad ? 240 : 155;
    p.speed = Math.max(p.targetSpeed, p.speed - decelRate * dt);
  }
  // Never stop dead — endless cruise!
  p.speed = Math.max(SPEED_CONSTANTS.MIN_SPEED, p.speed);

  // Horizontal steering with subtle road-curve drift feel
  let steerInput = 0;
  if (Math.abs(activeInput.steerAnalog) > 0.01) {
    steerInput = activeInput.steerAnalog;
  } else {
    if (activeInput.left) steerInput -= 1;
    if (activeInput.right) steerInput += 1;
  }

  const speedSteerFactor = 0.78 + Math.min(0.45, p.speed / SPEED_CONSTANTS.MAX_GAS_SPEED * 0.45);
  const oilWobble = p.oilSlipTimer > 0 ? Math.sin(sim.time * 24) * 165 : 0;
  const steerSpeed = (p.offRoad ? 245 : 325) * speedSteerFactor;
  const desiredVx = steerInput * steerSpeed + oilWobble;
  const steerResponse = p.oilSlipTimer > 0 ? 4.2 : 12.5;
  p.vx += (desiredVx - p.vx) * Math.min(1, dt * steerResponse);

  // Curve follow assistance so gentle curves feel natural while still requiring steering
  const curveFollowDelta = roadAhead.centerX - roadHere.centerX;
  const curveAssist = curveFollowDelta * 0.52;

  p.x += p.vx * dt + curveAssist;
  p.y += p.speed * dt;

  // Softly bound player inside scenic corridor (never clips off the world)
  const relX = p.x - roadAhead.centerX;
  if (Math.abs(relX) > maxOuterLimit) {
    p.x = roadAhead.centerX + Math.sign(relX) * maxOuterLimit;
    p.vx *= -0.15;
    p.speed = Math.max(SPEED_CONSTANTS.MIN_SPEED, p.speed - 65 * dt);
  }

  // Visual car lean angle matches lateral velocity
  const targetAngle = Math.max(-0.32, Math.min(0.32, p.vx / 720));
  p.angle += (targetAngle - p.angle) * Math.min(1, dt * 14);

  // Skid marks & dust particles on hard turns, braking, or off-road
  if ((Math.abs(p.vx) > 225 || p.braking || p.oilSlipTimer > 0) && !p.offRoad) {
    spawnSkid(sim, prevPlayerX - 12, prevPlayerY - 20, p.x - 12, p.y - 20, 0.34, 4);
    spawnSkid(sim, prevPlayerX + 12, prevPlayerY - 20, p.x + 12, p.y - 20, 0.34, 4);
  }
  if (p.offRoad && nextRandom(sim) < 0.7) {
    const dustColor = roadHere.biome === 'coast' ? '#ead59d' : roadHere.biome === 'canyon' ? '#d48d5d' : '#8b836b';
    spawnParticle(
      sim,
      p.x + (nextRandom(sim) - 0.5) * 28,
      p.y - 34,
      (nextRandom(sim) - 0.5) * 45,
      -40 - nextRandom(sim) * 40,
      6 + nextRandom(sim) * 5,
      dustColor,
      0.35 + nextRandom(sim) * 0.2,
      'dust'
    );
  }
  if (p.isBoosting && nextRandom(sim) < 0.9) {
    spawnParticle(
      sim,
      p.x + (nextRandom(sim) < 0.5 ? -9 : 9),
      p.y - 38,
      (nextRandom(sim) - 0.5) * 32,
      -120 - nextRandom(sim) * 80,
      5 + nextRandom(sim) * 4,
      nextRandom(sim) < 0.5 ? '#ffcf54' : '#ff6b35',
      0.2 + nextRandom(sim) * 0.14,
      'boost'
    );
  }

  // Distance, score, biome & milestone progression (skip scoring in title demo)
  if (!isDemoMode) {
    const distDeltaM = (p.speed * dt) / ROAD_CONSTANTS.PIXELS_PER_METER;
    sim.distanceM += distDeltaM;
    const speedKmh = Math.round(p.speed * SPEED_CONSTANTS.UNIT_TO_KMH);
    if (speedKmh > sim.topSpeedKmh) {
      sim.topSpeedKmh = speedKmh;
    }
    sim.score += distDeltaM * (p.isBoosting ? 2.4 : 1.1) * (1 + sim.combo * 0.08);

    // Biome transition event
    if (roadHere.biome !== sim.currentBiome) {
      sim.currentBiome = roadHere.biome;
      sim.biomeBannerTimer = 2.6;
      sim.pendingEvents.push({ type: 'biome_change', intensity: 1, biome: roadHere.biome });
      spawnFloatingText(sim, p.x, p.y + 70, BIOMES[roadHere.biome].name, BIOMES[roadHere.biome].bannerAccent, 1.3, 1.4);
    }

    // Milestone ding every 500m
    if (sim.distanceM >= sim.lastMilestoneM + 500) {
      sim.lastMilestoneM = Math.floor(sim.distanceM / 500) * 500;
      sim.score += 250;
      sim.pendingEvents.push({ type: 'milestone', intensity: 1, distanceM: sim.lastMilestoneM });
      spawnFloatingText(sim, p.x, p.y + 55, `${sim.lastMilestoneM}M +250`, '#ffe36e', 1.2, 1.1);
    }
  }

  // Speed lines at high speed
  const targetLines =
    p.speed > SPEED_CONSTANTS.MAX_GAS_SPEED * 0.92
      ? Math.min(1, (p.speed - SPEED_CONSTANTS.MAX_GAS_SPEED * 0.92) / 180)
      : 0;
  sim.speedLineAlpha += (targetLines - sim.speedLineAlpha) * Math.min(1, dt * 8);

  // Extend endless road and spawn waves ahead
  extendRoadAhead(sim, p.y + 2200, p.y - 480);

  const progressFactor = Math.min(1, sim.distanceM / 2400);
  if (sim.mode === 'traffic') {
    const spawnSpacing = 440 - progressFactor * 135 + nextRandom(sim) * 90;
    if (p.y + 1500 > sim.lastTrafficSpawnY + spawnSpacing) {
      sim.lastTrafficSpawnY = p.y + 1500;
      spawnTrafficWave(sim, sim.lastTrafficSpawnY);
    }
  } else {
    sim.lastTrafficSpawnY = p.y + 1500;
    if (sim.traffic.length > 0) {
      sim.traffic = [];
    }
  }

  if (p.y + 1650 > sim.lastFeatureSpawnY + 620) {
    sim.lastFeatureSpawnY = p.y + 1650 + nextRandom(sim) * 450;
    if (nextRandom(sim) < 0.72) {
      spawnRoadFeature(sim, sim.lastFeatureSpawnY);
    }
  }

  // Check road features (boost strips & oil slicks)
  updateRoadFeatures(sim, isDemoMode);

  // Update traffic AI and resolve collisions (slowdown, NO END!)
  updateTraffic(sim, dt, isDemoMode);
}

function updateRoadFeatures(sim: GameSimulation, isDemoMode: boolean): void {
  const p = sim.player;
  for (const f of sim.features) {
    if (f.used) continue;
    if (Math.abs(f.y - p.y) > f.length * 0.5 + p.length * 0.45) continue;

    const sample = sampleRoadAt(sim.roadNodes, f.y);
    const fx = getLaneCenterX(sample, f.lane);
    if (Math.abs(fx - p.x) > ROAD_CONSTANTS.LANE_WIDTH * 0.48) continue;

    f.used = true;
    if (f.kind === 'boost') {
      p.boostPadTimer = 1.15;
      p.boostEnergy = Math.min(100, p.boostEnergy + 30);
      p.speed = Math.max(p.speed, SPEED_CONSTANTS.MAX_BOOST_SPEED * 0.92);
      p.squashX = 0.86;
      p.squashY = 1.18;
      if (!isDemoMode) {
        sim.score += 120;
        sim.pendingEvents.push({ type: 'boost_pad', intensity: 1 });
        spawnFloatingText(sim, p.x, p.y + 42, 'TURBO!', '#5ce8ff', 1.15, 0.85);
      }
      for (let i = 0; i < 12; i++) {
        spawnParticle(
          sim,
          p.x + (nextRandom(sim) - 0.5) * 32,
          p.y - 24,
          (nextRandom(sim) - 0.5) * 140,
          -140 - nextRandom(sim) * 120,
          5 + nextRandom(sim) * 4,
          i % 2 === 0 ? '#5ce8ff' : '#fff7b0',
          0.32 + nextRandom(sim) * 0.16,
          'boost'
        );
      }
    } else if (!isDemoMode) {
      // Oil slick causes brief lateral slip + minor slowdown, never kills player
      p.oilSlipTimer = 0.72;
      p.speed = Math.max(SPEED_CONSTANTS.MIN_SPEED, p.speed * 0.84);
      sim.trauma = Math.min(1, sim.trauma + 0.25);
      sim.pendingEvents.push({ type: 'oil_slip', intensity: 0.7 });
      spawnFloatingText(sim, p.x, p.y + 42, 'SLIP!', '#d99a3a', 1.05, 0.75);
    }
  }
}

function updateTraffic(sim: GameSimulation, dt: number, isDemoMode: boolean): void {
  const p = sim.player;

  for (let i = sim.traffic.length - 1; i >= 0; i--) {
    const car = sim.traffic[i];
    const spec = VEHICLE_SPECS[car.kind];
    car.hitFlash = Math.max(0, car.hitFlash - dt);
    car.laneChangeCooldown = Math.max(0, car.laneChangeCooldown - dt);

    const sample = sampleRoadAt(sim.roadNodes, car.y);
    const laneCount = Math.max(2, Math.round(sample.lanes));
    // Clamp lane index cleanly if the road narrows ahead
    if (car.lane >= laneCount) {
      car.lane = laneCount - 1;
    }

    // Check vehicle directly ahead in same lane to avoid piling up
    let leader: TrafficCar | null = null;
    let leaderGap = 9999;
    for (const other of sim.traffic) {
      if (other.id === car.id) continue;
      if (other.y <= car.y) continue;
      const dx = Math.abs(other.x - car.x);
      if (dx > (car.width + other.width) * 0.65) continue;
      const gap = other.y - other.length * 0.5 - (car.y + car.length * 0.5);
      if (gap < leaderGap) {
        leaderGap = gap;
        leader = other;
      }
    }

    // Adaptive braking & smart lane-change telegraph for nimble vehicles (taxi, coupe)
    if (leader && leaderGap < 155) {
      car.braking = true;
      car.speed += (Math.min(car.targetSpeed, leader.speed * 0.94) - car.speed) * Math.min(1, dt * 6);
      if (spec.canChangeLane && car.laneChangeCooldown <= 0 && car.laneChangeIntent === 0) {
        const tryDirs = nextRandom(sim) < 0.5 ? [-1, 1] : [1, -1];
        for (const dir of tryDirs) {
          const nextLane = car.lane + dir;
          if (nextLane < 0 || nextLane >= laneCount) continue;
          const nextX = getLaneCenterX(sample, nextLane);
          const blocked = sim.traffic.some(
            (other) =>
              other.id !== car.id &&
              Math.abs(other.x - nextX) < 52 &&
              Math.abs(other.y - car.y) < 150
          );
          if (!blocked) {
            car.laneChangeIntent = dir as -1 | 1;
            car.blinker = dir as -1 | 1;
            car.blinkerTimer = 0.65; // Visible amber blinker telegraph before moving!
            break;
          }
        }
      }
    } else {
      car.braking = false;
      car.speed += (car.targetSpeed - car.speed) * Math.min(1, dt * 3);
      // Opportunistic taxi weave on wide open roads
      if (car.kind === 'taxi' && car.laneChangeCooldown <= 0 && car.laneChangeIntent === 0 && nextRandom(sim) < dt * 0.25) {
        const dir = nextRandom(sim) < 0.5 ? -1 : 1;
        const nextLane = car.lane + dir;
        if (nextLane >= 0 && nextLane < laneCount) {
          const nextX = getLaneCenterX(sample, nextLane);
          const blocked = sim.traffic.some(
            (other) => other.id !== car.id && Math.abs(other.x - nextX) < 54 && Math.abs(other.y - car.y) < 170
          );
          if (!blocked) {
            car.laneChangeIntent = dir as -1 | 1;
            car.blinker = dir as -1 | 1;
            car.blinkerTimer = 0.85;
          }
        }
      }
    }

    // Complete blinker telegraph before shifting lanes
    if (car.blinkerTimer > 0) {
      car.blinkerTimer -= dt;
      if (car.blinkerTimer <= 0 && car.laneChangeIntent !== 0) {
        car.lane = Math.max(0, Math.min(laneCount - 1, car.lane + car.laneChangeIntent));
        car.laneChangeIntent = 0;
        car.laneChangeCooldown = 3.2 + nextRandom(sim) * 3;
      }
    } else if (car.laneChangeIntent === 0) {
      car.blinker = 0;
    }

    car.y += car.speed * dt;
    car.prevLaneOffset = car.laneOffset;
    car.laneOffset += (car.lane - car.laneOffset) * Math.min(1, dt * 4.5);
    const laneVel = (car.laneOffset - car.prevLaneOffset) / dt;
    car.x = getLaneCenterX(sample, car.laneOffset);

    // Tilt NPC cars smoothly to follow BOTH road curves and lane-change turns
    const roadSlopeAngle = Math.atan2(sample.tangentX, 1);
    const laneShiftAngle = Math.atan2(laneVel * ROAD_CONSTANTS.LANE_WIDTH, Math.max(110, car.speed));
    const targetAngle = Math.max(-0.46, Math.min(0.46, roadSlopeAngle + laneShiftAngle * 1.25));
    car.angle += (targetAngle - car.angle) * Math.min(1, dt * 10);

    // Overtake & near-miss detection
    if (!isDemoMode && !car.passed && car.y + car.length * 0.4 < p.y - p.length * 0.4) {
      car.passed = true;
      sim.overtakes += 1;
      sim.score += 45;
    }

    // Near-miss reward when zipping past traffic closely at brisk speed!
    if (!isDemoMode && !car.nearMissed && p.speed > 260) {
      const dx = Math.abs(p.x - car.x);
      const dy = Math.abs(p.y - car.y);
      const overlapX = (p.width + car.width) * 0.5;
      const overlapY = (p.length + car.length) * 0.5;
      if (dy < overlapY * 0.72 && dx >= overlapX - 2 && dx < overlapX + 26) {
        car.nearMissed = true;
        sim.nearMisses += 1;
        sim.combo = Math.min(12, sim.combo + 1);
        sim.comboTimer = 3.8;
        const bonus = 80 + sim.combo * 25;
        sim.score += bonus;
        p.boostEnergy = Math.min(100, p.boostEnergy + 14);
        sim.pendingEvents.push({ type: 'near_miss', intensity: Math.min(1, 0.4 + sim.combo * 0.1), combo: sim.combo });
        spawnFloatingText(
          sim,
          p.x,
          p.y + 52,
          sim.combo > 1 ? `CLOSE! x${sim.combo}` : `+${bonus}`,
          '#ffe466',
          sim.combo > 2 ? 1.18 : 1,
          0.8
        );
      }
    }

    // Collision check — slows player down, pushes apart cleanly, NEVER ends game!
    resolveCarCollision(sim, car, spec.slowdownFactor, isDemoMode);

    // Prune cars far behind camera or impossibly far ahead
    if (car.y < p.y - 460 || car.y > p.y + 2600) {
      sim.traffic.splice(i, 1);
    }
  }
}

export function resolveCarCollision(
  sim: GameSimulation,
  car: TrafficCar,
  slowdownFactor: number,
  isDemoMode = false
): boolean {
  const p = sim.player;
  const dx = p.x - car.x;
  const dy = p.y - car.y;
  const minX = (p.width + car.width) * 0.46;
  const minY = (p.length + car.length) * 0.47;

  if (Math.abs(dx) >= minX || Math.abs(dy) >= minY) {
    return false;
  }

  const penX = minX - Math.abs(dx);
  const penY = minY - Math.abs(dy);

  // Separate cleanly along shallowest overlap axis so player never gets stuck inside traffic
  if (penX < penY) {
    const pushDir = dx === 0 ? 1 : Math.sign(dx);
    p.x += pushDir * (penX + 2);
    p.vx = pushDir * 175;
    if (p.hitCooldown <= 0) {
      p.speed = Math.max(SPEED_CONSTANTS.MIN_SPEED, p.speed * (slowdownFactor + 0.18));
    }
  } else {
    const pushDir = dy === 0 ? -1 : Math.sign(dy);
    if (pushDir < 0) {
      // Rear-ended traffic car ahead -> major slowdown!
      p.y = car.y - minY - 2;
      const dropped = Math.min(p.speed * slowdownFactor, car.speed * 0.85);
      p.speed = Math.max(SPEED_CONSTANTS.MIN_SPEED, dropped);
    } else {
      // Got tapped from behind -> small forward bump
      p.y = car.y + minY + 2;
      p.speed = Math.max(p.speed, car.speed * 1.05);
    }
  }

  if (p.hitCooldown <= 0) {
    p.hitCooldown = 0.48;
    p.hitFlash = 0.35;
    p.slowdownNotice = 0.85;
    p.squashX = 1.18;
    p.squashY = 0.84;
    p.boostPadTimer = 0;
    car.hitFlash = 0.25;
    sim.trauma = Math.min(1, sim.trauma + 0.52);
    sim.hitstopTimer = isDemoMode ? 0 : 0.042;

    if (!isDemoMode) {
      sim.bumps += 1;
      sim.combo = 0;
      sim.comboTimer = 0;
      sim.pendingEvents.push({ type: 'bump', intensity: Math.min(1, 0.5 + (1 - slowdownFactor)) });
      spawnFloatingText(sim, p.x, p.y + 46, 'SLOW!', '#ff6b57', 1.12, 0.72);
    }

    const sparkX = (p.x + car.x) * 0.5;
    const sparkY = (p.y + car.y) * 0.5;
    for (let s = 0; s < 14; s++) {
      const ang = nextRandom(sim) * Math.PI * 2;
      const spd = 90 + nextRandom(sim) * 190;
      spawnParticle(
        sim,
        sparkX,
        sparkY,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        3 + nextRandom(sim) * 3.5,
        s % 2 === 0 ? '#ffe16e' : '#ff6b35',
        0.24 + nextRandom(sim) * 0.18,
        'spark'
      );
    }
  }

  return true;
}

function updateParticles(sim: GameSimulation, dt: number): void {
  for (const pt of sim.particles) {
    if (!pt.active) continue;
    pt.life -= dt;
    if (pt.life <= 0) {
      pt.active = false;
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.pow(0.25, dt);
  }
}

function updateFloatingTexts(sim: GameSimulation, dt: number): void {
  for (const ft of sim.floatingTexts) {
    if (!ft.active) continue;
    ft.life -= dt;
    if (ft.life <= 0) {
      ft.active = false;
      continue;
    }
    ft.y += 62 * dt;
  }
}

function updateSkidMarks(sim: GameSimulation, dt: number): void {
  for (const s of sim.skidMarks) {
    if (!s.active) continue;
    s.alpha -= dt * 0.14;
    if (s.alpha <= 0) {
      s.active = false;
    }
  }
}

export function getHudSnapshot(sim: GameSimulation, save: SaveData): HudSnapshot {
  const speedKmh = Math.round(sim.player.speed * SPEED_CONSTANTS.UNIT_TO_KMH);
  const speedRatio = Math.max(
    0,
    Math.min(1, (sim.player.speed - SPEED_CONSTANTS.MIN_SPEED) / (SPEED_CONSTANTS.MAX_BOOST_SPEED - SPEED_CONSTANTS.MIN_SPEED))
  );
  const gear =
    speedKmh < 65 ? 1 : speedKmh < 100 ? 2 : speedKmh < 135 ? 3 : speedKmh < 170 ? 4 : 5;
  const roadSample = sampleRoadAt(sim.roadNodes, sim.player.y);
  const biomeData = BIOMES[sim.currentBiome];

  return {
    mode: sim.mode,
    speedKmh,
    speedRatio,
    boostEnergy: Math.round(sim.player.boostEnergy),
    isBoosting: sim.player.isBoosting,
    distanceM: Math.floor(sim.distanceM),
    score: Math.floor(sim.score),
    bestScore: Math.max(save.bestScore, Math.floor(sim.score)),
    bestDistanceM: Math.max(save.bestDistanceM, Math.floor(sim.distanceM)),
    topSpeedKmh: Math.max(save.topSpeedKmh, sim.topSpeedKmh),
    overtakes: sim.overtakes,
    nearMisses: sim.nearMisses,
    combo: sim.combo,
    biome: sim.currentBiome,
    biomeName: biomeData.name,
    biomeAccent: biomeData.bannerAccent,
    biomeBannerTimer: sim.biomeBannerTimer,
    bumps: sim.bumps,
    gear,
    offRoad: sim.player.offRoad,
    slowdownFlash: sim.player.slowdownNotice > 0,
    lanes: Math.round(roadSample.lanes),
  };
}
