import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {evaluateLauncherSynergy} from '../data/launchers';
import type {
  ActiveSpin,
  BattleHudSnapshot,
  BattleMode,
  BattlePhase,
  BeybladeData,
  CpuDifficulty,
  CutInEvent,
  FinishType,
  LauncherData,
  RoundResult,
} from '../types/game';
import {
  ELEMENT_ARENA_THEME,
  ELEMENT_AWAKEN_LABEL,
  ELEMENT_META,
  getBeyElement,
  getElementAdvantage,
  type ArenaTheme,
  type ElementMeta,
} from '../data/elements';
import {
  createGroundCrackTexture,
  createSlashTexture,
  createStarburstTexture,
} from '../utils/animeVfx';
import {soundEngine} from '../utils/audio';
import {
  buildBeyModel3D,
  disposeBeyModel3D,
  type BeyModel3D,
} from '../utils/beyModel3D';
import type {NetBattleSnapshot, NetFighterState, P2PRole} from '../utils/p2pClient';

export type CameraMode = 'DYNAMIC' | 'TOPDOWN' | 'ACTION' | 'FREE';

type BeyMode = 'NORMAL' | 'ATTACK' | 'STAMINA' | 'DEFENSE';

export interface LaunchInput {
  angleDeg: number;
  power: number;
  spinChoice?: ActiveSpin;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: BattleHudSnapshot) => void;
  onRoundEnd: (result: RoundResult) => void;
  onMatchEnd: (
    winnerSide: 0 | 1,
    p1Score: number,
    p2Score: number,
    finishes: FinishType[]
  ) => void;
  onCallout?: (text: string, color: string) => void;
  onComicPop?: (text: string, xPct: number, yPct: number, color: string, scale?: number) => void;
  onScreenFx?: (
    flash: number,
    speedLines: number,
    color: string,
    chroma: number,
    blackout: number
  ) => void;
  onCombo?: (combo: number) => void;
}

// 3D Stadium coordinates (X, Z horizontal plane, Y up!)
const STADIUM_R = 11.4;
const X_RAIL_R = 9.75;
const BEY_RADIUS = 1.15;

function bowlHeightAt(dist: number): number {
  const t = Math.min(1.05, dist / STADIUM_R);
  return 0.1 + t * t * 2.15;
}

function bowlSlopeAngle(dist: number): number {
  // dY/dr = 2 * 2.15 * r / R^2
  return Math.atan((4.3 * Math.min(dist, STADIUM_R)) / (STADIUM_R * STADIUM_R));
}

const POCKETS: Array<{angle: number; halfWidth: number; isXtreme: boolean}> = [
  {angle: -Math.PI * 0.5, halfWidth: 0.19, isXtreme: true},
  {angle: Math.PI * 0.22, halfWidth: 0.15, isXtreme: false},
  {angle: Math.PI * 0.78, halfWidth: 0.15, isXtreme: false},
];

// Reusable math scratch objects (Zero GC in render loop!)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

interface Fighter3D {
  side: 0 | 1;
  bey: BeybladeData;
  launcher: LauncherData;
  model: BeyModel3D;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  angle: number;
  radius: number;
  mass: number;
  rpm: number;
  maxRpm: number;
  burst: number;
  special: number;
  activeSpin: ActiveSpin;
  mode: BeyMode;
  engineGearReady: boolean;
  engineGearActive: boolean;
  engineGearTimer: number;
  autoAccelTimer: number;
  xDashTimer: number;
  xDashCooldown: number;
  counterCooldown: number;
  magnetPhase: number;
  hitFlash: number;
  avatarTimer: number;
  shieldFlash: number;
  shieldBroken: boolean;
  afterimageTimer: number;
  awakened: boolean;
  awakening: number;
  isAwakened: boolean;
  summonCooldown: number;
  hopY: number;
  hopVy: number;
  autoGuardActive: boolean;
  element: ElementMeta;
  wobblePhase: number;
  isBurst: boolean;
  isOut: boolean;
  outReason: FinishType | null;
  outFlyTime: number;
  synergyPowerMult: number;
  synergyStaminaBonus: number;
  synergyControlBonus: number;
  trailMesh: THREE.Mesh;
  trailCoreMesh: THREE.Mesh;
  trailPoints: Array<{x: number; y: number; z: number}>;
}

interface Spark3D {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
  size: number;
}

interface ShockRing3D {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface EnergyPillar3D {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface Starburst3D {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
  maxScale: number;
  rotSpeed: number;
}

interface ShockDome3D {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface LightningBolt3D {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface BurstPiece3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
}

const MAX_SPARKS = 300;
const TRAIL_SEGMENTS = 28;
const COMIC_WORDS_LIGHT = ['깡!', '탁!', '챙!', '파직!'];
const COMIC_WORDS_HEAVY = ['콰앙!!', '번쩍!!', '격돌!!', '쿵!!'];

function createStadiumTexture(): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Matte slate polycarbonate base
  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 512);
  grad.addColorStop(0, '#243249');
  grad.addColorStop(0.35, '#192338');
  grad.addColorStop(0.75, '#101829');
  grad.addColorStop(1, '#090F1C');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Concentric technical stadium bowl markings
  [90, 190, 300, 395, 438].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      idx === 4
        ? 'rgba(56, 189, 248, 0.55)'
        : idx === 2
          ? 'rgba(245, 158, 11, 0.25)'
          : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = idx === 4 ? 6 : 2.5;
    ctx.stroke();
  });

  // Subtle radial sector ticks
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(95, 0);
    ctx.lineTo(390, 0);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  // Micro battle wear scratches
  for (let i = 0; i < 95; i++) {
    const r = 65 + Math.random() * 365;
    const s = Math.random() * Math.PI * 2;
    const len = 0.18 + Math.random() * 0.7;
    ctx.beginPath();
    ctx.arc(cx, cy, r, s, s + len);
    ctx.strokeStyle = `rgba(226, 232, 240, ${0.04 + Math.random() * 0.08})`;
    ctx.lineWidth = 1 + Math.random() * 1.4;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class BattleEngine3D {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudTimer = 0;
  private totalTime = 0;

  // Game state
  private phase: BattlePhase = 'SETUP';
  private mode: BattleMode = 'CPU';
  private difficulty: CpuDifficulty = 'NORMAL';
  private targetScore = 4;
  private round = 1;
  private p1Score = 0;
  private p2Score = 0;
  private roundFinishes: FinishType[] = [];
  private elapsedSec = 0;
  private countdownTimer = 0;
  private countdownLastStep = -1;
  private countdownLabel = '';
  private lastResult: RoundResult | null = null;
  private cutIn: CutInEvent | null = null;
  private cutInTimer = 0;
  private matchWinner: 0 | 1 | null = null;

  // Camera Director state
  private cameraMode: CameraMode = 'DYNAMIC';
  private camPos = new THREE.Vector3(0, 15, 19);
  private camTarget = new THREE.Vector3(0, 0.8, 0);
  private camDesiredPos = new THREE.Vector3(0, 15, 19);
  private camDesiredTarget = new THREE.Vector3(0, 0.8, 0);
  private freeYaw = 0.25;
  private freePitch = 0.62;
  private freeDist = 21;
  private isOrbitDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private camZoomKick = 0;
  private camShake = 0;
  private camOrbitAngle = 0;
  private camFovTarget = 46;
  private camRoll = 0;
  private camRollTarget = 0;
  private slowMoTimer = 0;
  private hitstopTimer = 0;

  // Anime Pacing & Screen FX
  private clashCooldown = 0;
  private clashCombo = 0;
  private clashComboTimer = 0;
  private screenFlash = 0;
  private screenFlashColor = '#FFFFFF';
  private speedLines = 0;
  private chromaFlash = 0;
  private blackout = 0;
  private arenaTheme: ArenaTheme = 'NORMAL';
  private skyStormTimer = 0;
  private fireworkTimer = 0;
  private smokeTimer = 0;

  // Dynamic Environment / Background Layers
  private bowlMat!: THREE.MeshStandardMaterial;
  private ledMat!: THREE.MeshBasicMaterial;
  private outerLedMat!: THREE.MeshBasicMaterial;
  private cosmosGroup!: THREE.Group;
  private cloudRing!: THREE.Mesh;
  private barrierMesh!: THREE.Mesh;
  private victoryBeam!: THREE.Mesh;

  // Fighters
  private p1: Fighter3D;
  private p2: Fighter3D;
  private p1Launch: LaunchInput = {angleDeg: 180, power: 0.92};
  private p2Launch: LaunchInput = {angleDeg: 0, power: 0.88};

  // Dynamic Lights
  private flashLight: THREE.PointLight;
  private p1Light: THREE.PointLight;
  private p2Light: THREE.PointLight;
  private railGlowMesh: THREE.InstancedMesh;
  private railFlash = 0;

  // Aim Arrow 3D
  private aimArrow: THREE.ArrowHelper;

  // VFX pools
  private sparkInstanced: THREE.InstancedMesh;
  private sparks: Spark3D[] = [];
  private rings: ShockRing3D[] = [];
  private pillars: EnergyPillar3D[] = [];
  private starbursts: Starburst3D[] = [];
  private domes: ShockDome3D[] = [];
  private bolts: LightningBolt3D[] = [];
  private cracks: Array<{mesh: THREE.Mesh; life: number; maxLife: number}> = [];
  private slashes: Array<{mesh: THREE.Mesh; life: number; maxLife: number; maxScale: number; spin: number}> = [];
  private spikes: Array<{mesh: THREE.Mesh; life: number; maxLife: number; targetY: number; baseScale: number}> = [];
  private beams: Array<{mesh: THREE.Mesh; life: number; maxLife: number}> = [];
  private afterimages: Array<{mesh: THREE.Mesh; life: number; maxLife: number}> = [];
  private meteors: Array<{mesh: THREE.Mesh; vx: number; vy: number; vz: number; el: ElementMeta; targetY: number}> = [];
  private smokePuffs: Array<{mesh: THREE.Mesh; vy: number; life: number; maxLife: number}> = [];
  private burstPieces: BurstPiece3D[] = [];
  private starburstTex: THREE.CanvasTexture;
  private crackTexCache = new Map<string, THREE.CanvasTexture>();
  private slashTexCache = new Map<string, THREE.CanvasTexture>();
  private magnetBolt: THREE.Line;
  private maxAniso: number;

  // Controls
  private keys = new Set<string>();
  private netRole: P2PRole = null;
  private remoteKeys = {left: false, right: false, up: false, down: false};
  private guestSnapTarget: NetBattleSnapshot | null = null;
  private lastGuestCutInTs = 0;
  private lastGuestPhase: BattlePhase = 'SETUP';
  private resizeObserver: ResizeObserver;
  private onPointerMove = (e: PointerEvent) => {
    if (!this.isOrbitDragging || this.cameraMode !== 'FREE') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.freeYaw -= dx * 0.008;
    this.freePitch = THREE.MathUtils.clamp(this.freePitch + dy * 0.006, 0.22, 1.38);
  };
  private onPointerUp = () => {
    this.isOrbitDragging = false;
  };

  constructor(
    container: HTMLElement,
    p1Bey: BeybladeData,
    p2Bey: BeybladeData,
    p1Launcher: LauncherData,
    p2Launcher: LauncherData,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;

    // Detect software WebGL cleanly per Three.js skill guidelines
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // WebGL context loss guard
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#090F1D');
    this.scene.fog = new THREE.FogExp2('#090F1D', 0.018);

    // Studio Environment Reflection Map for vivid die-cast metallic sheen
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.2, 120);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    // Post-processing UnrealBloomPass on GPU for blazing glowing sparks/auras!
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(w, h),
        0.16,
        0.24,
        0.96
      );
      this.composer.addPass(this.bloomPass);
    }

    // Lighting Rig
    this.setupLights();
    this.flashLight = new THREE.PointLight('#FDE047', 0, 20, 1.5);
    this.flashLight.position.set(0, 2.2, 0);
    this.scene.add(this.flashLight);

    this.p1Light = new THREE.PointLight('#38BDF8', 0.9, 8, 1.6);
    this.p2Light = new THREE.PointLight('#F43F5E', 0.9, 8, 1.6);
    this.scene.add(this.p1Light, this.p2Light);

    // Build 3D Stadium & Xtreme Rail
    this.railGlowMesh = this.buildStadium();
    this.buildEnvironmentFX();

    // Build Sparks InstancedMesh pool
    const sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.72);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    this.sparkInstanced = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
    this.sparkInstanced.frustumCulled = false;
    this.scene.add(this.sparkInstanced);
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparks.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        color: new THREE.Color('#FACC15'),
        size: 1,
      });
      _mat4.makeTranslation(0, -50, 0);
      this.sparkInstanced.setMatrixAt(i, _mat4);
      this.sparkInstanced.setColorAt(i, _color.set('#FACC15'));
    }

    // Starburst impact texture
    this.starburstTex = new THREE.CanvasTexture(createStarburstTexture());
    this.starburstTex.colorSpace = THREE.SRGBColorSpace;

    // Magnet / Spin-steal lightning bolt line
    const boltPts = new Array(10).fill(0).map(() => new THREE.Vector3());
    const boltGeo = new THREE.BufferGeometry().setFromPoints(boltPts);
    const boltMat = new THREE.LineBasicMaterial({
      color: '#E879F9',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    this.magnetBolt = new THREE.Line(boltGeo, boltMat);
    this.magnetBolt.frustumCulled = false;
    this.scene.add(this.magnetBolt);

    // Setup Aim Arrow
    this.aimArrow = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 1.4, 0),
      4.5,
      0x38bdf8,
      1.1,
      0.65
    );
    this.scene.add(this.aimArrow);

    // Fighters
    this.p1 = this.createFighter(0, p1Bey, p1Launcher, 'RIGHT');
    this.p2 = this.createFighter(1, p2Bey, p2Launcher, 'RIGHT');
    this.positionForSetup();

    // Pointer listeners for FREE camera orbit drag + wheel zoom
    this.bindCanvasPointers();

    // ResizeObserver for crisp zero-scroll fitting
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private setupLights() {
    const hemi = new THREE.HemisphereLight('#7DD3FC', '#1E293B', 0.85);
    hemi.position.set(0, 32, 0);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#FFF3DC', 1.85);
    key.position.set(14, 24, 14);
    key.castShadow = !this.isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -16;
    key.shadow.camera.right = 16;
    key.shadow.camera.top = 16;
    key.shadow.camera.bottom = -16;
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 55;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight('#38BDF8', 0.95);
    rim.position.set(-16, 12, -16);
    this.scene.add(rim);

    const accent = new THREE.DirectionalLight('#FB923C', 0.6);
    accent.position.set(14, 8, -14);
    this.scene.add(accent);
  }

  private buildStadium(): THREE.InstancedMesh {
    const group = new THREE.Group();

    // 1. Parabolic Concave Bowl (LatheGeometry matching bowlHeightAt exactly!)
    const lathePts: THREE.Vector2[] = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const r = (i / steps) * (STADIUM_R + 0.15);
      lathePts.push(new THREE.Vector2(r, bowlHeightAt(r)));
    }
    const bowlGeo = new THREE.LatheGeometry(lathePts, 64);
    const bowlTex = createStadiumTexture();
    bowlTex.anisotropy = this.maxAniso;
    const bowlMat = new THREE.MeshStandardMaterial({
      map: bowlTex,
      roughness: 0.34,
      metalness: 0.45,
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
      side: THREE.DoubleSide,
    });
    this.bowlMat = bowlMat;
    const bowlMesh = new THREE.Mesh(bowlGeo, bowlMat);
    bowlMesh.receiveShadow = true;
    group.add(bowlMesh);

    // 2. Extended Industrial Arena Hall Floor beneath stadium
    const floorGeo = new THREE.CircleGeometry(56, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#0D1424',
      roughness: 0.72,
      metalness: 0.35,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.5;
    floorMesh.receiveShadow = true;
    group.add(floorMesh);

    // Subtle concentric arena hall floor ring decals
    const hallRingGeo = new THREE.RingGeometry(15.2, 15.65, 64);
    hallRingGeo.rotateX(-Math.PI / 2);
    const hallRingMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.25,
    });
    const hallRing = new THREE.Mesh(hallRingGeo, hallRingMat);
    hallRing.position.y = -0.45;
    group.add(hallRing);

    // 3. Heavy Gunmetal Outer Deck Rim
    const rimGeo = new THREE.TorusGeometry(STADIUM_R + 1.1, 0.95, 16, 72);
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      metalness: 0.88,
      roughness: 0.28,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.position.y = 2.35;
    rimMesh.castShadow = true;
    rimMesh.receiveShadow = true;
    group.add(rimMesh);

    // Recessed glowing stadium LED collar
    const ledGeo = new THREE.TorusGeometry(STADIUM_R + 0.38, 0.14, 12, 72);
    ledGeo.rotateX(Math.PI / 2);
    const ledMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.9,
    });
    this.ledMat = ledMat;
    const ledMesh = new THREE.Mesh(ledGeo, ledMat);
    ledMesh.position.y = 2.95;
    group.add(ledMesh);

    // Outer Amber LED Ring on Deck
    const outerLedGeo = new THREE.TorusGeometry(STADIUM_R + 1.75, 0.09, 10, 72);
    outerLedGeo.rotateX(Math.PI / 2);
    const outerLedMat = new THREE.MeshBasicMaterial({
      color: '#F59E0B',
      transparent: true,
      opacity: 0.78,
    });
    this.outerLedMat = outerLedMat;
    const outerLed = new THREE.Mesh(outerLedGeo, outerLedMat);
    outerLed.position.y = 2.75;
    group.add(outerLed);

    // 4. Overhead Stadium Light Truss Ring (seen in dramatic low angles!)
    const trussGeo = new THREE.TorusGeometry(20.5, 0.26, 8, 48);
    trussGeo.rotateX(Math.PI / 2);
    const trussMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      metalness: 0.8,
      roughness: 0.35,
    });
    const truss = new THREE.Mesh(trussGeo, trussMat);
    truss.position.y = 14.5;
    group.add(truss);

    // 8 Industrial Support Pillars around stadium hall
    const pillarGeo = new THREE.CylinderGeometry(0.42, 0.56, 16, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const p = new THREE.Mesh(pillarGeo, trussMat);
      p.position.set(Math.cos(a) * 20.5, 7.5, Math.sin(a) * 20.5);
      group.add(p);
    }

    // 5. Knockout Pocket Glowing Arches (1 Xtreme Amber, 2 Over Rose)
    for (const pocket of POCKETS) {
      const arcGeo = new THREE.TorusGeometry(
        STADIUM_R + 0.05,
        0.22,
        10,
        24,
        pocket.halfWidth * 2
      );
      arcGeo.rotateX(Math.PI / 2);
      arcGeo.rotateY(-(pocket.angle - pocket.halfWidth));
      const arcMat = new THREE.MeshBasicMaterial({
        color: pocket.isXtreme ? '#F59E0B' : '#F43F5E',
      });
      const arc = new THREE.Mesh(arcGeo, arcMat);
      arc.position.y = 2.45;
      group.add(arc);
    }

    // 6. Xtreme Gear Rail Teeth (InstancedMesh around perimeter!)
    const teethCount = 84;
    const toothGeo = new THREE.BoxGeometry(0.42, 0.52, 0.28);
    const toothMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: new THREE.Color('#0284C7'),
      emissiveIntensity: 0.65,
      metalness: 0.8,
      roughness: 0.25,
    });
    const inst = new THREE.InstancedMesh(toothGeo, toothMat, teethCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < teethCount; i++) {
      const a = (i / teethCount) * Math.PI * 2;
      const inPocket = POCKETS.some((p) => {
        let d = Math.abs(a - p.angle);
        if (d > Math.PI) d = Math.PI * 2 - d;
        return d < p.halfWidth + 0.025;
      });
      if (inPocket) {
        dummy.position.set(0, -10, 0);
        dummy.scale.set(0.01, 0.01, 0.01);
      } else {
        const rr = STADIUM_R - 0.58;
        dummy.position.set(Math.cos(a) * rr, bowlHeightAt(rr) + 0.25, Math.sin(a) * rr);
        dummy.rotation.set(0, -a, 0);
        dummy.scale.set(1, 1, 1);
      }
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);

    this.scene.add(group);
    return inst;
  }

  private buildEnvironmentFX() {
    // 1. Cosmos Starfield + Galaxy Ring + Giant Planet!
    this.cosmosGroup = new THREE.Group();
    const starCount = 650;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 32 + Math.random() * 42;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.48;
      positions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      positions[i * 3 + 1] = Math.cos(phi) * r * 0.65 + 4;
      positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const starMat = new THREE.PointsMaterial({
      color: '#FFFFFF',
      size: 0.55,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });
    this.cosmosGroup.add(new THREE.Points(starGeo, starMat));

    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(6.8, 24, 18),
      new THREE.MeshBasicMaterial({
        color: '#3B82F6',
        transparent: true,
        opacity: 0.72,
      })
    );
    planet.position.set(-28, 22, -34);
    const pRing = new THREE.Mesh(
      new THREE.RingGeometry(8.5, 13.5, 36),
      new THREE.MeshBasicMaterial({
        color: '#FDE047',
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );
    pRing.rotation.set(1.25, 0.3, 0.2);
    planet.add(pRing);
    this.cosmosGroup.add(planet);
    this.cosmosGroup.visible = false;
    this.scene.add(this.cosmosGroup);

    // 2. Swirling Storm Cloud Vortex high overhead
    const cloudGeo = new THREE.TorusGeometry(22, 4.8, 10, 36);
    cloudGeo.rotateX(Math.PI / 2);
    this.cloudRing = new THREE.Mesh(
      cloudGeo,
      new THREE.MeshBasicMaterial({
        color: '#1E293B',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.cloudRing.position.y = 19;
    this.scene.add(this.cloudRing);

    // 3. Stadium Energy Barrier Cylinder (`에너지 장벽 생성`)
    this.barrierMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(STADIUM_R + 0.5, STADIUM_R + 0.5, 8.5, 48, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.barrierMesh.position.y = 5.4;
    this.scene.add(this.barrierMesh);

    // 4. Victory Spotlight Cone (`경기장 조명 집중`)
    this.victoryBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 5.4, 22, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#FEF08A',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.victoryBeam.position.set(0, 11, 0);
    this.scene.add(this.victoryBeam);
  }

  private setArenaTheme(theme: ArenaTheme) {
    this.arenaTheme = theme;
    const bg = this.scene.background as THREE.Color;
    const fog = this.scene.fog as THREE.FogExp2;
    this.cosmosGroup.visible = theme === 'COSMOS' || theme === 'DIMENSION';
    const bMat = this.barrierMesh.material as THREE.MeshBasicMaterial;
    const cMat = this.cloudRing.material as THREE.MeshBasicMaterial;

    switch (theme) {
      case 'VOLCANO':
        bg.set('#1F0906');
        fog.color.set('#1F0906');
        this.bowlMat.emissive.set('#9A3412');
        this.bowlMat.emissiveIntensity = 0.28;
        this.ledMat.color.set('#F97316');
        this.outerLedMat.color.set('#EF4444');
        cMat.opacity = 0.35;
        cMat.color.set('#7C2D12');
        bMat.opacity = 0.16;
        bMat.color.set('#F97316');
        break;
      case 'STORM':
        bg.set('#071224');
        fog.color.set('#071224');
        this.bowlMat.emissive.set('#0284C7');
        this.bowlMat.emissiveIntensity = 0.22;
        this.ledMat.color.set('#38BDF8');
        this.outerLedMat.color.set('#E0F2FE');
        cMat.opacity = 0.55;
        cMat.color.set('#0F172A');
        bMat.opacity = 0.22;
        bMat.color.set('#38BDF8');
        break;
      case 'ICE':
        bg.set('#071B2A');
        fog.color.set('#071B2A');
        this.bowlMat.emissive.set('#0891B2');
        this.bowlMat.emissiveIntensity = 0.35;
        this.ledMat.color.set('#67E8F9');
        this.outerLedMat.color.set('#FFFFFF');
        cMat.opacity = 0.25;
        cMat.color.set('#164E63');
        bMat.opacity = 0.25;
        bMat.color.set('#A5F3FC');
        break;
      case 'WATER':
        bg.set('#041527');
        fog.color.set('#041527');
        this.bowlMat.emissive.set('#0369A1');
        this.bowlMat.emissiveIntensity = 0.32;
        this.ledMat.color.set('#22D3EE');
        this.outerLedMat.color.set('#0284C7');
        cMat.opacity = 0.3;
        cMat.color.set('#0C4A6E');
        bMat.opacity = 0.24;
        bMat.color.set('#22D3EE');
        break;
      case 'COSMOS':
        bg.set('#03030D');
        fog.color.set('#03030D');
        this.bowlMat.emissive.set('#1D4ED8');
        this.bowlMat.emissiveIntensity = 0.28;
        this.ledMat.color.set('#FACC15');
        this.outerLedMat.color.set('#60A5FA');
        cMat.opacity = 0;
        bMat.opacity = 0.22;
        bMat.color.set('#FACC15');
        break;
      case 'DIMENSION':
        bg.set('#12041F');
        fog.color.set('#12041F');
        this.bowlMat.emissive.set('#6B21A8');
        this.bowlMat.emissiveIntensity = 0.32;
        this.ledMat.color.set('#C084FC');
        this.outerLedMat.color.set('#9333EA');
        cMat.opacity = 0.48;
        cMat.color.set('#3B0764');
        bMat.opacity = 0.3;
        bMat.color.set('#C084FC');
        break;
      default:
        bg.set('#090F1D');
        fog.color.set('#090F1D');
        this.bowlMat.emissive.set('#000000');
        this.bowlMat.emissiveIntensity = 0;
        this.ledMat.color.set('#38BDF8');
        this.outerLedMat.color.set('#F59E0B');
        cMat.opacity = 0;
        bMat.opacity = 0;
        break;
    }
  }

  private createTrailMesh(colorHex: string): THREE.Mesh {
    const positions = new Float32Array((TRAIL_SEGMENTS - 1) * 6 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  private createFighter(
    side: 0 | 1,
    bey: BeybladeData,
    launcher: LauncherData,
    spinChoice: ActiveSpin
  ): Fighter3D {
    const syn = evaluateLauncherSynergy(bey, launcher);
    const activeSpin: ActiveSpin =
      bey.spin === 'DUAL' ? spinChoice : bey.spin === 'LEFT' ? 'LEFT' : 'RIGHT';
    const maxRpm = Math.round(
      (11500 + bey.stats.stamina * 55 + syn.staminaBonus * 32) *
        (0.94 + syn.powerMult * 0.14)
    );
    const mass = 0.85 + bey.stats.weight * 0.0085;
    const sideHex = side === 0 ? '#38BDF8' : '#F43F5E';
    const model = buildBeyModel3D(bey, sideHex, this.maxAniso);
    this.scene.add(model.root);

    const trailMesh = this.createTrailMesh(bey.palette.accent);
    const trailCoreMesh = this.createTrailMesh('#FFFFFF');

    return {
      side,
      bey,
      launcher,
      model,
      x: side === 0 ? -7.2 : 7.2,
      z: 0,
      y: bowlHeightAt(7.2),
      vx: 0,
      vz: 0,
      vy: 0,
      angle: 0,
      radius: BEY_RADIUS + (bey.stats.weight - 75) * 0.004,
      mass,
      rpm: maxRpm,
      maxRpm,
      burst: 0,
      special: 0,
      activeSpin,
      mode: 'NORMAL',
      engineGearReady: bey.abilities.includes('ENGINE_GEAR'),
      engineGearActive: false,
      engineGearTimer: 0,
      autoAccelTimer: 4 + Math.random() * 2.5,
      xDashTimer: 0,
      xDashCooldown: 1.6,
      counterCooldown: 0,
      magnetPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      avatarTimer: 0,
      shieldFlash: 0,
      shieldBroken: false,
      afterimageTimer: 0,
      awakened: false,
      awakening: 0,
      isAwakened: false,
      summonCooldown: 0,
      hopY: 0,
      hopVy: 0,
      autoGuardActive: bey.type === 'DEFENSE',
      element: ELEMENT_META[getBeyElement(bey)],
      wobblePhase: 0,
      isBurst: false,
      isOut: false,
      outReason: null,
      outFlyTime: 0,
      synergyPowerMult: syn.powerMult,
      synergyStaminaBonus: syn.staminaBonus,
      synergyControlBonus: syn.controlBonus,
      trailMesh,
      trailCoreMesh,
      trailPoints: [],
    };
  }

  private removeFighter(f: Fighter3D) {
    this.scene.remove(f.model.root);
    disposeBeyModel3D(f.model);
    this.scene.remove(f.trailMesh);
    f.trailMesh.geometry.dispose();
    (f.trailMesh.material as THREE.Material).dispose();
    this.scene.remove(f.trailCoreMesh);
    f.trailCoreMesh.geometry.dispose();
    (f.trailCoreMesh.material as THREE.Material).dispose();
  }

  private clearBurstPieces() {
    for (const bp of this.burstPieces) {
      this.scene.remove(bp.mesh);
      bp.mesh.geometry.dispose();
      (bp.mesh.material as THREE.Material).dispose();
    }
    this.burstPieces = [];
    for (const c of this.cracks) {
      this.scene.remove(c.mesh);
      c.mesh.geometry.dispose();
      (c.mesh.material as THREE.Material).dispose();
    }
    this.cracks = [];
  }

  private bindCanvasPointers() {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', (e) => {
      if (this.cameraMode !== 'FREE') return;
      this.isOrbitDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    });
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener(
      'wheel',
      (e) => {
        if (this.cameraMode !== 'FREE') return;
        e.preventDefault();
        this.freeDist = THREE.MathUtils.clamp(this.freeDist + e.deltaY * 0.02, 10, 34);
      },
      {passive: false}
    );
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
  }

  public getCameraMode(): CameraMode {
    return this.cameraMode;
  }

  public updateConfig(opts: {
    p1Bey: BeybladeData;
    p2Bey: BeybladeData;
    p1Launcher: LauncherData;
    p2Launcher: LauncherData;
    mode: BattleMode;
    difficulty: CpuDifficulty;
    targetScore: number;
    p1SpinChoice?: ActiveSpin;
    p2SpinChoice?: ActiveSpin;
  }) {
    this.mode = opts.mode;
    this.difficulty = opts.difficulty;
    this.targetScore = opts.targetScore;
    if (this.phase === 'SETUP' || this.phase === 'MATCH_END') {
      const rebuildP1 =
        this.p1.bey.id !== opts.p1Bey.id ||
        this.p1.launcher.id !== opts.p1Launcher.id;
      const rebuildP2 =
        this.p2.bey.id !== opts.p2Bey.id ||
        this.p2.launcher.id !== opts.p2Launcher.id;
      if (rebuildP1) {
        this.removeFighter(this.p1);
        this.p1 = this.createFighter(
          0,
          opts.p1Bey,
          opts.p1Launcher,
          opts.p1SpinChoice ?? 'RIGHT'
        );
      }
      if (rebuildP2) {
        this.removeFighter(this.p2);
        this.p2 = this.createFighter(
          1,
          opts.p2Bey,
          opts.p2Launcher,
          opts.p2SpinChoice ?? 'RIGHT'
        );
      }
      this.positionForSetup();
      this.emitHud();
    }
  }

  public setP1Launch(input: LaunchInput) {
    this.p1Launch = input;
    if (this.phase === 'SETUP' && this.p1.bey.spin === 'DUAL' && input.spinChoice) {
      this.p1.activeSpin = input.spinChoice;
    }
    this.positionForSetup();
    this.emitHud();
  }

  public setKey(code: string, pressed: boolean) {
    if (pressed) this.keys.add(code);
    else this.keys.delete(code);
  }

  public setNetRole(role: P2PRole) {
    this.netRole = role;
    if (!role) {
      this.guestSnapTarget = null;
      this.remoteKeys = {left: false, right: false, up: false, down: false};
    }
  }

  public setRemoteInput(keys: {left: boolean; right: boolean; up: boolean; down: boolean}) {
    this.remoteKeys = keys;
  }

  public applyRemoteLaunch(
    side: 0 | 1,
    input: {power: number; angleRad: number; spinChoice: ActiveSpin}
  ) {
    const launch: LaunchInput = {
      angleDeg: ((input.angleRad * 180) / Math.PI + 360) % 360,
      power: input.power,
      spinChoice: input.spinChoice,
    };
    if (side === 1) {
      this.p2Launch = launch;
      if (this.p2.bey.spin === 'DUAL') {
        this.p2.activeSpin = input.spinChoice;
      }
      if (this.phase === 'SETUP') {
        this.launchRound(this.p1Launch, true);
      }
    } else {
      this.launchRound(launch, true);
    }
  }

  private packFighterState(f: Fighter3D): NetFighterState {
    return {
      x: f.x,
      y: f.y,
      z: f.z,
      vx: f.vx,
      vz: f.vz,
      vy: f.vy,
      hopY: f.hopY,
      hopVy: f.hopVy,
      angle: f.angle,
      rpm: f.rpm,
      maxRpm: f.maxRpm,
      burst: f.burst,
      special: f.special,
      awakening: f.awakening,
      isAwakened: f.isAwakened,
      awakened: f.awakened,
      activeSpin: f.activeSpin,
      mode: f.mode,
      engineGearReady: f.engineGearReady,
      engineGearActive: f.engineGearActive,
      xDashTimer: f.xDashTimer,
      avatarTimer: f.avatarTimer,
      isBurst: f.isBurst,
      isOut: f.isOut,
      outReason: f.outReason,
    };
  }

  public getNetState(): NetBattleSnapshot {
    return {
      phase: this.phase,
      round: this.round,
      p1Score: this.p1Score,
      p2Score: this.p2Score,
      elapsedSec: this.elapsedSec,
      countdownLabel: this.countdownLabel,
      arenaTheme: this.arenaTheme,
      matchWinner: this.matchWinner,
      lastResult: this.lastResult,
      cutIn: this.cutIn,
      p1: this.packFighterState(this.p1),
      p2: this.packFighterState(this.p2),
    };
  }

  public applyNetState(snap: NetBattleSnapshot) {
    if (this.netRole !== 'guest') return;
    const prevPhase = this.lastGuestPhase;
    this.guestSnapTarget = snap;
    this.phase = snap.phase;
    this.round = snap.round;
    this.p1Score = snap.p1Score;
    this.p2Score = snap.p2Score;
    this.elapsedSec = snap.elapsedSec;
    this.countdownLabel = snap.countdownLabel;
    this.matchWinner = snap.matchWinner;
    this.lastResult = snap.lastResult;

    if (snap.arenaTheme !== this.arenaTheme) {
      this.setArenaTheme(snap.arenaTheme as ArenaTheme);
    }

    if (snap.cutIn && snap.cutIn.timestamp !== this.lastGuestCutInTs) {
      this.lastGuestCutInTs = snap.cutIn.timestamp;
      this.cutIn = snap.cutIn;
      this.cutInTimer = snap.cutIn.mode === 'SPLIT' ? 1.25 : 1.08;
      this.triggerFlash(0.65, snap.cutIn.color);
      this.speedLines = Math.max(this.speedLines, 0.85);
      this.camZoomKick = Math.max(this.camZoomKick, 0.72);
      soundEngine.playSpecial();
    } else if (!snap.cutIn) {
      this.cutIn = null;
    }

    if (prevPhase !== snap.phase) {
      if (snap.phase === 'FIGHTING' && prevPhase === 'COUNTDOWN') {
        soundEngine.playCountdownBeep(true);
        soundEngine.playLaunch();
        this.camZoomKick = 0.75;
        this.camShake = 0.45;
      } else if (snap.phase === 'ROUND_END' || snap.phase === 'MATCH_END') {
        soundEngine.playVictory();
        if (snap.phase === 'MATCH_END' && snap.matchWinner !== null) {
          this.callbacks.onMatchEnd(
            snap.matchWinner,
            snap.p1Score,
            snap.p2Score,
            [...this.roundFinishes]
          );
        }
      } else if (snap.phase === 'SETUP') {
        this.clearBurstPieces();
        this.p1.model.root.visible = true;
        this.p2.model.root.visible = true;
        (this.victoryBeam.material as THREE.MeshBasicMaterial).opacity = 0;
      }
      this.lastGuestPhase = snap.phase;
    }

    const syncInstant = (f: Fighter3D, s: NetFighterState) => {
      const wasBurst = f.isBurst;
      f.maxRpm = s.maxRpm;
      f.rpm = s.rpm;
      f.burst = s.burst;
      f.special = s.special;
      f.awakening = s.awakening;
      f.isAwakened = s.isAwakened;
      f.awakened = s.awakened;
      f.activeSpin = s.activeSpin;
      f.mode = s.mode;
      f.engineGearReady = s.engineGearReady;
      f.engineGearActive = s.engineGearActive;
      f.xDashTimer = s.xDashTimer;
      f.avatarTimer = s.avatarTimer;
      f.isOut = s.isOut;
      f.outReason = s.outReason;
      f.vx = s.vx;
      f.vz = s.vz;
      f.vy = s.vy;
      if (s.isBurst && !wasBurst) {
        this.triggerBurst(f);
      } else if (!s.isBurst && wasBurst) {
        f.isBurst = false;
        f.model.root.visible = true;
      }
    };
    syncInstant(this.p1, snap.p1);
    syncInstant(this.p2, snap.p2);
    this.emitHud();
  }

  public handleResize() {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
  }

  public start() {
    if (this.frameId) return;
    this.lastTime = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.045);

      this.update(dt);
      this.renderFrame();

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
    this.emitHud();
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public destroy() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.removeFighter(this.p1);
    this.removeFighter(this.p2);
    this.clearBurstPieces();
    this.starburstTex.dispose();
    this.crackTexCache.forEach((t) => t.dispose());
    this.slashTexCache.forEach((t) => t.dispose());
    this.renderer.dispose();
  }

  public resetMatch(
    p1Bey: BeybladeData,
    p2Bey: BeybladeData,
    p1Launcher: LauncherData,
    p2Launcher: LauncherData,
    p1SpinChoice: ActiveSpin = 'RIGHT',
    p2SpinChoice: ActiveSpin = 'RIGHT'
  ) {
    this.round = 1;
    this.p1Score = 0;
    this.p2Score = 0;
    this.roundFinishes = [];
    this.lastResult = null;
    this.matchWinner = null;
    this.cutIn = null;
    this.clearBurstPieces();
    this.removeFighter(this.p1);
    this.removeFighter(this.p2);
    this.p1 = this.createFighter(0, p1Bey, p1Launcher, p1SpinChoice);
    this.p2 = this.createFighter(1, p2Bey, p2Launcher, p2SpinChoice);
    this.phase = 'SETUP';
    this.setArenaTheme('NORMAL');
    (this.victoryBeam.material as THREE.MeshBasicMaterial).opacity = 0;
    this.positionForSetup();
    this.emitHud();
  }

  public prepareNextRound(p1SpinChoice?: ActiveSpin, p2SpinChoice?: ActiveSpin) {
    if (this.phase === 'MATCH_END') return;
    this.round += 1;
    this.lastResult = null;
    this.cutIn = null;
    this.clearBurstPieces();
    const b1 = this.p1.bey;
    const l1 = this.p1.launcher;
    const b2 = this.p2.bey;
    const l2 = this.p2.launcher;
    const s1 = p1SpinChoice ?? this.p1.activeSpin;
    const s2 = p2SpinChoice ?? this.p2.activeSpin;
    this.removeFighter(this.p1);
    this.removeFighter(this.p2);
    this.p1 = this.createFighter(0, b1, l1, s1);
    this.p2 = this.createFighter(1, b2, l2, s2);
    this.phase = 'SETUP';
    this.setArenaTheme('NORMAL');
    (this.victoryBeam.material as THREE.MeshBasicMaterial).opacity = 0;
    this.positionForSetup();
    this.emitHud();
  }

  public launchRound(p1Input: LaunchInput, keepExistingP2 = false) {
    if (this.phase !== 'SETUP') return;
    this.p1Launch = p1Input;
    if (!keepExistingP2) {
      const diffMult =
        this.difficulty === 'MASTER'
          ? 1.02
          : this.difficulty === 'HARD'
            ? 0.96
            : this.difficulty === 'NORMAL'
              ? 0.88
              : 0.78;
      this.p2Launch = {
        angleDeg: (p1Input.angleDeg + 165 + (Math.random() - 0.5) * 35) % 360,
        power: diffMult + Math.random() * 0.1,
      };
    }
    if (p1Input.spinChoice && this.p1.bey.spin === 'DUAL') {
      this.p1.activeSpin = p1Input.spinChoice;
    }
    this.phase = 'COUNTDOWN';
    this.countdownTimer = 2.65;
    this.countdownLastStep = -1;
    this.elapsedSec = 0;
    this.emitHud();
  }

  private positionForSetup() {
    const a1 = (this.p1Launch.angleDeg * Math.PI) / 180;
    const a2 = ((this.p1Launch.angleDeg + 180) * Math.PI) / 180;
    const r = 7.4;
    this.p1.x = Math.cos(a1) * r;
    this.p1.z = Math.sin(a1) * r;
    this.p1.y = bowlHeightAt(r);
    this.p2.x = Math.cos(a2) * r;
    this.p2.z = Math.sin(a2) * r;
    this.p2.y = bowlHeightAt(r);
    this.p1.vx = 0;
    this.p1.vz = 0;
    this.p2.vx = 0;
    this.p2.vz = 0;

    // Update aim arrow
    const spinSign = this.p1.activeSpin === 'LEFT' ? -1 : 1;
    const tx = -Math.sin(a1) * spinSign;
    const tz = Math.cos(a1) * spinSign;
    const inX = -Math.cos(a1);
    const inZ = -Math.sin(a1);
    _vecA.set(tx * 0.82 + inX * 0.52, 0.05, tz * 0.82 + inZ * 0.52).normalize();
    this.aimArrow.position.set(this.p1.x, this.p1.y + 0.9, this.p1.z);
    this.aimArrow.setDirection(_vecA);
    this.aimArrow.visible = this.phase === 'SETUP';

    this.syncModelTransform(this.p1, 0);
    this.syncModelTransform(this.p2, 0);
  }

  private executeShoot(f: Fighter3D, input: LaunchInput) {
    const rad = (input.angleDeg * Math.PI) / 180;
    const r = 7.2;
    f.x = Math.cos(rad) * r;
    f.z = Math.sin(rad) * r;
    f.y = bowlHeightAt(r);

    const spinSign = f.activeSpin === 'LEFT' ? -1 : 1;
    const base =
      (f.bey.type === 'ATTACK'
        ? 18.2
        : f.bey.type === 'BALANCE'
          ? 14.8
          : f.bey.type === 'DEFENSE'
            ? 11.4
            : 12.2) *
      input.power *
      Math.min(1.3, 0.82 + f.synergyPowerMult * 0.24);

    const tx = -Math.sin(rad) * spinSign;
    const tz = Math.cos(rad) * spinSign;
    f.vx = tx * base * 0.84 - Math.cos(rad) * base * 0.54;
    f.vz = tz * base * 0.84 - Math.sin(rad) * base * 0.54;
    f.rpm = Math.round(f.maxRpm * Math.min(1.12, 0.86 + input.power * 0.24));

    f.avatarTimer = 1.6;
    this.spawnRing(f.x, f.y + 0.25, f.z, f.bey.palette.accent, 5.2);
    this.spawnPillar(f.x, f.y, f.z, f.bey.palette.accent);
    this.spawnSparks(f.x, f.y + 0.6, f.z, f.bey.palette.accent, 34);
    this.spawnStarburst(f.x, f.y + 0.9, f.z, 4.4);
    this.speedLines = Math.max(this.speedLines, 0.72);
    if (input.power >= 1.03) {
      f.special = Math.min(100, f.special + 24);
      f.avatarTimer = 2.4;
      this.spawnDome(f.x, f.y, f.z, '#FACC15', 5.8);
      this.triggerFlash(0.65, '#FEF08A');
      this.emitComicPop(f.x, f.y + 1.8, f.z, '퍼펙트!!', '#FACC15', 1.35);
      this.callbacks.onCallout?.('퍼펙트 슛!', '#FACC15');
    }
  }

  public triggerSpecial(side: 0 | 1) {
    if (this.phase !== 'FIGHTING') return;
    const f = side === 0 ? this.p1 : this.p2;
    const opp = side === 0 ? this.p2 : this.p1;
    if (f.isBurst || f.isOut || f.special < 100) return;

    f.special = 0;
    f.avatarTimer = 3.2;
    this.hitstopTimer = 0.14;
    this.slowMoTimer = 0.95;
    this.camZoomKick = 1.25;
    this.camShake = 1.15;
    this.camRollTarget = side === 0 ? -0.11 : 0.11;
    this.triggerFlash(0.92, f.bey.palette.accent);
    this.speedLines = 1.0;
    soundEngine.playSpecial();

    this.chromaFlash = 0.85;
    this.setArenaTheme(ELEMENT_ARENA_THEME[f.element.id]);

    const displayBlader =
      f.bey.krBlader && f.bey.blader && f.bey.krBlader !== f.bey.blader
        ? `${f.bey.blader} (${f.bey.krBlader})`
        : f.bey.blader ?? '';
    const moveSubtitle = [
      f.bey.moveJp,
      f.bey.avatarName ?? f.bey.name,
      displayBlader,
    ]
      .filter(Boolean)
      .join(' · ');

    this.cutIn = {
      side,
      title: f.bey.specialMove,
      subtitle: moveSubtitle || `${f.bey.name} · ${f.element.label} 필살기`,
      color: f.element.primary,
      timestamp: performance.now(),
      mode: 'SPECIAL',
    };
    this.cutInTimer = 1.08;

    // 공중 낙하 / 유성 강하 계열 기술 (슈팅 스타 어택 · 스타게이저 · 메테오 샤워 등)
    const moveText = `${f.bey.specialMove} ${f.bey.moveJp ?? ''}`;
    if (
      moveText.includes('슈팅 스타') ||
      moveText.includes('스타게이저') ||
      moveText.includes('메테오') ||
      moveText.includes('다이브') ||
      moveText.includes('어퍼')
    ) {
      f.hopVy = Math.max(f.hopVy, 9.2);
      this.spawnMeteor(opp.x, opp.y, opp.z, f.element);
    }

    const dx = opp.x - f.x;
    const dz = opp.z - f.z;
    const d = Math.hypot(dx, dz) || 1;

    const el = f.element;
    this.spawnPillar(f.x, f.y, f.z, el.primary);
    this.spawnRing(f.x, f.y + 0.3, f.z, el.secondary, 9.8);
    this.spawnSlashRings(f.x, f.y + 1.1, f.z, el.glow, 8.6);
    this.spawnDome(f.x, f.y, f.z, el.primary, 9.0);
    this.spawnStarburst(f.x, f.y + 1.2, f.z, 8.0);
    this.spawnSparks(f.x, f.y + 0.8, f.z, el.glow, 72);
    this.spawnCrack(f.x, f.z, el.crackColor, el.glow, 6.2);
    this.spawnSlashArc(f.x, f.y + 1.1, f.z, el.primary, 7.2);
    this.spawnSlashArc(f.x, f.y + 1.1, f.z, el.glow, 5.8);
    this.spawnElementSpikes(f.x, f.y, f.z, el, 6);
    this.spawnBeam(f.x, f.y + 0.95, f.z, opp.x, opp.y + 0.95, opp.z, el.secondary, el.glow);
    this.spawnLightning(f.x, f.y + 0.8, f.z, opp.x, opp.y + 0.8, opp.z, el.glow);
    this.spawnLightning(f.x, f.y + 0.6, f.z, f.x, f.y + 7.5, f.z, '#FFFFFF');
    this.emitComicPop(f.x, f.y + 2.2, f.z, el.specialWord, el.glow, 1.55);
    this.flashLight.color.set(el.primary);
    this.flashLight.position.set(f.x, f.y + 2.2, f.z);
    this.flashLight.intensity = 7.0;

    if (f.bey.type === 'ATTACK' || f.bey.abilities.includes('X_DASH')) {
      f.vx = (dx / d) * 30;
      f.vz = (dz / d) * 30;
      f.rpm = Math.min(f.maxRpm * 1.15, f.rpm + 750);
      f.xDashTimer = 0.9;
    } else if (f.bey.type === 'DEFENSE') {
      f.rpm = Math.min(f.maxRpm * 1.15, f.rpm + 900);
      f.burst = Math.max(0, f.burst - 22);
      if (d < 9.5) {
        opp.vx += (dx / d) * 19;
        opp.vz += (dz / d) * 19;
        opp.burst = Math.min(92, opp.burst + 10);
      }
    } else {
      f.rpm = Math.min(f.maxRpm * 1.18, f.rpm + 1100);
      f.burst = Math.max(0, f.burst - 14);
      if (f.bey.abilities.includes('SPIN_STEAL')) {
        const stolen = Math.min(820, opp.rpm * 0.14);
        opp.rpm = Math.max(0, opp.rpm - stolen);
        f.rpm = Math.min(f.maxRpm * 1.18, f.rpm + stolen * 0.85);
        this.callbacks.onCallout?.(`회전 흡수 +${Math.round(stolen)}`, '#C084FC');
      }
      f.vx += (dx / d) * 16;
      f.vz += (dz / d) * 16;
    }
    this.emitHud();
  }

  public triggerSummon(side: 0 | 1) {
    if (this.phase !== 'FIGHTING') return;
    const f = side === 0 ? this.p1 : this.p2;
    if (f.isBurst || f.isOut || f.summonCooldown > 0) return;

    f.summonCooldown = 10.5;
    f.avatarTimer = 4.2;
    f.rpm = Math.min(f.maxRpm * 1.15, f.rpm + 520);
    f.special = Math.min(100, f.special + 16);
    f.awakening = Math.min(100, f.awakening + 22);
    f.hopVy = 7.5;

    const el = f.element;
    this.hitstopTimer = 0.08;
    this.camZoomKick = 0.95;
    this.chromaFlash = 0.6;
    this.speedLines = Math.max(this.speedLines, 0.9);
    this.triggerFlash(0.75, el.glow);
    this.spawnPillar(f.x, f.y, f.z, el.primary);
    this.spawnRing(f.x, f.y + 0.35, f.z, el.glow, 8.2);
    this.spawnDome(f.x, f.y, f.z, el.primary, 7.2);
    this.spawnLightning(f.x, f.y + 0.5, f.z, f.x, f.y + 9.0, f.z, el.glow);
    soundEngine.playSpecial();

    const beastTitle = f.bey.avatarName
      ? `${f.bey.avatarName} 소환!`
      : `${el.label} 아바타 소환!`;
    const beastSub = f.bey.jpName
      ? `${f.bey.name} (${f.bey.jpName}) 강림`
      : `${f.bey.name} 비트비스트 강림`;
    this.cutIn = {
      side,
      title: beastTitle,
      subtitle: beastSub,
      color: el.glow,
      timestamp: performance.now(),
      mode: 'SUMMON',
    };
    this.cutInTimer = 1.05;
    this.emitComicPop(f.x, f.y + 2.5, f.z, f.bey.avatarName ? `${f.bey.avatarName.split(' ')[0]}!!` : '소환!!', el.glow, 1.15);
    this.emitHud();
  }

  public triggerUltimate(side: 0 | 1) {
    if (this.phase !== 'FIGHTING') return;
    const f = side === 0 ? this.p1 : this.p2;
    const opp = side === 0 ? this.p2 : this.p1;
    if (f.isBurst || f.isOut || !f.isAwakened || f.special < 100) return;

    f.special = 0;
    f.awakening = 25;
    f.isAwakened = false;
    f.awakened = false;
    f.avatarTimer = 4.6;
    f.hopVy = 11.2;
    opp.hopVy = Math.max(opp.hopVy, 4.5);

    const el = f.element;
    this.setArenaTheme(el.id === 'DARK' ? 'DIMENSION' : el.id === 'FIRE' ? 'VOLCANO' : 'COSMOS');
    this.hitstopTimer = 0.18;
    this.slowMoTimer = 1.35;
    this.camZoomKick = 1.45;
    this.camShake = 1.65;
    this.camRollTarget = side === 0 ? -0.15 : 0.15;
    this.triggerFlash(1.0, '#FFFFFF');
    this.chromaFlash = 1.0;
    this.blackout = 0.55;
    this.speedLines = 1.0;
    soundEngine.playSpecial();
    soundEngine.playBurst();

    const ultTitle = f.bey.ultimateMove ?? f.bey.specialMove;
    this.cutIn = {
      side,
      title: `궁극 · ${ultTitle}`,
      subtitle: `${f.bey.avatarName ? `${f.bey.avatarName} · ` : ''}${f.bey.name} 최종 오의 해방`,
      color: el.glow,
      timestamp: performance.now(),
      mode: 'SPLIT',
    };
    this.cutInTimer = 1.25;

    // Dramatic meteor drop + twin cross slash + beams + spikes + ground crack!
    this.spawnMeteor(opp.x, opp.y, opp.z, el);
    this.spawnPillar(f.x, f.y, f.z, el.primary);
    this.spawnPillar(opp.x, opp.y, opp.z, el.glow);
    this.spawnBeam(f.x, f.y + 1.2, f.z, opp.x, opp.y + 1.0, opp.z, el.primary, '#FFFFFF');
    this.spawnCrack(opp.x, opp.z, el.crackColor, el.glow, 8.2);
    this.spawnSlashArc(opp.x, opp.y + 1.2, opp.z, el.primary, 8.8);
    this.spawnSlashArc(opp.x, opp.y + 1.2, opp.z, '#FFFFFF', 7.4);
    this.spawnElementSpikes(opp.x, opp.y, opp.z, el, 8);
    this.spawnDome(opp.x, opp.y, opp.z, el.primary, 11.2);
    this.spawnStarburst(opp.x, opp.y + 1.5, opp.z, 10.5);
    this.spawnSparks(opp.x, opp.y + 1.0, opp.z, el.glow, 110);

    const dx = opp.x - f.x;
    const dz = opp.z - f.z;
    const d = Math.hypot(dx, dz) || 1;
    f.vx = (dx / d) * 34;
    f.vz = (dz / d) * 34;
    f.xDashTimer = 1.1;
    opp.burst = Math.min(96, opp.burst + 24);
    opp.rpm = Math.max(250, opp.rpm - 880);
    opp.vx += (dx / d) * 18;
    opp.vz += (dz / d) * 18;

    this.emitComicPop(opp.x, opp.y + 2.8, opp.z, '궁극 오의!!', '#FDE047', 1.85);
    this.emitHud();
  }

  public triggerModeChange(side: 0 | 1) {
    if (this.phase !== 'FIGHTING') return;
    const f = side === 0 ? this.p1 : this.p2;
    if (f.isBurst || f.isOut) return;
    if (
      !f.bey.abilities.includes('MODE_CHANGE') &&
      !f.bey.abilities.includes('DUAL_SPIN')
    )
      return;
    const cycle: BeyMode[] = ['ATTACK', 'DEFENSE', 'STAMINA'];
    f.mode = cycle[(cycle.indexOf(f.mode) + 1) % cycle.length];
    if (f.bey.abilities.includes('DUAL_SPIN')) {
      f.activeSpin = f.activeSpin === 'RIGHT' ? 'LEFT' : 'RIGHT';
    }
    this.spawnRing(f.x, f.y + 0.3, f.z, '#2DD4BF', 4.5);
    soundEngine.playCountdownBeep(false);
    this.callbacks.onCallout?.(
      `${f.mode === 'ATTACK' ? '공격' : f.mode === 'DEFENSE' ? '방어' : '스태미너'} 모드 전환`,
      '#2DD4BF'
    );
    this.emitHud();
  }

  public triggerEngineGear(side: 0 | 1) {
    if (this.phase !== 'FIGHTING') return;
    const f = side === 0 ? this.p1 : this.p2;
    if (!f.engineGearReady || f.isBurst || f.isOut) return;
    f.engineGearReady = false;
    f.engineGearActive = true;
    f.engineGearTimer = 3.5;
    f.avatarTimer = Math.max(f.avatarTimer, 2.5);
    f.rpm = Math.min(f.maxRpm * 1.16, f.rpm + 1200);
    const opp = side === 0 ? this.p2 : this.p1;
    const dx = opp.x - f.x;
    const dz = opp.z - f.z;
    const d = Math.hypot(dx, dz) || 1;
    f.vx += (dx / d) * 15;
    f.vz += (dz / d) * 15;
    this.spawnPillar(f.x, f.y, f.z, '#F59E0B');
    this.spawnRing(f.x, f.y + 0.3, f.z, '#FBBF24', 6.4);
    this.spawnDome(f.x, f.y, f.z, '#F59E0B', 5.2);
    this.spawnStarburst(f.x, f.y + 1.0, f.z, 5.2);
    this.spawnLightning(f.x, f.y + 0.5, f.z, f.x, f.y + 5.8, f.z, '#FDE047');
    this.triggerFlash(0.58, '#FBBF24');
    this.speedLines = Math.max(this.speedLines, 0.88);
    this.camZoomKick = 0.78;
    this.emitComicPop(f.x, f.y + 1.9, f.z, '기어 가속!!', '#FBBF24', 1.3);
    soundEngine.playXDash();
    this.callbacks.onCallout?.('엔진 기어 가속!', '#FBBF24');
    this.emitHud();
  }

  private update(realDt: number) {
    this.totalTime += realDt;

    if (this.cutInTimer > 0) {
      this.cutInTimer -= realDt;
      if (this.cutInTimer <= 0) this.cutIn = null;
    }

    // Decay anime timers
    this.clashCooldown = Math.max(0, this.clashCooldown - realDt);
    if (this.clashComboTimer > 0) {
      this.clashComboTimer -= realDt;
      if (this.clashComboTimer <= 0 && this.clashCombo > 0) {
        this.clashCombo = 0;
        this.callbacks.onCombo?.(0);
      }
    }
    this.screenFlash = Math.max(0, this.screenFlash - realDt * 4.2);
    this.speedLines = Math.max(0, this.speedLines - realDt * 1.45);
    this.chromaFlash = Math.max(0, this.chromaFlash - realDt * 2.8);
    this.blackout = Math.max(0, this.blackout - realDt * 1.65);
    this.callbacks.onScreenFx?.(
      this.screenFlash,
      this.speedLines,
      this.screenFlashColor,
      this.chromaFlash,
      this.blackout
    );

    // Dynamic Background Environment motion!
    if (this.cosmosGroup.visible) {
      this.cosmosGroup.rotation.y += realDt * 0.045;
    }
    if ((this.cloudRing.material as THREE.MeshBasicMaterial).opacity > 0.05) {
      this.cloudRing.rotation.z += realDt * 0.25;
      this.skyStormTimer -= realDt;
      if (this.skyStormTimer <= 0) {
        this.skyStormTimer = 1.4 + Math.random() * 1.8;
        const rx = (Math.random() - 0.5) * 18;
        const rz = (Math.random() - 0.5) * 18;
        this.spawnLightning(
          rx,
          17,
          rz,
          rx + (Math.random() - 0.5) * 3,
          1.2,
          rz + (Math.random() - 0.5) * 3,
          this.arenaTheme === 'DIMENSION' ? '#C084FC' : '#E0F2FE'
        );
      }
    }

    // Victory Fireworks & Spotlight / Defeat Dark Smoke!
    if (this.phase === 'ROUND_END' || this.phase === 'MATCH_END') {
      const winner =
        this.lastResult?.winnerSide === 0
          ? this.p1
          : this.lastResult?.winnerSide === 1
            ? this.p2
            : null;
      const loser = winner === this.p1 ? this.p2 : winner === this.p1 ? null : this.p1;
      if (winner) {
        this.victoryBeam.position.set(winner.x, 11, winner.z);
        (this.victoryBeam.material as THREE.MeshBasicMaterial).opacity = 0.24;
        this.fireworkTimer -= realDt;
        if (this.fireworkTimer <= 0) {
          this.fireworkTimer = 0.55;
          const fx = (Math.random() - 0.5) * 18;
          const fy = 6.5 + Math.random() * 6;
          const fz = (Math.random() - 0.5) * 14;
          const colors = ['#FDE047', '#38BDF8', '#F43F5E', '#A855F7', '#4ADE80'];
          const col = colors[Math.floor(Math.random() * colors.length)];
          this.spawnSparks(fx, fy, fz, col, 32);
          this.spawnStarburst(fx, fy, fz, 4.2);
        }
      }
      if (loser && (loser.isBurst || loser.rpm <= 120)) {
        this.smokeTimer -= realDt;
        if (this.smokeTimer <= 0) {
          this.smokeTimer = 0.16;
          this.spawnSmoke(loser.x, loser.y + 0.7, loser.z);
        }
      }
    }

    // Dynamic flash light decay
    this.flashLight.intensity = Math.max(0, this.flashLight.intensity - realDt * 42);
    this.railFlash = Math.max(0, this.railFlash - realDt * 2.2);
    const rMat = this.railGlowMesh.material as THREE.MeshStandardMaterial;
    rMat.emissiveIntensity = 0.65 + this.railFlash * 2.6;

    // Effective physics dt (hitstop / slow-mo!)
    let dt = realDt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= realDt;
      dt = realDt * 0.06;
    } else if (this.slowMoTimer > 0) {
      this.slowMoTimer -= realDt;
      dt = realDt * 0.36;
    }

    this.aimArrow.visible = this.phase === 'SETUP';

    if (this.netRole === 'guest') {
      const snap = this.guestSnapTarget;
      const lerpFighter = (f: Fighter3D, s: NetFighterState | undefined) => {
        if (!s) return;
        const t = Math.min(1, realDt * 18);
        f.x = THREE.MathUtils.lerp(f.x, s.x, t);
        f.y = THREE.MathUtils.lerp(f.y, s.y, t);
        f.z = THREE.MathUtils.lerp(f.z, s.z, t);
        f.hopY = THREE.MathUtils.lerp(f.hopY, s.hopY, t);
        f.angle += (f.activeSpin === 'LEFT' ? -1 : 1) * (f.rpm / 220) * realDt;
        f.wobblePhase += realDt * 16;
      };
      lerpFighter(this.p1, snap?.p1);
      lerpFighter(this.p2, snap?.p2);
      this.syncModelTransform(this.p1, realDt);
      this.syncModelTransform(this.p2, realDt);
      if (this.phase === 'FIGHTING') {
        this.updateTrail(this.p1);
        this.updateTrail(this.p2);
      }
      this.updateVfx(realDt);
      this.updateCamera(realDt);
      return;
    }

    if (this.phase === 'SETUP') {
      this.p1.angle += (this.p1.activeSpin === 'LEFT' ? -1 : 1) * realDt * 12;
      this.p2.angle += (this.p2.activeSpin === 'LEFT' ? -1 : 1) * realDt * 12;
      this.syncModelTransform(this.p1, realDt);
      this.syncModelTransform(this.p2, realDt);
    } else if (this.phase === 'COUNTDOWN') {
      this.countdownTimer -= realDt;
      this.p1.angle += (this.p1.activeSpin === 'LEFT' ? -1 : 1) * realDt * 26;
      this.p2.angle += (this.p2.activeSpin === 'LEFT' ? -1 : 1) * realDt * 26;
      this.syncModelTransform(this.p1, realDt);
      this.syncModelTransform(this.p2, realDt);

      const step = Math.ceil(this.countdownTimer / 0.72);
      if (step !== this.countdownLastStep && step >= 0 && step <= 3) {
        this.countdownLastStep = step;
        if (step === 3) {
          this.countdownLabel = '3';
          soundEngine.playCountdownBeep(false);
        } else if (step === 2) {
          this.countdownLabel = '2';
          soundEngine.playCountdownBeep(false);
        } else if (step === 1) {
          this.countdownLabel = '1';
          soundEngine.playCountdownBeep(false);
        } else {
          this.countdownLabel = '고 슛!';
          soundEngine.playCountdownBeep(true);
          soundEngine.playLaunch();
          this.executeShoot(this.p1, this.p1Launch);
          this.executeShoot(this.p2, this.p2Launch);
          this.camZoomKick = 0.75;
          this.camShake = 0.45;
          this.phase = 'FIGHTING';
        }
        this.emitHud();
      }
    } else if (this.phase === 'FIGHTING') {
      this.elapsedSec += dt;
      this.updateFighter(this.p1, this.p2, dt);
      this.updateFighter(this.p2, this.p1, dt);
      this.resolveMagnetForce(dt);
      this.resolveCollision();
      this.checkRoundOutcome();
      this.syncModelTransform(this.p1, dt);
      this.syncModelTransform(this.p2, dt);
      this.updateTrail(this.p1);
      this.updateTrail(this.p2);

      this.hudTimer += realDt;
      if (this.hudTimer >= 0.055) {
        this.hudTimer = 0;
        this.emitHud();
      }
    } else {
      // ROUND_END / MATCH_END coast
      this.coastFighter(this.p1, dt);
      this.coastFighter(this.p2, dt);
      this.syncModelTransform(this.p1, dt);
      this.syncModelTransform(this.p2, dt);
    }

    this.updateVfx(realDt);
    this.updateCamera(realDt);
  }

  private coastFighter(f: Fighter3D, dt: number) {
    if (f.isBurst) return;
    if (f.isOut) {
      f.outFlyTime += dt;
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      f.vy -= 26 * dt;
      f.y = Math.max(-0.4, f.y + f.vy * dt);
      f.angle += dt * 9;
      return;
    }
    f.x += f.vx * dt;
    f.z += f.vz * dt;
    f.vx *= 0.96;
    f.vz *= 0.96;
    const d = Math.hypot(f.x, f.z);
    if (d < STADIUM_R - f.radius) {
      f.y = bowlHeightAt(d);
    }
    f.rpm = Math.max(0, f.rpm - 450 * dt);
    f.angle += (f.activeSpin === 'LEFT' ? -1 : 1) * (f.rpm / 260) * dt;
  }

  private updateFighter(f: Fighter3D, opp: Fighter3D, dt: number) {
    if (f.isBurst) return;
    if (f.isOut) {
      this.coastFighter(f, dt);
      return;
    }

    f.hitFlash = Math.max(0, f.hitFlash - dt * 5);
    f.avatarTimer = Math.max(0, f.avatarTimer - dt);
    f.summonCooldown = Math.max(0, f.summonCooldown - dt);
    f.xDashCooldown = Math.max(0, f.xDashCooldown - dt);
    f.counterCooldown = Math.max(0, f.counterCooldown - dt);
    if (f.xDashTimer > 0) f.xDashTimer = Math.max(0, f.xDashTimer - dt);
    if (f.engineGearTimer > 0) {
      f.engineGearTimer -= dt;
      if (f.engineGearTimer <= 0) f.engineGearActive = false;
    }

    // Aerial Hop physics (`공중 도약` / `공중 충돌`)
    if (f.hopY > 0 || f.hopVy !== 0) {
      f.hopY += f.hopVy * dt;
      f.hopVy -= 22 * dt;
      if (f.hopY <= 0) {
        f.hopY = 0;
        if (f.hopVy < -6) {
          this.spawnRing(f.x, f.y + 0.2, f.z, f.element.glow, 4.2);
          this.spawnSparks(f.x, f.y + 0.3, f.z, f.element.glow, 16);
        }
        f.hopVy = 0;
      }
    }

    const spinSign = f.activeSpin === 'LEFT' ? -1 : 1;
    f.angle += spinSign * (f.rpm / 210) * dt;

    const rpmRatio = Math.max(0, f.rpm / f.maxRpm);
    f.wobblePhase += dt * (18 + (1 - rpmRatio) * 14);
    f.special = Math.min(100, f.special + dt * 7.2);
    f.awakening = Math.min(100, f.awakening + dt * (f.isAwakened ? 0 : 4.2));

    // Awakening System (`황금빛/붉은빛/푸른빛/검은빛 각성` + `아바타 진화`!)
    if (!f.isAwakened && (f.awakening >= 100 || (rpmRatio < 0.34 && rpmRatio > 0.05 && this.elapsedSec > 12))) {
      f.isAwakened = true;
      f.awakened = true;
      f.awakening = 100;
      f.avatarTimer = 4.2;
      f.rpm = Math.min(f.maxRpm * 1.12, f.rpm + 1400);
      f.burst = Math.max(0, f.burst - 22);
      f.hopVy = 6.2;
      const el = f.element;
      this.spawnPillar(f.x, f.y, f.z, el.glow);
      this.spawnDome(f.x, f.y, f.z, el.primary, 6.8);
      this.spawnStarburst(f.x, f.y + 1.1, f.z, 6.4);
      this.spawnLightning(f.x, f.y + 0.4, f.z, f.x, f.y + 7.5, f.z, '#FFFFFF');
      this.triggerFlash(0.72, el.glow);
      this.chromaFlash = 0.72;
      this.speedLines = Math.max(this.speedLines, 0.92);
      const label = ELEMENT_AWAKEN_LABEL[el.id];
      this.emitComicPop(f.x, f.y + 2.2, f.z, label, el.glow, 1.5);
      this.cutIn = {
        side: f.side,
        title: label,
        subtitle: `${f.bey.name} 한계 돌파!`,
        color: el.glow,
        timestamp: performance.now(),
        mode: 'AWAKEN',
      };
      this.cutInTimer = 1.05;
      this.callbacks.onCallout?.(`${f.bey.name} ${label}`, el.glow);
      soundEngine.playXDash();
    }

    const dist = Math.hypot(f.x, f.z) || 0.001;
    const nx = f.x / dist;
    const nz = f.z / dist;

    const modeStamina = f.mode === 'STAMINA' ? 0.72 : f.mode === 'ATTACK' ? 1.25 : 1;
    const modeGravity = f.mode === 'DEFENSE' || f.mode === 'STAMINA' ? 1.32 : 0.85;
    const modeOrbit = f.mode === 'ATTACK' ? 1.28 : f.mode === 'STAMINA' ? 0.75 : 1;

    // Bowl gravity toward center
    const slopePull =
      (dist / STADIUM_R) * (f.bey.type === 'ATTACK' ? 23 : 29) * modeGravity;
    f.vx -= nx * slopePull * dt;
    f.vz -= nz * slopePull * dt;

    // Tangential tip friction drive
    const tx = -nz * spinSign;
    const tz = nx * spinSign;
    const drive =
      (f.bey.type === 'ATTACK'
        ? 6.4
        : f.bey.type === 'BALANCE'
          ? 4.1
          : f.bey.type === 'DEFENSE'
            ? 2.0
            : 2.5) *
      modeOrbit *
      (0.35 + rpmRatio * 0.85);
    f.vx += tx * drive * dt;
    f.vz += tz * drive * dt;

    // Attack seeking
    if (f.bey.type === 'ATTACK' || f.mode === 'ATTACK' || this.mode === 'AUTO') {
      const dx = opp.x - f.x;
      const dz = opp.z - f.z;
      const od = Math.hypot(dx, dz) || 1;
      const seek = (f.bey.type === 'ATTACK' ? 4.4 : 1.9) * rpmRatio;
      f.vx += (dx / od) * seek * dt;
      f.vz += (dz / od) * seek * dt;
    }

    // Keyboard manual steering (WASD / Arrow for P1, IJKL for P2)
    if (f.side === 0 && this.mode !== 'AUTO') {
      let sx = 0;
      let sz = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) sx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) sx += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) sz -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) sz += 1;
      if (sx !== 0 || sz !== 0) {
        const l = Math.hypot(sx, sz);
        const force = 8.4 + f.synergyControlBonus * 0.09;
        f.vx += (sx / l) * force * dt;
        f.vz += (sz / l) * force * dt;
      }
    }
    if (f.side === 1 && this.mode === 'LOCAL_2P') {
      let sx = 0;
      let sz = 0;
      if (this.keys.has('KeyJ')) sx -= 1;
      if (this.keys.has('KeyL')) sx += 1;
      if (this.keys.has('KeyI')) sz -= 1;
      if (this.keys.has('KeyK')) sz += 1;
      if (sx !== 0 || sz !== 0) {
        const l = Math.hypot(sx, sz);
        const force = 8.4 + f.synergyControlBonus * 0.09;
        f.vx += (sx / l) * force * dt;
        f.vz += (sz / l) * force * dt;
      }
    }
    if (f.side === 1 && this.mode === 'ONLINE_P2P') {
      let sx = 0;
      let sz = 0;
      if (this.remoteKeys.left) sx -= 1;
      if (this.remoteKeys.right) sx += 1;
      if (this.remoteKeys.up) sz -= 1;
      if (this.remoteKeys.down) sz += 1;
      if (sx !== 0 || sz !== 0) {
        const l = Math.hypot(sx, sz);
        const force = 8.4 + f.synergyControlBonus * 0.09;
        f.vx += (sx / l) * force * dt;
        f.vz += (sz / l) * force * dt;
      }
    }

    // CPU AI decisions
    if ((f.side === 1 && this.mode === 'CPU') || this.mode === 'AUTO') {
      if (f.engineGearReady && f.rpm < f.maxRpm * 0.52) {
        this.triggerEngineGear(f.side);
      }
      if (f.special >= 100 && Math.random() < dt * 1.45) {
        this.triggerSpecial(f.side);
      }
    }

    // Auto Accel
    if (f.bey.abilities.includes('AUTO_ACCEL')) {
      f.autoAccelTimer -= dt;
      if (f.autoAccelTimer <= 0 && rpmRatio > 0.22) {
        f.autoAccelTimer = 4.2 + Math.random() * 2.5;
        const dx = opp.x - f.x;
        const dz = opp.z - f.z;
        const od = Math.hypot(dx, dz) || 1;
        f.vx += (dx / od) * 10.5;
        f.vz += (dz / od) * 10.5;
        f.rpm = Math.min(f.maxRpm, f.rpm + 180);
        this.spawnRing(f.x, f.y + 0.2, f.z, '#3B82F6', 3.4);
        this.callbacks.onCallout?.('자동 가속!', '#60A5FA');
      }
    }

    if (f.engineGearActive) {
      f.rpm = Math.min(f.maxRpm * 1.15, f.rpm + 220 * dt);
    }

    // Xtreme Rail X-DASH!
    const hasXDash = f.bey.abilities.includes('X_DASH');
    if (
      dist >= X_RAIL_R - 0.8 &&
      dist <= STADIUM_R - 0.4 &&
      f.xDashCooldown <= 0 &&
      rpmRatio > 0.2
    ) {
      const chance = hasXDash ? 0.95 : 0.28;
      if (Math.random() < chance * dt * 2.5) {
        const dx = opp.x - f.x;
        const dz = opp.z - f.z;
        const od = Math.hypot(dx, dz) || 1;
        const spd = hasXDash ? 32 : 23;
        f.vx = (dx / od) * spd;
        f.vz = (dz / od) * spd;
        f.xDashTimer = 0.78;
        f.xDashCooldown = hasXDash ? 2.6 : 5.2;
        f.avatarTimer = Math.max(f.avatarTimer, 2.0);
        f.special = Math.min(100, f.special + 20);
        this.railFlash = 1.0;
        this.camZoomKick = 0.82;
        this.camRollTarget = (Math.random() > 0.5 ? 1 : -1) * 0.085;
        this.speedLines = Math.max(this.speedLines, 0.92);
        this.triggerFlash(0.45, '#7DD3FC');
        this.spawnSparks(f.x, f.y + 0.6, f.z, '#38BDF8', 48);
        this.spawnRing(f.x, f.y + 0.25, f.z, '#38BDF8', 6.2);
        this.spawnSlashRings(f.x, f.y + 0.9, f.z, '#38BDF8', 5.2);
        this.spawnStarburst(f.x, f.y + 1.0, f.z, 5.2);
        this.spawnLightning(f.x, f.y + 0.6, f.z, opp.x, opp.y + 0.6, opp.z, '#38BDF8');
        this.emitComicPop(f.x, f.y + 1.8, f.z, hasXDash ? 'X-DASH!!' : '가속!', '#38BDF8', 1.32);
        this.callbacks.onCallout?.(hasXDash ? 'X 대시!' : '레일 가속!', '#38BDF8');
        soundEngine.playXDash();
      }
    }

    // Drag & clamp
    const drag = f.xDashTimer > 0 ? 0.996 : 0.993;
    f.vx *= Math.pow(drag, dt * 60);
    f.vz *= Math.pow(drag, dt * 60);
    const spd = Math.hypot(f.vx, f.vz);
    const maxSpd = f.xDashTimer > 0 ? 35 : 26;
    if (spd > maxSpd) {
      f.vx = (f.vx / spd) * maxSpd;
      f.vz = (f.vz / spd) * maxSpd;
    }

    f.x += f.vx * dt;
    f.z += f.vz * dt;

    // Spin decay (balanced so rounds last an exciting 50-90 seconds!)
    const staminaBonus = f.bey.abilities.includes('STAMINA') ? 0.72 : 1;
    const baseDecay =
      (28 - f.bey.stats.stamina * 0.14) * staminaBonus * modeStamina;
    f.rpm = Math.max(0, f.rpm - (baseDecay + (dist > STADIUM_R - 1.4 ? 6 : 0)) * dt);

    // Boundary & Knockout Pockets (protect early game so duels build up drama!)
    const newDist = Math.hypot(f.x, f.z) || 0.001;
    const angle = Math.atan2(f.z, f.x);
    if (newDist + f.radius > STADIUM_R) {
      const radialSpeed = (f.vx * f.x + f.vz * f.z) / newDist;
      const hitPocket = POCKETS.find((p) => {
        let diff = Math.abs(angle - p.angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        return diff < p.halfWidth;
      });
      const canKo =
        this.elapsedSec > 16 &&
        (rpmRatio < 0.34 ||
          (opp.xDashTimer > 0.1 && rpmRatio < 0.6 && radialSpeed > 21));
      if (hitPocket && canKo) {
        f.isOut = true;
        f.outReason =
          hitPocket.isXtreme && opp.xDashTimer > 0 ? 'XTREME' : 'OVER';
        f.vy = 13.0;
        this.slowMoTimer = 0.95;
        this.camShake = 1.25;
        this.triggerFlash(0.88, f.outReason === 'XTREME' ? '#38BDF8' : '#FB7185');
        this.speedLines = 1.0;
        this.spawnPillar(f.x, f.y, f.z, f.outReason === 'XTREME' ? '#38BDF8' : '#F43F5E');
        this.spawnDome(f.x, f.y, f.z, f.outReason === 'XTREME' ? '#38BDF8' : '#F43F5E', 7.8);
        this.spawnSparks(f.x, f.y + 0.8, f.z, '#FACC15', 65);
        this.emitComicPop(
          f.x,
          f.y + 2.0,
          f.z,
          f.outReason === 'XTREME' ? '익스트림!!' : '오버 아웃!!',
          f.outReason === 'XTREME' ? '#38BDF8' : '#FB7185',
          1.55
        );
        this.callbacks.onCallout?.(
          f.outReason === 'XTREME' ? '익스트림 아웃!' : '오버 아웃!',
          f.outReason === 'XTREME' ? '#38BDF8' : '#FB7185'
        );
        soundEngine.playBurst();
        return;
      }

      const nnx = f.x / newDist;
      const nnz = f.z / newDist;
      f.x = nnx * (STADIUM_R - f.radius);
      f.z = nnz * (STADIUM_R - f.radius);
      const dot = f.vx * nnx + f.vz * nnz;
      if (dot > 0) {
        f.vx -= 1.72 * dot * nnx;
        f.vz -= 1.72 * dot * nnz;
        f.rpm = Math.max(0, f.rpm - Math.min(75, Math.abs(dot) * 2.5));
        if (Math.abs(dot) > 5.5) {
          this.spawnSparks(nnx * STADIUM_R, bowlHeightAt(STADIUM_R) + 0.4, nnz * STADIUM_R, f.bey.palette.accent, 18);
          this.spawnStarburst(nnx * (STADIUM_R - 0.2), bowlHeightAt(STADIUM_R) + 0.5, nnz * (STADIUM_R - 0.2), 2.4);
        }
      }
    }
    f.y = bowlHeightAt(Math.min(Math.hypot(f.x, f.z), STADIUM_R));
  }

  private resolveMagnetForce(dt: number) {
    const p1Mag = this.p1.bey.abilities.includes('MAGNET');
    const p2Mag = this.p2.bey.abilities.includes('MAGNET');
    const mat = this.magnetBolt.material as THREE.LineBasicMaterial;
    if ((!p1Mag && !p2Mag) || this.p1.isBurst || this.p2.isBurst || this.p1.isOut || this.p2.isOut) {
      mat.opacity = 0;
      return;
    }
    this.p1.magnetPhase += dt * 2.2;
    const dx = this.p2.x - this.p1.x;
    const dz = this.p2.z - this.p1.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d > 9.5 || d < 2.2) {
      mat.opacity = 0;
      return;
    }
    const polarity = Math.sin(this.p1.magnetPhase) >= 0 ? 1 : -1;
    const force = (p1Mag && p2Mag ? 6.5 : 3.8) * polarity;
    if (p1Mag) {
      this.p1.vx += (dx / d) * force * dt;
      this.p1.vz += (dz / d) * force * dt;
    }
    if (p2Mag) {
      this.p2.vx -= (dx / d) * force * dt;
      this.p2.vz -= (dz / d) * force * dt;
    }

    // Lightning arc visual!
    const posAttr = this.magnetBolt.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const jitter = i === 0 || i === 9 ? 0 : (Math.random() - 0.5) * 0.7;
      posAttr.setXYZ(
        i,
        THREE.MathUtils.lerp(this.p1.x, this.p2.x, t) + jitter,
        THREE.MathUtils.lerp(this.p1.y + 0.7, this.p2.y + 0.7, t) + Math.abs(jitter) * 0.5,
        THREE.MathUtils.lerp(this.p1.z, this.p2.z, t) + jitter
      );
    }
    posAttr.needsUpdate = true;
    mat.color.set(polarity > 0 ? '#F472B6' : '#38BDF8');
    mat.opacity = 0.85;
  }

  private resolveCollision() {
    const a = this.p1;
    const b = this.p2;
    if (a.isBurst || b.isBurst || a.isOut || b.isOut) return;

    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const minDist = a.radius + b.radius;
    if (dist >= minDist) return;

    const nx = dx / dist;
    const nz = dz / dist;
    const overlap = minDist - dist;
    const totalMass = a.mass + b.mass;
    a.x -= nx * overlap * (b.mass / totalMass);
    a.z -= nz * overlap * (b.mass / totalMass);
    b.x += nx * overlap * (a.mass / totalMass);
    b.z += nz * overlap * (a.mass / totalMass);

    const rvx = b.vx - a.vx;
    const rvz = b.vz - a.vz;
    const relNormal = rvx * nx + rvz * nz;
    if (relNormal > 0) return;

    const impactSpeed = Math.abs(relNormal);
    const impulseBase = (-2.05 * relNormal) / (1 / a.mass + 1 / b.mass);
    const oppositeSpin = a.activeSpin !== b.activeSpin;

    const aAdv = getElementAdvantage(a.element.id, b.element.id);
    const bAdv = getElementAdvantage(b.element.id, a.element.id);

    const aAtk =
      (0.75 + a.bey.stats.attack * 0.008) *
      (a.bey.abilities.includes('METAL_ATTACK') ? 1.18 : 1) *
      (a.xDashTimer > 0 ? 1.48 : 1) *
      (a.isAwakened ? 1.22 : 1) *
      aAdv.mult *
      (a.mode === 'ATTACK' ? 1.18 : a.mode === 'DEFENSE' ? 0.85 : 1);
    const bAtk =
      (0.75 + b.bey.stats.attack * 0.008) *
      (b.bey.abilities.includes('METAL_ATTACK') ? 1.18 : 1) *
      (b.xDashTimer > 0 ? 1.48 : 1) *
      (b.isAwakened ? 1.22 : 1) *
      bAdv.mult *
      (b.mode === 'ATTACK' ? 1.18 : b.mode === 'DEFENSE' ? 0.85 : 1);
    const aDef = (0.78 + a.bey.stats.defense * 0.007) * (a.mode === 'DEFENSE' ? 1.28 : 1);
    const bDef = (0.78 + b.bey.stats.defense * 0.007) * (b.mode === 'DEFENSE' ? 1.28 : 1);

    a.vx -= ((impulseBase * bAtk) / aDef / a.mass) * nx;
    a.vz -= ((impulseBase * bAtk) / aDef / a.mass) * nz;
    b.vx += ((impulseBase * aAtk) / bDef / b.mass) * nx;
    b.vz += ((impulseBase * aAtk) / bDef / b.mass) * nz;

    a.awakening = Math.min(100, a.awakening + 6 + impactSpeed * 0.45);
    b.awakening = Math.min(100, b.awakening + 6 + impactSpeed * 0.45);
    if (impactSpeed > 11.5) {
      a.hopVy = Math.max(a.hopVy, 4.2);
      b.hopVy = Math.max(b.hopVy, 4.2);
      this.chromaFlash = Math.max(this.chromaFlash, 0.48);
    }

    // Energetic anime ricochet separation so tops swoop apart and slam back in!
    const kick = oppositeSpin ? 4.4 : 2.6;
    a.vx += -nz * kick;
    a.vz += nx * kick;
    b.vx -= -nz * kick;
    b.vz -= nx * kick;

    if (this.clashCooldown > 0) return;
    this.clashCooldown = 0.26;

    // Increment clash combo!
    this.clashCombo += 1;
    this.clashComboTimer = 3.2;
    if (this.clashCombo >= 2) {
      this.callbacks.onCombo?.(this.clashCombo);
    }

    const cx = (a.x + b.x) * 0.5;
    const cy = (a.y + b.y) * 0.5 + 0.72;
    const cz = (a.z + b.z) * 0.5;

    // Balanced RPM & burst loss so battles are long, tense 50-90s anime duels!
    a.rpm = Math.max(0, a.rpm - Math.max(10, (impactSpeed * 2.0 * bAtk) / aDef));
    b.rpm = Math.max(0, b.rpm - Math.max(10, (impactSpeed * 2.0 * aAtk) / bDef));

    a.burst = Math.min(
      100,
      a.burst +
        (impactSpeed * 0.11 * bAtk * (b.bey.abilities.includes('BURST') ? 1.38 : 1)) /
          (0.85 + a.bey.stats.burstRes * 0.011)
    );
    b.burst = Math.min(
      100,
      b.burst +
        (impactSpeed * 0.11 * aAtk * (a.bey.abilities.includes('BURST') ? 1.38 : 1)) /
          (0.85 + b.bey.stats.burstRes * 0.011)
    );

    a.special = Math.min(100, a.special + 7 + impactSpeed * 0.28);
    b.special = Math.min(100, b.special + 7 + impactSpeed * 0.28);
    a.hitFlash = 1;
    b.hitFlash = 1;

    // Spin steal VFX
    if (a.bey.abilities.includes('SPIN_STEAL') && b.rpm > 120) {
      const steal = oppositeSpin ? 85 : 35;
      b.rpm = Math.max(0, b.rpm - steal);
      a.rpm = Math.min(a.maxRpm * 1.15, a.rpm + steal * 0.8);
      if (oppositeSpin && impactSpeed > 5) {
        this.spawnLightning(b.x, b.y + 0.8, b.z, a.x, a.y + 0.8, a.z, '#C084FC');
        this.callbacks.onCallout?.('회전 흡수!', '#C084FC');
      }
    }
    if (b.bey.abilities.includes('SPIN_STEAL') && a.rpm > 120) {
      const steal = oppositeSpin ? 85 : 35;
      a.rpm = Math.max(0, a.rpm - steal);
      b.rpm = Math.min(b.maxRpm * 1.15, b.rpm + steal * 0.8);
    }

    // Counter shockwave
    if (a.bey.abilities.includes('COUNTER') && impactSpeed > 7.5 && a.counterCooldown <= 0) {
      a.counterCooldown = 2.6;
      a.avatarTimer = Math.max(a.avatarTimer, 1.4);
      b.vx += nx * 7.8;
      b.vz += nz * 7.8;
      this.spawnRing(a.x, a.y + 0.35, a.z, '#22C55E', 4.8);
      this.spawnSlashRings(a.x, a.y + 0.9, a.z, '#4ADE80', 4.4);
      this.emitComicPop(a.x, a.y + 1.8, a.z, '반격!!', '#4ADE80', 1.25);
      this.callbacks.onCallout?.('반격!', '#4ADE80');
    }
    if (b.bey.abilities.includes('COUNTER') && impactSpeed > 7.5 && b.counterCooldown <= 0) {
      b.counterCooldown = 2.6;
      b.avatarTimer = Math.max(b.avatarTimer, 1.4);
      a.vx -= nx * 7.8;
      a.vz -= nz * 7.8;
      this.spawnRing(b.x, b.y + 0.35, b.z, '#22C55E', 4.8);
      this.spawnSlashRings(b.x, b.y + 0.9, b.z, '#4ADE80', 4.4);
      this.callbacks.onCallout?.('반격!', '#4ADE80');
    }

    // Burst shatter!
    if (a.burst >= 100 && !a.isBurst) this.triggerBurst(a);
    if (b.burst >= 100 && !b.isBurst) this.triggerBurst(b);

    // EXPLOSIVE ANIME BEYBLADE IMPACT VFX!
    const intensity = Math.min(1, impactSpeed / 16);
    const metallic =
      a.bey.abilities.includes('METAL_ATTACK') ||
      b.bey.abilities.includes('METAL_ATTACK');
    soundEngine.playClash(intensity, metallic);

    this.flashLight.position.set(cx, cy + 0.8, cz);
    this.flashLight.color.set(intensity > 0.55 ? '#FDE047' : '#7DD3FC');
    this.flashLight.intensity = 2.0 + intensity * 4.5;

    // Massive spark fountain + elemental attack & defense choreography!
    const atkEl = a.xDashTimer >= b.xDashTimer ? a.element : b.element;
    this.spawnSparks(
      cx,
      cy,
      cz,
      intensity > 0.5 ? atkEl.glow : atkEl.secondary,
      Math.floor(28 + intensity * 58)
    );
    this.spawnRing(cx, cy - 0.1, cz, atkEl.secondary, 3.6 + intensity * 5.2);
    this.spawnStarburst(cx, cy + 0.15, cz, 2.9 + intensity * 4.6);
    this.spawnSlashArc(cx, cy + 0.25, cz, atkEl.primary, 3.6 + intensity * 3.4);

    // Defense Shield Flash / Block / Shatter effects
    if (a.bey.type === 'DEFENSE' || a.mode === 'DEFENSE') {
      a.shieldFlash = 1.0;
      if (intensity > 0.6 && Math.random() < 0.45) {
        this.callbacks.onCallout?.(a.element.shieldLabel, a.element.glow);
      }
    }
    if (b.bey.type === 'DEFENSE' || b.mode === 'DEFENSE') {
      b.shieldFlash = 1.0;
    }
    if (a.burst >= 82 && !a.shieldBroken) {
      a.shieldBroken = true;
      this.spawnDome(a.x, a.y, a.z, '#EF4444', 5.2);
      this.emitComicPop(a.x, a.y + 1.8, a.z, '방어막 파괴!', '#F87171', 1.25);
    }
    if (b.burst >= 82 && !b.shieldBroken) {
      b.shieldBroken = true;
      this.spawnDome(b.x, b.y, b.z, '#EF4444', 5.2);
      this.emitComicPop(b.x, b.y + 1.8, b.z, '방어막 파괴!', '#F87171', 1.25);
    }

    // Anime comic onomatopoeia projected at 3D clash point!
    const wordPool = intensity > 0.55 ? COMIC_WORDS_HEAVY : COMIC_WORDS_LIGHT;
    const comicText = intensity > 0.72 ? atkEl.attackLabel : wordPool[Math.floor(Math.random() * wordPool.length)];
    this.emitComicPop(
      cx,
      cy + 1.0,
      cz,
      comicText,
      intensity > 0.55 ? atkEl.glow : '#7DD3FC',
      0.94 + intensity * 0.54
    );

    if (intensity > 0.35 || this.clashCombo >= 3) {
      this.spawnSlashRings(cx, cy + 0.25, cz, atkEl.primary, 3.8 + intensity * 4.0);
      this.spawnLightning(a.x, a.y + 0.7, a.z, b.x, b.y + 0.7, b.z, atkEl.glow);
      this.camShake = Math.max(this.camShake, 0.35 + intensity * 0.75);
      this.camZoomKick = Math.max(this.camZoomKick, 0.35 + intensity * 0.68);
      this.camRollTarget = (Math.random() > 0.5 ? 1 : -1) * (0.04 + intensity * 0.06);
      this.speedLines = Math.max(this.speedLines, 0.45 + intensity * 0.5);
    }

    if (intensity > 0.58 || this.clashCombo % 4 === 0) {
      a.avatarTimer = Math.max(a.avatarTimer, 1.5);
      b.avatarTimer = Math.max(b.avatarTimer, 1.5);
      this.spawnDome(cx, cy - 0.5, cz, atkEl.primary, 4.6 + intensity * 3.6);
      this.spawnCrack(cx, cz, atkEl.crackColor, atkEl.glow, 3.8 + intensity * 2.4);
      this.spawnElementSpikes(cx, cy - 0.6, cz, atkEl, intensity > 0.75 ? 5 : 3);
      this.triggerFlash(0.42 + intensity * 0.4, atkEl.glow);
      this.spawnLightning(cx, cy, cz, cx + (Math.random() - 0.5) * 4, cy + 5.5, cz + (Math.random() - 0.5) * 4, '#FFFFFF');
    }

    if (intensity > 0.76) {
      this.hitstopTimer = 0.085;
      this.spawnPillar(cx, cy - 0.4, cz, atkEl.primary);
    }
  }

  private triggerBurst(victim: Fighter3D) {
    victim.isBurst = true;
    victim.rpm = 0;
    victim.model.root.visible = false;
    victim.trailMesh.visible = false;
    victim.trailCoreMesh.visible = false;

    this.hitstopTimer = 0.15;
    this.slowMoTimer = 1.15;
    this.camShake = 1.5;
    this.camZoomKick = 1.3;
    this.camRollTarget = (Math.random() > 0.5 ? 1 : -1) * 0.14;
    this.triggerFlash(1.0, '#EF4444');
    this.speedLines = 1.0;
    soundEngine.playBurst();

    this.spawnPillar(victim.x, victim.y, victim.z, '#EF4444');
    this.spawnRing(victim.x, victim.y + 0.4, victim.z, '#EF4444', 11.0);
    this.spawnSlashRings(victim.x, victim.y + 1.0, victim.z, '#FACC15', 9.0);
    this.spawnDome(victim.x, victim.y, victim.z, '#EF4444', 10.5);
    this.spawnDome(victim.x, victim.y, victim.z, '#FFFFFF', 6.5);
    this.spawnStarburst(victim.x, victim.y + 1.1, victim.z, 9.5);
    this.spawnSparks(victim.x, victim.y + 0.8, victim.z, '#FACC15', 95);
    for (let i = 0; i < 3; i++) {
      this.spawnLightning(
        victim.x,
        victim.y + 0.6,
        victim.z,
        victim.x + (Math.random() - 0.5) * 9,
        victim.y + 5.5 + Math.random() * 4,
        victim.z + (Math.random() - 0.5) * 9,
        i === 0 ? '#FFFFFF' : '#F87171'
      );
    }
    this.emitComicPop(victim.x, victim.y + 2.2, victim.z, '버스트!!', '#F87171', 1.75);
    this.callbacks.onCallout?.('버스트!!', '#F87171');

    // Shatter 3D debris pieces tumbling through air!
    const palette = [
      victim.bey.palette.primary,
      victim.bey.palette.metal,
      victim.bey.palette.accent,
      victim.bey.palette.secondary,
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.random() * 0.35;
      const spd = 6 + Math.random() * 8;
      const geo =
        i % 2 === 0
          ? new THREE.CylinderGeometry(0.45, 0.62, 0.24, 6)
          : new THREE.BoxGeometry(0.75, 0.26, 0.42);
      const mat = new THREE.MeshStandardMaterial({
        color: palette[i % palette.length],
        metalness: 0.78,
        roughness: 0.25,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(victim.x, victim.y + 0.85, victim.z);
      this.scene.add(mesh);
      this.burstPieces.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 6.5 + Math.random() * 6,
        vz: Math.sin(a) * spd,
        rx: (Math.random() - 0.5) * 16,
        ry: (Math.random() - 0.5) * 16,
        rz: (Math.random() - 0.5) * 16,
        life: 2.2,
      });
    }
  }

  private checkRoundOutcome() {
    const p1Dead = this.p1.isBurst || this.p1.isOut || this.p1.rpm <= 0;
    const p2Dead = this.p2.isBurst || this.p2.isOut || this.p2.rpm <= 0;
    if (!p1Dead && !p2Dead) return;

    let winnerSide: 0 | 1 | -1 = -1;
    let finishType: FinishType = 'SPIN';
    let points = 1;

    if (p1Dead && p2Dead) {
      winnerSide = -1;
      finishType = 'DRAW';
      points = 0;
    } else if (p2Dead) {
      winnerSide = 0;
      if (this.p2.isBurst) {
        finishType = 'BURST';
        points = 2;
      } else if (this.p2.isOut) {
        finishType = this.p2.outReason === 'XTREME' ? 'XTREME' : 'OVER';
        points = finishType === 'XTREME' ? 3 : 2;
      }
    } else {
      winnerSide = 1;
      if (this.p1.isBurst) {
        finishType = 'BURST';
        points = 2;
      } else if (this.p1.isOut) {
        finishType = this.p1.outReason === 'XTREME' ? 'XTREME' : 'OVER';
        points = finishType === 'XTREME' ? 3 : 2;
      }
    }

    if (winnerSide === 0) this.p1Score += points;
    if (winnerSide === 1) this.p2Score += points;
    this.roundFinishes.push(finishType);

    const result: RoundResult = {
      round: this.round,
      winnerSide,
      finishType,
      pointsAwarded: points,
      p1Rpm: Math.round(this.p1.rpm),
      p2Rpm: Math.round(this.p2.rpm),
      durationSec: Number(this.elapsedSec.toFixed(1)),
    };
    this.lastResult = result;
    this.callbacks.onRoundEnd(result);

    if (this.p1Score >= this.targetScore || this.p2Score >= this.targetScore) {
      this.phase = 'MATCH_END';
      this.matchWinner = this.p1Score >= this.targetScore ? 0 : 1;
      soundEngine.playVictory();
      this.callbacks.onMatchEnd(
        this.matchWinner,
        this.p1Score,
        this.p2Score,
        [...this.roundFinishes]
      );
    } else {
      this.phase = 'ROUND_END';
      soundEngine.playVictory();
    }
    this.emitHud();
  }

  private spawnSparks(x: number, y: number, z: number, colorHex: string, count: number) {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const s = this.sparks[i];
      if (s.active) continue;
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 16;
      s.active = true;
      s.x = x;
      s.y = y;
      s.z = z;
      s.vx = Math.cos(a) * spd;
      s.vy = 2.5 + Math.random() * 11;
      s.vz = Math.sin(a) * spd;
      s.maxLife = 0.25 + Math.random() * 0.38;
      s.life = s.maxLife;
      s.color.set(spawned % 3 === 0 ? '#FFFFFF' : colorHex);
      s.size = 0.7 + Math.random() * 1.1;
      spawned++;
    }
  }

  private spawnRing(x: number, y: number, z: number, colorHex: string, maxScale: number) {
    const geo = new THREE.RingGeometry(0.65, 0.92, 32);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.rings.push({mesh, life: 0.42, maxLife: 0.42, maxScale});
  }

  private spawnPillar(x: number, y: number, z: number, colorHex: string) {
    const geo = new THREE.CylinderGeometry(0.35, 1.8, 12, 20, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + 6, z);
    this.scene.add(mesh);
    this.pillars.push({mesh, life: 0.48, maxLife: 0.48});
  }

  private triggerFlash(intensity: number, colorHex: string) {
    this.screenFlash = Math.max(this.screenFlash, intensity);
    this.screenFlashColor = colorHex;
  }

  private emitComicPop(
    x: number,
    y: number,
    z: number,
    text: string,
    color: string,
    scale = 1
  ) {
    if (!this.callbacks.onComicPop) return;
    _vecC.set(x, y + 0.9, z).project(this.camera);
    let xPct = (_vecC.x * 0.5 + 0.5) * 100;
    let yPct = (-_vecC.y * 0.5 + 0.5) * 100;
    // Nudge manga SFX away from the center clash box so tops remain unobstructed
    const pushX = xPct < 50 ? -11 : 11;
    xPct = THREE.MathUtils.clamp(xPct + pushX, 12, 88);
    yPct = THREE.MathUtils.clamp(yPct - 8, 16, 70);
    this.callbacks.onComicPop(text, xPct, yPct, color, scale);
  }

  private spawnSlashRings(x: number, y: number, z: number, colorHex: string, maxScale: number) {
    for (let i = 0; i < 2; i++) {
      const geo = new THREE.RingGeometry(0.72, 0.96, 32);
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? colorHex : '#FFFFFF',
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(
        (i === 0 ? 0.55 : -0.62) + (Math.random() - 0.5) * 0.35,
        Math.random() * Math.PI,
        (i === 0 ? -0.45 : 0.48) + (Math.random() - 0.5) * 0.25
      );
      this.scene.add(mesh);
      this.rings.push({mesh, life: 0.36, maxLife: 0.36, maxScale});
    }
  }

  private spawnStarburst(x: number, y: number, z: number, maxScale: number) {
    const mat = new THREE.SpriteMaterial({
      map: this.starburstTex,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      rotation: Math.random() * Math.PI,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(0.5, 0.5, 1);
    this.scene.add(sprite);
    this.starbursts.push({
      sprite,
      life: 0.28,
      maxLife: 0.28,
      maxScale,
      rotSpeed: (Math.random() > 0.5 ? 1 : -1) * 5.5,
    });
  }

  private spawnDome(x: number, y: number, z: number, colorHex: string, maxScale: number) {
    const geo = new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.domes.push({mesh, life: 0.42, maxLife: 0.42, maxScale});
  }

  private spawnLightning(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    colorHex: string
  ) {
    const segs = 12;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jitter = i === 0 || i === segs ? 0 : 0.95;
      pts.push(
        new THREE.Vector3(
          THREE.MathUtils.lerp(x1, x2, t) + (Math.random() - 0.5) * jitter,
          THREE.MathUtils.lerp(y1, y2, t) + (Math.random() - 0.5) * jitter,
          THREE.MathUtils.lerp(z1, z2, t) + (Math.random() - 0.5) * jitter
        )
      );
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.bolts.push({line, life: 0.22, maxLife: 0.22});
  }

  private spawnCrack(x: number, z: number, crackColor: string, glowColor: string, size: number) {
    const key = `${crackColor}-${glowColor}`;
    let tex = this.crackTexCache.get(key);
    if (!tex) {
      tex = new THREE.CanvasTexture(createGroundCrackTexture(crackColor, glowColor));
      tex.colorSpace = THREE.SRGBColorSpace;
      this.crackTexCache.set(key, tex);
    }
    const geo = new THREE.PlaneGeometry(size, size);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const d = Math.hypot(x, z);
    mesh.position.set(x, bowlHeightAt(Math.min(d, STADIUM_R)) + 0.14, z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    this.scene.add(mesh);
    this.cracks.push({mesh, life: 4.2, maxLife: 4.2});
    if (this.cracks.length > 10) {
      const oldest = this.cracks.shift()!;
      this.scene.remove(oldest.mesh);
      oldest.mesh.geometry.dispose();
      (oldest.mesh.material as THREE.Material).dispose();
    }
  }

  private spawnSlashArc(x: number, y: number, z: number, colorHex: string, maxScale: number) {
    let tex = this.slashTexCache.get(colorHex);
    if (!tex) {
      tex = new THREE.CanvasTexture(createSlashTexture(colorHex));
      tex.colorSpace = THREE.SRGBColorSpace;
      this.slashTexCache.set(colorHex, tex);
    }
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(
      (Math.random() - 0.5) * 1.1,
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 1.1
    );
    this.scene.add(mesh);
    this.slashes.push({
      mesh,
      life: 0.28,
      maxLife: 0.28,
      maxScale,
      spin: (Math.random() > 0.5 ? 1 : -1) * 9.5,
    });
  }

  private spawnElementSpikes(x: number, y: number, z: number, el: ElementMeta, count: number) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 1.6 + Math.random() * 1.9;
      const sx = x + Math.cos(a) * dist;
      const sz = z + Math.sin(a) * dist;
      const h = 1.8 + Math.random() * 2.2;
      const geo =
        el.id === 'NATURE'
          ? new THREE.DodecahedronGeometry(0.48, 0)
          : el.id === 'FIRE' || el.id === 'WATER'
            ? new THREE.ConeGeometry(0.55, h, 8)
            : new THREE.ConeGeometry(0.32, h, 5);
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? el.primary : el.glow,
        transparent: true,
        opacity: 0.88,
        blending: el.id === 'NATURE' ? THREE.NormalBlending : THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const floorY = bowlHeightAt(Math.min(Math.hypot(sx, sz), STADIUM_R));
      mesh.position.set(sx, floorY - 0.8, sz);
      mesh.rotation.set(
        (Math.random() - 0.5) * 0.45,
        Math.random() * Math.PI,
        (Math.random() - 0.5) * 0.45
      );
      this.scene.add(mesh);
      this.spikes.push({
        mesh,
        life: 0.65,
        maxLife: 0.65,
        targetY: Math.max(y, floorY) + h * 0.36,
        baseScale: 1,
      });
    }
  }

  private spawnBeam(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    colorHex: string,
    glowHex: string
  ) {
    _vecA.set(x1, y1, z1);
    _vecB.set(x2, y2, z2);
    const len = Math.max(2, _vecA.distanceTo(_vecB));
    const geo = new THREE.CylinderGeometry(0.28, 0.72, len, 14, 1, true);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(_vecA).lerp(_vecB, 0.5);
    mesh.lookAt(_vecB);
    this.scene.add(mesh);
    this.beams.push({mesh, life: 0.42, maxLife: 0.42});

    // Bright inner beam core
    const cGeo = new THREE.CylinderGeometry(0.12, 0.24, len, 10, 1, true);
    cGeo.rotateX(Math.PI / 2);
    const cMat = new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const cMesh = new THREE.Mesh(cGeo, cMat);
    cMesh.position.copy(mesh.position);
    cMesh.lookAt(_vecB);
    this.scene.add(cMesh);
    this.beams.push({mesh: cMesh, life: 0.34, maxLife: 0.34});
  }

  private spawnAfterimage(f: Fighter3D) {
    const geo = new THREE.RingGeometry(0.45, f.radius * 1.1, 16);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: f.element.id === 'DARK' ? '#A855F7' : f.element.secondary,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(f.x, f.y + 0.72, f.z);
    this.scene.add(mesh);
    this.afterimages.push({mesh, life: 0.32, maxLife: 0.32});
  }

  private spawnMeteor(x: number, y: number, z: number, el: ElementMeta) {
    const geo = new THREE.SphereGeometry(1.45, 16, 14);
    const mat = new THREE.MeshBasicMaterial({
      color: el.glow,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x + 3.5, y + 18, z - 2.5);
    this.scene.add(mesh);
    this.meteors.push({
      mesh,
      vx: -7.0,
      vy: -36.0,
      vz: 5.0,
      el,
      targetY: y + 0.6,
    });
  }

  private spawnSmoke(x: number, y: number, z: number) {
    const geo = new THREE.SphereGeometry(0.65 + Math.random() * 0.55, 8, 8);
    const mat = new THREE.MeshBasicMaterial({
      color: '#1E293B',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x + (Math.random() - 0.5) * 0.9, y, z + (Math.random() - 0.5) * 0.9);
    this.scene.add(mesh);
    this.smokePuffs.push({mesh, vy: 2.2 + Math.random() * 1.4, life: 1.4, maxLife: 1.4});
  }

  private updateVfx(dt: number) {
    // Falling Meteors (`운석 낙하`)
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const mt = this.meteors[i];
      mt.mesh.position.x += mt.vx * dt;
      mt.mesh.position.y += mt.vy * dt;
      mt.mesh.position.z += mt.vz * dt;
      if (mt.mesh.position.y <= mt.targetY) {
        this.spawnSparks(mt.mesh.position.x, mt.targetY + 0.5, mt.mesh.position.z, mt.el.glow, 60);
        this.spawnDome(mt.mesh.position.x, mt.targetY, mt.mesh.position.z, mt.el.primary, 9.5);
        this.spawnCrack(mt.mesh.position.x, mt.mesh.position.z, mt.el.crackColor, mt.el.glow, 7.2);
        this.spawnStarburst(mt.mesh.position.x, mt.targetY + 0.8, mt.mesh.position.z, 8.2);
        this.camShake = Math.max(this.camShake, 1.35);
        this.triggerFlash(0.75, mt.el.glow);
        this.scene.remove(mt.mesh);
        mt.mesh.geometry.dispose();
        (mt.mesh.material as THREE.Material).dispose();
        this.meteors.splice(i, 1);
      }
    }

    // Dark Smoke puffs (`검은 연기` on defeat!)
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const sm = this.smokePuffs[i];
      sm.life -= dt;
      if (sm.life <= 0) {
        this.scene.remove(sm.mesh);
        sm.mesh.geometry.dispose();
        (sm.mesh.material as THREE.Material).dispose();
        this.smokePuffs.splice(i, 1);
        continue;
      }
      sm.mesh.position.y += sm.vy * dt;
      sm.mesh.scale.addScalar(dt * 1.1);
      (sm.mesh.material as THREE.MeshBasicMaterial).opacity = (sm.life / sm.maxLife) * 0.52;
    }
    // Sparks InstancedMesh update
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        _mat4.makeTranslation(0, -50, 0);
        this.sparkInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vy -= 24 * dt;
      const floorY = bowlHeightAt(Math.min(Math.hypot(s.x, s.z), STADIUM_R));
      if (s.y < floorY + 0.1) {
        s.y = floorY + 0.1;
        s.vy *= -0.45;
      }
      const ratio = s.life / s.maxLife;
      _vecA.set(s.x, s.y, s.z);
      _vecC.set(s.vx, s.vy, s.vz);
      if (_vecC.lengthSq() > 1e-6) {
        _vecC.normalize();
      } else {
        _vecC.set(0, 0, 1);
      }
      _quat.setFromUnitVectors(_vecB.set(0, 0, 1), _vecC);
      _scale.set(ratio * s.size, ratio * s.size, Math.max(0.4, ratio * 2.2));
      _mat4.compose(_vecA, _quat, _scale);
      this.sparkInstanced.setMatrixAt(i, _mat4);
      this.sparkInstanced.setColorAt(i, s.color);
    }
    this.sparkInstanced.instanceMatrix.needsUpdate = true;
    if (this.sparkInstanced.instanceColor) {
      this.sparkInstanced.instanceColor.needsUpdate = true;
    }

    // Shockwave Rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      const sc = 0.4 + t * r.maxScale;
      r.mesh.scale.set(sc, 1, sc);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.92;
    }

    // Energy Pillars
    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const p = this.pillars[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.pillars.splice(i, 1);
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      const sc = 1 + t * 1.4;
      p.mesh.scale.set(sc, 1, sc);
      p.mesh.rotation.y += dt * 8;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.72;
    }

    // Burst Debris physics
    for (let i = this.burstPieces.length - 1; i >= 0; i--) {
      const bp = this.burstPieces[i];
      bp.life -= dt;
      if (bp.life <= 0) {
        this.scene.remove(bp.mesh);
        bp.mesh.geometry.dispose();
        (bp.mesh.material as THREE.Material).dispose();
        this.burstPieces.splice(i, 1);
        continue;
      }
      bp.mesh.position.x += bp.vx * dt;
      bp.mesh.position.y += bp.vy * dt;
      bp.mesh.position.z += bp.vz * dt;
      bp.vy -= 22 * dt;
      const fY = bowlHeightAt(
        Math.min(Math.hypot(bp.mesh.position.x, bp.mesh.position.z), STADIUM_R)
      );
      if (bp.mesh.position.y < fY + 0.18) {
        bp.mesh.position.y = fY + 0.18;
        bp.vy *= -0.4;
        bp.vx *= 0.85;
        bp.vz *= 0.85;
      }
      bp.mesh.rotation.x += bp.rx * dt;
      bp.mesh.rotation.y += bp.ry * dt;
      bp.mesh.rotation.z += bp.rz * dt;
    }

    // Starburst impact cross-flares
    for (let i = this.starbursts.length - 1; i >= 0; i--) {
      const sb = this.starbursts[i];
      sb.life -= dt;
      if (sb.life <= 0) {
        this.scene.remove(sb.sprite);
        sb.sprite.material.dispose();
        this.starbursts.splice(i, 1);
        continue;
      }
      const t = 1 - sb.life / sb.maxLife;
      const sc = sb.maxScale * (t < 0.22 ? 0.5 + t * 3.0 : Math.max(0.1, 1.16 - t));
      sb.sprite.scale.set(sc, sc, 1);
      sb.sprite.material.rotation += sb.rotSpeed * dt;
      sb.sprite.material.opacity = 1 - t * t;
    }

    // Shockwave energy domes
    for (let i = this.domes.length - 1; i >= 0; i--) {
      const d = this.domes[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        d.mesh.geometry.dispose();
        (d.mesh.material as THREE.Material).dispose();
        this.domes.splice(i, 1);
        continue;
      }
      const t = 1 - d.life / d.maxLife;
      const sc = 0.5 + t * d.maxScale;
      d.mesh.scale.set(sc, sc * 0.72, sc);
      (d.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.54;
    }

    // Jagged 3D lightning bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.line);
        b.line.geometry.dispose();
        (b.line.material as THREE.Material).dispose();
        this.bolts.splice(i, 1);
        continue;
      }
      const t = 1 - b.life / b.maxLife;
      (b.line.material as THREE.LineBasicMaterial).opacity = 1 - t;
    }

    // Glowing stadium floor crack decals
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const c = this.cracks[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        c.mesh.geometry.dispose();
        (c.mesh.material as THREE.Material).dispose();
        this.cracks.splice(i, 1);
        continue;
      }
      const ratio = c.life / c.maxLife;
      (c.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(0.92, ratio * 1.4);
    }

    // Sweeping 3D slash/claw/wind arcs
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const sl = this.slashes[i];
      sl.life -= dt;
      if (sl.life <= 0) {
        this.scene.remove(sl.mesh);
        sl.mesh.geometry.dispose();
        (sl.mesh.material as THREE.Material).dispose();
        this.slashes.splice(i, 1);
        continue;
      }
      const t = 1 - sl.life / sl.maxLife;
      const sc = sl.maxScale * (0.45 + t * 0.78);
      sl.mesh.scale.set(sc, sc, 1);
      sl.mesh.rotation.z += sl.spin * dt;
      (sl.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
    }

    // Elemental spikes / ice crystals / boulders / roots
    for (let i = this.spikes.length - 1; i >= 0; i--) {
      const sp = this.spikes[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        sp.mesh.geometry.dispose();
        (sp.mesh.material as THREE.Material).dispose();
        this.spikes.splice(i, 1);
        continue;
      }
      const t = 1 - sp.life / sp.maxLife;
      sp.mesh.position.y = THREE.MathUtils.lerp(sp.mesh.position.y, sp.targetY, Math.min(1, dt * 16));
      (sp.mesh.material as THREE.MeshBasicMaterial).opacity = t < 0.7 ? 0.9 : (1 - t) * 3.0;
    }

    // Energy beams / Dragon Breath
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const bm = this.beams[i];
      bm.life -= dt;
      if (bm.life <= 0) {
        this.scene.remove(bm.mesh);
        bm.mesh.geometry.dispose();
        (bm.mesh.material as THREE.Material).dispose();
        this.beams.splice(i, 1);
        continue;
      }
      const t = 1 - bm.life / bm.maxLife;
      const sc = 1 + t * 1.15;
      bm.mesh.scale.set(sc, sc, 1);
      (bm.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
    }

    // Ghost afterimage clones
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const ai = this.afterimages[i];
      ai.life -= dt;
      if (ai.life <= 0) {
        this.scene.remove(ai.mesh);
        ai.mesh.geometry.dispose();
        (ai.mesh.material as THREE.Material).dispose();
        this.afterimages.splice(i, 1);
        continue;
      }
      const t = 1 - ai.life / ai.maxLife;
      ai.mesh.scale.setScalar(1 + t * 0.45);
      (ai.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.5;
    }
  }

  private syncModelTransform(f: Fighter3D, dt: number) {
    const m = f.model;
    m.root.position.set(f.x, f.y + f.hopY, f.z);

    // Tilt top along bowl surface normal + low-RPM wobble!
    const dist = Math.hypot(f.x, f.z);
    const slope = f.isOut ? 0.5 : bowlSlopeAngle(dist);
    const rpmRatio = Math.max(0, Math.min(1, f.rpm / f.maxRpm));
    const wobble = f.isOut ? 0.25 : (1 - rpmRatio) * 0.34;
    if (dist > 0.05 && !f.isOut) {
      m.root.rotation.set(
        -(f.z / dist) * slope + Math.sin(f.wobblePhase) * wobble,
        0,
        (f.x / dist) * slope + Math.cos(f.wobblePhase) * wobble
      );
    } else {
      m.root.rotation.set(
        Math.sin(f.wobblePhase) * wobble,
        0,
        Math.cos(f.wobblePhase) * wobble
      );
    }

    m.spinGroup.rotation.y = f.angle;

    // Aura intensity, vortex disc, cyclone cones, helix ribbons & BIT-BEAST AVATAR!
    const auraMat = m.auraRing.material as THREE.MeshBasicMaterial;
    const vortexMat = m.vortexDisc.material as THREE.MeshBasicMaterial;
    const coneMat = m.auraCone.material as THREE.MeshBasicMaterial;
    const innerConeMat = m.auraInnerCone.material as THREE.MeshBasicMaterial;
    const avatarMat = m.avatarSprite.material as THREE.SpriteMaterial;
    const spinDir = f.activeSpin === 'LEFT' ? -1 : 1;

    const highEnergy =
      f.xDashTimer > 0
        ? 1.0
        : f.engineGearActive
          ? 0.85
          : f.avatarTimer > 0
            ? Math.min(1, 0.45 + f.avatarTimer * 0.35)
            : f.special >= 100
              ? 0.5 + Math.sin(this.totalTime * 9) * 0.12
              : f.burst >= 70
                ? 0.4 + Math.sin(this.totalTime * 16) * 0.16
                : f.awakened
                  ? 0.46 + Math.sin(this.totalTime * 12) * 0.14
                  : 0.12;
    const isSurging =
      f.xDashTimer > 0 || f.engineGearActive || f.avatarTimer > 0 || f.awakened;

    auraMat.opacity = f.isBurst ? 0 : 0.26 + highEnergy * 0.22;
    vortexMat.opacity = f.isBurst ? 0 : 0.1 + highEnergy * 0.16;
    m.vortexDisc.rotation.y += spinDir * dt * (8 + highEnergy * 18);
    m.vortexDisc.scale.setScalar(0.92 + highEnergy * 0.26);

    coneMat.opacity = f.isBurst || !isSurging ? 0 : Math.min(0.18, highEnergy * 0.18);
    if (coneMat.map) {
      coneMat.map.offset.x += spinDir * dt * (1.2 + highEnergy * 2.8);
    }
    coneMat.color.set(
      f.xDashTimer > 0
        ? '#38BDF8'
        : f.burst >= 72
          ? '#EF4444'
          : f.engineGearActive
            ? '#F59E0B'
            : f.bey.palette.accent
    );
    m.auraCone.rotation.y += spinDir * dt * (10 + highEnergy * 14);
    m.auraCone.scale.set(
      0.95 + highEnergy * 0.32,
      0.85 + highEnergy * 0.45,
      0.95 + highEnergy * 0.32
    );

    innerConeMat.opacity =
      f.isBurst || (f.xDashTimer <= 0 && f.avatarTimer <= 1.5)
        ? 0
        : Math.min(0.09, Math.max(0, (highEnergy - 0.35) * 0.14));
    m.auraInnerCone.rotation.y -= spinDir * dt * 16;

    // Orbiting helical slash rings
    m.helixGroup.rotation.y += spinDir * dt * (6 + highEnergy * 12);
    m.helixGroup.rotation.z = Math.sin(this.totalTime * 4) * 0.25;
    m.helixGroup.scale.setScalar(0.96 + highEnergy * 0.34);
    m.helixGroup.children.forEach((child, idx) => {
      const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
      mat.opacity = f.isBurst
        ? 0
        : idx === 0
          ? 0.14 + highEnergy * 0.24
          : highEnergy * 0.18;
    });

    // Giant Anime Bit-Beast Avatar projection soaring above the stadium behind the spinning top!
    const avatarAlpha = f.isBurst
      ? 0
      : f.avatarTimer > 0
        ? Math.min(0.62, f.avatarTimer * 0.52)
        : 0;
    avatarMat.opacity = avatarAlpha;
    if (avatarAlpha > 0.02) {
      const pulse = 1 + Math.sin(this.totalTime * 10) * 0.05;
      const sz = (5.8 + highEnergy * 2.4) * pulse;
      m.avatarSprite.scale.set(sz, sz, 1);
      m.avatarSprite.position.y = 5.4 + highEnergy * 1.4 + Math.sin(this.totalTime * 4) * 0.25;
    }

    // Elemental wings flaring behind surging Beyblade without washing over its body
    const wingsMat = m.wingsSprite.material as THREE.SpriteMaterial;
    wingsMat.opacity =
      f.isBurst || !isSurging ? 0 : Math.min(0.36, 0.08 + highEnergy * 0.3);
    const wingSpan = 4.6 + highEnergy * 2.0 + Math.sin(this.totalTime * 9) * 0.2;
    m.wingsSprite.scale.set(wingSpan, wingSpan * 0.5, 1);
    m.wingsSprite.position.y = 2.85 + highEnergy * 0.45;

    // Orbiting elemental energy spheres / ice crystals!
    m.orbGroup.rotation.y += spinDir * dt * (4.5 + highEnergy * 9.5);
    m.orbGroup.scale.setScalar(0.98 + highEnergy * 0.28);
    m.orbGroup.visible = !f.isBurst;

    // Hexagonal Protective Barrier / Shield Dome!
    f.shieldFlash = Math.max(0, f.shieldFlash - dt * 2.8);
    const shieldMat = m.shieldDome.material as THREE.MeshBasicMaterial;
    const baseShield =
      f.isBurst || f.shieldBroken
        ? 0
        : f.bey.type === 'DEFENSE' || f.mode === 'DEFENSE'
          ? 0.1
          : 0;
    shieldMat.opacity = Math.min(0.4, baseShield + f.shieldFlash * 0.28);
    m.shieldDome.rotation.y -= spinDir * dt * 1.8;
    m.shieldDome.scale.setScalar(1 + f.shieldFlash * 0.14);

    // Multi-afterimage ghost echo trail at high speed / X-Dash / Dark element!
    if (this.phase === 'FIGHTING' && !f.isBurst && !f.isOut) {
      const spdNow = Math.hypot(f.vx, f.vz);
      f.afterimageTimer -= dt;
      if (f.afterimageTimer <= 0 && (f.xDashTimer > 0 || f.engineGearActive || spdNow > 15.5)) {
        f.afterimageTimer = f.xDashTimer > 0 ? 0.065 : 0.12;
        this.spawnAfterimage(f);
      }
    }

    // Side dynamic light tracking fighter (gentle rim fill so metallic body stays crisp)
    const light = f.side === 0 ? this.p1Light : this.p2Light;
    light.position.set(f.x, f.y + 3.2, f.z);
    light.intensity = f.isBurst ? 0 : 0.55 + highEnergy * 0.85;
    light.color.set(
      f.xDashTimer > 0
        ? '#38BDF8'
        : f.burst >= 72
          ? '#EF4444'
          : f.side === 0
            ? '#38BDF8'
            : '#F43F5E'
    );
  }

  private updateTrail(f: Fighter3D) {
    if (f.isBurst || f.isOut) {
      f.trailMesh.visible = false;
      f.trailCoreMesh.visible = false;
      return;
    }
    f.trailMesh.visible = true;
    f.trailCoreMesh.visible = true;
    const spd = Math.hypot(f.vx, f.vz);
    f.trailPoints.unshift({x: f.x, y: f.y + 0.34, z: f.z});
    if (f.trailPoints.length > TRAIL_SEGMENTS) f.trailPoints.pop();

    const halfW = f.xDashTimer > 0 ? 0.84 : f.engineGearActive ? 0.58 : spd > 7 ? 0.44 : 0.22;
    const writeRibbon = (mesh: THREE.Mesh, widthScale: number, yOff: number) => {
      const posAttr = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      let idx = 0;
      for (let i = 0; i < TRAIL_SEGMENTS - 1; i++) {
        const p0 = f.trailPoints[Math.min(i, f.trailPoints.length - 1)];
        const p1 = f.trailPoints[Math.min(i + 1, f.trailPoints.length - 1)];
        if (!p0 || !p1) continue;
        const w0 = halfW * widthScale * (1 - i / TRAIL_SEGMENTS);
        const w1 = halfW * widthScale * (1 - (i + 1) / TRAIL_SEGMENTS);
        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        const l = Math.hypot(dx, dz) || 1;
        const px = -dz / l;
        const pz = dx / l;

        arr[idx++] = p0.x + px * w0; arr[idx++] = p0.y + yOff; arr[idx++] = p0.z + pz * w0;
        arr[idx++] = p0.x - px * w0; arr[idx++] = p0.y + yOff; arr[idx++] = p0.z - pz * w0;
        arr[idx++] = p1.x + px * w1; arr[idx++] = p1.y + yOff; arr[idx++] = p1.z + pz * w1;

        arr[idx++] = p0.x - px * w0; arr[idx++] = p0.y + yOff; arr[idx++] = p0.z - pz * w0;
        arr[idx++] = p1.x - px * w1; arr[idx++] = p1.y + yOff; arr[idx++] = p1.z - pz * w1;
        arr[idx++] = p1.x + px * w1; arr[idx++] = p1.y + yOff; arr[idx++] = p1.z + pz * w1;
      }
      posAttr.needsUpdate = true;
    };

    writeRibbon(f.trailMesh, 1.0, 0);
    writeRibbon(f.trailCoreMesh, 0.3, 0.03);

    const tMat = f.trailMesh.material as THREE.MeshBasicMaterial;
    tMat.color.set(f.xDashTimer > 0 ? '#38BDF8' : f.engineGearActive ? '#F59E0B' : f.bey.palette.accent);
    tMat.opacity = f.xDashTimer > 0 ? 0.48 : spd > 6 ? 0.32 : 0.14;

    const cMat = f.trailCoreMesh.material as THREE.MeshBasicMaterial;
    cMat.opacity = f.xDashTimer > 0 ? 0.28 : spd > 7 ? 0.12 : 0.03;
  }

  private updateCamera(dt: number) {
    // Midpoint & separation between both tops
    const midX = (this.p1.x + this.p2.x) * 0.5;
    const midZ = (this.p1.z + this.p2.z) * 0.5;
    const midY = (this.p1.y + this.p2.y) * 0.5 + 0.65;
    const sep = Math.hypot(this.p1.x - this.p2.x, this.p1.z - this.p2.z);

    this.camZoomKick = Math.max(0, this.camZoomKick - dt * 1.9);
    this.camShake = Math.max(0, this.camShake - dt * 2.4);

    if (this.cameraMode === 'FREE') {
      this.camDesiredTarget.set(0, 0.9, 0);
      this.camDesiredPos.set(
        Math.sin(this.freeYaw) * Math.cos(this.freePitch) * this.freeDist,
        Math.sin(this.freePitch) * this.freeDist,
        Math.cos(this.freeYaw) * Math.cos(this.freePitch) * this.freeDist
      );
      this.camFovTarget = 46;
    } else if (this.cameraMode === 'TOPDOWN') {
      this.camDesiredTarget.set(0, 0.5, 0);
      this.camDesiredPos.set(0, 27.5, 7.5);
      this.camFovTarget = 45;
    } else if (this.cameraMode === 'ACTION') {
      this.camOrbitAngle += dt * 0.24;
      const dist = 14.5 - this.camZoomKick * 2.8;
      this.camDesiredTarget.set(midX * 0.55, midY, midZ * 0.55);
      this.camDesiredPos.set(
        midX * 0.4 + Math.sin(this.camOrbitAngle) * dist,
        5.8 - this.camZoomKick * 1.2,
        midZ * 0.4 + Math.cos(this.camOrbitAngle) * dist
      );
      this.camFovTarget = 52 + this.camZoomKick * 8;
    } else {
      // DYNAMIC AUTO CHOREOGRAPHY!
      if (this.phase === 'SETUP') {
        this.camOrbitAngle += dt * 0.2;
        this.camDesiredTarget.set(0, 0.9, 0);
        this.camDesiredPos.set(
          Math.sin(this.camOrbitAngle) * 18.5,
          12.8,
          Math.cos(this.camOrbitAngle) * 18.5
        );
        this.camFovTarget = 46;
      } else if (this.phase === 'COUNTDOWN') {
        // Dramatic launch dive-in sweep!
        this.camOrbitAngle += dt * 0.65;
        this.camDesiredTarget.set(0, 1.0, 0);
        this.camDesiredPos.set(
          Math.sin(this.camOrbitAngle) * 15.2,
          9.4,
          Math.cos(this.camOrbitAngle) * 15.2
        );
        this.camFovTarget = 50;
      } else if (this.phase === 'FIGHTING') {
        // Real Beyblade anime cinematography: sweeping low-angle orbit, diving closer during clashes & specials!
        const dramaBoost =
          this.cutInTimer > 0 || this.p1.xDashTimer > 0 || this.p2.xDashTimer > 0 ? 1 : 0;
        this.camOrbitAngle += dt * (dramaBoost ? 0.36 : 0.19);
        const zoomFactor = THREE.MathUtils.clamp((sep - 2.5) / 14, 0, 1);
        const dist = 12.6 + zoomFactor * 6.0 - this.camZoomKick * 4.2 - dramaBoost * 1.8;
        const height = 7.4 + zoomFactor * 3.8 - this.camZoomKick * 2.6 - dramaBoost * 1.9;
        // Look slightly above the bowl plane when avatars soar so spirits frame cleanly in view
        const avatarBoost =
          Math.max(this.p1.avatarTimer, this.p2.avatarTimer) > 0.2 ? 0.9 : 0;
        this.camDesiredTarget.set(midX * 0.58, midY + avatarBoost, midZ * 0.58);
        this.camDesiredPos.set(
          midX * 0.38 + Math.sin(this.camOrbitAngle) * dist,
          Math.max(4.4, height),
          midZ * 0.38 + Math.cos(this.camOrbitAngle) * dist
        );
        this.camFovTarget = 46 + this.camZoomKick * 12 + dramaBoost * 4;
      } else {
        // ROUND_END / MATCH_END cinematic victory orbit
        this.camOrbitAngle += dt * 0.38;
        this.camDesiredTarget.set(0, 1.1, 0);
        this.camDesiredPos.set(
          Math.sin(this.camOrbitAngle) * 14.8,
          8.6,
          Math.cos(this.camOrbitAngle) * 14.8
        );
        this.camFovTarget = 44;
      }
    }

    // Silky exponential damping
    const lambda = this.isSoftwareGl ? 18 : 4.8;
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, this.camDesiredPos.x, lambda, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, this.camDesiredPos.y, lambda, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, this.camDesiredPos.z, lambda, dt);

    this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, this.camDesiredTarget.x, lambda, dt);
    this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, this.camDesiredTarget.y, lambda, dt);
    this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, this.camDesiredTarget.z, lambda, dt);

    // Camera impact shake + dynamic anime Dutch-angle Z roll!
    this.camRollTarget = THREE.MathUtils.damp(this.camRollTarget, 0, 5.2, dt);
    this.camRoll = THREE.MathUtils.damp(this.camRoll, this.camRollTarget, 10, dt);
    const sx = (Math.random() - 0.5) * this.camShake * 1.15;
    const sy = (Math.random() - 0.5) * this.camShake * 1.15;
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camTarget);
    if (Math.abs(this.camRoll) > 0.001) {
      this.camera.rotation.z += this.camRoll;
    }

    // FOV speed kick
    const nextFov = THREE.MathUtils.damp(this.camera.fov, this.camFovTarget, 6.5, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.05) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private renderFrame() {
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private emitHud() {
    this.callbacks.onHudUpdate({
      phase: this.phase,
      round: this.round,
      p1Score: this.p1Score,
      p2Score: this.p2Score,
      targetScore: this.targetScore,
      elapsedSec: this.elapsedSec,
      countdownLabel: this.countdownLabel,
      arenaTheme: this.arenaTheme,
      p1: {
        rpm: Math.round(this.p1.rpm),
        maxRpm: this.p1.maxRpm,
        burst: Math.round(this.p1.burst),
        special: Math.round(this.p1.special),
        awakening: Math.round(this.p1.awakening),
        isAwakened: this.p1.isAwakened,
        avatarActive: this.p1.avatarTimer > 0,
        autoGuardActive: this.p1.autoGuardActive,
        activeSpin: this.p1.activeSpin,
        mode: this.p1.mode,
        engineGearReady: this.p1.engineGearReady,
        engineGearActive: this.p1.engineGearActive,
        xDashActive: this.p1.xDashTimer > 0,
        isBurst: this.p1.isBurst,
        isOut: this.p1.isOut,
      },
      p2: {
        rpm: Math.round(this.p2.rpm),
        maxRpm: this.p2.maxRpm,
        burst: Math.round(this.p2.burst),
        special: Math.round(this.p2.special),
        awakening: Math.round(this.p2.awakening),
        isAwakened: this.p2.isAwakened,
        avatarActive: this.p2.avatarTimer > 0,
        autoGuardActive: this.p2.autoGuardActive,
        activeSpin: this.p2.activeSpin,
        mode: this.p2.mode,
        engineGearReady: this.p2.engineGearReady,
        engineGearActive: this.p2.engineGearActive,
        xDashActive: this.p2.xDashTimer > 0,
        isBurst: this.p2.isBurst,
        isOut: this.p2.isOut,
      },
      lastResult: this.lastResult,
      cutIn: this.cutIn,
      matchWinner: this.matchWinner,
    });
  }
}
