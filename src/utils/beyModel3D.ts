import * as THREE from 'three';
import type {BeybladeData} from '../types/game';

import {ELEMENT_META, getBeyElement} from '../data/elements';
import {
  createBitBeastTexture,
  createEnergyColumnTexture,
  createShieldTexture,
  createVortexTexture,
  createWingsTexture,
} from './animeVfx';

export interface BeyModel3D {
  root: THREE.Group;       // Outer group (position, bowl tilt, wobble)
  spinGroup: THREE.Group;  // Inner rotating group
  auraRing: THREE.Mesh;    // Glowing ground energy ring
  vortexDisc: THREE.Mesh;  // Swirling anime cyclone wind disc on floor
  auraCone: THREE.Mesh;    // Towering streaked anime ki flame cone
  auraInnerCone: THREE.Mesh; // Blinding inner white-hot plasma core cone
  helixGroup: THREE.Group; // Orbiting 3D spiral energy arcs
  orbGroup: THREE.Group;   // Orbiting elemental energy spheres/crystals
  wingsSprite: THREE.Sprite; // Blazing elemental wings flaring behind the Bey
  shieldDome: THREE.Mesh;  // Translucent hexagonal protective energy barrier dome
  avatarSprite: THREE.Sprite; // Giant anime Bit-Beast / Bey Avatar hologram
  bladeMesh: THREE.Mesh;   // Main layer/fusion wheel (detaches on Burst)
  discMesh: THREE.Mesh;    // Weight disc (detaches on Burst)
  coreMesh: THREE.Mesh;    // Center bolt/chip (detaches on Burst)
  tipMesh: THREE.Mesh;     // Driver tip (detaches on Burst)
  shadowMesh: THREE.Mesh;  // Contact shadow disc
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  textures: THREE.Texture[];
}

function createBladeShapeGeometry(bey: BeybladeData, outerR: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const count = Math.max(2, bey.bladeCount === 1 ? 2 : bey.bladeCount);
  const segs = 48;

  for (let i = 0; i <= segs; i++) {
    const t = (i / segs) * Math.PI * 2;
    const lobe = t * count;
    let r = outerR * 0.84;

    switch (bey.bladeShape) {
      case 'DRAGON':
      case 'FAFNIR': {
        // Swept dragon wing hooks
        const saw = ((lobe % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const spike = saw < Math.PI * 0.55 ? saw / (Math.PI * 0.55) : 1 - (saw - Math.PI * 0.55) / (Math.PI * 1.45);
        r = outerR * (0.76 + 0.34 * Math.pow(spike, 1.35));
        break;
      }
      case 'SWORD': {
        if (bey.bladeCount === 1) {
          // Massive asymmetrical Xcalibur/Buster blade
          const single = Math.cos(t);
          r = outerR * (0.82 + (single > 0.2 ? Math.pow(single, 3) * 0.42 : single * 0.08));
        } else {
          r = outerR * (0.74 + 0.34 * Math.pow(Math.max(0, Math.cos(lobe)), 2.2));
        }
        break;
      }
      case 'VALKYRIE':
      case 'PEGASUS': {
        r = outerR * (0.76 + 0.32 * Math.pow((Math.cos(lobe) + 1) * 0.5, 1.6));
        break;
      }
      case 'SHARK':
      case 'CLAW': {
        r = outerR * (0.72 + 0.36 * Math.abs(Math.sin(lobe * 0.5)));
        break;
      }
      case 'HAMMER':
      case 'BULL': {
        const s = Math.sin(lobe);
        r = outerR * (0.8 + (s > 0.2 ? 0.28 : 0.0));
        break;
      }
      case 'SHIELD':
      case 'LION': {
        r = outerR * (0.88 + 0.1 * Math.cos(lobe));
        break;
      }
      case 'PHOENIX':
      case 'EAGLE': {
        r = outerR * (0.8 + 0.26 * Math.pow((Math.cos(lobe) + 1) * 0.5, 0.8));
        break;
      }
      case 'TIGER':
      case 'QUETZAL':
      case 'BLAZE': {
        r = outerR * (0.78 + 0.28 * Math.pow((Math.sin(lobe) + 1) * 0.5, 1.5));
        break;
      }
      default: {
        // Stamina aerodynamic ring
        r = outerR * (0.9 + 0.08 * Math.cos(lobe));
        break;
      }
    }

    const x = Math.cos(t) * r;
    const y = Math.sin(t) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  // Center hole cutout for core bolt
  const hole = new THREE.Path();
  hole.absarc(0, 0, outerR * 0.38, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

function createTipGeometry(type: BeybladeData['type']): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  if (type === 'ATTACK') {
    // Wide flat hole-flat style tip
    pts.push(new THREE.Vector2(0.0, 0.0));
    pts.push(new THREE.Vector2(0.24, 0.0));
    pts.push(new THREE.Vector2(0.26, 0.14));
    pts.push(new THREE.Vector2(0.46, 0.34));
    pts.push(new THREE.Vector2(0.46, 0.42));
  } else if (type === 'STAMINA') {
    // Sharp low-friction needle tip
    pts.push(new THREE.Vector2(0.0, 0.0));
    pts.push(new THREE.Vector2(0.06, 0.05));
    pts.push(new THREE.Vector2(0.22, 0.22));
    pts.push(new THREE.Vector2(0.42, 0.38));
    pts.push(new THREE.Vector2(0.42, 0.44));
  } else {
    // Ball / semi-flat tip
    pts.push(new THREE.Vector2(0.0, 0.0));
    pts.push(new THREE.Vector2(0.16, 0.04));
    pts.push(new THREE.Vector2(0.25, 0.14));
    pts.push(new THREE.Vector2(0.44, 0.34));
    pts.push(new THREE.Vector2(0.44, 0.42));
  }
  return new THREE.LatheGeometry(pts, 20);
}

function createChipTexture(bey: BeybladeData): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  // Radial core fill
  const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, 120);
  g.addColorStop(0, bey.palette.accent);
  g.addColorStop(0.55, bey.palette.core);
  g.addColorStop(1, '#0F172A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Outer motif ring
  ctx.strokeStyle = bey.palette.accent;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 102, 0, Math.PI * 2);
  ctx.stroke();

  // Geometric emblem crest matching blade archetype
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#FFFFFF';
  ctx.globalAlpha = 0.9;
  const sides = bey.generation === 'METAL' ? 6 : bey.generation === 'X' ? 3 : 4;
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (i * Math.PI * 2) / sides - Math.PI / 2;
    const x = Math.cos(a) * 62;
    const y = Math.sin(a) * 62;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  // Center dot
  ctx.fillStyle = bey.palette.primary;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();

  // Spin arrows
  ctx.strokeStyle = bey.palette.accent;
  ctx.lineWidth = 7;
  const dir = bey.spin === 'LEFT' ? -1 : 1;
  for (let i = 0; i < 2; i++) {
    const start = i * Math.PI + 0.35;
    ctx.beginPath();
    ctx.arc(0, 0, 82, start, start + dir * 1.1, dir < 0);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createToonGradientMap(): THREE.DataTexture {
  // 3-step anime cel shading ramp (deep shadow -> midtone -> bright highlight)
  const data = new Uint8Array([
    96, 96, 96, 255,
    182, 182, 182, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function addInkOutline(
  parent: THREE.Mesh,
  scale: number,
  materials: THREE.Material[],
  color = '#070B14'
) {
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(parent.geometry, mat);
  outline.scale.setScalar(scale);
  parent.add(outline);
  materials.push(mat);
}

export function buildBeyModel3D(
  bey: BeybladeData,
  sideColorHex: string,
  maxAniso = 4
): BeyModel3D {
  const root = new THREE.Group();
  const spinGroup = new THREE.Group();
  root.add(spinGroup);

  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const textures: THREE.Texture[] = [];
  const gradientMap = createToonGradientMap();
  textures.push(gradientMap);
  const outerR = 1.05 + (bey.stats.weight - 75) * 0.004;

  // 1. Performance Tip / Driver (bottom pivot y = 0 sits flush on bowl)
  const tipGeo = createTipGeometry(bey.type);
  const tipMat = new THREE.MeshToonMaterial({
    color: bey.type === 'ATTACK' ? '#1E293B' : bey.palette.secondary,
    gradientMap,
  });
  const tipMesh = new THREE.Mesh(tipGeo, tipMat);
  tipMesh.castShadow = true;
  addInkOutline(tipMesh, 1.06, materials);
  spinGroup.add(tipMesh);
  geometries.push(tipGeo);
  materials.push(tipMat);

  // 2. Forged Metal Weight Disc
  const discGeo = new THREE.CylinderGeometry(outerR * 0.86, outerR * 0.78, 0.24, 12);
  const discMat = new THREE.MeshToonMaterial({
    color: bey.palette.metal,
    gradientMap,
  });
  const discMesh = new THREE.Mesh(discGeo, discMat);
  discMesh.position.y = 0.5;
  discMesh.castShadow = true;
  discMesh.receiveShadow = true;
  addInkOutline(discMesh, 1.045, materials);
  spinGroup.add(discMesh);
  geometries.push(discGeo);
  materials.push(discMat);

  // 3. Main Blade / Fusion Wheel / Layer (Extruded beveled silhouette!)
  const bladeGeo = createBladeShapeGeometry(bey, outerR);
  const bladeMat = new THREE.MeshToonMaterial({
    color: bey.palette.primary,
    gradientMap,
    emissive: new THREE.Color(bey.palette.primary),
    emissiveIntensity: 0.03,
  });
  const bladeMesh = new THREE.Mesh(bladeGeo, bladeMat);
  bladeMesh.position.y = 0.72;
  bladeMesh.castShadow = true;
  bladeMesh.receiveShadow = true;
  addInkOutline(bladeMesh, 1.055, materials);
  spinGroup.add(bladeMesh);
  geometries.push(bladeGeo);
  materials.push(bladeMat);

  // 4. Secondary Metallic Rim / Accent Ring
  const ringGeo = new THREE.TorusGeometry(outerR * 0.68, 0.068, 10, 28);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshToonMaterial({
    color: bey.palette.accent,
    gradientMap,
    emissive: new THREE.Color(bey.palette.accent),
    emissiveIntensity: 0.09,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.y = 0.88;
  spinGroup.add(ringMesh);
  geometries.push(ringGeo);
  materials.push(ringMat);

  // 5. Center Energy Layer Dome (Crisp anime polycarbonate look)
  const energyGeo = new THREE.CylinderGeometry(outerR * 0.54, outerR * 0.64, 0.2, 16);
  const energyMat = new THREE.MeshToonMaterial({
    color: bey.palette.secondary,
    gradientMap,
    transparent: true,
    opacity: 0.94,
  });
  const energyMesh = new THREE.Mesh(energyGeo, energyMat);
  energyMesh.position.y = 0.82;
  spinGroup.add(energyMesh);
  geometries.push(energyGeo);
  materials.push(energyMat);

  // 6. Face Bolt / Bit-Chip emblem with procedural CanvasTexture
  const chipTex = createChipTexture(bey);
  chipTex.anisotropy = maxAniso;
  const chipSides = bey.generation === 'METAL' ? 6 : bey.generation === 'X' ? 3 : 8;
  const coreGeo = new THREE.CylinderGeometry(outerR * 0.36, outerR * 0.38, 0.18, chipSides);
  const coreMat = new THREE.MeshToonMaterial({
    map: chipTex,
    gradientMap,
    emissive: new THREE.Color(bey.palette.accent),
    emissiveIntensity: 0.05,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.position.y = 0.98;
  coreMesh.castShadow = true;
  addInkOutline(coreMesh, 1.07, materials);
  spinGroup.add(coreMesh);
  geometries.push(coreGeo);
  materials.push(coreMat);
  textures.push(chipTex);

  // 7. Side-indicator glowing base halo ring
  const auraRingGeo = new THREE.RingGeometry(outerR * 1.08, outerR * 1.38, 36);
  auraRingGeo.rotateX(-Math.PI / 2);
  const auraRingMat = new THREE.MeshBasicMaterial({
    color: sideColorHex,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const auraRing = new THREE.Mesh(auraRingGeo, auraRingMat);
  auraRing.position.y = 0.18;
  root.add(auraRing);
  geometries.push(auraRingGeo);
  materials.push(auraRingMat);

  // 8. Swirling anime cyclone vortex disc right beneath the spinning top
  const vortexTex = new THREE.CanvasTexture(
    createVortexTexture(bey.palette.accent, bey.palette.primary)
  );
  vortexTex.colorSpace = THREE.SRGBColorSpace;
  vortexTex.anisotropy = maxAniso;
  const vortexGeo = new THREE.PlaneGeometry(outerR * 4.4, outerR * 4.4);
  vortexGeo.rotateX(-Math.PI / 2);
  const vortexMat = new THREE.MeshBasicMaterial({
    map: vortexTex,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const vortexDisc = new THREE.Mesh(vortexGeo, vortexMat);
  vortexDisc.position.y = 0.22;
  root.add(vortexDisc);
  geometries.push(vortexGeo);
  materials.push(vortexMat);
  textures.push(vortexTex);

  // 9. Towering streaked anime ki energy flame cone + white-hot core cone!
  const energyTex = new THREE.CanvasTexture(
    createEnergyColumnTexture(bey.palette.accent)
  );
  energyTex.colorSpace = THREE.SRGBColorSpace;
  energyTex.wrapS = THREE.RepeatWrapping;
  energyTex.wrapT = THREE.ClampToEdgeWrapping;
  const auraConeGeo = new THREE.CylinderGeometry(outerR * 2.45, outerR * 0.78, 4.4, 24, 1, true);
  const auraConeMat = new THREE.MeshBasicMaterial({
    map: energyTex,
    color: bey.palette.accent,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const auraCone = new THREE.Mesh(auraConeGeo, auraConeMat);
  auraCone.position.y = 2.1;
  root.add(auraCone);
  geometries.push(auraConeGeo);
  materials.push(auraConeMat);
  textures.push(energyTex);

  const innerConeGeo = new THREE.CylinderGeometry(outerR * 1.35, outerR * 0.52, 3.2, 18, 1, true);
  const innerConeMat = new THREE.MeshBasicMaterial({
    map: energyTex,
    color: '#FFFFFF',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const auraInnerCone = new THREE.Mesh(innerConeGeo, innerConeMat);
  auraInnerCone.position.y = 1.6;
  root.add(auraInnerCone);
  geometries.push(innerConeGeo);
  materials.push(innerConeMat);

  // 10. Orbiting 3D tilted energy slash halo arcs (helixGroup)
  const helixGroup = new THREE.Group();
  helixGroup.position.y = 1.05;
  for (let i = 0; i < 2; i++) {
    const arcGeo = new THREE.TorusGeometry(outerR * (1.42 + i * 0.25), 0.065, 8, 28, Math.PI * 1.15);
    const arcMat = new THREE.MeshBasicMaterial({
      color: i === 0 ? bey.palette.accent : '#FFFFFF',
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const arc = new THREE.Mesh(arcGeo, arcMat);
    arc.rotation.set(i === 0 ? 0.48 : -0.58, i * Math.PI, i === 0 ? 0.35 : -0.45);
    helixGroup.add(arc);
    geometries.push(arcGeo);
    materials.push(arcMat);
  }
  root.add(helixGroup);

  // 11. Giant anime Bit-Beast / Bey Avatar hologram sprite rising above the Bey!
  const avatarTex = new THREE.CanvasTexture(createBitBeastTexture(bey));
  avatarTex.colorSpace = THREE.SRGBColorSpace;
  avatarTex.anisotropy = maxAniso;
  const avatarMat = new THREE.SpriteMaterial({
    map: avatarTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const avatarSprite = new THREE.Sprite(avatarMat);
  avatarSprite.position.set(0, 4.4, 0);
  avatarSprite.scale.set(6.2, 6.2, 1);
  root.add(avatarSprite);
  materials.push(avatarMat);
  textures.push(avatarTex);

  // 11.5 Elemental Wings, Orbiting Energy Spheres & Hexagonal Shield Dome!
  const elem = ELEMENT_META[getBeyElement(bey)];
  const wingsTex = new THREE.CanvasTexture(createWingsTexture(elem.primary, elem.glow));
  wingsTex.colorSpace = THREE.SRGBColorSpace;
  wingsTex.anisotropy = maxAniso;
  const wingsMat = new THREE.SpriteMaterial({
    map: wingsTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const wingsSprite = new THREE.Sprite(wingsMat);
  wingsSprite.position.set(0, 1.9, 0);
  wingsSprite.scale.set(4.8, 2.5, 1);
  root.add(wingsSprite);
  materials.push(wingsMat);
  textures.push(wingsTex);

  const orbGroup = new THREE.Group();
  orbGroup.position.y = 1.08;
  const orbGeo =
    elem.id === 'ICE'
      ? new THREE.OctahedronGeometry(0.24, 0)
      : new THREE.SphereGeometry(0.2, 12, 12);
  const orbMat = new THREE.MeshBasicMaterial({
    color: elem.glow,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.position.set(Math.cos(a) * (outerR * 1.48), (i % 2 === 0 ? 0.18 : -0.1), Math.sin(a) * (outerR * 1.48));
    orbGroup.add(orb);
  }
  root.add(orbGroup);
  geometries.push(orbGeo);
  materials.push(orbMat);

  const shieldTex = new THREE.CanvasTexture(createShieldTexture(elem.primary, elem.secondary));
  shieldTex.colorSpace = THREE.SRGBColorSpace;
  const shieldGeo = new THREE.SphereGeometry(outerR * 1.72, 24, 18);
  const shieldMat = new THREE.MeshBasicMaterial({
    map: shieldTex,
    transparent: true,
    opacity: bey.type === 'DEFENSE' ? 0.1 : 0.0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shieldDome = new THREE.Mesh(shieldGeo, shieldMat);
  shieldDome.position.y = 0.88;
  root.add(shieldDome);
  geometries.push(shieldGeo);
  materials.push(shieldMat);
  textures.push(shieldTex);

  // 12. Soft grounded contact shadow
  const shGeo = new THREE.CircleGeometry(outerR * 1.25, 24);
  shGeo.rotateX(-Math.PI / 2);
  const shMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shGeo, shMat);
  shadowMesh.position.y = 0.05;
  root.add(shadowMesh);
  geometries.push(shGeo);
  materials.push(shMat);

  return {
    root,
    spinGroup,
    auraRing,
    vortexDisc,
    auraCone,
    auraInnerCone,
    helixGroup,
    orbGroup,
    wingsSprite,
    shieldDome,
    avatarSprite,
    bladeMesh,
    discMesh,
    coreMesh,
    tipMesh,
    shadowMesh,
    materials,
    geometries,
    textures,
  };
}

export function disposeBeyModel3D(model: BeyModel3D) {
  model.geometries.forEach((g) => g.dispose());
  model.textures.forEach((t) => t.dispose());
  model.materials.forEach((m) => m.dispose());
}
