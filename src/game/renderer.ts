import { getLaneCenterX, sampleRoadAt } from './road';
import { getTrafficSprite, SpriteBank } from './sprites';
import { BIOMES, GameSimulation, ROAD_CONSTANTS } from './types';

export interface ViewportMetrics {
  width: number;
  height: number;
  scale: number;
  cameraX: number;
  cameraY: number;
  playerScreenYRatio: number;
}

/** Smoothly tracks camera center and keeps mobile 4-lane roads completely legible. */
export function computeViewportMetrics(
  sim: GameSimulation,
  width: number,
  height: number,
  cameraXState: { value: number }
): ViewportMetrics {
  // Fit a full 4-lane highway + curbs comfortably on narrow Android portrait screens
  const minWorldWidth = 376;
  const widthScale = width / minWorldWidth;
  const heightScale = height / 760;
  const scale = width < 640 ? Math.min(1.06, widthScale) : Math.max(0.95, Math.min(1.22, heightScale));

  const playerScreenYRatio = width < 640 ? 0.69 : 0.72;
  const roadAtPlayer = sampleRoadAt(sim.roadNodes, sim.player.y);
  const roadLookAhead = sampleRoadAt(sim.roadNodes, sim.player.y + 180);
  const desiredCamX = roadAtPlayer.centerX * 0.52 + roadLookAhead.centerX * 0.24 + sim.player.x * 0.24;
  cameraXState.value += (desiredCamX - cameraXState.value) * 0.14;

  return {
    width,
    height,
    scale,
    cameraX: cameraXState.value,
    cameraY: sim.player.y,
    playerScreenYRatio,
  };
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  sim: GameSimulation,
  sprites: SpriteBank,
  metrics: ViewportMetrics
): void {
  const { width, height, scale, cameraX, cameraY, playerScreenYRatio } = metrics;
  const biome = BIOMES[sim.currentBiome];

  const worldToScreenX = (wx: number) => width * 0.5 + (wx - cameraX) * scale;
  const worldToScreenY = (wy: number) => height * playerScreenYRatio - (wy - cameraY) * scale;

  // Screen shake from trauma^2
  const shakePower = sim.trauma * sim.trauma * 12;
  const shakeX = shakePower > 0.2 ? (Math.sin(sim.time * 73) * shakePower) : 0;
  const shakeY = shakePower > 0.2 ? (Math.cos(sim.time * 91) * shakePower) : 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(shakeX, shakeY);

  // 1. Background terrain striped bands (classic OutRun/Road Fighter scrolling speed sense)
  ctx.fillStyle = biome.groundBase;
  ctx.fillRect(-16, -16, width + 32, height + 32);

  const minVisY = cameraY - (height * (1 - playerScreenYRatio)) / scale - 90;
  const maxVisY = cameraY + (height * playerScreenYRatio) / scale + 130;

  const bandSize = 140;
  const firstBand = Math.floor(minVisY / bandSize) * bandSize;
  for (let by = firstBand; by < maxVisY; by += bandSize) {
    const idx = Math.round(by / bandSize);
    const bandSample = sampleRoadAt(sim.roadNodes, by + bandSize * 0.5);
    const bandBiome = BIOMES[bandSample.biome];
    const yTop = worldToScreenY(by + bandSize) - 1;
    const yBot = worldToScreenY(by) + 1;

    if (bandSample.isBridge && bandBiome.water) {
      ctx.fillStyle = bandBiome.water;
      ctx.fillRect(-16, yTop, width + 32, yBot - yTop);
      ctx.fillStyle = bandBiome.waterFoam ?? '#82d7ec';
      const waveShift = (sim.time * 32 + idx * 45) % 110;
      for (let wx = -40 + waveShift; wx < width + 60; wx += 110) {
        const wy = yTop + ((Math.abs(idx * 17) % 3) + 0.6) * ((yBot - yTop) / 3.5);
        ctx.fillRect(Math.round(wx), Math.round(wy), Math.round(28 * scale), Math.round(4 * scale));
      }
    } else if (idx % 2 !== 0) {
      ctx.fillStyle = bandBiome.groundAlt;
      ctx.fillRect(-16, yTop, width + 32, yBot - yTop);
    }
  }

  // 2. Seamless multi-pass continuous road ribbon (zero horizontal curb/asphalt seams!)
  const nodes = sim.roadNodes;
  const shoulderW = ROAD_CONSTANTS.SHOULDER_WIDTH;
  const curbW = ROAD_CONSTANTS.CURB_WIDTH;

  let firstVis = -1;
  let lastVis = -1;
  for (let i = 0; i < nodes.length - 1; i++) {
    if (nodes[i + 1].y < minVisY || nodes[i].y > maxVisY) continue;
    if (firstVis === -1) firstVis = i;
    lastVis = i;
  }

  const drawRibbon = (aIdx: number, bIdx: number, extraA: number, extraB: number, fill: string) => {
    const a = nodes[aIdx];
    const b = nodes[bIdx];
    const yA = worldToScreenY(a.y) + 2;
    const yB = worldToScreenY(b.y) - 2;
    const cAx = worldToScreenX(a.centerX);
    const cBx = worldToScreenX(b.centerX);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(cAx - extraA * scale, yA);
    ctx.lineTo(cAx + extraA * scale, yA);
    ctx.lineTo(cBx + extraB * scale, yB);
    ctx.lineTo(cBx - extraB * scale, yB);
    ctx.closePath();
    ctx.fill();
  };

  if (firstVis !== -1) {
    // Pass 1: Shoulders & bridge shadow rails
    for (let i = firstVis; i <= lastVis; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const halfA = (a.lanes * ROAD_CONSTANTS.LANE_WIDTH) / 2;
      const halfB = (b.lanes * ROAD_CONSTANTS.LANE_WIDTH) / 2;
      const palette = BIOMES[a.biome];
      if (a.isBridge) {
        drawRibbon(i, i + 1, halfA + curbW + shoulderW + 14, halfB + curbW + shoulderW + 14, 'rgba(9, 26, 38, 0.36)');
        drawRibbon(i, i + 1, halfA + curbW + 12, halfB + curbW + 12, '#cfd6db');
      } else {
        drawRibbon(i, i + 1, halfA + curbW + shoulderW, halfB + curbW + shoulderW, palette.shoulder);
      }
    }

    // Pass 2: Alternating retro arcade rumble curbs
    for (let i = firstVis; i <= lastVis; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const halfA = (a.lanes * ROAD_CONSTANTS.LANE_WIDTH) / 2;
      const halfB = (b.lanes * ROAD_CONSTANTS.LANE_WIDTH) / 2;
      const palette = BIOMES[a.biome];
      drawRibbon(i, i + 1, halfA + curbW, halfB + curbW, a.index % 2 === 0 ? palette.curbA : palette.curbB);
    }

    // Pass 3: Dark outer asphalt lip
    for (let i = firstVis; i <= lastVis; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const halfA = (a.lanes * ROAD_CONSTANTS.LANE_WIDTH) / 2;
      const halfB = (b.lanes * ROAD_CONSTANTS.LANE_WIDTH) / 2;
      drawRibbon(i, i + 1, halfA, halfB, BIOMES[a.biome].asphaltEdge);
    }

    // Pass 4: Seamless solid asphalt deck (completely covers any prior curb seam!)
    for (let i = firstVis; i <= lastVis; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const halfA = (a.lanes * ROAD_CONSTANTS.LANE_WIDTH) / 2;
      const halfB = (b.lanes * ROAD_CONSTANTS.LANE_WIDTH) / 2;
      drawRibbon(i, i + 1, halfA - 4, halfB - 4, BIOMES[a.biome].asphalt);
    }

    // Pass 5: Longitudinal tire-wear grooves, solid edge lines, dashes & curve chevrons
    for (let i = firstVis; i <= lastVis; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const palette = BIOMES[a.biome];
      const halfA = (a.lanes * ROAD_CONSTANTS.LANE_WIDTH) / 2;
      const halfB = (b.lanes * ROAD_CONSTANTS.LANE_WIDTH) / 2;
      const yA = worldToScreenY(a.y) + 2;
      const yB = worldToScreenY(b.y) - 1;
      const cAx = worldToScreenX(a.centerX);
      const cBx = worldToScreenX(b.centerX);

      const laneCount = Math.floor(Math.min(a.lanes, b.lanes) + 0.1);
      ctx.strokeStyle = palette.asphaltWear;
      ctx.lineWidth = Math.max(5, 11 * scale);
      for (let l = 0; l < laneCount; l++) {
        const centerOffA = -halfA + (l + 0.5) * ROAD_CONSTANTS.LANE_WIDTH;
        const centerOffB = -halfB + (l + 0.5) * ROAD_CONSTANTS.LANE_WIDTH;
        for (const tireOff of [-13, 13]) {
          ctx.beginPath();
          ctx.moveTo(cAx + (centerOffA + tireOff) * scale, yA);
          ctx.lineTo(cBx + (centerOffB + tireOff) * scale, yB);
          ctx.stroke();
        }
      }

      // Outer edge lines
      ctx.strokeStyle = palette.edgeLine;
      ctx.lineWidth = Math.max(2, 3 * scale);
      ctx.beginPath();
      ctx.moveTo(cAx - (halfA - 7) * scale, yA);
      ctx.lineTo(cBx - (halfB - 7) * scale, yB);
      ctx.moveTo(cAx + (halfA - 7) * scale, yA);
      ctx.lineTo(cBx + (halfB - 7) * scale, yB);
      ctx.stroke();

      // Dashed inner lane dividers
      if (a.index % 2 === 0) {
        const innerCount = Math.floor(Math.min(a.lanes, b.lanes) - 0.15);
        ctx.strokeStyle = palette.laneLine;
        ctx.lineWidth = Math.max(2, 3.4 * scale);
        for (let l = 1; l < innerCount; l++) {
          const offsetA = -halfA + l * ROAD_CONSTANTS.LANE_WIDTH;
          const offsetB = -halfB + l * ROAD_CONSTANTS.LANE_WIDTH;
          ctx.beginPath();
          ctx.moveTo(cAx + offsetA * scale, worldToScreenY(a.y) - 4 * scale);
          ctx.lineTo(cBx + offsetB * scale, worldToScreenY(b.y) + 6 * scale);
          ctx.stroke();
        }
      }

      // Painted curve warning chevrons
      if (a.hasChevron) {
        const side = a.hasChevron === 'right' ? -1 : 1;
        const sx = cAx + side * (halfA + curbW + 22) * scale;
        const sy = (yA + yB) * 0.5;
        ctx.fillStyle = '#18181f';
        ctx.fillRect(sx - 9 * scale, sy - 8 * scale, 18 * scale, 16 * scale);
        ctx.fillStyle = '#f5ca45';
        ctx.beginPath();
        const dir = a.hasChevron === 'right' ? 1 : -1;
        ctx.moveTo(sx - dir * 4 * scale, sy - 6 * scale);
        ctx.lineTo(sx + dir * 5 * scale, sy);
        ctx.lineTo(sx - dir * 4 * scale, sy + 6 * scale);
        ctx.lineTo(sx - dir * 1 * scale, sy);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // 3. Road surface features (Boost strips & organic pixel oil slicks)
  for (const f of sim.features) {
    if (f.y < minVisY - 60 || f.y > maxVisY + 60) continue;
    const sample = sampleRoadAt(nodes, f.y);
    const fx = worldToScreenX(getLaneCenterX(sample, f.lane));
    const fy = worldToScreenY(f.y);
    const fw = 48 * scale;
    const fl = f.length * scale;

    if (f.kind === 'boost') {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.fillStyle = f.used ? 'rgba(62, 168, 198, 0.28)' : 'rgba(26, 62, 82, 0.72)';
      ctx.fillRect(-fw * 0.5, -fl * 0.5, fw, fl);
      const pulse = Math.floor(sim.time * 10) % 3;
      for (let c = 0; c < 3; c++) {
        const cy = fl * 0.3 - c * (fl * 0.3);
        const lit = c === pulse;
        ctx.strokeStyle = f.used ? '#63b7cf' : lit ? '#fff59d' : '#4ce3ff';
        ctx.lineWidth = Math.max(2.5, 4.5 * scale);
        ctx.beginPath();
        ctx.moveTo(-fw * 0.34, cy + 8 * scale);
        ctx.lineTo(0, cy - 10 * scale);
        ctx.lineTo(fw * 0.34, cy + 8 * scale);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // Organic stepped retro pixel oil spill with rainbow sheen
      ctx.save();
      ctx.translate(Math.round(fx), Math.round(fy));
      const p = Math.max(3, Math.round(4 * scale));
      ctx.fillStyle = '#121318';
      ctx.fillRect(-5 * p, -3 * p, 10 * p, 6 * p);
      ctx.fillRect(-4 * p, -5 * p, 7 * p, 10 * p);
      ctx.fillRect(-6 * p, -1 * p, 12 * p, 3 * p);
      ctx.fillRect(2 * p, 2 * p, 4 * p, 3 * p);
      ctx.fillRect(-6 * p, -4 * p, 3 * p, 2 * p);
      // Subtle iridescent oil highlights
      ctx.fillStyle = '#3b3761';
      ctx.fillRect(-3 * p, -3 * p, 4 * p, 2 * p);
      ctx.fillStyle = '#2d5761';
      ctx.fillRect(0, 0, 4 * p, 2 * p);
      ctx.fillStyle = '#6f5c99';
      ctx.fillRect(-2 * p, -2 * p, 2 * p, 1 * p);
      ctx.restore();
    }
  }

  // 4. Tire skid marks
  for (const s of sim.skidMarks) {
    if (!s.active) continue;
    if (s.y1 < minVisY && s.y2 < minVisY) continue;
    ctx.strokeStyle = `rgba(18, 20, 26, ${s.alpha.toFixed(2)})`;
    ctx.lineWidth = Math.max(2, s.width * scale);
    ctx.beginPath();
    ctx.moveTo(worldToScreenX(s.x1), worldToScreenY(s.y1));
    ctx.lineTo(worldToScreenX(s.x2), worldToScreenY(s.y2));
    ctx.stroke();
  }

  // 5. Dusk headlight cones & warm streetlight pools (drawn beneath vehicles for clean crisp read)
  if (biome.headlights) {
    ctx.save();
    // Player twin headlight beams
    const px = worldToScreenX(sim.player.x);
    const py = worldToScreenY(sim.player.y);
    drawHeadlightCone(ctx, px, py - 28 * scale, sim.player.angle, 165 * scale, 58 * scale, 'rgba(255, 244, 184, 0.22)');
    for (const car of sim.traffic) {
      if (car.y < minVisY || car.y > maxVisY) continue;
      const cx = worldToScreenX(car.x);
      const cy = worldToScreenY(car.y);
      drawHeadlightCone(ctx, cx, cy - car.length * 0.4 * scale, car.angle, 110 * scale, 40 * scale, 'rgba(255, 238, 175, 0.14)');
    }
    ctx.restore();
  }

  // 6. Traffic cars
  for (const car of sim.traffic) {
    if (car.y < minVisY - 120 || car.y > maxVisY + 120) continue;
    const cx = worldToScreenX(car.x);
    const cy = worldToScreenY(car.y);
    const w = car.width * scale;
    const h = car.length * scale;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(car.angle);

    // Crisp grounded drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fillRect(-w * 0.46 + 4 * scale, -h * 0.46 + 5 * scale, w * 0.96, h * 0.96);

    const sprite = getTrafficSprite(sprites, car.kind, car.color);
    ctx.drawImage(sprite, -w * 0.56, -h * 0.52, w * 1.12, h * 1.04);

    // Braking ruby glow bar
    if (car.braking) {
      ctx.fillStyle = 'rgba(255, 59, 48, 0.85)';
      ctx.fillRect(-w * 0.38, h * 0.44, w * 0.24, 4 * scale);
      ctx.fillRect(w * 0.14, h * 0.44, w * 0.24, 4 * scale);
    }

    // Amber turn signal telegraph when taxi/coupe is about to change lanes!
    if (car.blinker !== 0 && Math.floor(sim.time * 10) % 2 === 0) {
      ctx.fillStyle = '#ffbf26';
      const bx = car.blinker > 0 ? w * 0.35 : -w * 0.49;
      ctx.fillRect(bx, h * 0.3, w * 0.15, 6 * scale);
      ctx.fillRect(bx, -h * 0.36, w * 0.15, 6 * scale);
    }

    // Impact flash
    if (car.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 248, 220, ${(car.hitFlash * 2.4).toFixed(2)})`;
      ctx.fillRect(-w * 0.5, -h * 0.48, w, h * 0.96);
    }

    ctx.restore();
  }

  // 7. Player GT coupe
  {
    const p = sim.player;
    const px = worldToScreenX(p.x);
    const py = worldToScreenY(p.y);
    const w = p.width * scale * p.squashX;
    const h = p.length * scale * p.squashY;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(p.angle);

    // Ground drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fillRect(-w * 0.46 + 4 * scale, -h * 0.46 + 6 * scale, w * 0.96, h * 0.96);

    // Boost twin flame tongues
    if (p.isBoosting) {
      const flicker = 0.75 + Math.sin(sim.time * 60) * 0.25;
      ctx.fillStyle = '#ff6b35';
      ctx.fillRect(-w * 0.22, h * 0.46, w * 0.14, 18 * scale * flicker);
      ctx.fillRect(w * 0.08, h * 0.46, w * 0.14, 18 * scale * flicker);
      ctx.fillStyle = '#fff59d';
      ctx.fillRect(-w * 0.19, h * 0.46, w * 0.08, 10 * scale * flicker);
      ctx.fillRect(w * 0.11, h * 0.46, w * 0.08, 10 * scale * flicker);
    }

    ctx.drawImage(sprites.player, -w * 0.58, -h * 0.52, w * 1.16, h * 1.04);

    // Brake light glow
    if (p.braking) {
      ctx.fillStyle = 'rgba(255, 62, 48, 0.92)';
      ctx.fillRect(-w * 0.38, h * 0.42, w * 0.26, 5 * scale);
      ctx.fillRect(w * 0.12, h * 0.42, w * 0.26, 5 * scale);
    }

    // Bumper slowdown flash (soft blink while recovering speed)
    if (p.hitFlash > 0 && Math.floor(sim.time * 24) % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 232, 196, 0.65)';
      ctx.fillRect(-w * 0.5, -h * 0.48, w, h * 0.96);
    }

    ctx.restore();
  }

  // 8. Roadside props (trees, palms, cacti, rocks, dusk lamps, mileposts)
  for (const prop of sim.props) {
    if (prop.y < minVisY - 80 || prop.y > maxVisY + 80) continue;
    const sample = sampleRoadAt(nodes, prop.y);
    const half = sample.halfWidth + ROAD_CONSTANTS.CURB_WIDTH;
    const wx = sample.centerX + prop.side * (half + prop.offsetFromEdge);
    const sx = worldToScreenX(wx);
    const sy = worldToScreenY(prop.y);

    if (prop.kind === 'lamp') {
      // Dusk streetlight post & warm amber light pool
      ctx.fillStyle = 'rgba(255, 196, 86, 0.16)';
      ctx.beginPath();
      ctx.arc(sx - prop.side * 16 * scale, sy, 34 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c6678';
      ctx.fillRect(sx - 3 * scale, sy - 3 * scale, 6 * scale, 6 * scale);
      ctx.fillStyle = '#ffe599';
      ctx.fillRect(sx - prop.side * 14 * scale - 4 * scale, sy - 3 * scale, 8 * scale, 6 * scale);
      continue;
    }

    if (prop.kind === 'milepost') {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(sx - 4 * scale + 3, sy - 4 * scale + 3, 10 * scale, 10 * scale);
      ctx.fillStyle = '#f5f2e8';
      ctx.fillRect(sx - 5 * scale, sy - 5 * scale, 10 * scale, 10 * scale);
      ctx.fillStyle = '#2d8a4e';
      ctx.fillRect(sx - 4 * scale, sy - 4 * scale, 8 * scale, 3 * scale);
      continue;
    }

    const sprite = sprites.props.get(prop.kind);
    if (!sprite) continue;
    const size = (prop.kind === 'palm' ? 68 : prop.kind === 'pine' ? 58 : 34) * prop.scale * scale;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(sx + 6 * scale, sy + 7 * scale, size * 0.36, size * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(sprite, sx - size * 0.5, sy - size * 0.5, size, size);
  }

  // 9. Pooled particles (sparks, exhaust boost, off-road dust)
  for (const pt of sim.particles) {
    if (!pt.active) continue;
    const alpha = Math.max(0, pt.life / pt.maxLife);
    const sx = worldToScreenX(pt.x);
    const sy = worldToScreenY(pt.y);
    const sz = pt.size * scale * (pt.kind === 'dust' ? 1.4 - alpha * 0.5 : alpha + 0.35);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
  }
  ctx.globalAlpha = 1;

  // 10. Crisp arcade floating pop-ups (+100, CLOSE! x2, SLOW!, TURBO!)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ft of sim.floatingTexts) {
    if (!ft.active) continue;
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.6);
    const sx = worldToScreenX(ft.x);
    const sy = worldToScreenY(ft.y);
    const fontSize = Math.round(14 * scale * ft.scale);
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${fontSize}px "Silkscreen", monospace`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0e131a';
    ctx.strokeText(ft.text, sx, sy);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, sx, sy);
  }
  ctx.globalAlpha = 1;

  // 11. Subtle atmospheric tint
  if (biome.fogTint) {
    ctx.fillStyle = biome.fogTint;
    ctx.fillRect(-16, -16, width + 32, height + 32);
  }

  // 12. High-speed outer edge speed lines
  if (sim.speedLineAlpha > 0.04) {
    ctx.strokeStyle = `rgba(255, 250, 224, ${(sim.speedLineAlpha * 0.36).toFixed(2)})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const laneFrac = ((i * 37) % 100) / 100;
      const lx = side < 0 ? width * (0.02 + laneFrac * 0.12) : width * (0.86 + laneFrac * 0.12);
      const ly = ((sim.time * 1600 + i * 190) % (height + 160)) - 80;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx, ly + 62 + (i % 3) * 28);
      ctx.stroke();
    }
  }

  // 13. Subtle bump slowdown peripheral edge flash (never blocks center playfield)
  if (sim.player.slowdownNotice > 0.45) {
    const intensity = Math.min(0.28, (sim.player.slowdownNotice - 0.45) * 0.65);
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.32,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.68
    );
    grad.addColorStop(0, 'rgba(255, 70, 52, 0)');
    grad.addColorStop(1, `rgba(255, 70, 52, ${intensity.toFixed(2)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(-16, -16, width + 32, height + 32);
  }

  ctx.restore();
}

function drawHeadlightCone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  len: number,
  spread: number,
  color: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-spread * 0.25, 0);
  ctx.lineTo(-spread, -len);
  ctx.lineTo(spread, -len);
  ctx.lineTo(spread * 0.25, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
