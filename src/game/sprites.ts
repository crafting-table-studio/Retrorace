import { TrafficKind } from './types';

function adjustHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

export interface SpriteBank {
  player: HTMLCanvasElement;
  traffic: Map<string, HTMLCanvasElement>;
  props: Map<string, HTMLCanvasElement>;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawPlayerSprite(): HTMLCanvasElement {
  // Logical pixel grid 24x42 scaled crisply in renderer to 40x74
  const [c, ctx] = makeCanvas(24, 42);
  const outline = '#161114';
  const body = '#e63e2e';
  const bodyDark = '#a8231a';
  const bodyLight = '#ff6b52';
  const stripe = '#f7f3e4';
  const glass = '#223348';
  const glassHi = '#6aa7cc';

  // Tires
  rect(ctx, 1, 7, 3, 8, '#1a1c22');
  rect(ctx, 20, 7, 3, 8, '#1a1c22');
  rect(ctx, 1, 27, 3, 8, '#1a1c22');
  rect(ctx, 20, 27, 3, 8, '#1a1c22');

  // Outer silhouette
  rect(ctx, 4, 1, 16, 40, outline);
  rect(ctx, 3, 3, 18, 36, outline);

  // Main chassis fill
  rect(ctx, 5, 2, 14, 38, body);
  rect(ctx, 4, 4, 16, 34, body);

  // Side bevel shadows & specular fenders
  rect(ctx, 4, 5, 2, 32, bodyDark);
  rect(ctx, 18, 5, 2, 32, bodyDark);
  rect(ctx, 5, 3, 3, 11, bodyLight);
  rect(ctx, 16, 3, 3, 11, bodyLight);

  // Front hood intake & twin retro arcade racing stripes
  rect(ctx, 9, 2, 2, 38, stripe);
  rect(ctx, 13, 2, 2, 38, stripe);
  rect(ctx, 8, 9, 8, 2, '#241a1d');

  // Front windshield
  rect(ctx, 5, 13, 14, 6, glass);
  rect(ctx, 6, 14, 5, 2, glassHi);
  rect(ctx, 12, 15, 2, 2, glassHi);

  // Cabin roof
  rect(ctx, 6, 19, 12, 10, body);
  rect(ctx, 9, 19, 2, 10, stripe);
  rect(ctx, 13, 19, 2, 10, stripe);
  rect(ctx, 6, 19, 12, 1, bodyLight);

  // Side mirrors
  rect(ctx, 1, 15, 3, 2, bodyDark);
  rect(ctx, 20, 15, 3, 2, bodyDark);

  // Rear window
  rect(ctx, 6, 29, 12, 4, glass);
  rect(ctx, 7, 30, 4, 1, glassHi);

  // Rear GT spoiler wing
  rect(ctx, 3, 35, 18, 3, outline);
  rect(ctx, 4, 36, 16, 2, '#f5c74c');
  rect(ctx, 4, 35, 16, 1, '#fff09d');

  // Headlights
  rect(ctx, 5, 2, 4, 2, '#fff8c7');
  rect(ctx, 15, 2, 4, 2, '#fff8c7');

  // Twin rear tail-lights & exhaust tips
  rect(ctx, 5, 38, 4, 2, '#ff3b30');
  rect(ctx, 15, 38, 4, 2, '#ff3b30');
  rect(ctx, 8, 40, 2, 2, '#5e6573');
  rect(ctx, 14, 40, 2, 2, '#5e6573');

  return c;
}

function drawTrafficSprite(kind: TrafficKind, color: string): HTMLCanvasElement {
  const outline = '#16161c';
  const dark = adjustHex(color, -45);
  const light = adjustHex(color, 38);
  const glass = '#243447';
  const glassHi = '#6e9ec2';

  if (kind === 'truck') {
    const [c, ctx] = makeCanvas(28, 66);
    // Wheels
    rect(ctx, 1, 6, 3, 8, '#1a1c22');
    rect(ctx, 24, 6, 3, 8, '#1a1c22');
    rect(ctx, 1, 46, 3, 12, '#1a1c22');
    rect(ctx, 24, 46, 3, 12, '#1a1c22');

    // Cab
    rect(ctx, 5, 1, 18, 16, outline);
    rect(ctx, 6, 2, 16, 14, '#e5493a');
    rect(ctx, 6, 2, 16, 2, '#ff7b6b');
    rect(ctx, 6, 5, 16, 4, glass);
    rect(ctx, 7, 6, 6, 2, glassHi);
    rect(ctx, 6, 2, 4, 2, '#fff5bf');
    rect(ctx, 18, 2, 4, 2, '#fff5bf');

    // Hitch gap
    rect(ctx, 10, 17, 8, 3, '#2b2f38');

    // Long cargo trailer
    rect(ctx, 3, 19, 22, 46, outline);
    rect(ctx, 4, 20, 20, 44, color);
    rect(ctx, 4, 20, 3, 44, dark);
    rect(ctx, 21, 20, 3, 44, dark);
    rect(ctx, 7, 20, 14, 2, light);

    // Roof corrugation ribs
    for (let y = 26; y <= 58; y += 6) {
      rect(ctx, 5, y, 18, 2, adjustHex(color, -18));
      rect(ctx, 5, y + 2, 18, 1, adjustHex(color, 18));
    }

    // Rear chevron safety bumper
    rect(ctx, 5, 62, 18, 2, '#f2ca4d');
    rect(ctx, 5, 63, 4, 2, '#ff3b30');
    rect(ctx, 19, 63, 4, 2, '#ff3b30');
    return c;
  }

  if (kind === 'bus') {
    const [c, ctx] = makeCanvas(28, 72);
    rect(ctx, 1, 9, 3, 9, '#1a1c22');
    rect(ctx, 24, 9, 3, 9, '#1a1c22');
    rect(ctx, 1, 52, 3, 10, '#1a1c22');
    rect(ctx, 24, 52, 3, 10, '#1a1c22');

    rect(ctx, 3, 1, 22, 70, outline);
    rect(ctx, 4, 2, 20, 68, color);
    rect(ctx, 4, 2, 3, 68, dark);
    rect(ctx, 21, 2, 3, 68, dark);

    // Cream retro upper roof deck
    rect(ctx, 6, 8, 16, 56, '#ebe5d3');
    rect(ctx, 6, 8, 16, 2, '#ffffff');
    // AC units & skylights
    rect(ctx, 9, 16, 10, 9, '#c7c2b2');
    rect(ctx, 10, 17, 8, 7, '#a8a496');
    rect(ctx, 9, 38, 10, 11, '#c7c2b2');
    rect(ctx, 10, 39, 8, 9, '#a8a496');
    rect(ctx, 11, 55, 6, 5, '#46586e');

    // Front panoramic windshield
    rect(ctx, 5, 3, 18, 5, glass);
    rect(ctx, 6, 4, 8, 2, glassHi);

    // Headlights & taillights
    rect(ctx, 5, 2, 4, 2, '#fff5bf');
    rect(ctx, 19, 2, 4, 2, '#fff5bf');
    rect(ctx, 5, 69, 4, 2, '#ff3b30');
    rect(ctx, 19, 69, 4, 2, '#ff3b30');
    return c;
  }

  // Standard car dimensions (sedan, taxi, coupe)
  const [c, ctx] = makeCanvas(22, 40);
  rect(ctx, 1, 6, 2, 8, '#1a1c22');
  rect(ctx, 19, 6, 2, 8, '#1a1c22');
  rect(ctx, 1, 26, 2, 8, '#1a1c22');
  rect(ctx, 19, 26, 2, 8, '#1a1c22');

  rect(ctx, 3, 1, 16, 38, outline);
  rect(ctx, 2, 3, 18, 34, outline);
  rect(ctx, 4, 2, 14, 36, color);
  rect(ctx, 3, 4, 16, 32, color);

  // Side bevels & hood highlight
  rect(ctx, 3, 5, 2, 30, dark);
  rect(ctx, 17, 5, 2, 30, dark);
  rect(ctx, 5, 3, 12, 2, light);

  // Windshield & rear glass
  rect(ctx, 5, 11, 12, 6, glass);
  rect(ctx, 6, 12, 5, 2, glassHi);
  rect(ctx, 5, 27, 12, 4, glass);
  rect(ctx, 6, 28, 4, 1, glassHi);

  // Roof
  rect(ctx, 5, 17, 12, 10, adjustHex(color, 10));
  rect(ctx, 5, 17, 12, 1, light);

  if (kind === 'taxi') {
    // Classic checker side strip + glowing roof cab sign
    for (let x = 4; x < 18; x += 2) {
      rect(ctx, x, 10, 1, 1, '#1a1a1a');
      rect(ctx, x, 32, 1, 1, '#1a1a1a');
    }
    rect(ctx, 8, 20, 6, 3, '#1a1a1a');
    rect(ctx, 9, 21, 4, 1, '#fff399');
  } else if (kind === 'coupe') {
    // Center sport stripe & wing
    rect(ctx, 10, 2, 2, 36, '#f4f0e4');
    rect(ctx, 4, 34, 14, 2, outline);
    rect(ctx, 5, 34, 12, 1, adjustHex(color, -30));
  }

  // Mirrors
  rect(ctx, 1, 13, 2, 2, dark);
  rect(ctx, 19, 13, 2, 2, dark);

  // Lights
  rect(ctx, 4, 2, 4, 2, '#fff5c2');
  rect(ctx, 14, 2, 4, 2, '#fff5c2');
  rect(ctx, 4, 37, 4, 2, '#d93226');
  rect(ctx, 14, 37, 4, 2, '#d93226');

  return c;
}

function drawPineSprite(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(28, 28);
  // Trunk hint
  rect(ctx, 12, 12, 4, 4, '#5e3f28');
  // Layered retro pine canopy
  rect(ctx, 6, 6, 16, 16, '#1f4f27');
  rect(ctx, 3, 9, 22, 10, '#1f4f27');
  rect(ctx, 9, 3, 10, 22, '#1f4f27');

  rect(ctx, 7, 7, 14, 14, '#2d6e35');
  rect(ctx, 5, 10, 18, 8, '#2d6e35');
  rect(ctx, 10, 5, 8, 18, '#2d6e35');

  rect(ctx, 9, 9, 10, 10, '#448f45');
  rect(ctx, 11, 7, 6, 14, '#448f45');
  rect(ctx, 11, 11, 6, 6, '#65b357');
  return c;
}

function drawPalmSprite(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(32, 32);
  // 8 lush curved palm fronds from top angle
  const dark = '#286e37';
  const mid = '#409948';
  const hi = '#71bf5e';

  const drawFrond = (dx: number, dy: number) => {
    for (let i = 1; i <= 5; i++) {
      const px = 16 + dx * i * 2.2;
      const py = 16 + dy * i * 2.2;
      rect(ctx, px - 2, py - 2, 5, 5, dark);
      rect(ctx, px - 1, py - 1, 3, 3, i > 3 ? hi : mid);
    }
  };
  drawFrond(1, 0);
  drawFrond(-1, 0);
  drawFrond(0, 1);
  drawFrond(0, -1);
  drawFrond(0.75, 0.75);
  drawFrond(-0.75, 0.75);
  drawFrond(0.75, -0.75);
  drawFrond(-0.75, -0.75);

  rect(ctx, 13, 13, 6, 6, '#5c3c24');
  rect(ctx, 14, 14, 4, 4, '#805737');
  return c;
}

function drawCactusSprite(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(18, 18);
  rect(ctx, 7, 3, 4, 12, '#1f4d28');
  rect(ctx, 3, 7, 12, 4, '#1f4d28');
  rect(ctx, 8, 4, 2, 10, '#448f48');
  rect(ctx, 4, 8, 10, 2, '#448f48');
  rect(ctx, 8, 8, 2, 2, '#7ec468');
  return c;
}

function drawRockSprite(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(22, 18);
  rect(ctx, 3, 4, 16, 10, '#3a3430');
  rect(ctx, 5, 2, 12, 14, '#3a3430');
  rect(ctx, 4, 5, 14, 8, '#736c66');
  rect(ctx, 6, 3, 10, 11, '#736c66');
  rect(ctx, 6, 4, 7, 5, '#9b938a');
  return c;
}

function drawBushSprite(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(20, 18);
  rect(ctx, 2, 5, 16, 9, '#23522b');
  rect(ctx, 5, 2, 10, 14, '#23522b');
  rect(ctx, 4, 6, 12, 7, '#3c8541');
  rect(ctx, 6, 4, 8, 10, '#3c8541');
  rect(ctx, 7, 5, 5, 4, '#62b058');
  return c;
}

export function createSpriteBank(): SpriteBank {
  const bank: SpriteBank = {
    player: drawPlayerSprite(),
    traffic: new Map(),
    props: new Map(),
  };

  bank.props.set('pine', drawPineSprite());
  bank.props.set('palm', drawPalmSprite());
  bank.props.set('cactus', drawCactusSprite());
  bank.props.set('rock', drawRockSprite());
  bank.props.set('bush', drawBushSprite());

  return bank;
}

export function getTrafficSprite(bank: SpriteBank, kind: TrafficKind, color: string): HTMLCanvasElement {
  const key = `${kind}:${color}`;
  let sprite = bank.traffic.get(key);
  if (!sprite) {
    sprite = drawTrafficSprite(kind, color);
    bank.traffic.set(key, sprite);
  }
  return sprite;
}
