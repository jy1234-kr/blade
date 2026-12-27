import type {BeybladeData} from '../types/game';

/**
 * Generates a high-contrast anime Bit-Beast / Bey Avatar hologram texture
 * tailored to each blade archetype so every generation manifests a unique spirit!
 */
export function createBitBeastTexture(bey: BeybladeData): HTMLCanvasElement {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Outer blazing aura halo
  const halo = ctx.createRadialGradient(cx, cy, 40, cx, cy, 248);
  halo.addColorStop(0, '#FFFFFF');
  halo.addColorStop(0.24, bey.palette.accent);
  halo.addColorStop(0.55, `${bey.palette.primary}BB`);
  halo.addColorStop(0.82, `${bey.palette.secondary}44`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Rotating sacred mandala ring lines
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.arc(0, 0, 178, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = bey.palette.accent;
  ctx.lineWidth = 8;
  ctx.setLineDash([28, 18]);
  ctx.beginPath();
  ctx.arc(0, 0, 198, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Energy flame rays radiating out
  ctx.fillStyle = bey.palette.accent;
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 16; i++) {
    ctx.save();
    ctx.rotate((i / 16) * Math.PI * 2);
    ctx.beginPath();
    const len = i % 2 === 0 ? 240 : 196;
    ctx.moveTo(-14, -108);
    ctx.lineTo(0, -len);
    ctx.lineTo(14, -108);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Main Spirit Silhouette
  ctx.globalAlpha = 0.96;
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = bey.palette.accent;
  ctx.shadowBlur = 24;

  switch (bey.bladeShape) {
    case 'DRAGON':
    case 'FAFNIR': {
      // Fierce roaring anime dragon crest with horns & swept wings
      ctx.beginPath();
      ctx.moveTo(0, -152);
      ctx.lineTo(42, -98);
      ctx.lineTo(118, -148);
      ctx.lineTo(78, -56);
      ctx.lineTo(154, -36);
      ctx.lineTo(86, 20);
      ctx.lineTo(126, 98);
      ctx.lineTo(44, 52);
      ctx.lineTo(0, 128);
      ctx.lineTo(-44, 52);
      ctx.lineTo(-126, 98);
      ctx.lineTo(-86, 20);
      ctx.lineTo(-154, -36);
      ctx.lineTo(-78, -56);
      ctx.lineTo(-118, -148);
      ctx.lineTo(-42, -98);
      ctx.closePath();
      ctx.fill();
      // Glowing dragon eyes
      ctx.fillStyle = bey.palette.primary;
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(-46, -24);
      ctx.lineTo(-12, -12);
      ctx.lineTo(-28, 6);
      ctx.closePath();
      ctx.moveTo(46, -24);
      ctx.lineTo(12, -12);
      ctx.lineTo(28, 6);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'PEGASUS':
    case 'VALKYRIE':
    case 'EAGLE':
    case 'PHOENIX': {
      // Towering angelic / avian blazing wings
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.quadraticCurveTo(side * 80, -148, side * 192, -122);
        ctx.lineTo(side * 124, -46);
        ctx.lineTo(side * 184, -22);
        ctx.lineTo(side * 116, 24);
        ctx.lineTo(side * 150, 74);
        ctx.quadraticCurveTo(side * 72, 42, 0, 88);
        ctx.closePath();
        ctx.fill();
      }
      // Crown crest & spear head
      ctx.beginPath();
      ctx.moveTo(0, -158);
      ctx.lineTo(36, -68);
      ctx.lineTo(0, -10);
      ctx.lineTo(-36, -68);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'LION':
    case 'TIGER':
    case 'BULL':
    case 'CLAW': {
      // Roaring beast mane / sharp fangs
      const spikes = 12;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 156 : 92;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      // Fierce eyes & roar slash
      ctx.fillStyle = bey.palette.primary;
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.ellipse(-36, -18, 22, 11, 0.25, 0, Math.PI * 2);
      ctx.ellipse(36, -18, 22, 11, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-48, 38);
      ctx.lineTo(0, 72);
      ctx.lineTo(48, 38);
      ctx.lineTo(24, 24);
      ctx.lineTo(0, 42);
      ctx.lineTo(-24, 24);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'SWORD':
    case 'SHARK':
    case 'HAMMER': {
      // Crossed anime energy blades / shark fin impact
      ctx.beginPath();
      ctx.moveTo(0, -182);
      ctx.lineTo(42, -52);
      ctx.lineTo(132, -88);
      ctx.lineTo(54, 18);
      ctx.lineTo(114, 128);
      ctx.lineTo(0, 62);
      ctx.lineTo(-114, 128);
      ctx.lineTo(-54, 18);
      ctx.lineTo(-132, -88);
      ctx.lineTo(-42, -52);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'SHIELD':
    case 'SPRIGGAN':
    case 'URANUS': {
      // Hexagonal armored deity crest
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 156 : 122;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = bey.palette.primary;
      ctx.lineWidth = 14;
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    default: {
      // Cosmic spiral star avatar
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i / 8) * Math.PI * 2);
        ctx.beginPath();
        ctx.moveTo(0, -162);
        ctx.quadraticCurveTo(44, -68, 22, 0);
        ctx.quadraticCurveTo(-20, -48, 0, -162);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
  }

  // Bright core gem
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = '#FFFFFF';
  ctx.shadowBlur = 32;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return c;
}

/**
 * Swirling anime wind / energy vortex texture for the stadium floor under each Bey.
 */
export function createVortexTexture(accentHex: string, primaryHex: string): HTMLCanvasElement {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(cx, cy);

  // Outer wind slash arcs
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i / 6) * Math.PI * 2);
    const grad = ctx.createLinearGradient(60, 0, 235, 60);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.45, accentHex);
    grad.addColorStop(0.85, '#FFFFFF');
    grad.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.strokeStyle = grad;
    ctx.lineWidth = i % 2 === 0 ? 18 : 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, i % 2 === 0 ? 182 : 138, 0.1, 1.35);
    ctx.stroke();

    // Inner tight spiral
    ctx.strokeStyle = primaryHex;
    ctx.lineWidth = 8;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, 96, 0.25, 1.25);
    ctx.stroke();
    ctx.restore();
  }

  // Crisp glowing ring border
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.arc(0, 0, 215, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
  return c;
}

/**
 * Multi-spike blazing anime starburst flare for collision impact points!
 */
export function createStarburstTexture(): HTMLCanvasElement {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Radial flash glow
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 240);
  glow.addColorStop(0, '#FFFFFF');
  glow.addColorStop(0.18, '#FEF08A');
  glow.addColorStop(0.42, 'rgba(251, 191, 36, 0.65)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy);

  // Sharp comic cross spikes
  const spikeCount = 12;
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < spikeCount; i++) {
    ctx.save();
    ctx.rotate((i / spikeCount) * Math.PI * 2);
    const len = i % 3 === 0 ? 250 : i % 2 === 0 ? 185 : 130;
    const width = i % 3 === 0 ? 26 : 12;
    ctx.beginPath();
    ctx.moveTo(-width, 0);
    ctx.lineTo(0, -len);
    ctx.lineTo(width, 0);
    ctx.lineTo(0, 24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
  return c;
}

/**
 * Streaked upward energy flame / ki texture for towering anime cyclone cones.
 */
export function createEnergyColumnTexture(accentHex: string): HTMLCanvasElement {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Vertical upward plasma streaks
  for (let i = 0; i < 28; i++) {
    const x = (i / 28) * w + Math.random() * 14;
    const streakW = 6 + Math.random() * 18;
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.25, accentHex);
    grad.addColorStop(0.55, '#FFFFFF');
    grad.addColorStop(0.85, accentHex);
    grad.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.55 + Math.random() * 0.4;
    ctx.fillRect(x, 0, streakW, h);
  }

  return c;
}

/**
 * Glowing stadium floor crack decal (magma, earth, lightning, frost cracks!)
 */
export function createGroundCrackTexture(crackHex: string, glowHex: string): HTMLCanvasElement {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Inner crater glow
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 130);
  glow.addColorStop(0, glowHex);
  glow.addColorStop(0.32, `${crackHex}AA`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy);
  const branches = 9;
  for (let i = 0; i < branches; i++) {
    const baseAngle = (i / branches) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    let x = 0;
    let y = 0;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const segs = 6;
    for (let s = 1; s <= segs; s++) {
      const len = 34 + Math.random() * 14;
      const a = baseAngle + (Math.random() - 0.5) * 0.5;
      x += Math.cos(a) * len;
      y += Math.sin(a) * len;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = crackHex;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.shadowColor = glowHex;
    ctx.shadowBlur = 18;
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.shadowBlur = 0;
    ctx.stroke();
  }
  ctx.restore();
  return c;
}

/**
 * Stylized glowing elemental wing pair mounted behind each Beyblade!
 */
export function createWingsTexture(primaryHex: string, accentHex: string): HTMLCanvasElement {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const cx = w / 2;
  const cy = h * 0.62;

  ctx.clearRect(0, 0, w, h);

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(side, 1);

    const grad = ctx.createLinearGradient(16, 0, 240, -110);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.28, accentHex);
    grad.addColorStop(0.75, `${primaryHex}CC`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = grad;
    ctx.shadowColor = accentHex;
    ctx.shadowBlur = 22;

    ctx.beginPath();
    ctx.moveTo(14, 18);
    ctx.quadraticCurveTo(90, -118, 246, -138);
    ctx.lineTo(176, -64);
    ctx.lineTo(234, -46);
    ctx.lineTo(156, 2);
    ctx.lineTo(202, 24);
    ctx.lineTo(122, 34);
    ctx.quadraticCurveTo(64, 18, 14, 34);
    ctx.closePath();
    ctx.fill();

    // Inner bright feather slash lines
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(28, 10);
    ctx.quadraticCurveTo(110, -56, 210, -108);
    ctx.moveTo(32, 18);
    ctx.quadraticCurveTo(98, -22, 192, -38);
    ctx.stroke();

    ctx.restore();
  }
  return c;
}

/**
 * Hexagonal anime protective barrier / shield dome texture!
 */
export function createShieldTexture(primaryHex: string, accentHex: string): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.78;

  const r = 22;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  for (let row = -1; row < 8; row++) {
    for (let col = -1; col < 9; col++) {
      const x = col * dx;
      const y = row * dy + (col % 2 === 0 ? 0 : dy / 2);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const wash = ctx.createRadialGradient(128, 128, 18, 128, 128, 128);
  wash.addColorStop(0, `${accentHex}55`);
  wash.addColorStop(0.75, `${primaryHex}22`);
  wash.addColorStop(1, `${primaryHex}99`);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, size, size);

  return c;
}

/**
 * Curved crescent sword/claw/wind slash arc texture!
 */
export function createSlashTexture(accentHex: string): HTMLCanvasElement {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(cx, cy);

  const grad = ctx.createRadialGradient(0, 0, 120, 0, 0, 238);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.42, `${accentHex}DD`);
  grad.addColorStop(0.68, '#FFFFFF');
  grad.addColorStop(0.92, `${accentHex}AA`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.strokeStyle = grad;
  ctx.lineWidth = 44;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 185, -1.05, 1.05);
  ctx.stroke();

  // Sharp inner claw streak
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, 200, -0.85, 0.85);
  ctx.stroke();

  ctx.restore();
  return c;
}
