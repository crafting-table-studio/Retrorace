import test from 'node:test';
import assert from 'node:assert/strict';
import { extendRoadAhead, getBiomeAtDistance, getLaneCenterX, sampleRoadAt } from './road';
import {
  createSimulation,
  resolveCarCollision,
  setSimulationMode,
  spawnTrafficWave,
  stepSimulation,
} from './simulation';
import { InputState, ROAD_CONSTANTS, SPEED_CONSTANTS, TrafficCar } from './types';

const NEUTRAL_INPUT: InputState = {
  left: false,
  right: false,
  gas: false,
  brake: false,
  boost: false,
  steerAnalog: 0,
};

test('getBiomeAtDistance cycles endlessly through all four biomes', () => {
  assert.equal(getBiomeAtDistance(0), 'valley');
  assert.equal(getBiomeAtDistance(ROAD_CONSTANTS.BIOME_DISTANCE_M + 10), 'coast');
  assert.equal(getBiomeAtDistance(ROAD_CONSTANTS.BIOME_DISTANCE_M * 2 + 10), 'canyon');
  assert.equal(getBiomeAtDistance(ROAD_CONSTANTS.BIOME_DISTANCE_M * 3 + 10), 'dusk');
  assert.equal(getBiomeAtDistance(ROAD_CONSTANTS.BIOME_DISTANCE_M * 4 + 10), 'valley');
});

test('road generator extends endlessly with valid lane widths and smooth geometry', () => {
  const sim = createSimulation(42);
  extendRoadAhead(sim, 12000, -300);

  const farSample = sampleRoadAt(sim.roadNodes, 10000);
  assert.ok(farSample.lanes >= ROAD_CONSTANTS.MIN_LANES - 0.01);
  assert.ok(farSample.lanes <= ROAD_CONSTANTS.MAX_LANES + 0.01);
  assert.equal(Number.isFinite(farSample.centerX), true);

  const lane0 = getLaneCenterX(farSample, 0);
  const lastLane = getLaneCenterX(farSample, Math.round(farSample.lanes) - 1);
  assert.ok(lastLane > lane0);
});

test('rear-ending traffic slows the player down, resets combo, and never stops dead or ends game', () => {
  const sim = createSimulation(101);
  sim.phase = 'playing';
  sim.player.x = 0;
  sim.player.y = 300;
  sim.player.speed = 540;
  sim.combo = 4;
  sim.comboTimer = 2.5;

  const blocker: TrafficCar = {
    id: 999,
    kind: 'truck',
    color: '#c96d3b',
    x: 0,
    y: 345,
    width: 48,
    length: 122,
    speed: 170,
    targetSpeed: 170,
    lane: 1,
    laneOffset: 1,
    prevLaneOffset: 1,
    angle: 0,
    blinker: 0,
    blinkerTimer: 0,
    laneChangeCooldown: 5,
    laneChangeIntent: 0,
    passed: false,
    nearMissed: false,
    hitFlash: 0,
    braking: false,
  };

  const collided = resolveCarCollision(sim, blocker, 0.5, false);
  assert.equal(collided, true);
  assert.ok(sim.player.speed < 540, 'speed must drop on rear-end impact');
  assert.ok(sim.player.speed >= SPEED_CONSTANTS.MIN_SPEED, 'speed must stay above min endless floor');
  assert.equal(sim.bumps, 1);
  assert.equal(sim.combo, 0);
  assert.equal(sim.phase, 'playing', 'game must never end on traffic bump');
  assert.ok(sim.player.y < blocker.y, 'player must be separated cleanly behind blocker');
});

test('spawnTrafficWave always leaves at least one open lane', () => {
  const sim = createSimulation(777);
  extendRoadAhead(sim, 6000, -300);

  for (let y = 1000; y <= 5000; y += 500) {
    sim.traffic = [];
    spawnTrafficWave(sim, y);
    const sample = sampleRoadAt(sim.roadNodes, y);
    const laneCount = Math.max(2, Math.round(sample.lanes));
    assert.ok(
      sim.traffic.length <= laneCount - 1,
      `spawned ${sim.traffic.length} cars on ${laneCount}-lane road — must leave an open lane`
    );
  }
});

test('player survives first 4 seconds with no input and keeps advancing endlessly', () => {
  const sim = createSimulation(2026);
  sim.phase = 'playing';
  const startY = sim.player.y;

  for (let i = 0; i < 240; i++) {
    stepSimulation(sim, 1 / 60, NEUTRAL_INPUT, false);
  }

  assert.equal(sim.phase, 'playing');
  assert.ok(sim.player.y > startY + 900, 'player should cruise smoothly forward with auto-gas');
  assert.ok(sim.distanceM > 40, 'distance should increase');
  assert.ok(sim.score > 40, 'score should increase');
  assert.ok(sim.player.speed >= SPEED_CONSTANTS.MIN_SPEED);
});

test('passing closely alongside a traffic car triggers a near-miss combo bonus', () => {
  const sim = createSimulation(55);
  sim.phase = 'playing';
  sim.player.x = 0;
  sim.player.y = 400;
  sim.player.speed = 460;

  const sample = sampleRoadAt(sim.roadNodes, 400);
  const adjacentCar: TrafficCar = {
    id: 500,
    kind: 'sedan',
    color: '#3d7ed6',
    x: sim.player.x + 52, // Just outside collision box, inside near-miss halo
    y: 410,
    width: 38,
    length: 72,
    speed: 220,
    targetSpeed: 220,
    lane: 2,
    laneOffset: 2,
    prevLaneOffset: 2,
    angle: 0,
    blinker: 0,
    blinkerTimer: 0,
    laneChangeCooldown: 5,
    laneChangeIntent: 0,
    passed: false,
    nearMissed: false,
    hitFlash: 0,
    braking: false,
  };
  // Align laneOffset with exact X so updateTraffic keeps it beside the player
  const approxLane = ((adjacentCar.x - sample.centerX + sample.halfWidth) / ROAD_CONSTANTS.LANE_WIDTH) - 0.5;
  adjacentCar.lane = approxLane;
  adjacentCar.laneOffset = approxLane;
  sim.traffic.push(adjacentCar);

  stepSimulation(sim, 0.016, NEUTRAL_INPUT, false);
  assert.equal(sim.nearMisses, 1);
  assert.equal(sim.combo, 1);
  assert.ok(sim.score > 50);
});

test('steering left and right moves the car laterally and tilts body angle', () => {
  const sim = createSimulation(88);
  sim.phase = 'playing';
  const startX = sim.player.x;

  for (let i = 0; i < 30; i++) {
    stepSimulation(sim, 1 / 60, { ...NEUTRAL_INPUT, right: true }, false);
  }
  assert.ok(sim.player.x > startX + 35, 'car should steer right');
  assert.ok(sim.player.angle > 0.02, 'car should lean right while steering');

  const midX = sim.player.x;
  for (let i = 0; i < 60; i++) {
    stepSimulation(sim, 1 / 60, { ...NEUTRAL_INPUT, left: true }, false);
  }
  assert.ok(sim.player.x < midX - 60, 'car should steer left');
  assert.ok(sim.player.angle < -0.02, 'car should lean left while steering');
});

test('free ride mode spawns zero traffic cars while keeping the endless road moving', () => {
  const sim = createSimulation(303, 'free');
  sim.phase = 'playing';
  assert.equal(sim.traffic.length, 0);

  for (let i = 0; i < 360; i++) {
    stepSimulation(sim, 1 / 60, NEUTRAL_INPUT, false);
  }

  assert.equal(sim.traffic.length, 0, 'free ride must never spawn traffic');
  assert.ok(sim.distanceM > 60, 'distance must advance normally in free ride');
  assert.ok(sim.score > 60, 'score must advance normally in free ride');

  // Switching from traffic to free clears active cars immediately
  setSimulationMode(sim, 'traffic');
  assert.ok(sim.traffic.length > 0, 'switching back to traffic should seed cars');
  setSimulationMode(sim, 'free');
  assert.equal(sim.traffic.length, 0, 'switching to free should clear existing cars');
});

test('npc cars tilt smoothly when following curves and when changing lanes', () => {
  const sim = createSimulation(404, 'traffic');
  sim.phase = 'playing';

  // Force a right-curving road segment right where an NPC car drives
  sim.roadNodes = [
    { index: 0, y: 0, centerX: 0, lanes: 3, curve: 0.5, biome: 'valley', isBridge: false, hasChevron: null },
    { index: 1, y: 1000, centerX: 350, lanes: 3, curve: 0.5, biome: 'valley', isBridge: false, hasChevron: null },
    { index: 2, y: 2000, centerX: 700, lanes: 3, curve: 0.5, biome: 'valley', isBridge: false, hasChevron: null },
  ];

  const curveCar: TrafficCar = {
    id: 700,
    kind: 'sedan',
    color: '#3d7ed6',
    x: 0,
    y: 450,
    width: 38,
    length: 72,
    speed: 220,
    targetSpeed: 220,
    lane: 1,
    laneOffset: 1,
    prevLaneOffset: 1,
    angle: 0,
    blinker: 0,
    blinkerTimer: 0,
    laneChangeCooldown: 10,
    laneChangeIntent: 0,
    passed: false,
    nearMissed: false,
    hitFlash: 0,
    braking: false,
  };
  sim.traffic = [curveCar];

  for (let i = 0; i < 20; i++) {
    stepSimulation(sim, 1 / 60, NEUTRAL_INPUT, false);
  }
  assert.ok(curveCar.angle > 0.15, `expected positive tilt on right curve, got ${curveCar.angle}`);

  // Now verify lane-change tilt on a straight road
  sim.roadNodes = [
    { index: 0, y: 0, centerX: 0, lanes: 3, curve: 0, biome: 'valley', isBridge: false, hasChevron: null },
    { index: 1, y: 2000, centerX: 0, lanes: 3, curve: 0, biome: 'valley', isBridge: false, hasChevron: null },
  ];
  curveCar.y = 500;
  curveCar.angle = 0;
  curveCar.lane = 0; // shifting left from lane 1 -> 0
  curveCar.laneOffset = 1;
  curveCar.prevLaneOffset = 1;
  sim.traffic = [curveCar];

  for (let i = 0; i < 12; i++) {
    stepSimulation(sim, 1 / 60, NEUTRAL_INPUT, false);
  }
  assert.ok(curveCar.angle < -0.1, `expected negative tilt when turning left into lane 0, got ${curveCar.angle}`);
});
