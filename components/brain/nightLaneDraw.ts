import type { NightEvent, NightLaneState } from '@/lib/brain/night-lane';

function css(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export type DrawView = {
  width: number;
  height: number;
  reduceMotion: boolean;
  shake: number;
  pulse: number;
};

function sceneWidth(width: number, height: number): number {
  return Math.min(width, Math.max(360, height * 0.78));
}

function horizonY(height: number, hill: number): number {
  return height * 0.38 + hill;
}

function laneX(
  lane: number,
  y: number,
  width: number,
  height: number,
  curve: number,
  hill: number,
): number {
  const horizon = horizonY(height, hill);
  const t = Math.max(0, Math.min(1, (y - horizon) / Math.max(1, height - horizon)));
  const roadHalf = 22 + t * sceneWidth(width, height) * 0.4;
  const center = width / 2 + curve * (1 - t) * 70;
  return center + (lane - 1) * roadHalf * 0.62;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStars(ctx: CanvasRenderingContext2D, width: number, horizon: number): void {
  ctx.fillStyle = css('--ink');
  for (let i = 0; i < 48; i += 1) {
    const x = ((i * 97) % 1000) / 1000 * width;
    const y = ((i * 53) % 1000) / 1000 * horizon * 0.72;
    const r = i % 5 === 0 ? 1.2 : 0.6;
    ctx.globalAlpha = 0.28 + ((i * 13) % 50) / 100;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCity(
  ctx: CanvasRenderingContext2D,
  width: number,
  horizon: number,
  far: boolean,
  drift: number,
): void {
  const count = far ? Math.ceil(width / 42) + 4 : Math.ceil(width / 70) + 3;
  const fill = far ? css('--nl-building-far') : css('--nl-building-near');
  const windows = [css('--nl-window-warm'), css('--nl-window-pink'), css('--nl-window-cyan')];
  for (let i = 0; i < count; i += 1) {
    const span = width + 90;
    const x = ((i * (far ? 42 : 68) + drift) % span) - 40;
    const w = (far ? 28 : 42) + (i % 4) * 8;
    const h = (far ? 36 : 64) + ((i * 23) % (far ? 70 : 96));
    const top = horizon - h;
    ctx.fillStyle = fill;
    ctx.fillRect(x, top, w, h);
    if (!far) {
      ctx.globalAlpha = 0.7;
      for (let row = 0; row < Math.floor(h / 14); row += 1) {
        for (let col = 0; col < Math.floor(w / 12); col += 1) {
          if ((i + row + col) % 3 === 0) continue;
          ctx.fillStyle = windows[(i + row + col) % 3] ?? windows[0] ?? fill;
          ctx.fillRect(x + 6 + col * 12, top + 8 + row * 14, 3, 4);
        }
      }
      ctx.globalAlpha = 1;
    }
  }
}

function drawLamps(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  curve: number,
  hill: number,
): void {
  const horizon = horizonY(height, hill);
  for (let i = 0; i < 5; i += 1) {
    const t = 0.18 + i * 0.16;
    const y = horizon + t * (height - horizon);
    const left = laneX(0, y, width, height, curve, hill) - 36 - t * 40;
    const right = laneX(2, y, width, height, curve, hill) + 36 + t * 40;
    const size = 2 + t * 7;
    ctx.strokeStyle = css('--nl-car-shadow');
    ctx.lineWidth = Math.max(1, t * 3);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(left, y - 28 - t * 40);
    ctx.lineTo(left + 10, y - 28 - t * 40);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(right, y);
    ctx.lineTo(right, y - 28 - t * 40);
    ctx.lineTo(right - 10, y - 28 - t * 40);
    ctx.stroke();
    ctx.fillStyle = css('--nl-glow');
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(left + 10, y - 28 - t * 40, size * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = css('--nl-lane-cyan');
    ctx.beginPath();
    ctx.arc(right - 10, y - 28 - t * 40, size * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = css('--nl-glow');
    ctx.beginPath();
    ctx.arc(left + 10, y - 28 - t * 40, size * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = css('--nl-lane-cyan');
    ctx.beginPath();
    ctx.arc(right - 10, y - 28 - t * 40, size * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawNightLane(
  ctx: CanvasRenderingContext2D,
  state: NightLaneState,
  view: DrawView,
): void {
  const { width, height, reduceMotion } = view;
  const hill = reduceMotion ? 0 : Math.sin(state.timeMs / 900) * 10;
  const curve = reduceMotion ? 0 : Math.sin(state.timeMs / 1400) * 0.35;
  const horizon = horizonY(height, hill);
  const drift = reduceMotion ? 0 : state.timeMs * 0.012;

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, css('--nl-sky-top'));
  sky.addColorStop(0.6, css('--nl-sky-mid'));
  sky.addColorStop(1, css('--nl-sky-horizon'));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  drawStars(ctx, width, horizon);

  const glow = ctx.createRadialGradient(width / 2, horizon, 20, width / 2, horizon, width * 0.55);
  glow.addColorStop(0, css('--nl-glow'));
  glow.addColorStop(1, 'transparent');
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, horizon + 40);
  ctx.globalAlpha = 1;

  drawCity(ctx, width, horizon, true, drift * 0.4);
  drawCity(ctx, width, horizon, false, 0);

  const ground = ctx.createLinearGradient(0, horizon, 0, height);
  ground.addColorStop(0, css('--nl-ground-top'));
  ground.addColorStop(1, css('--nl-ground-bottom'));
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon, width, height - horizon);

  const road = ctx.createLinearGradient(0, horizon, 0, height);
  road.addColorStop(0, css('--nl-road-top'));
  road.addColorStop(0.3, css('--nl-road-mid'));
  road.addColorStop(1, css('--nl-road-bottom'));
  ctx.fillStyle = road;
  ctx.beginPath();
  ctx.moveTo(laneX(0, horizon, width, height, curve, hill) - 18, horizon);
  ctx.lineTo(laneX(2, horizon, width, height, curve, hill) + 18, horizon);
  ctx.lineTo(laneX(2, height, width, height, curve, hill) + sceneWidth(width, height) * 0.22, height);
  ctx.lineTo(laneX(0, height, width, height, curve, hill) - sceneWidth(width, height) * 0.22, height);
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = css('--nl-lane-pink');
  ctx.beginPath();
  ctx.moveTo(laneX(0, horizon, width, height, curve, hill) - 14, horizon);
  ctx.lineTo(laneX(0, height, width, height, curve, hill) - sceneWidth(width, height) * 0.18, height);
  ctx.stroke();
  ctx.strokeStyle = css('--nl-lane-cyan');
  ctx.beginPath();
  ctx.moveTo(laneX(2, horizon, width, height, curve, hill) + 14, horizon);
  ctx.lineTo(laneX(2, height, width, height, curve, hill) + sceneWidth(width, height) * 0.18, height);
  ctx.stroke();

  ctx.strokeStyle = css('--nl-mark');
  ctx.setLineDash([16, 20]);
  ctx.lineWidth = 3;
  for (const split of [0.5, 1.5]) {
    ctx.beginPath();
    ctx.moveTo(laneX(split, horizon, width, height, curve, hill), horizon);
    ctx.lineTo(laneX(split, height, width, height, curve, hill), height);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  drawLamps(ctx, width, height, curve, hill);

  const fog = ctx.createLinearGradient(0, horizon, 0, horizon + height * 0.2);
  fog.addColorStop(0, css('--nl-fog'));
  fog.addColorStop(1, 'transparent');
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = fog;
  ctx.fillRect(0, horizon, width, height * 0.2);
  ctx.globalAlpha = 1;

  if (!reduceMotion && state.speed > 20) {
    ctx.strokeStyle = css('--play');
    ctx.globalAlpha = 0.22;
    for (let i = 0; i < 8; i += 1) {
      const y = horizon + ((state.timeMs * (0.2 + state.speed / 400) + i * 70) % (height - horizon));
      const x = laneX(state.lane, y, width, height, curve, hill);
      ctx.beginPath();
      ctx.moveTo(x - 36, y);
      ctx.lineTo(x - 62, y + 16);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const event = state.active;
  if (event) drawHazard(ctx, event, state, width, height, curve, hill);
  drawCar(ctx, state, width, height, curve, hill, view);

  if (state.warning) drawSign(ctx, state.warning, state.timeMs, width, height, reduceMotion);
  if (view.pulse > 0) {
    ctx.fillStyle = css('--play');
    ctx.globalAlpha = view.pulse * 0.22;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }
}

function drawSign(
  ctx: CanvasRenderingContext2D,
  event: NightEvent,
  timeMs: number,
  width: number,
  height: number,
  reduceMotion: boolean,
): void {
  const box = Math.min(68, width * 0.15);
  const total = box * 3 + 16;
  const left = (width - total) / 2 + Math.sin(event.index * 1.7) * Math.min(48, width * 0.1);
  const top = height * 0.14;
  const flash = reduceMotion ? 1 : 0.45 + 0.55 * Math.abs(Math.sin(timeMs / 70));
  ctx.save();
  ctx.globalAlpha = flash;
  for (let lane = 0; lane < 3; lane += 1) {
    const x = left + lane * (box + 8);
    const blocked = lane === event.blocked;
    ctx.fillStyle = css('--nl-sign');
    ctx.strokeStyle = blocked ? css('--danger') : css('--ok');
    ctx.lineWidth = 3;
    roundRect(ctx, x, top, box, box, 10);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = blocked ? css('--danger') : css('--ok');
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    if (blocked) {
      ctx.beginPath();
      ctx.moveTo(x + 16, top + 16);
      ctx.lineTo(x + box - 16, top + box - 16);
      ctx.moveTo(x + box - 16, top + 16);
      ctx.lineTo(x + 16, top + box - 16);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(x + box / 2, top + box - 16);
      ctx.lineTo(x + box / 2, top + 16);
      ctx.lineTo(x + box / 2 - 12, top + 30);
      ctx.moveTo(x + box / 2, top + 16);
      ctx.lineTo(x + box / 2 + 12, top + 30);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = css('--ink');
  if (event.hazard === 'drone') {
    ctx.fillText(
      event.droneFrom === 'left' ? 'Drone enters from the left' : 'Drone enters from the right',
      width / 2,
      top + box + 22,
    );
  }
  if (event.hazard === 'wet') {
    ctx.fillStyle = css('--nl-wet');
    ctx.fillText('Wet lane ahead', width / 2, top + box + 22);
  }
}

function drawHazard(
  ctx: CanvasRenderingContext2D,
  event: NightEvent,
  state: NightLaneState,
  width: number,
  height: number,
  curve: number,
  hill: number,
): void {
  const horizon = horizonY(height, hill);
  const appear = event.vanishAt;
  if (state.timeMs < appear && !state.warning) return;
  const t = Math.max(0, Math.min(1, (state.timeMs - appear) / Math.max(1, event.hazardAt - appear)));
  const y = horizon + t * (height * 0.7 - horizon);
  if (event.trafficLane != null && state.timeMs >= (event.trafficAt ?? 0) && state.timeMs < event.hazardAt) {
    const ty = y - 36;
    drawTraffic(ctx, laneX(event.trafficLane, ty, width, height, curve, hill), ty, 0.42 + t * 0.45);
  }
  if (state.timeMs < appear) return;
  const x = laneX(event.blocked, y, width, height, curve, hill);
  const scale = 0.45 + t * 0.7;
  if (event.hazard === 'barrier') {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = css('--nl-barrier');
    roundRect(ctx, -34, -10, 68, 18, 3);
    ctx.fill();
    ctx.fillStyle = css('--ink');
    ctx.fillRect(-22, -8, 8, 14);
    ctx.fillRect(-4, -8, 8, 14);
    ctx.fillRect(14, -8, 8, 14);
    ctx.fillStyle = css('--nl-wheel');
    ctx.fillRect(-28, 8, 6, 10);
    ctx.fillRect(22, 8, 6, 10);
    ctx.restore();
  } else if (event.hazard === 'wet') {
    ctx.fillStyle = css('--nl-wet');
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.ellipse(x, y, 28 * scale, 11 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = css('--ink');
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 18 * scale, 6 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else {
    const from = event.droneFrom === 'left' ? -1 : 1;
    const dx = x + from * (1 - t) * 90;
    ctx.fillStyle = css('--spark');
    ctx.beginPath();
    ctx.arc(dx, y, 9 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = css('--ink');
    ctx.fillRect(dx - 16 * scale, y - 2, 32 * scale, 4);
    ctx.fillRect(dx - 2, y - 12 * scale, 4, 24 * scale);
  }
}

function drawTraffic(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = css('--nl-car-bottom');
  roundRect(ctx, -30, -18, 60, 34, 8);
  ctx.fill();
  ctx.fillStyle = css('--nl-glass-bottom');
  roundRect(ctx, -20, -14, 40, 14, 4);
  ctx.fill();
  ctx.fillStyle = css('--nl-tail');
  ctx.fillRect(-22, 8, 12, 5);
  ctx.fillRect(10, 8, 12, 5);
  ctx.restore();
}

function drawCar(
  ctx: CanvasRenderingContext2D,
  state: NightLaneState,
  width: number,
  height: number,
  curve: number,
  hill: number,
  view: DrawView,
): void {
  const progress =
    state.timeMs < state.moveUntil ? 1 - (state.moveUntil - state.timeMs) / 140 : 1;
  const from = state.lane;
  const to = state.targetLane;
  const lane = from + (to - from) * Math.max(0, Math.min(1, progress));
  const y = height * 0.78 + (view.reduceMotion ? 0 : view.shake);
  const x = laneX(lane, y, width, height, curve, hill);
  const lean = (to - from) * 0.14;
  const scale = Math.min(1.15, sceneWidth(width, height) / 390);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(view.reduceMotion ? 0 : lean);
  ctx.scale(scale, scale);
  ctx.fillStyle = css('--nl-car-shadow');
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.ellipse(0, 52, 78, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = css('--nl-wheel');
  roundRect(ctx, -62, 18, 18, 28, 5);
  ctx.fill();
  roundRect(ctx, 44, 18, 18, 28, 5);
  ctx.fill();
  const body = ctx.createLinearGradient(0, -34, 0, 42);
  body.addColorStop(0, css('--nl-car-top'));
  body.addColorStop(0.5, css('--nl-car-mid'));
  body.addColorStop(1, css('--nl-car-bottom'));
  ctx.fillStyle = body;
  roundRect(ctx, -58, -6, 116, 50, 16);
  ctx.fill();
  ctx.fillStyle = css('--nl-car-mid');
  ctx.beginPath();
  ctx.moveTo(-40, -8);
  ctx.quadraticCurveTo(0, -48, 40, -8);
  ctx.closePath();
  ctx.fill();
  const glass = ctx.createLinearGradient(0, -42, 0, -8);
  glass.addColorStop(0, css('--nl-glass-top'));
  glass.addColorStop(1, css('--nl-glass-bottom'));
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-32, -10);
  ctx.quadraticCurveTo(0, -40, 32, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = state.recoverUntil > state.timeMs ? css('--nl-tail') : css('--danger');
  roundRect(ctx, -46, 16, 30, 8, 3);
  ctx.fill();
  roundRect(ctx, 16, 16, 30, 8, 3);
  ctx.fill();
  ctx.fillStyle = css('--nl-plate');
  roundRect(ctx, -16, 26, 32, 12, 2);
  ctx.fill();
  ctx.restore();
}
