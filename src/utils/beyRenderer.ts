import type {ActiveSpin, BeybladeData} from '../types/game';

export interface DrawBeyOptions {
  x: number;
  y: number;
  radius: number;
  angle: number;
  bey: BeybladeData;
  spinDir?: ActiveSpin;
  rpmRatio?: number; // 0-1
  highlightColor?: string;
  auraColor?: string;
  auraIntensity?: number; // 0-1
  wobblePhase?: number;
  wobbleAmp?: number;
  isShadow?: boolean;
  isBurst?: boolean;
}

function drawOuterBlades(
  ctx: CanvasRenderingContext2D,
  bey: BeybladeData,
  r: number
) {
  const {bladeShape, bladeCount, palette} = bey;
  ctx.save();

  // Base metallic fusion / armor ring
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
  const metalGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.2, 0, 0, r);
  metalGrad.addColorStop(0, palette.metal);
  metalGrad.addColorStop(0.7, palette.secondary);
  metalGrad.addColorStop(1, '#1E293B');
  ctx.fillStyle = metalGrad;
  ctx.fill();

  const count = Math.max(1, bladeCount);
  const step = (Math.PI * 2) / count;

  // Custom blade geometry per archetype
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.rotate(i * step);
    ctx.beginPath();

    switch (bladeShape) {
      case 'DRAGON':
      case 'FAFNIR': {
        ctx.moveTo(r * 0.35, -r * 0.12);
        ctx.quadraticCurveTo(r * 0.85, -r * 0.42, r * 1.07, -r * 0.08);
        ctx.quadraticCurveTo(r * 0.92, r * 0.18, r * 0.48, r * 0.18);
        ctx.closePath();
        break;
      }
      case 'SWORD': {
        const w = bladeCount === 1 ? 0.36 : 0.22;
        ctx.moveTo(r * 0.28, -r * w);
        ctx.lineTo(r * 1.14, -r * 0.04);
        ctx.lineTo(r * 0.92, r * w * 0.9);
        ctx.lineTo(r * 0.28, r * w);
        ctx.closePath();
        break;
      }
      case 'VALKYRIE':
      case 'PEGASUS': {
        ctx.moveTo(r * 0.3, -r * 0.22);
        ctx.lineTo(r * 1.08, -r * 0.36);
        ctx.quadraticCurveTo(r * 0.98, r * 0.05, r * 0.56, r * 0.26);
        ctx.lineTo(r * 0.25, r * 0.14);
        ctx.closePath();
        break;
      }
      case 'PHOENIX':
      case 'EAGLE': {
        ctx.moveTo(r * 0.25, -r * 0.38);
        ctx.quadraticCurveTo(r * 0.98, -r * 0.52, r * 1.06, 0);
        ctx.quadraticCurveTo(r * 0.92, r * 0.44, r * 0.25, r * 0.34);
        ctx.closePath();
        break;
      }
      case 'SHARK':
      case 'CLAW': {
        ctx.moveTo(r * 0.32, -r * 0.28);
        ctx.lineTo(r * 1.12, -r * 0.22);
        ctx.lineTo(r * 0.72, r * 0.06);
        ctx.lineTo(r * 0.98, r * 0.28);
        ctx.lineTo(r * 0.28, r * 0.22);
        ctx.closePath();
        break;
      }
      case 'HAMMER':
      case 'BULL': {
        ctx.moveTo(r * 0.32, -r * 0.2);
        ctx.lineTo(r * 0.88, -r * 0.38);
        ctx.lineTo(r * 1.05, -r * 0.2);
        ctx.lineTo(r * 1.05, r * 0.2);
        ctx.lineTo(r * 0.88, r * 0.36);
        ctx.lineTo(r * 0.32, r * 0.18);
        ctx.closePath();
        break;
      }
      case 'SHIELD':
      case 'LION': {
        ctx.moveTo(r * 0.38, -r * 0.24);
        ctx.lineTo(r * 0.96, -r * 0.26);
        ctx.lineTo(r * 1.0, r * 0.0);
        ctx.lineTo(r * 0.96, r * 0.26);
        ctx.lineTo(r * 0.38, r * 0.24);
        ctx.closePath();
        break;
      }
      case 'TIGER':
      case 'QUETZAL':
      case 'BLAZE': {
        ctx.moveTo(r * 0.32, -r * 0.24);
        ctx.quadraticCurveTo(r * 0.85, -r * 0.32, r * 1.06, -r * 0.12);
        ctx.lineTo(r * 0.82, r * 0.22);
        ctx.lineTo(r * 0.3, r * 0.2);
        ctx.closePath();
        break;
      }
      case 'SPRIGGAN':
      case 'SAGITTARIO':
      case 'URANUS':
      case 'WHEEL':
      default: {
        ctx.arc(0, 0, r * 0.98, -step * 0.38, step * 0.38);
        ctx.lineTo(r * 0.45, Math.sin(step * 0.34) * r * 0.45);
        ctx.lineTo(r * 0.45, -Math.sin(step * 0.34) * r * 0.45);
        ctx.closePath();
        break;
      }
    }

    ctx.fillStyle = i % 2 === 0 ? palette.primary : palette.metal;
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.045);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.stroke();

    // Accent tip highlight
    ctx.beginPath();
    ctx.moveTo(r * 0.56, -r * 0.12);
    ctx.lineTo(r * 0.98, -r * 0.05);
    ctx.lineWidth = Math.max(1.2, r * 0.075);
    ctx.lineCap = 'round';
    ctx.strokeStyle = palette.accent;
    ctx.stroke();

    ctx.restore();
  }

  // Secondary balance wing if single-blade sword
  if (bladeShape === 'SWORD' && bladeCount === 1) {
    ctx.save();
    ctx.rotate(Math.PI);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, -0.75, 0.75);
    ctx.lineTo(r * 0.38, 0.28 * r);
    ctx.lineTo(r * 0.38, -0.28 * r);
    ctx.closePath();
    ctx.fillStyle = palette.secondary;
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function drawBeyblade(
  ctx: CanvasRenderingContext2D,
  opts: DrawBeyOptions
): void {
  const {
    x,
    y,
    radius,
    angle,
    bey,
    spinDir = bey.spin === 'LEFT' ? 'LEFT' : 'RIGHT',
    rpmRatio = 1,
    highlightColor,
    auraColor,
    auraIntensity = 0,
    wobblePhase = 0,
    wobbleAmp = 0,
    isShadow = true,
    isBurst = false,
  } = opts;

  if (isBurst) return;

  ctx.save();
  ctx.translate(x, y);

  // Low-stamina wobble squash
  const wobbleX = Math.cos(wobblePhase) * wobbleAmp;
  const wobbleY = Math.sin(wobblePhase) * wobbleAmp;

  // Ground contact shadow
  if (isShadow) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(
      wobbleX * 0.8 + 4,
      wobbleY * 0.8 + 6,
      radius * 1.02,
      radius * 0.94,
      0,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
    ctx.fill();
    ctx.restore();
  }

  // Aura ring for special / engine gear / x-dash
  if (auraIntensity > 0.02) {
    const grad = ctx.createRadialGradient(0, 0, radius * 0.55, 0, 0, radius * 1.65);
    const col = auraColor ?? bey.palette.accent;
    grad.addColorStop(0, `${col}00`);
    grad.addColorStop(0.55, `${col}${Math.round(auraIntensity * 145).toString(16).padStart(2, '0')}`);
    grad.addColorStop(1, `${col}00`);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.65, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // Player side subtle ground ring indicator
  if (highlightColor) {
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.24, 0, Math.PI * 2);
    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = Math.max(1.5, radius * 0.075);
    ctx.globalAlpha = 0.72;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Subtle wobble tilt offset
  ctx.translate(wobbleX * 0.5, wobbleY * 0.5);

  // Spin motion blur halo at high RPM
  if (rpmRatio > 0.4) {
    ctx.save();
    const blurAlpha = Math.min(0.45, (rpmRatio - 0.35) * 0.65);
    ctx.strokeStyle = bey.palette.accent;
    ctx.globalAlpha = blurAlpha;
    ctx.lineWidth = Math.max(2, radius * 0.14);
    const dir = spinDir === 'LEFT' ? -1 : 1;
    for (let i = 0; i < 3; i++) {
      const start = angle * 0.9 + i * ((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.04, start, start + dir * 1.1, dir < 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rotate top body
  ctx.rotate(angle);

  // Layer 1: Outer Blades (metal/attack ring)
  drawOuterBlades(ctx, bey, radius);

  // Layer 2: Energy Layer / Clear Wheel
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.7, 0, Math.PI * 2);
  ctx.fillStyle = bey.palette.secondary;
  ctx.fill();
  ctx.lineWidth = Math.max(1, radius * 0.055);
  ctx.strokeStyle = bey.palette.primary;
  ctx.stroke();

  // Inner metallic gear teeth / generation ring
  const ringCount =
    bey.generation === 'X'
      ? 12
      : bey.generation === 'BURST'
        ? 8
        : bey.generation === 'METAL'
          ? 6
          : 4;
  ctx.save();
  ctx.strokeStyle = bey.palette.metal;
  ctx.lineWidth = Math.max(1.2, radius * 0.07);
  for (let i = 0; i < ringCount; i++) {
    const a = (i * Math.PI * 2) / ringCount;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.54, a, a + (Math.PI * 2) / (ringCount * 2.4));
    ctx.stroke();
  }
  ctx.restore();

  // Layer 3: Accent Core Ring
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.44, 0, Math.PI * 2);
  ctx.fillStyle = bey.palette.core;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, radius * 0.06);
  ctx.strokeStyle = bey.palette.accent;
  ctx.stroke();

  // Layer 4: Bit-Chip / Face Bolt emblem
  ctx.beginPath();
  const boltSides =
    bey.generation === 'METAL' ? 6 : bey.generation === 'X' ? 3 : 8;
  for (let i = 0; i < boltSides; i++) {
    const a = (i * Math.PI * 2) / boltSides - Math.PI / 2;
    const px = Math.cos(a) * radius * 0.28;
    const py = Math.sin(a) * radius * 0.28;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = bey.palette.accent;
  ctx.fill();

  // Inner emblem dot
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.globalAlpha = 0.85;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Spin direction micro-chevron on outer rim
  const arrowDir = spinDir === 'LEFT' ? -1 : 1;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1, radius * 0.04);
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.62, -0.5, 0.5);
  ctx.stroke();
  ctx.beginPath();
  const tipAngle = arrowDir * 0.5;
  const tx = Math.cos(tipAngle) * radius * 0.62;
  const ty = Math.sin(tipAngle) * radius * 0.62;
  ctx.moveTo(tx, ty);
  ctx.lineTo(
    tx - Math.cos(tipAngle - arrowDir * 0.7) * radius * 0.11,
    ty - Math.sin(tipAngle - arrowDir * 0.7) * radius * 0.11
  );
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Crisp top-left specular highlight
  ctx.rotate(-angle);
  const spec = ctx.createRadialGradient(
    -radius * 0.35,
    -radius * 0.35,
    radius * 0.05,
    -radius * 0.2,
    -radius * 0.2,
    radius * 0.85
  );
  spec.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  spec.addColorStop(0.5, 'rgba(255, 255, 255, 0.06)');
  spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.92, 0, Math.PI * 2);
  ctx.fillStyle = spec;
  ctx.fill();

  ctx.restore();
}
