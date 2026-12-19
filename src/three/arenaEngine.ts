import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import {
  BOMB_THEMES,
  FEMALE_BOT_NAMES,
  MALE_BOT_NAMES,
  MONSTER_SPECIES,
} from '../data/botsAndMaps';
import { ALL_SKINS, getTitleById } from '../data/skins';
import {
  BombThemeId,
  CombatantHudState,
  EquippedSkins,
  Gender,
  MapConfig,
  MatchSummary,
  MonsterSpeciesId,
  PlayerProfile,
  PowerUpType,
} from '../types/game';
import { animateCharacterLimbs, buildCharacterRig, CharacterRig } from './characterBuilder';
import {
  ANIMAL_NEON_COLORS,
  animateMonsterRig,
  attachAnimalNeonAura,
  buildBombMesh,
  buildEggMesh,
  buildHelicopterMesh,
  buildMonsterMesh,
  buildPowerUpMesh,
  MonsterMeshRig,
} from './monsterBuilder';
import {
  createBorderCurbTexture,
  createContactShadowTexture,
  createCrateTexture,
  createFlameStreamTexture,
  createSkyGradientTexture,
  createTileTexture,
  createWallCapTexture,
  createWallTexture,
} from './textures';

export const GRID_COLS = 15;
export const GRID_ROWS = 13;
const HALF_COL = (GRID_COLS - 1) / 2; // 7
const HALF_ROW = (GRID_ROWS - 1) / 2; // 6
const MATCH_DURATION_SEC = 5 * 60; // 5 minutes
const HELI_TIMES = [1 * 60, 3 * 60, 5 * 60]; // Minute 1, 3, 5
const STANDARD_BOMB_FUSE_SEC = 2.0;
const BOMB_RAIN_INTERVAL_SEC = 5.0;
const FLAME_DURATION_SEC = 0.3;

type CellType = 'empty' | 'wall' | 'crate';

interface Combatant {
  id: string;
  name: string;
  gender: Gender;
  isPlayer: boolean;
  alive: boolean;
  x: number; // grid float col (0..14)
  z: number; // grid float row (0..12)
  dirX: number;
  dirZ: number;
  facingAngle: number;
  walkPhase: number;
  hp: number; // 2 = full, 1 = half, 0 = dead
  invulnTimer: number;
  monsterTouchInvulnTimer: number;
  stunTimer: number;
  hasArmor: boolean;
  hasGlove: boolean;
  throwCooldown: number;
  bombMax: number;
  activeBombs: number;
  bombRange: number;
  speedTier: number; // 0..2
  kills: number;
  eliminatedOrder: number;
  eliminatedAtSec: number;
  mountId: MonsterSpeciesId | null;
  mountMesh: MonsterMeshRig | null;
  mountSkillCooldown: number;
  mountSkillActiveTime: number;
  hasTitle: boolean;
  rig: CharacterRig;
  shadow: THREE.Mesh;
  ignoreBombKeys: Set<string>;
  // Bot AI fields
  aiTargetX: number;
  aiTargetZ: number;
  aiThinkTimer: number;
}

interface BombEntity {
  id: number;
  col: number;
  row: number;
  ownerId: string | null; // null = monster or bomb rain
  range: number;
  fuse: number;
  isRain: boolean;
  startY: number;
  mesh: THREE.Group;
  shadow: THREE.Mesh;
}

interface FlameEntity {
  cells: Array<[number, number]>;
  ownerId: string | null;
  timer: number;
  group: THREE.Group;
  edgeMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  glowMat: THREE.MeshBasicMaterial;
  sparks: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; offset: number }>;
  seed: number;
}

interface MonsterEntity {
  id: number;
  speciesId: MonsterSpeciesId;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  walkPhase: number;
  neonColor: string;
  bombTeleportCooldown: number;
  rig: MonsterMeshRig;
  shadow: THREE.Mesh;
}

interface EggEntity {
  id: number;
  speciesId: MonsterSpeciesId;
  col: number;
  row: number;
  age: number;
  mesh: THREE.Group;
}

interface PowerUpEntity {
  id: number;
  type: PowerUpType;
  col: number;
  row: number;
  age: number;
  dropHeight: number;
  mesh: THREE.Group;
}

interface ProjectileEntity {
  x: number;
  z: number;
  vx: number;
  vz: number;
  kind: 'boulder' | 'thrown_bomb';
  ownerId: string | null;
  range: number;
  life: number;
  mesh: THREE.Mesh;
}

export interface ScreenOverlayTag {
  id: string;
  name: string;
  isPlayer: boolean;
  hp: number;
  hasArmor: boolean;
  mountName: string | null;
  invisible: boolean;
  screenX: number;
  screenY: number;
  visible: boolean;
}

export interface ArenaCallbacks {
  onHudUpdate: (data: {
    elapsedSec: number;
    timeRemainingSec: number;
    bombRainActive: boolean;
    announcement: string | null;
    combatants: CombatantHudState[];
    tags: ScreenOverlayTag[];
  }) => void;
  onMatchEnd: (summary: MatchSummary) => void;
}

function tileToWorldX(col: number): number {
  return col - HALF_COL;
}

function tileToWorldZ(row: number): number {
  return row - HALF_ROW;
}

function isSoftwareWebGL(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function pickBotAccessories(
  gender: Gender,
  playerWealthScore: number
): EquippedSkins {
  // Pick stylish outfits scaled slightly higher than player's current wealth
  const targetTier = Math.min(199, Math.max(12, Math.floor(playerWealthScore / 200) + 18));
  const pick = (cat: keyof EquippedSkins): string => {
    const pool = ALL_SKINS.filter(
      (s) => s.gender === gender && s.category === cat
    );
    const maxIdx = Math.min(pool.length - 1, targetTier + 40);
    const minIdx = Math.max(0, Math.min(maxIdx - 5, Math.floor(targetTier * 0.4)));
    const idx = minIdx + Math.floor(Math.random() * (maxIdx - minIdx + 1));
    return pool[idx].id;
  };
  return {
    hat: Math.random() < 0.85 ? pick('hat') : null,
    glasses: Math.random() < 0.7 ? pick('glasses') : null,
    hair: pick('hair'),
    top: pick('top'),
    pants: pick('pants'),
    shoes: pick('shoes'),
  };
}

const _projVec = new THREE.Vector3();

export class ArenaEngine {
  private container: HTMLElement;
  private map: MapConfig;
  private profile: PlayerProfile;
  private bombTheme: BombThemeId;
  private callbacks: ArenaCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.OrthographicCamera;
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private paused = false;

  private clock = new THREE.Clock();
  private elapsedSec = 0;
  private nextEntityId = 1;
  private matchEnded = false;
  private eliminationCounter = 0;

  private grid: CellType[][] = [];
  private crateMeshes: Map<string, THREE.Mesh> = new Map();
  private hiddenPowerUps: Map<string, PowerUpType> = new Map();

  private combatants: Combatant[] = [];
  private bombs: BombEntity[] = [];
  private flames: FlameEntity[] = [];
  private monsters: MonsterEntity[] = [];
  private eggs: EggEntity[] = [];
  private powerUps: PowerUpEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private rainWarnings: Array<{ col: number; row: number; timer: number; mesh: THREE.Mesh }> = [];

  private animalDeck: MonsterSpeciesId[] = [];
  private lastSpawnedAnimal: MonsterSpeciesId | null = null;
  private triggeredHeliIndices = new Set<number>();
  private helicopter: {
    mesh: THREE.Group;
    active: boolean;
    progress: number;
    startX: number;
    startZ: number;
    endX: number;
    endZ: number;
    droppedCount: number;
  } | null = null;

  private bombRainTimer = 0;
  private bombRainActive = false;
  private monsterRespawnTimer = 0;
  private announcement: string | null = null;
  private announcementTimer = 0;
  private hudSyncAccum = 0;

  // Input state (PC + Mobile)
  private keys = new Set<string>();
  private joyX = 0;
  private joyZ = 0;

  // Shared resources for fast instantiation & clean disposal
  private shadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
  private shadowMat!: THREE.MeshBasicMaterial;
  private unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  private unitCylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
  private flamePlaneGeo = new THREE.PlaneGeometry(1, 1);
  private flameTex!: THREE.CanvasTexture;
  private sparkGeo = new THREE.OctahedronGeometry(0.08, 0);
  private crateGeo = new THREE.BoxGeometry(0.9, 0.84, 0.9);
  private crateMat!: THREE.MeshStandardMaterial;
  private disposableTextures: THREE.Texture[] = [];
  private dangerGrid: number[][] = [];
  private dangerFuseGrid: number[][] = [];

  constructor(
    container: HTMLElement,
    map: MapConfig,
    profile: PlayerProfile,
    callbacks: ArenaCallbacks
  ) {
    this.container = container;
    this.map = map;
    this.profile = profile;
    this.callbacks = callbacks;
    this.bombTheme =
      BOMB_THEMES[Math.floor(Math.random() * BOMB_THEMES.length)];

    this.initScene();
    this.buildArenaEnvironment();
    this.buildGridAndObstacles();
    this.spawnCombatants();
    this.spawnInitialMonsters();
    this.bindInputs();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    soundEngine.startMapMusic(this.map.bgmIndex);
    this.showAnnouncement(
      `Bản đồ: ${this.map.name} · Đấu Boom Vui Vẻ 3D bắt đầu!`,
      3.5
    );
    this.clock.start();
    this.tick();
  }

  private initScene(): void {
    this.isSoftwareGl = isSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyTex = createSkyGradientTexture(
      this.map.skyTop,
      this.map.skyBottom
    );
    this.disposableTextures.push(skyTex);
    this.scene.background = skyTex;
    this.scene.fog = new THREE.FogExp2(this.map.fogColor, 0.012);

    // Calm Studio Environment Reflection Map (low intensity so blocks & tiles never glare)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.24;
    pmrem.dispose();

    // Boom Online 2.5D Overhead Pop-Out Orthographic Camera (zero shake, edge-to-edge full screen)
    this.camera = new THREE.OrthographicCamera(-7.92, 7.92, 6.32, -6.32, 0.5, 160);
    this.applyFullLandscapeCameraFraming(w, h);

    // Balanced, glare-free 3-Point Warm/Cool Lighting
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.62);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.05);
    keyLight.position.set(8, 22, 9);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.34);
    rimLight.position.set(-10, 12, -10);
    this.scene.add(rimLight);

    const shadowTex = createContactShadowTexture();
    this.flameTex = createFlameStreamTexture(this.renderer.capabilities.getMaxAnisotropy());
    this.flameTex.repeat.set(2.2, 1);
    this.disposableTextures.push(shadowTex, this.flameTex);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    });
  }

  private buildArenaEnvironment(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Expansive outer terrain (so arena sits naturally in a rich world)
    const outerColor =
      this.map.perimeterTheme === 'ocean'
        ? '#0284c7'
        : this.map.perimeterTheme === 'snow'
          ? '#e0f2fe'
          : this.map.perimeterTheme === 'lava'
            ? '#7c2d12'
            : '#4ade80';
    const outerTerrain = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(outerColor),
        roughness: this.map.perimeterTheme === 'ocean' ? 0.2 : 0.85,
        metalness: this.map.perimeterTheme === 'ocean' ? 0.25 : 0.02,
      })
    );
    outerTerrain.rotation.x = -Math.PI / 2;
    outerTerrain.position.y = -0.25;
    outerTerrain.receiveShadow = true;
    this.scene.add(outerTerrain);

    // Arena Base Platform
    const basePlat = new THREE.Mesh(
      new THREE.BoxGeometry(GRID_COLS + 1.2, 0.4, GRID_ROWS + 1.2),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(this.map.wallColor),
        roughness: 0.7,
      })
    );
    basePlat.position.y = -0.22;
    basePlat.receiveShadow = true;
    this.scene.add(basePlat);

    // Checkerboard Arena Floor Tiles (offset slightly above base to prevent z-fighting)
    const texLight = createTileTexture(
      this.map.floorLight,
      this.map.crateAccent,
      maxAniso
    );
    const texDark = createTileTexture(
      this.map.floorDark,
      this.map.wallColor,
      maxAniso
    );
    this.disposableTextures.push(texLight, texDark);

    const tileGeo = new THREE.PlaneGeometry(0.98, 0.98);
    const matLight = new THREE.MeshStandardMaterial({
      map: texLight,
      roughness: 0.92,
      metalness: 0,
    });
    const matDark = new THREE.MeshStandardMaterial({
      map: texDark,
      roughness: 0.92,
      metalness: 0,
    });

    const lightCount = Math.ceil((GRID_COLS * GRID_ROWS) / 2);
    const darkCount = Math.floor((GRID_COLS * GRID_ROWS) / 2);
    const instLight = new THREE.InstancedMesh(tileGeo, matLight, lightCount);
    const instDark = new THREE.InstancedMesh(tileGeo, matDark, darkCount);
    instLight.receiveShadow = true;
    instDark.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let li = 0;
    let di = 0;
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        dummy.position.set(tileToWorldX(c), 0.005, tileToWorldZ(r));
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        if ((r + c) % 2 === 0) {
          instLight.setMatrixAt(li++, dummy.matrix);
        } else {
          instDark.setMatrixAt(di++, dummy.matrix);
        }
      }
    }
    instLight.computeBoundingSphere();
    instDark.computeBoundingSphere();
    this.scene.add(instLight, instDark);

    // Riveted Steel Perimeter Border Curb (clean Classic Boom Arena Frame)
    const curbTexH = createBorderCurbTexture('#64748b', maxAniso);
    curbTexH.repeat.set(GRID_COLS + 1, 1);
    const curbTexV = createBorderCurbTexture('#64748b', maxAniso);
    curbTexV.repeat.set(1, GRID_ROWS + 1);
    this.disposableTextures.push(curbTexH, curbTexV);

    const curbMatH = new THREE.MeshStandardMaterial({
      map: curbTexH,
      roughness: 0.45,
      metalness: 0.35,
    });
    const curbMatV = new THREE.MeshStandardMaterial({
      map: curbTexV,
      roughness: 0.45,
      metalness: 0.35,
    });
    const topBar = new THREE.Mesh(
      new THREE.BoxGeometry(GRID_COLS + 1.2, 0.65, 0.6),
      curbMatH
    );
    topBar.position.set(0, 0.25, -HALF_ROW - 0.8);
    topBar.castShadow = true;
    const botBar = topBar.clone();
    botBar.position.z = HALF_ROW + 0.8;
    const leftBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.65, GRID_ROWS + 1.2),
      curbMatV
    );
    leftBar.position.set(-HALF_COL - 0.8, 0.25, 0);
    leftBar.castShadow = true;
    const rightBar = leftBar.clone();
    rightBar.position.x = HALF_COL + 0.8;
    this.scene.add(topBar, botBar, leftBar, rightBar);

    // Decorative natural trees / rocks / crystal pillars outside the arena
    const propColor =
      this.map.perimeterTheme === 'snow'
        ? 0xbae6fd
        : this.map.perimeterTheme === 'lava'
          ? 0x57534e
          : 0x16a34a;
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: propColor, roughness: 0.6 });

    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const dist = 11.5 + (i % 3) * 2.5;
      const px = Math.cos(angle) * dist * 1.15;
      const pz = Math.sin(angle) * dist * 0.95;
      if (Math.abs(px) < HALF_COL + 1.8 && Math.abs(pz) < HALF_ROW + 1.8) continue;

      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.3, 1.2, 7),
        trunkMat
      );
      trunk.position.y = 0.4;
      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(0.95 + (i % 2) * 0.3, 2.2, 7),
        foliageMat
      );
      crown.position.y = 1.9;
      crown.castShadow = true;
      tree.add(trunk, crown);
      tree.position.set(px, -0.1, pz);
      this.scene.add(tree);
    }
  }

  private buildGridAndObstacles(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const wallTex = createWallTexture(this.map.wallColor, maxAniso);
    const wallCapTex = createWallCapTexture(this.map.wallColor, maxAniso);
    const crateTex = createCrateTexture(
      this.map.crateColor,
      this.map.crateAccent,
      maxAniso
    );
    this.disposableTextures.push(wallTex, wallCapTex, crateTex);

    // Indestructible Fixed Pillars: taller stone base + heavy overhanging steel cap plate
    const wallBaseGeo = new THREE.BoxGeometry(0.94, 0.92, 0.94);
    const wallCapGeo = new THREE.BoxGeometry(1.0, 0.18, 1.0);
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.86,
      metalness: 0.08,
    });
    const wallCapMat = new THREE.MeshStandardMaterial({
      map: wallCapTex,
      roughness: 0.78,
      metalness: 0.12,
    });
    this.crateMat = new THREE.MeshStandardMaterial({
      map: crateTex,
      roughness: 0.78,
      metalness: 0.04,
    });

    const spawnSafe = new Set<string>([
      '0,0', '1,0', '0,1',
      '14,0', '13,0', '14,1',
      '0,12', '1,12', '0,11',
      '14,12', '13,12', '14,11',
      // Center monster pocket
      '7,6', '6,6', '8,6', '7,5', '7,7',
    ]);

    this.grid = Array.from({ length: GRID_ROWS }, () =>
      Array.from({ length: GRID_COLS }, () => 'empty' as CellType)
    );
    this.dangerGrid = Array.from({ length: GRID_ROWS }, () =>
      Array.from({ length: GRID_COLS }, () => 0)
    );
    this.dangerFuseGrid = Array.from({ length: GRID_ROWS }, () =>
      Array.from({ length: GRID_COLS }, () => Number.POSITIVE_INFINITY)
    );

    const wallPositions: Array<[number, number]> = [];

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        // Classic Boom pillar pattern: odd cols & odd rows
        if (c % 2 === 1 && r % 2 === 1) {
          this.grid[r][c] = 'wall';
          wallPositions.push([c, r]);
        } else if (!spawnSafe.has(`${c},${r}`) && Math.random() < 0.58) {
          this.grid[r][c] = 'crate';
          const crateMesh = new THREE.Mesh(this.crateGeo, this.crateMat);
          crateMesh.position.set(tileToWorldX(c), 0.41, tileToWorldZ(r));
          crateMesh.castShadow = true;
          crateMesh.receiveShadow = true;
          this.scene.add(crateMesh);
          this.crateMeshes.set(`${c},${r}`, crateMesh);

          // Pre-assign hidden power-ups inside destructible bricks (~44% drop chance, armor rare)
          const roll = Math.random();
          if (roll < 0.44) {
            const pRoll = Math.random();
            let pType: PowerUpType = 'extra_bomb';
            if (pRoll < 0.27) pType = 'extra_bomb';
            else if (pRoll < 0.54) pType = 'flame_up';
            else if (pRoll < 0.72) pType = 'speed_shoe';
            else if (pRoll < 0.84) pType = 'throw_glove';
            else if (pRoll < 0.92) pType = 'medkit';
            else pType = 'armor_shield'; // Rare armor!
            this.hiddenPowerUps.set(`${c},${r}`, pType);
          }
        }
      }
    }

    const wallInst = new THREE.InstancedMesh(
      wallBaseGeo,
      wallMat,
      wallPositions.length
    );
    const wallCapInst = new THREE.InstancedMesh(
      wallCapGeo,
      wallCapMat,
      wallPositions.length
    );
    wallInst.castShadow = true;
    wallInst.receiveShadow = true;
    wallCapInst.castShadow = true;
    wallCapInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    wallPositions.forEach(([c, r], idx) => {
      dummy.position.set(tileToWorldX(c), 0.46, tileToWorldZ(r));
      dummy.updateMatrix();
      wallInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tileToWorldX(c), 0.99, tileToWorldZ(r));
      dummy.updateMatrix();
      wallCapInst.setMatrixAt(idx, dummy.matrix);
    });
    wallInst.computeBoundingSphere();
    wallCapInst.computeBoundingSphere();
    this.scene.add(wallInst, wallCapInst);
  }

  private createShadow(): THREE.Mesh {
    const m = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.015;
    this.scene.add(m);
    return m;
  }

  private spawnCombatants(): void {
    const wealthScore =
      this.profile.gold + this.profile.ownedSkinIds.length * 450;

    // Pick 3 unique random bots from 100 Male + 100 Female pool
    const usedNames = new Set<string>([this.profile.name]);
    const botSpecs: Array<{ name: string; gender: Gender }> = [];
    for (let i = 0; i < 3; i++) {
      const gender: Gender = Math.random() < 0.5 ? 'male' : 'female';
      const pool = gender === 'male' ? MALE_BOT_NAMES : FEMALE_BOT_NAMES;
      let name = pool[Math.floor(Math.random() * pool.length)];
      while (usedNames.has(name)) {
        name = pool[Math.floor(Math.random() * pool.length)];
      }
      usedNames.add(name);
      botSpecs.push({ name, gender });
    }

    const spawns: Array<{ col: number; row: number }> = [
      { col: 0, row: 0 },
      { col: 14, row: 0 },
      { col: 0, row: 12 },
      { col: 14, row: 12 },
    ];

    const entries = [
      {
        id: 'player',
        name: this.profile.name || 'Chiến Binh',
        gender: this.profile.gender,
        isPlayer: true,
        equipped: this.profile.equipped,
      },
      ...botSpecs.map((b, idx) => ({
        id: `bot_${idx + 1}`,
        name: b.name,
        gender: b.gender,
        isPlayer: false,
        equipped: pickBotAccessories(b.gender, wealthScore),
      })),
    ];

    entries.forEach((entry, idx) => {
      const sp = spawns[idx];
      const titleItem = entry.isPlayer
        ? getTitleById(this.profile.equippedTitleId)
        : null;
      const titleVisual = titleItem
        ? {
            label: titleItem.label,
            color: this.profile.titleColor || titleItem.defaultColor,
          }
        : null;
      const rig = buildCharacterRig(
        entry.gender,
        entry.equipped,
        entry.isPlayer ? this.profile.customColors : undefined,
        titleVisual
      );
      rig.root.scale.setScalar(1.18);
      rig.root.position.set(tileToWorldX(sp.col), 0, tileToWorldZ(sp.row));
      this.scene.add(rig.root);

      const shadow = this.createShadow();
      shadow.scale.setScalar(1.18);
      shadow.position.set(tileToWorldX(sp.col), 0.015, tileToWorldZ(sp.row));

      this.combatants.push({
        id: entry.id,
        name: entry.name,
        gender: entry.gender,
        isPlayer: entry.isPlayer,
        alive: true,
        x: sp.col,
        z: sp.row,
        dirX: 0,
        dirZ: 0,
        facingAngle: 0,
        walkPhase: 0,
        hp: 2,
        invulnTimer: 0,
        monsterTouchInvulnTimer: 0,
        stunTimer: 0,
        hasArmor: false,
        hasGlove: false,
        throwCooldown: 0,
        bombMax: 1,
        activeBombs: 0,
        bombRange: 1,
        speedTier: 0,
        kills: 0,
        eliminatedOrder: 0,
        eliminatedAtSec: 0,
        mountId: null,
        mountMesh: null,
        mountSkillCooldown: 0,
        mountSkillActiveTime: 0,
        hasTitle: titleVisual !== null,
        rig,
        shadow,
        ignoreBombKeys: new Set<string>(),
        aiTargetX: sp.col,
        aiTargetZ: sp.row,
        aiThinkTimer: 0.1 * idx,
      });
    });
  }

  private spawnInitialMonsters(): void {
    // Prepare shuffled deck of all 5 distinct animal species; 1st animal spawns at 1 minute (60s)
    const allSpecies = Object.keys(MONSTER_SPECIES) as MonsterSpeciesId[];
    this.animalDeck = [...allSpecies].sort(() => Math.random() - 0.5);
    this.lastSpawnedAnimal = null;
    this.monsterRespawnTimer = 0;
  }

  private pickNextDistinctAnimal(): MonsterSpeciesId | null {
    const allSpecies = Object.keys(MONSTER_SPECIES) as MonsterSpeciesId[];
    const activeSet = new Set(this.monsters.map((m) => m.speciesId));
    // Strict rule: never allow duplicate living species on the same map!
    const available = allSpecies.filter((sp) => !activeSet.has(sp));
    if (available.length === 0) return null;

    if (this.animalDeck.length === 0) {
      this.animalDeck = [...allSpecies].sort(() => Math.random() - 0.5);
    }

    let idx = this.animalDeck.findIndex(
      (sp) => !activeSet.has(sp) && sp !== this.lastSpawnedAnimal
    );
    if (idx === -1) {
      idx = this.animalDeck.findIndex((sp) => !activeSet.has(sp));
    }

    let picked: MonsterSpeciesId;
    if (idx !== -1) {
      [picked] = this.animalDeck.splice(idx, 1);
    } else {
      const alt = available.filter((sp) => sp !== this.lastSpawnedAnimal);
      const pool = alt.length > 0 ? alt : available;
      picked = pool[Math.floor(Math.random() * pool.length)];
    }

    this.lastSpawnedAnimal = picked;
    return picked;
  }

  private spawnMonster(speciesId: MonsterSpeciesId, col: number, row: number): void {
    const rig = buildMonsterMesh(speciesId);
    const neonColor =
      ANIMAL_NEON_COLORS[Math.floor(Math.random() * ANIMAL_NEON_COLORS.length)];
    attachAnimalNeonAura(rig, neonColor);
    rig.root.position.set(tileToWorldX(col), 0, tileToWorldZ(row));
    this.scene.add(rig.root);

    const shadow = this.createShadow();
    shadow.position.set(tileToWorldX(col), 0.015, tileToWorldZ(row));

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const [dx, dz] = dirs[Math.floor(Math.random() * dirs.length)];

    this.monsters.push({
      id: this.nextEntityId++,
      speciesId,
      x: col,
      z: row,
      dirX: dx,
      dirZ: dz,
      walkPhase: 0,
      neonColor,
      bombTeleportCooldown: 0,
      rig,
      shadow,
    });
  }

  private tryAnimalTeleportBomb(m: MonsterEntity): boolean {
    if (m.bombTeleportCooldown > 0) return false;

    const mc = Math.round(m.x);
    const mr = Math.round(m.z);
    const touchedBomb = this.bombs.find(
      (b) =>
        Math.hypot(b.col - m.x, b.row - m.z) < 0.96 ||
        (Math.abs(b.col - (mc + m.dirX)) === 0 &&
          Math.abs(b.row - (mr + m.dirZ)) === 0 &&
          Math.hypot(b.col - m.x, b.row - m.z) < 1.15)
    );
    if (!touchedBomb) return false;

    // Pick a random direction (up, down, left, right) and random distance (1..8 tiles)
    const baseDirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const dirs = baseDirs.sort(() => Math.random() - 0.5);
    const distances = [1, 2, 3, 4, 5, 6, 7, 8].sort(() => Math.random() - 0.5);

    let targetCol = -1;
    let targetRow = -1;

    for (const [dx, dz] of dirs) {
      for (const dist of distances) {
        const tc = touchedBomb.col + dx * dist;
        const tr = touchedBomb.row + dz * dist;
        if (tc < 0 || tc >= GRID_COLS || tr < 0 || tr >= GRID_ROWS) continue;
        if (this.grid[tr][tc] !== 'empty') continue;
        if (this.bombs.some((other) => other.col === tc && other.row === tr)) continue;
        if (this.rainWarnings.some((w) => w.col === tc && w.row === tr)) continue;
        targetCol = tc;
        targetRow = tr;
        break;
      }
      if (targetCol !== -1) break;
    }

    if (targetCol === -1) return false;

    touchedBomb.col = targetCol;
    touchedBomb.row = targetRow;
    touchedBomb.mesh.position.set(
      tileToWorldX(targetCol),
      0.75,
      tileToWorldZ(targetRow)
    );
    touchedBomb.shadow.position.set(
      tileToWorldX(targetCol),
      0.015,
      tileToWorldZ(targetRow)
    );

    m.bombTeleportCooldown = 15.0;
    soundEngine.playSkill(m.speciesId);
    this.showAnnouncement(
      `${MONSTER_SPECIES[m.speciesId].name} chạm bom! Bom đã dịch chuyển ngẫu nhiên (hồi chiêu 15s)!`,
      2.4
    );
    return true;
  }

  private bindInputs(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    this.keys.add(k);
    if (e.code === 'Space') {
      e.preventDefault();
      const player = this.combatants.find((c) => c.isPlayer);
      if (player && player.alive && !this.paused && !this.matchEnded) {
        this.tryPlaceBomb(player);
      }
    } else if (k === 'e' || e.key === 'Shift') {
      const player = this.combatants.find((c) => c.isPlayer);
      if (player && player.alive && !this.paused && !this.matchEnded) {
        this.tryUseMountSkill(player);
      }
    } else if (k === 'f') {
      const player = this.combatants.find((c) => c.isPlayer);
      if (player && player.alive && !this.paused && !this.matchEnded) {
        this.tryThrowBomb(player);
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private applyFullLandscapeCameraFraming(_w: number, _h: number): void {
    // 2.5D tilted Boom Online view stretched cleanly edge-to-edge on PC, Android, and iOS landscape
    this.camera.left = -7.92;
    this.camera.right = 7.92;
    this.camera.top = 6.32;
    this.camera.bottom = -6.32;
    this.camera.position.set(0, 20, 9.2);
    this.camera.lookAt(0, 0, -0.05);
    this.camera.updateProjectionMatrix();
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.applyFullLandscapeCameraFraming(w, h);
    this.renderer.setSize(w, h);
  };

  public setJoystickVector(dx: number, dz: number): void {
    this.joyX = dx;
    this.joyZ = dz;
  }

  public triggerPlayerBomb(): void {
    const player = this.combatants.find((c) => c.isPlayer);
    if (player && player.alive && !this.paused && !this.matchEnded) {
      this.tryPlaceBomb(player);
    }
  }

  public triggerPlayerThrowBomb(): void {
    const player = this.combatants.find((c) => c.isPlayer);
    if (player && player.alive && !this.paused && !this.matchEnded) {
      this.tryThrowBomb(player);
    }
  }

  public triggerPlayerSkill(): void {
    const player = this.combatants.find((c) => c.isPlayer);
    if (player && player.alive && !this.paused && !this.matchEnded) {
      this.tryUseMountSkill(player);
    }
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  private showAnnouncement(text: string, duration = 3.2): void {
    this.announcement = text;
    this.announcementTimer = duration;
  }

  private getSpeedFor(c: Combatant): number {
    let base = 3.85 + c.speedTier * 0.36; // Normal ~3.85, max ~4.57 (balanced!)
    if (c.mountId === 'tiger' && c.mountSkillActiveTime > 0) {
      base *= 1.42;
    }
    return base;
  }

  private canPassCell(c: Combatant, col: number, row: number): boolean {
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return false;
    const cell = this.grid[row][col];
    if (cell === 'wall' || cell === 'crate') return false;

    const tigerGlide =
      c.mountId === 'tiger' && c.mountSkillActiveTime > 0;
    if (!tigerGlide) {
      const key = `${col},${row}`;
      const hasBomb = this.bombs.some((b) => b.col === col && b.row === row);
      if (hasBomb && !c.ignoreBombKeys.has(key)) return false;
    }
    return true;
  }

  private tryPlaceBomb(c: Combatant): boolean {
    if (c.activeBombs >= c.bombMax || c.stunTimer > 0) return false;
    const col = Math.round(c.x);
    const row = Math.round(c.z);
    if (this.grid[row]?.[col] !== 'empty') return false;
    if (this.bombs.some((b) => b.col === col && b.row === row)) return false;

    this.spawnBomb(col, row, c.id, c.bombRange, STANDARD_BOMB_FUSE_SEC, false);
    c.activeBombs++;
    c.ignoreBombKeys.add(`${col},${row}`);
    soundEngine.playBombPlace();
    return true;
  }

  private tryThrowBomb(c: Combatant): boolean {
    if (!c.hasGlove || c.throwCooldown > 0 || c.stunTimer > 0) return false;

    const col = Math.round(c.x);
    const row = Math.round(c.z);
    let fx = Math.round(Math.sin(c.facingAngle));
    let fz = Math.round(Math.cos(c.facingAngle));
    if (fx === 0 && fz === 0) fz = 1;
    if (Math.abs(fx) === 1 && Math.abs(fz) === 1) fz = 0;

    // Pick up existing bomb under player or 1 tile ahead, or hurl a new bomb forward
    let targetBomb = this.bombs.find((b) => b.col === col && b.row === row);
    if (!targetBomb) {
      targetBomb = this.bombs.find(
        (b) => b.col === col + fx && b.row === row + fz
      );
    }

    // Find landing empty cell 2..4 tiles ahead
    let landCol = -1;
    let landRow = -1;
    for (const dist of [3, 4, 2]) {
      const tc = THREE.MathUtils.clamp(col + fx * dist, 0, GRID_COLS - 1);
      const tr = THREE.MathUtils.clamp(row + fz * dist, 0, GRID_ROWS - 1);
      if (
        (tc !== col || tr !== row) &&
        this.grid[tr][tc] === 'empty' &&
        !this.bombs.some((b) => b.col === tc && b.row === tr)
      ) {
        landCol = tc;
        landRow = tr;
        break;
      }
    }
    if (landCol === -1) return false;

    if (targetBomb) {
      targetBomb.col = landCol;
      targetBomb.row = landRow;
      targetBomb.fuse = Math.max(targetBomb.fuse, 1.35);
      targetBomb.mesh.position.set(
        tileToWorldX(landCol),
        3.2,
        tileToWorldZ(landRow)
      );
      targetBomb.shadow.position.set(
        tileToWorldX(landCol),
        0.015,
        tileToWorldZ(landRow)
      );
    } else {
      if (c.activeBombs >= c.bombMax) return false;
      this.spawnBomb(
        landCol,
        landRow,
        c.id,
        c.bombRange,
        STANDARD_BOMB_FUSE_SEC,
        false,
        3.2
      );
      c.activeBombs++;
    }

    c.throwCooldown = 0.45;
    soundEngine.playSkill('dog');
    if (c.isPlayer) {
      this.showAnnouncement('Ném bom qua vật cản!', 1.4);
    }
    return true;
  }

  private spawnBomb(
    col: number,
    row: number,
    ownerId: string | null,
    range: number,
    fuse: number,
    isRain: boolean,
    customStartY = 0
  ): void {
    const mesh = buildBombMesh(this.bombTheme);
    const startY = isRain ? 9.5 : customStartY;
    mesh.position.set(tileToWorldX(col), startY, tileToWorldZ(row));
    this.scene.add(mesh);

    const shadow = this.createShadow();
    shadow.position.set(tileToWorldX(col), 0.015, tileToWorldZ(row));

    this.bombs.push({
      id: this.nextEntityId++,
      col,
      row,
      ownerId,
      range,
      fuse,
      isRain,
      startY,
      mesh,
      shadow,
    });
  }

  private tryUseMountSkill(c: Combatant): boolean {
    if (!c.mountId || c.mountSkillCooldown > 0 || c.stunTimer > 0) return false;
    const cfg = MONSTER_SPECIES[c.mountId];
    c.mountSkillCooldown = cfg.cooldownSec;
    if (cfg.durationSec > 0) {
      c.mountSkillActiveTime = cfg.durationSec;
    }
    soundEngine.playSkill(c.mountId);

    const fx = Math.round(Math.sin(c.facingAngle));
    const fz = Math.round(Math.cos(c.facingAngle));
    const dirX = fx === 0 && fz === 0 ? 0 : fx;
    const dirZ = fx === 0 && fz === 0 ? 1 : fz;

    if (c.mountId === 'dog') {
      // Throw a bomb 3 tiles ahead
      const targetC = THREE.MathUtils.clamp(Math.round(c.x) + dirX * 3, 0, GRID_COLS - 1);
      const targetR = THREE.MathUtils.clamp(Math.round(c.z) + dirZ * 3, 0, GRID_ROWS - 1);
      if (this.grid[targetR][targetC] === 'empty') {
        this.spawnBomb(targetC, targetR, c.id, c.bombRange, 2.0, true);
      }
    } else if (c.mountId === 'lion') {
      // Throw stone boulder projectile
      const boulder = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.32, 0),
        new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.8 })
      );
      boulder.position.set(tileToWorldX(c.x), 0.5, tileToWorldZ(c.z));
      boulder.castShadow = true;
      this.scene.add(boulder);
      this.projectiles.push({
        x: c.x,
        z: c.z,
        vx: dirX * 8.5,
        vz: dirZ * 8.5,
        kind: 'boulder',
        ownerId: c.id,
        range: 2,
        life: 1.5,
        mesh: boulder,
      });
    } else if (c.mountId === 'pig') {
      // Leap 2 tiles forward over obstacles
      const landC = THREE.MathUtils.clamp(Math.round(c.x) + dirX * 2, 0, GRID_COLS - 1);
      const landR = THREE.MathUtils.clamp(Math.round(c.z) + dirZ * 2, 0, GRID_ROWS - 1);
      if (this.grid[landR][landC] === 'empty') {
        c.x = landC;
        c.z = landR;
        c.rig.bodyRoot.position.y = 1.2;
      }
    }

    if (c.isPlayer) {
      this.showAnnouncement(`Kỹ năng thú cưỡi: ${cfg.skillName}!`, 1.8);
    }
    return true;
  }

  private tick = (): void => {
    if (this.disposed || this.matchEnded) return;

    const dt = Math.min(0.05, this.clock.getDelta());
    if (!this.paused && !this.matchEnded) {
      this.updateSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);
    if (this.disposed || this.matchEnded) return;

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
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

  private updateSimulation(dt: number): void {
    this.elapsedSec += dt;

    if (this.announcementTimer > 0) {
      this.announcementTimer -= dt;
      if (this.announcementTimer <= 0) this.announcement = null;
    }

    // Check Helicopter Drop Events (Minute 1, 3, 5)
    HELI_TIMES.forEach((t, idx) => {
      if (this.elapsedSec >= t && !this.triggeredHeliIndices.has(idx)) {
        this.triggeredHeliIndices.add(idx);
        this.triggerHelicopterFlyover();
      }
    });

    // Check 5-minute Bomb Rain (8 random positions every 5 seconds, 8-tile flame; speeds remain fair!)
    if (this.elapsedSec >= MATCH_DURATION_SEC) {
      if (!this.bombRainActive) {
        this.bombRainActive = true;
        this.bombRainTimer = 0.25;
        this.showAnnouncement(
          'Hết 5 phút! Mưa Bom 8 vị trí (Lửa 8 ô, mỗi 5 giây) bắt đầu!',
          4.5
        );
      }
      this.bombRainTimer -= dt;
      if (this.bombRainTimer <= 0) {
        this.bombRainTimer = BOMB_RAIN_INTERVAL_SEC;
        this.spawnBombRainBatch();
      }
    }

    this.updateHelicopter(dt);
    this.updateRainWarnings(dt);
    this.rebuildDangerGrid();
    this.updateCombatants(dt);
    this.updateMonsters(dt);
    this.updateProjectiles(dt);
    this.updateBombs(dt);
    this.updateFlames(dt);
    this.updateEggsAndPowerUps(dt);
    this.updateCamera(dt);
    this.checkMatchVictory();

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.08) {
      this.hudSyncAccum = 0;
      this.emitHudState();
    }
  }

  private triggerHelicopterFlyover(): void {
    soundEngine.playHelicopterPass();
    this.showAnnouncement(
      'Trực thăng tiếp tế đang thả vật phẩm ngẫu nhiên!',
      4.0
    );

    const mesh = buildHelicopterMesh();
    const startX = -13;
    const startZ = -9;
    const endX = 13;
    const endZ = 9;
    mesh.position.set(startX, 6.2, startZ);
    mesh.lookAt(endX, 6.2, endZ);
    this.scene.add(mesh);

    this.helicopter = {
      mesh,
      active: true,
      progress: 0,
      startX,
      startZ,
      endX,
      endZ,
      droppedCount: 0,
    };
  }

  private updateHelicopter(dt: number): void {
    if (!this.helicopter || !this.helicopter.active) return;
    const h = this.helicopter;
    h.progress += dt * 0.22;

    const mainRotor = h.mesh.getObjectByName('mainRotor');
    const tailRotor = h.mesh.getObjectByName('tailRotor');
    if (mainRotor) mainRotor.rotation.y += dt * 26;
    if (tailRotor) tailRotor.rotation.x += dt * 30;

    h.mesh.position.x = THREE.MathUtils.lerp(h.startX, h.endX, h.progress);
    h.mesh.position.z = THREE.MathUtils.lerp(h.startZ, h.endZ, h.progress);
    h.mesh.position.y = 6.2 + Math.sin(this.elapsedSec * 4) * 0.15;

    // Drop 4 random items across the map as helicopter flies over
    const dropStage = Math.floor(h.progress * 5);
    if (dropStage > h.droppedCount && h.droppedCount < 4) {
      h.droppedCount++;
      this.dropRandomHelicopterItem();
    }

    if (h.progress >= 1.05) {
      this.scene.remove(h.mesh);
      this.helicopter = null;
    }
  }

  private pickRandomPowerUpType(): PowerUpType {
    const r = Math.random();
    if (r < 0.25) return 'extra_bomb';
    if (r < 0.5) return 'flame_up';
    if (r < 0.7) return 'speed_shoe';
    if (r < 0.83) return 'throw_glove';
    if (r < 0.92) return 'medkit';
    return 'armor_shield';
  }

  private dropRandomHelicopterItem(): void {
    this.dropRandomMapPowerUps(1, 2.4);
  }

  private dropRandomMapPowerUps(count: number, dropHeight = 2.0): void {
    const emptyTiles: Array<[number, number]> = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (
          this.grid[r][c] === 'empty' &&
          !this.powerUps.some((p) => p.col === c && p.row === r) &&
          !this.eggs.some((e) => e.col === c && e.row === r) &&
          !this.bombs.some((b) => b.col === c && b.row === r) &&
          !this.rainWarnings.some((w) => w.col === c && w.row === r)
        ) {
          emptyTiles.push([c, r]);
        }
      }
    }
    emptyTiles.sort(() => Math.random() - 0.5);
    const total = Math.min(count, emptyTiles.length);
    for (let i = 0; i < total; i++) {
      const [col, row] = emptyTiles[i];
      this.spawnPowerUp(this.pickRandomPowerUpType(), col, row, dropHeight);
    }
  }

  private spawnBombRainBatch(): void {
    const candidates: Array<[number, number]> = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (this.grid[r][c] === 'empty') {
          candidates.push([c, r]);
        }
      }
    }
    candidates.sort(() => Math.random() - 0.5);
    const count = Math.min(8, candidates.length);
    for (let i = 0; i < count; i++) {
      const [col, row] = candidates[i];
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.24, 0.42, 18),
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(tileToWorldX(col), 0.03, tileToWorldZ(row));
      this.scene.add(ring);
      this.rainWarnings.push({ col, row, timer: 1.35, mesh: ring });
    }
  }

  private updateRainWarnings(dt: number): void {
    for (let i = this.rainWarnings.length - 1; i >= 0; i--) {
      const w = this.rainWarnings[i];
      w.timer -= dt;
      const pulse = 1 + Math.sin(this.elapsedSec * 18) * 0.14;
      w.mesh.scale.set(pulse, pulse, 1);
      if (w.timer <= 0) {
        this.scene.remove(w.mesh);
        this.rainWarnings.splice(i, 1);
        // 8-tile flame bomb rain!
        this.spawnBomb(w.col, w.row, null, 8, 0.55, true);
      }
    }
  }

  private getBlastCells(col: number, row: number, range: number): Array<[number, number]> {
    const cells: Array<[number, number]> = [[col, row]];
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dz] of dirs) {
      for (let step = 1; step <= range; step++) {
        const nc = col + dx * step;
        const nr = row + dz * step;
        if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) break;
        if (this.grid[nr][nc] === 'wall') break;
        cells.push([nc, nr]);
        if (this.grid[nr][nc] === 'crate') break;
      }
    }
    return cells;
  }

  private rebuildDangerGrid(): void {
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        this.dangerGrid[r][c] = 0;
        this.dangerFuseGrid[r][c] = Number.POSITIVE_INFINITY;
      }
    }

    // Compute chain-reaction effective fuse times across all active bombs
    const effFuses = this.bombs.map((b) => Math.max(0.01, b.fuse));
    const bombBlasts = this.bombs.map((b) => this.getBlastCells(b.col, b.row, b.range));
    let changed = true;
    let passes = 0;
    while (changed && passes < this.bombs.length) {
      changed = false;
      passes++;
      for (let i = 0; i < this.bombs.length; i++) {
        const t = effFuses[i];
        const blast = bombBlasts[i];
        for (let j = 0; j < this.bombs.length; j++) {
          if (i === j) continue;
          const bOther = this.bombs[j];
          if (
            t + 0.04 < effFuses[j] &&
            blast.some(([bc, br]) => bc === bOther.col && br === bOther.row)
          ) {
            effFuses[j] = t + 0.04;
            changed = true;
          }
        }
      }
    }

    for (let i = 0; i < this.bombs.length; i++) {
      const fuse = effFuses[i];
      for (const [c, r] of bombBlasts[i]) {
        this.dangerGrid[r][c] = Math.max(this.dangerGrid[r][c], 1);
        if (fuse < this.dangerFuseGrid[r][c]) {
          this.dangerFuseGrid[r][c] = fuse;
        }
      }
    }

    for (const w of this.rainWarnings) {
      const rainFuse = Math.max(0.1, w.timer + 0.55);
      for (const [c, r] of this.getBlastCells(w.col, w.row, 8)) {
        this.dangerGrid[r][c] = Math.max(this.dangerGrid[r][c], 1);
        if (rainFuse < this.dangerFuseGrid[r][c]) {
          this.dangerFuseGrid[r][c] = rainFuse;
        }
      }
    }

    for (const f of this.flames) {
      for (const [fc, fr] of f.cells) {
        this.dangerGrid[fr][fc] = 2;
        this.dangerFuseGrid[fr][fc] = 0;
      }
    }
  }

  private updateCombatants(dt: number): void {
    for (const c of this.combatants) {
      if (!c.alive) continue;

      if (c.invulnTimer > 0) c.invulnTimer = Math.max(0, c.invulnTimer - dt);
      if (c.monsterTouchInvulnTimer > 0) {
        c.monsterTouchInvulnTimer = Math.max(0, c.monsterTouchInvulnTimer - dt);
      }
      if (c.stunTimer > 0) c.stunTimer = Math.max(0, c.stunTimer - dt);
      if (c.throwCooldown > 0) c.throwCooldown = Math.max(0, c.throwCooldown - dt);
      if (c.mountSkillCooldown > 0)
        c.mountSkillCooldown = Math.max(0, c.mountSkillCooldown - dt);
      if (c.mountSkillActiveTime > 0)
        c.mountSkillActiveTime = Math.max(0, c.mountSkillActiveTime - dt);

      // Update ignoreBombKeys once combatant leaves the bomb tile
      for (const key of Array.from(c.ignoreBombKeys)) {
        const [bc, br] = key.split(',').map(Number);
        if (Math.hypot(c.x - bc, c.z - br) > 0.72) {
          c.ignoreBombKeys.delete(key);
        }
      }

      // Compute input direction
      let moveX = 0;
      let moveZ = 0;
      if (c.stunTimer <= 0) {
        if (c.isPlayer) {
          if (this.keys.has('w') || this.keys.has('arrowup')) moveZ -= 1;
          if (this.keys.has('s') || this.keys.has('arrowdown')) moveZ += 1;
          if (this.keys.has('a') || this.keys.has('arrowleft')) moveX -= 1;
          if (this.keys.has('d') || this.keys.has('arrowright')) moveX += 1;
          if (moveX === 0 && moveZ === 0 && (Math.abs(this.joyX) > 0.12 || Math.abs(this.joyZ) > 0.12)) {
            moveX = this.joyX;
            moveZ = this.joyZ;
          }
        } else {
          const aiMove = this.computeBotDecision(c, dt);
          moveX = aiMove.dx;
          moveZ = aiMove.dz;
        }
      }

      const len = Math.hypot(moveX, moveZ);
      const isMoving = len > 0.05;
      if (isMoving) {
        // Normalize & prioritize primary axis slightly for crisp grid lane sliding
        const nx = moveX / len;
        const nz = moveZ / len;
        const speed = this.getSpeedFor(c);
        this.moveCombatantWithSlide(c, nx * speed * dt, nz * speed * dt);

        c.facingAngle = Math.atan2(nx, nz);
        c.walkPhase += dt * speed * 3.1;
        if (c.isPlayer) {
          soundEngine.playFootstep();
        }
      } else {
        c.walkPhase += dt * 2;
      }

      // Update 3D transform & limbs
      c.rig.root.position.set(tileToWorldX(c.x), 0, tileToWorldZ(c.z));
      c.rig.root.rotation.y = THREE.MathUtils.lerp(
        c.rig.root.rotation.y,
        c.facingAngle,
        1 - Math.exp(-15 * dt)
      );
      c.shadow.position.set(tileToWorldX(c.x), 0.015, tileToWorldZ(c.z));
      c.rig.shieldBubble.visible = c.hasArmor;

      // Cat stealth invisibility + 10s blink effect after wild animal touch
      const isInvis = c.mountId === 'cat' && c.mountSkillActiveTime > 0;
      const blinkVisible =
        c.monsterTouchInvulnTimer <= 0 ||
        Math.floor(this.elapsedSec * 10) % 2 === 0;
      c.rig.root.visible = (c.isPlayer ? true : !isInvis) && blinkVisible;
      if (c.isPlayer) {
        c.rig.root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh && obj !== c.rig.shieldBubble) {
            const mat = (obj as THREE.Mesh).material as THREE.Material;
            if (mat && mat !== this.shadowMat) {
              if (mat.userData.baseOpacity === undefined) {
                mat.userData.baseOpacity = mat.opacity;
                mat.userData.baseTransparent = mat.transparent;
              }
              if (isInvis) {
                mat.transparent = true;
                mat.opacity = 0.36;
              } else {
                mat.transparent = Boolean(mat.userData.baseTransparent);
                mat.opacity = Number(mat.userData.baseOpacity ?? 1);
              }
            }
          }
        });
      }

      animateCharacterLimbs(c.rig, c.walkPhase, isMoving, c.mountMesh !== null, dt);

      if (c.mountMesh) {
        c.mountMesh.root.position.set(tileToWorldX(c.x), 0, tileToWorldZ(c.z));
        c.mountMesh.root.rotation.y = c.rig.root.rotation.y;
        c.mountMesh.root.visible = c.rig.root.visible;
        animateMonsterRig(c.mountMesh, c.walkPhase, isMoving);
      }
    }
  }

  private moveCombatantWithSlide(c: Combatant, dx: number, dz: number): void {
    const radius = 0.34;
    // Try X axis
    if (Math.abs(dx) > 0.0001) {
      const nextX = THREE.MathUtils.clamp(c.x + dx, 0, GRID_COLS - 1);
      const checkCol = Math.round(nextX + Math.sign(dx) * radius);
      const row = Math.round(c.z);
      if (this.canPassCell(c, checkCol, row)) {
        c.x = nextX;
        // Gently align Z toward lane center
        c.z = THREE.MathUtils.lerp(c.z, row, 0.25);
      } else {
        // Corner slide assist
        const offset = c.z - row;
        if (Math.abs(offset) > 0.14) {
          const slideRow = row + Math.sign(offset);
          if (this.canPassCell(c, checkCol, slideRow)) {
            c.z += Math.sign(offset) * Math.abs(dx) * 0.85;
          }
        }
      }
    }

    // Try Z axis
    if (Math.abs(dz) > 0.0001) {
      const nextZ = THREE.MathUtils.clamp(c.z + dz, 0, GRID_ROWS - 1);
      const checkRow = Math.round(nextZ + Math.sign(dz) * radius);
      const col = Math.round(c.x);
      if (this.canPassCell(c, col, checkRow)) {
        c.z = nextZ;
        c.x = THREE.MathUtils.lerp(c.x, col, 0.25);
      } else {
        const offset = c.x - col;
        if (Math.abs(offset) > 0.14) {
          const slideCol = col + Math.sign(offset);
          if (this.canPassCell(c, slideCol, checkRow)) {
            c.x += Math.sign(offset) * Math.abs(dz) * 0.85;
          }
        }
      }
    }
  }

  private isNearMonsterHazard(col: number, row: number): boolean {
    return this.monsters.some((m) => Math.hypot(m.x - col, m.z - row) < 1.35);
  }

  private hasClearShotToTile(
    bc: number,
    br: number,
    range: number,
    tc: number,
    tr: number
  ): boolean {
    if (tc !== bc && tr !== br) return false;
    const dist = Math.abs(tc - bc) + Math.abs(tr - br);
    if (dist > range) return false;
    const dx = Math.sign(tc - bc);
    const dz = Math.sign(tr - br);
    for (let s = 1; s < dist; s++) {
      const cell = this.grid[br + dz * s]?.[bc + dx * s];
      if (cell === 'wall' || cell === 'crate') return false;
    }
    return true;
  }

  private hasClearShotToOpponent(
    bc: number,
    br: number,
    range: number,
    target: Combatant
  ): boolean {
    return this.hasClearShotToTile(
      bc,
      br,
      range,
      Math.round(target.x),
      Math.round(target.z)
    );
  }

  private wouldBombHitMonster(
    bc: number,
    br: number,
    range: number,
    m: MonsterEntity
  ): boolean {
    const mc = Math.round(m.x);
    const mr = Math.round(m.z);
    if (this.hasClearShotToTile(bc, br, range, mc, mr)) return true;
    // Predict 1-2 steps ahead along animal movement direction so bots intercept moving monsters cleanly
    for (const step of [1, 2]) {
      const pc = THREE.MathUtils.clamp(mc + m.dirX * step, 0, GRID_COLS - 1);
      const pr = THREE.MathUtils.clamp(mr + m.dirZ * step, 0, GRID_ROWS - 1);
      if (
        this.grid[pr]?.[pc] === 'empty' &&
        this.hasClearShotToTile(bc, br, range, pc, pr)
      ) {
        return true;
      }
    }
    return false;
  }

  private computeBotDecision(
    bot: Combatant,
    dt: number
  ): { dx: number; dz: number } {
    const bc = Math.round(bot.x);
    const br = Math.round(bot.z);
    const inDanger = this.dangerGrid[br]?.[bc] > 0;
    const nearMonster = this.isNearMonsterHazard(bc, br);
    const speed = this.getSpeedFor(bot);

    bot.aiThinkTimer -= dt;
    const distToTarget = Math.hypot(bot.aiTargetX - bot.x, bot.aiTargetZ - bot.z);

    if (inDanger || nearMonster || bot.aiThinkTimer <= 0 || distToTarget < 0.14) {
      bot.aiThinkTimer = inDanger || nearMonster ? 0.08 : 0.2 + Math.random() * 0.12;

      // 1. URGENT: Escape all bomb/flame/rain danger using time-aware chain BFS
      if (inDanger) {
        const safeStep = this.findNearestTargetBfs(
          bot,
          bc,
          br,
          (c, r) => this.dangerGrid[r][c] === 0 && !this.isNearMonsterHazard(c, r),
          false,
          speed
        );

        if (safeStep) {
          bot.aiTargetX = safeStep.nextC;
          bot.aiTargetZ = safeStep.nextR;
        } else {
          // Fallback: move toward tile with longest remaining fuse before explosion
          let bestC = bc;
          let bestR = br;
          let bestFuse = this.dangerFuseGrid[br]?.[bc] ?? 0;
          const dirs = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ];
          for (const [dx, dz] of dirs) {
            const nc = bc + dx;
            const nr = br + dz;
            if (this.canPassCell(bot, nc, nr) && this.dangerGrid[nr][nc] < 2) {
              const f = this.dangerFuseGrid[nr][nc];
              if (f > bestFuse) {
                bestFuse = f;
                bestC = nc;
                bestR = nr;
              }
            }
          }
          bot.aiTargetX = bestC;
          bot.aiTargetZ = bestR;
        }

        // Trigger defensive mount skill immediately if fuse is tight
        if (
          (this.dangerFuseGrid[br]?.[bc] ?? 9) < 1.35 &&
          bot.mountId &&
          bot.mountSkillCooldown <= 0 &&
          (bot.mountId === 'tiger' ||
            bot.mountId === 'pig' ||
            bot.mountId === 'cat')
        ) {
          this.tryUseMountSkill(bot);
        }
        return { dx: bot.aiTargetX - bot.x, dz: bot.aiTargetZ - bot.z };
      }

      // 1b. Step away from nearby dangerous monster
      if (nearMonster) {
        const awayStep = this.findNearestTargetBfs(
          bot,
          bc,
          br,
          (c, r) => this.dangerGrid[r][c] === 0 && !this.isNearMonsterHazard(c, r),
          true,
          speed
        );
        if (awayStep) {
          bot.aiTargetX = awayStep.nextC;
          bot.aiTargetZ = awayStep.nextR;
          return { dx: bot.aiTargetX - bot.x, dz: bot.aiTargetZ - bot.z };
        }
      }

      const visibleOpponents = this.combatants.filter(
        (other) =>
          other.id !== bot.id &&
          other.alive &&
          !(other.mountId === 'cat' && other.mountSkillActiveTime > 0)
      );

      // Instant opportunistic attack check (shoot/throw/bomb rival or monster if cleanly lined up + safe escape)
      if (bot.mountId && bot.mountSkillCooldown <= 0) {
        const linedOpponent = visibleOpponents.find((o) =>
          this.hasClearShotToOpponent(bc, br, 5, o)
        );
        const linedMonster = !linedOpponent
          ? this.monsters.find((m) =>
              this.hasClearShotToTile(bc, br, 5, Math.round(m.x), Math.round(m.z))
            )
          : undefined;
        const skillTarget = linedOpponent ?? linedMonster;
        if (skillTarget) {
          bot.facingAngle = Math.atan2(skillTarget.x - bot.x, skillTarget.z - bot.z);
          this.tryUseMountSkill(bot);
        }
      }

      if (bot.hasGlove && bot.throwCooldown <= 0 && bot.activeBombs < bot.bombMax) {
        const throwOpponent = visibleOpponents.find(
          (o) =>
            Math.hypot(o.x - bc, o.z - br) >= 2.2 &&
            Math.hypot(o.x - bc, o.z - br) <= 4.3
        );
        const throwMonster = !throwOpponent
          ? this.monsters.find(
              (m) =>
                Math.hypot(m.x - bc, m.z - br) >= 2.2 &&
                Math.hypot(m.x - bc, m.z - br) <= 4.3
            )
          : undefined;
        const throwTarget = throwOpponent ?? throwMonster;
        if (throwTarget) {
          bot.facingAngle = Math.atan2(throwTarget.x - bot.x, throwTarget.z - bot.z);
          this.tryThrowBomb(bot);
        }
      }

      // 2A. TOP PRIORITY: Sprint immediately to grab any Mount Egg on the map!
      if (this.eggs.length > 0) {
        const eggMaxDist = !bot.hasArmor && !bot.mountMesh ? 18 : 8;
        const eggStep = this.findNearestTargetBfs(
          bot,
          bc,
          br,
          (c, r) =>
            this.dangerGrid[r][c] === 0 &&
            !this.isNearMonsterHazard(c, r) &&
            this.eggs.some((e) => e.col === c && e.row === r),
          true,
          speed,
          eggMaxDist
        );
        if (eggStep) {
          // Even while racing to an Egg, drop a bomb if an opponent/monster is dead in crosshairs with safe escape
          const cleanKillShot =
            bot.activeBombs < bot.bombMax &&
            (visibleOpponents.some((o) =>
              this.hasClearShotToOpponent(bc, br, bot.bombRange, o)
            ) ||
              this.monsters.some((m) =>
                this.wouldBombHitMonster(bc, br, bot.bombRange, m)
              ));
          if (cleanKillShot) {
            const esc = this.findSafeEscapeIfBombPlaced(bot, bc, br);
            if (esc) {
              this.tryPlaceBomb(bot);
              bot.aiTargetX = esc.nextC;
              bot.aiTargetZ = esc.nextR;
              return { dx: bot.aiTargetX - bot.x, dz: bot.aiTargetZ - bot.z };
            }
          }
          bot.aiTargetX = eggStep.nextC;
          bot.aiTargetZ = eggStep.nextR;
          return { dx: bot.aiTargetX - bot.x, dz: bot.aiTargetZ - bot.z };
        }
      }

      // 2B. Collect nearby useful Power-Ups (or deny adjacent items within 3 tiles)
      const pickupStep = this.findNearestTargetBfs(
        bot,
        bc,
        br,
        (c, r) => {
          if (this.dangerGrid[r][c] > 0 || this.isNearMonsterHazard(c, r)) return false;
          return this.powerUps.some((p) => {
            if (p.col !== c || p.row !== r) return false;
            const d = Math.abs(c - bc) + Math.abs(r - br);
            if (d <= 3) return true; // Deny any nearby item even if maxed/armored
            if (p.type === 'medkit' && bot.hp >= 2) return false;
            if (p.type === 'armor_shield' && (bot.hasArmor || bot.mountMesh !== null)) {
              return false;
            }
            if (p.type === 'throw_glove' && bot.hasGlove) return false;
            return true;
          });
        },
        true,
        speed,
        7
      );

      if (pickupStep && pickupStep.dist <= 6) {
        bot.aiTargetX = pickupStep.nextC;
        bot.aiTargetZ = pickupStep.nextR;
      } else {
        // 3. Place bomb to kill wild animals, eliminate opponents, or break bricks
        const lethalEnemyInRange = visibleOpponents.some(
          (other) =>
            this.hasClearShotToOpponent(bc, br, bot.bombRange, other) ||
            Math.hypot(other.x - bc, other.z - br) <= 1.85
        );
        const enemyMonsterInRange = this.monsters.some((m) =>
          this.wouldBombHitMonster(bc, br, bot.bombRange, m)
        );
        const adjCrate = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dz]) => this.grid[br + dz]?.[bc + dx] === 'crate');

        if (
          (lethalEnemyInRange || enemyMonsterInRange || adjCrate) &&
          bot.activeBombs < bot.bombMax
        ) {
          const escapeTarget = this.findSafeEscapeIfBombPlaced(bot, bc, br);
          if (escapeTarget) {
            this.tryPlaceBomb(bot);
            bot.aiTargetX = escapeTarget.nextC;
            bot.aiTargetZ = escapeTarget.nextR;
            return { dx: bot.aiTargetX - bot.x, dz: bot.aiTargetZ - bot.z };
          }
        }

        // 4. Hunt wild animals (to spawn Eggs / 4-item drops) AND hunt rivals to win the match!
        const monsterHuntStep =
          this.monsters.length > 0
            ? this.findNearestTargetBfs(
                bot,
                bc,
                br,
                (c, r) => {
                  if (this.dangerGrid[r][c] > 0 || this.isNearMonsterHazard(c, r)) {
                    return false;
                  }
                  return this.monsters.some(
                    (m) =>
                      Math.hypot(m.x - c, m.z - r) >= 1.45 &&
                      this.wouldBombHitMonster(c, r, bot.bombRange, m)
                  );
                },
                true,
                speed,
                14
              )
            : null;

        const opponentHuntStep = this.findNearestTargetBfs(
          bot,
          bc,
          br,
          (c, r) => {
            if (this.dangerGrid[r][c] > 0 || this.isNearMonsterHazard(c, r)) return false;
            return visibleOpponents.some(
              (o) =>
                this.hasClearShotToOpponent(c, r, bot.bombRange, o) ||
                Math.hypot(o.x - c, o.z - r) <= 2.1
            );
          },
          true,
          speed,
          14
        );

        let chosenHunt: { nextC: number; nextR: number; dist: number } | null = null;
        if (monsterHuntStep && opponentHuntStep) {
          // Prioritize hunting animals slightly when looking for Eggs/loot, or closer target
          chosenHunt =
            monsterHuntStep.dist <= opponentHuntStep.dist + 1
              ? monsterHuntStep
              : opponentHuntStep;
        } else {
          chosenHunt = monsterHuntStep ?? opponentHuntStep;
        }

        if (chosenHunt) {
          bot.aiTargetX = chosenHunt.nextC;
          bot.aiTargetZ = chosenHunt.nextR;
        } else {
          const crateStep = this.findNearestTargetBfs(
            bot,
            bc,
            br,
            (c, r) =>
              this.dangerGrid[r][c] === 0 &&
              [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
              ].some(([dx, dz]) => this.grid[r + dz]?.[c + dx] === 'crate'),
            true,
            speed
          );
          if (crateStep) {
            bot.aiTargetX = crateStep.nextC;
            bot.aiTargetZ = crateStep.nextR;
          } else {
            // Safe patrol toward center / active targets
            const dirs = [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ].sort(() => Math.random() - 0.5);
            for (const [dx, dz] of dirs) {
              const nc = bc + dx;
              const nr = br + dz;
              if (
                this.canPassCell(bot, nc, nr) &&
                this.dangerGrid[nr][nc] === 0 &&
                !this.isNearMonsterHazard(nc, nr)
              ) {
                bot.aiTargetX = nc;
                bot.aiTargetZ = nr;
                break;
              }
            }
          }
        }
      }
    }

    return {
      dx: bot.aiTargetX - bot.x,
      dz: bot.aiTargetZ - bot.z,
    };
  }

  private findNearestTargetBfs(
    c: Combatant,
    startC: number,
    startR: number,
    isGoal: (col: number, row: number) => boolean,
    safeOnly: boolean,
    speed: number,
    maxDist = 13
  ): { nextC: number; nextR: number; dist: number } | null {
    const queue: Array<{ col: number; row: number; firstC: number; firstR: number; dist: number }> = [];
    const visited = new Set<string>([`${startC},${startR}`]);
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    const canStep = (col: number, row: number, stepDist: number): boolean => {
      if (!this.canPassCell(c, col, row)) return false;
      if (this.dangerGrid[row][col] >= 2) return false;
      if (safeOnly) return this.dangerGrid[row][col] === 0;
      const arrivalSec = stepDist / Math.max(2.5, speed) + 0.25;
      return arrivalSec < this.dangerFuseGrid[row][col];
    };

    for (const [dx, dz] of dirs) {
      const nc = startC + dx;
      const nr = startR + dz;
      if (canStep(nc, nr, 1)) {
        visited.add(`${nc},${nr}`);
        queue.push({ col: nc, row: nr, firstC: nc, firstR: nr, dist: 1 });
      }
    }

    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (isGoal(cur.col, cur.row)) {
        return { nextC: cur.firstC, nextR: cur.firstR, dist: cur.dist };
      }
      if (cur.dist >= maxDist) continue;

      for (const [dx, dz] of dirs) {
        const nc = cur.col + dx;
        const nr = cur.row + dz;
        const key = `${nc},${nr}`;
        if (!visited.has(key) && canStep(nc, nr, cur.dist + 1)) {
          visited.add(key);
          queue.push({
            col: nc,
            row: nr,
            firstC: cur.firstC,
            firstR: cur.firstR,
            dist: cur.dist + 1,
          });
        }
      }
    }
    return null;
  }

  private findSafeEscapeIfBombPlaced(
    c: Combatant,
    bCol: number,
    bRow: number
  ): { nextC: number; nextR: number } | null {
    // Simulate new bomb blast stopping properly at walls and crates
    const newBlast = new Set<string>(
      this.getBlastCells(bCol, bRow, c.bombRange).map(([cc, rr]) => `${cc},${rr}`)
    );
    const speed = this.getSpeedFor(c);
    const queue: Array<{ col: number; row: number; firstC: number; firstR: number; dist: number }> = [];
    const visited = new Set<string>([`${bCol},${bRow}`]);
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    const stepSafe = (col: number, row: number, dist: number): boolean => {
      if (!this.canPassCell(c, col, row)) return false;
      if (this.dangerGrid[row][col] >= 2) return false;
      const arrivalSec = dist / Math.max(2.5, speed) + 0.32;
      const simulatedFuse = Math.min(
        this.dangerFuseGrid[row][col],
        newBlast.has(`${col},${row}`) ? STANDARD_BOMB_FUSE_SEC : Number.POSITIVE_INFINITY
      );
      return arrivalSec < simulatedFuse;
    };

    for (const [dx, dz] of dirs) {
      const nc = bCol + dx;
      const nr = bRow + dz;
      if (stepSafe(nc, nr, 1)) {
        visited.add(`${nc},${nr}`);
        queue.push({ col: nc, row: nr, firstC: nc, firstR: nr, dist: 1 });
      }
    }

    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (
        !newBlast.has(`${cur.col},${cur.row}`) &&
        this.dangerGrid[cur.row][cur.col] === 0 &&
        !this.isNearMonsterHazard(cur.col, cur.row)
      ) {
        return { nextC: cur.firstC, nextR: cur.firstR };
      }
      if (cur.dist >= 6) continue;

      for (const [dx, dz] of dirs) {
        const nc = cur.col + dx;
        const nr = cur.row + dz;
        const key = `${nc},${nr}`;
        if (!visited.has(key) && stepSafe(nc, nr, cur.dist + 1)) {
          visited.add(key);
          queue.push({
            col: nc,
            row: nr,
            firstC: cur.firstC,
            firstR: cur.firstR,
            dist: cur.dist + 1,
          });
        }
      }
    }
    return null;
  }

  private updateMonsters(dt: number): void {
    // Every 1 minute (60 seconds) spawn 1 distinct animal species (strictly no duplicates alive on map)
    this.monsterRespawnTimer += dt;
    if (this.monsterRespawnTimer >= 60) {
      this.monsterRespawnTimer -= 60;
      const sp = this.pickNextDistinctAnimal();
      if (sp) {
        const candidates: Array<[number, number]> = [];
        const fallback: Array<[number, number]> = [];
        for (let r = 0; r < GRID_ROWS; r++) {
          for (let c = 0; c < GRID_COLS; c++) {
            if (this.grid[r][c] !== 'empty' || this.dangerGrid[r][c] >= 2) continue;
            fallback.push([c, r]);
            if (
              this.dangerGrid[r][c] === 0 &&
              this.combatants.every((p) => !p.alive || Math.hypot(p.x - c, p.z - r) > 2.4)
            ) {
              candidates.push([c, r]);
            }
          }
        }
        const pool = candidates.length > 0 ? candidates : fallback;
        if (pool.length > 0) {
          const [mc, mr] = pool[Math.floor(Math.random() * pool.length)];
          this.spawnMonster(sp, mc, mr);
          this.showAnnouncement(
            `Thú hoang ${MONSTER_SPECIES[sp].name} xuất hiện! (${this.monsters.length} thú trên sân)`,
            2.8
          );
        }
      }
    }

    const aliveTargets = this.combatants.filter(
      (c) =>
        c.alive &&
        !(c.mountId === 'cat' && c.mountSkillActiveTime > 0)
    );
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    for (const m of this.monsters) {
      const cfg = MONSTER_SPECIES[m.speciesId];
      m.rig.root.visible = true;
      if (m.bombTeleportCooldown > 0) {
        m.bombTeleportCooldown = Math.max(0, m.bombTeleportCooldown - dt);
      }

      // Pulse neon outline/aura around wild animal body
      if (m.rig.neonAura) {
        const pulse = 0.8 + Math.sin(this.elapsedSec * 7.2 + m.id) * 0.2;
        const floorRing = m.rig.neonAura.getObjectByName('neonFloorRing') as THREE.Mesh | undefined;
        const bodyRing = m.rig.neonAura.getObjectByName('neonBodyRing') as THREE.Mesh | undefined;
        const shell = m.rig.neonAura.getObjectByName('neonShell') as THREE.Mesh | undefined;
        const scaleP = 0.96 + Math.sin(this.elapsedSec * 5.0 + m.id) * 0.06;
        if (floorRing) {
          floorRing.scale.set(scaleP, scaleP, 1);
          (floorRing.material as THREE.MeshBasicMaterial).opacity = 0.65 + pulse * 0.32;
        }
        if (bodyRing) {
          bodyRing.scale.set(0.92 * scaleP, 1.24 * scaleP, 1);
          (bodyRing.material as THREE.MeshBasicMaterial).opacity =
            m.bombTeleportCooldown <= 0 ? 0.55 + pulse * 0.38 : 0.3;
        }
        if (shell) {
          (shell.material as THREE.MeshBasicMaterial).opacity = 0.08 + pulse * 0.1;
        }
      }

      const mc = Math.round(m.x);
      const mr = Math.round(m.z);

      // Wild animals strictly obey movement laws: NO passing through walls, bricks, bombs, or flames
      const isCellPassable = (col: number, row: number): boolean => {
        if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return false;
        if (this.grid[row][col] !== 'empty') return false;
        if (this.bombs.some((b) => b.col === col && b.row === row)) {
          return false;
        }
        return this.dangerGrid[row]?.[col] !== 2;
      };

      // Find nearest visible combatant to hunt
      let nearestTarget: Combatant | null = null;
      let nearestDist = Number.POSITIVE_INFINITY;
      for (const t of aliveTargets) {
        const d = Math.hypot(t.x - m.x, t.z - m.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestTarget = t;
        }
      }

      // Smart BFS pathfinding around walls & crates toward target (or safe tile if in danger)
      const speed = cfg.baseSpeed;
      const nearTileCenter =
        Math.abs(m.x - mc) < 0.1 && Math.abs(m.z - mr) < 0.1;
      const nextTileC = mc + m.dirX;
      const nextTileR = mr + m.dirZ;
      const aheadBlocked = !isCellPassable(nextTileC, nextTileR);
      const standingDanger = this.dangerGrid[mr]?.[mc] > 0;

      if (nearTileCenter || aheadBlocked || standingDanger) {
        let bestDir: [number, number] | null = null;

        // 1. If in bomb danger, BFS to nearest safe tile
        if (standingDanger) {
          const q: Array<{ c: number; r: number; fc: number; fr: number; d: number }> = [];
          const vis = new Set<string>([`${mc},${mr}`]);
          for (const [dx, dz] of dirs) {
            const nc = mc + dx;
            const nr = mr + dz;
            if (isCellPassable(nc, nr)) {
              vis.add(`${nc},${nr}`);
              q.push({ c: nc, r: nr, fc: dx, fr: dz, d: 1 });
            }
          }
          while (q.length > 0) {
            const cur = q.shift()!;
            if (this.dangerGrid[cur.r]?.[cur.c] === 0) {
              bestDir = [cur.fc, cur.fr];
              break;
            }
            if (cur.d >= 6) continue;
            for (const [dx, dz] of dirs) {
              const nc = cur.c + dx;
              const nr = cur.r + dz;
              const k = `${nc},${nr}`;
              if (!vis.has(k) && isCellPassable(nc, nr)) {
                vis.add(k);
                q.push({ c: nc, r: nr, fc: cur.fc, fr: cur.fr, d: cur.d + 1 });
              }
            }
          }
        }

        // 2. Otherwise BFS around walls & bricks toward nearest target
        if (!bestDir && nearestTarget) {
          const tc = Math.round(nearestTarget.x);
          const tr = Math.round(nearestTarget.z);
          const q: Array<{ c: number; r: number; fc: number; fr: number; d: number }> = [];
          const vis = new Set<string>([`${mc},${mr}`]);
          for (const [dx, dz] of dirs) {
            const nc = mc + dx;
            const nr = mr + dz;
            if (isCellPassable(nc, nr)) {
              vis.add(`${nc},${nr}`);
              q.push({ c: nc, r: nr, fc: dx, fr: dz, d: 1 });
            }
          }
          while (q.length > 0) {
            const cur = q.shift()!;
            if (cur.c === tc && cur.r === tr) {
              bestDir = [cur.fc, cur.fr];
              break;
            }
            if (cur.d >= 12) continue;
            for (const [dx, dz] of dirs) {
              const nc = cur.c + dx;
              const nr = cur.r + dz;
              const k = `${nc},${nr}`;
              if (!vis.has(k) && isCellPassable(nc, nr)) {
                vis.add(k);
                q.push({ c: nc, r: nr, fc: cur.fc, fr: cur.fr, d: cur.d + 1 });
              }
            }
          }
        }

        // 3. Fallback: pick passable neighbor minimizing distance & avoiding imminent fuses
        if (!bestDir) {
          let bestScore = -Infinity;
          for (const [dx, dz] of dirs) {
            const nc = mc + dx;
            const nr = mr + dz;
            if (!isCellPassable(nc, nr)) continue;

            let score = 0;
            const fuse = this.dangerFuseGrid[nr]?.[nc] ?? Infinity;
            if (this.dangerGrid[nr]?.[nc] === 0) score += 22;
            else if (fuse < 0.9) score -= 45;
            else score -= 8;

            if (nearestTarget) {
              const distNow = Math.hypot(nearestTarget.x - mc, nearestTarget.z - mr);
              const distNext = Math.hypot(nearestTarget.x - nc, nearestTarget.z - nr);
              score += (distNow - distNext) * 14;
            }
            if (dx === m.dirX && dz === m.dirZ) score += 1.5;
            score += Math.random() * 0.4;

            if (score > bestScore) {
              bestScore = score;
              bestDir = [dx, dz];
            }
          }
        }

        if (bestDir) {
          m.dirX = bestDir[0];
          m.dirZ = bestDir[1];
        } else {
          m.dirX = 0;
          m.dirZ = 0;
        }
      }

      // Strict lane-aligned solid movement (align perpendicular axis to tile center first, never clip corners!)
      let isMoving = false;
      if (m.dirX !== 0) {
        const alignDz = mr - m.z;
        if (Math.abs(alignDz) > 0.04) {
          const stepAlign = Math.sign(alignDz) * Math.min(Math.abs(alignDz), speed * dt);
          m.z += stepAlign;
          isMoving = true;
        } else {
          m.z = mr;
          const stepX = m.dirX * speed * dt;
          const nextX = THREE.MathUtils.clamp(m.x + stepX, 0, GRID_COLS - 1);
          const leadCol = Math.round(nextX + Math.sign(m.dirX) * 0.38);
          if (isCellPassable(leadCol, mr)) {
            m.x = nextX;
            isMoving = true;
          } else {
            m.x = mc;
          }
        }
      } else if (m.dirZ !== 0) {
        const alignDx = mc - m.x;
        if (Math.abs(alignDx) > 0.04) {
          const stepAlign = Math.sign(alignDx) * Math.min(Math.abs(alignDx), speed * dt);
          m.x += stepAlign;
          isMoving = true;
        } else {
          m.x = mc;
          const stepZ = m.dirZ * speed * dt;
          const nextZ = THREE.MathUtils.clamp(m.z + stepZ, 0, GRID_ROWS - 1);
          const leadRow = Math.round(nextZ + Math.sign(m.dirZ) * 0.38);
          if (isCellPassable(mc, leadRow)) {
            m.z = nextZ;
            isMoving = true;
          } else {
            m.z = mr;
          }
        }
      }

      m.walkPhase += dt * speed * (isMoving ? 3.2 : 1.0);
      m.rig.root.position.set(tileToWorldX(m.x), 0, tileToWorldZ(m.z));
      if (m.dirX !== 0 || m.dirZ !== 0) {
        m.rig.root.rotation.y = Math.atan2(m.dirX, m.dirZ);
      }
      m.shadow.position.set(tileToWorldX(m.x), 0.015, tileToWorldZ(m.z));
      animateMonsterRig(m.rig, m.walkPhase, isMoving);

      // Wild animal bomb-teleport ability (15s cooldown): bumps bomb -> teleports 1..8 tiles randomly
      this.tryAnimalTeleportBomb(m);

      // Wild animals strictly pursue and touch combatants (never place bombs)
      for (const c of this.combatants) {
        if (!c.alive || c.invulnTimer > 0 || c.monsterTouchInvulnTimer > 0) continue;
        if (Math.hypot(c.x - m.x, c.z - m.z) < 0.62) {
          this.applyMonsterTouchDamage(c);
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(tileToWorldX(p.x), 0.45, tileToWorldZ(p.z));
      p.mesh.rotation.x += dt * 8;

      const c = Math.round(p.x);
      const r = Math.round(p.z);
      let remove = p.life <= 0 || c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS;

      if (!remove) {
        if (this.grid[r][c] === 'wall') {
          remove = true;
        } else if (this.grid[r][c] === 'crate') {
          this.destroyCrate(c, r);
          remove = true;
        } else {
          for (const target of this.combatants) {
            if (
              target.alive &&
              target.id !== p.ownerId &&
              Math.hypot(target.x - p.x, target.z - p.z) < 0.55
            ) {
              target.stunTimer = 1.5;
              soundEngine.playDamage(false);
              remove = true;
              break;
            }
          }
        }
      }

      if (remove) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateBombs(dt: number): void {
    const cratesBrokenThisTick = new Set<string>();
    const itemsDestroyedThisTick = new Set<string>();
    const preExistingPowerUpKeys = new Set(
      this.powerUps.map((p) => `${p.col},${p.row}`)
    );
    const preExistingEggKeys = new Set(
      this.eggs.map((e) => `${e.col},${e.row}`)
    );

    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.fuse -= dt;

      if (b.mesh.position.y > 0) {
        b.mesh.position.y = Math.max(
          0,
          b.mesh.position.y - dt * (b.isRain ? 16 : 9.5)
        );
      }

      // Throb animation before detonation
      const urgency = b.fuse < 0.9 ? 24 : 14;
      const pulse = 1 + Math.sin(this.elapsedSec * urgency) * 0.09;
      b.mesh.scale.set(pulse, 2 - pulse * 0.95, pulse);
      const spark = b.mesh.getObjectByName('spark');
      if (spark) {
        const spScale = 0.8 + Math.random() * 0.65;
        spark.scale.setScalar(spScale);
      }

      if (b.fuse <= 0) {
        this.detonateBomb(
          i,
          cratesBrokenThisTick,
          itemsDestroyedThisTick,
          preExistingPowerUpKeys,
          preExistingEggKeys
        );
      }
    }
  }

  private destroyPowerUpAt(col: number, row: number): boolean {
    let removed = false;
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      if (this.powerUps[i].col === col && this.powerUps[i].row === row) {
        this.scene.remove(this.powerUps[i].mesh);
        this.powerUps.splice(i, 1);
        removed = true;
      }
    }
    return removed;
  }

  private destroyEggAt(col: number, row: number): boolean {
    let removed = false;
    for (let i = this.eggs.length - 1; i >= 0; i--) {
      if (this.eggs[i].col === col && this.eggs[i].row === row) {
        this.scene.remove(this.eggs[i].mesh);
        this.eggs.splice(i, 1);
        removed = true;
      }
    }
    return removed;
  }

  private detonateBomb(
    index: number,
    cratesBrokenThisTick: Set<string>,
    itemsDestroyedThisTick: Set<string>,
    preExistingPowerUpKeys: Set<string>,
    preExistingEggKeys: Set<string>
  ): void {
    const b = this.bombs[index];
    this.bombs.splice(index, 1);
    this.scene.remove(b.mesh);
    this.scene.remove(b.shadow);

    if (b.ownerId) {
      const owner = this.combatants.find((c) => c.id === b.ownerId);
      if (owner) owner.activeBombs = Math.max(0, owner.activeBombs - 1);
    }

    soundEngine.playBombExplode(b.isRain ? 1.25 : 1.0);

    const centerKey = `${b.col},${b.row}`;
    let destroyedAtCenter = false;
    if (preExistingPowerUpKeys.has(centerKey)) {
      if (this.destroyPowerUpAt(b.col, b.row)) {
        destroyedAtCenter = true;
      }
    }
    if (preExistingEggKeys.has(centerKey)) {
      if (this.destroyEggAt(b.col, b.row)) {
        destroyedAtCenter = true;
      }
    }
    if (destroyedAtCenter) {
      itemsDestroyedThisTick.add(centerKey);
    }

    const cells: Array<[number, number]> = [[b.col, b.row]];

    const traceDir = (dx: number, dz: number): number => {
      let reach = 0;
      for (let step = 1; step <= b.range; step++) {
        const nc = b.col + dx * step;
        const nr = b.row + dz * step;
        if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) break;

        // Fixed blocks (walls) strictly stop all blasts
        if (this.grid[nr][nc] === 'wall') break;

        const cellKey = `${nc},${nr}`;
        if (this.grid[nr][nc] === 'crate' || cratesBrokenThisTick.has(cellKey)) {
          if (this.grid[nr][nc] === 'crate') {
            cratesBrokenThisTick.add(cellKey);
            this.destroyCrate(nc, nr);
          }
          cells.push([nc, nr]);
          reach = step;
          break; // Stop immediately after hitting 1 destructible brick
        }

        // Pre-existing power-ups and monster eggs block the flame just like a brick:
        // destroys only this item/egg and does NOT pierce to an adjacent item!
        const hasHitPowerUp =
          preExistingPowerUpKeys.has(cellKey) &&
          this.powerUps.some((p) => p.col === nc && p.row === nr);
        const hasHitEgg =
          preExistingEggKeys.has(cellKey) &&
          this.eggs.some((e) => e.col === nc && e.row === nr);
        if (itemsDestroyedThisTick.has(cellKey) || hasHitPowerUp || hasHitEgg) {
          if (hasHitPowerUp) this.destroyPowerUpAt(nc, nr);
          if (hasHitEgg) this.destroyEggAt(nc, nr);
          itemsDestroyedThisTick.add(cellKey);
          cells.push([nc, nr]);
          reach = step;
          break;
        }

        cells.push([nc, nr]);
        reach = step;

        // Chain-react any bomb along this unobstructed arm
        const chainIdx = this.bombs.findIndex(
          (other) => other.col === nc && other.row === nr
        );
        if (chainIdx !== -1) {
          this.bombs[chainIdx].fuse = Math.min(this.bombs[chainIdx].fuse, 0.04);
        }
      }
      return reach;
    };

    const rightReach = traceDir(1, 0);
    const leftReach = traceDir(-1, 0);
    const downReach = traceDir(0, 1);
    const upReach = traceDir(0, -1);

    this.spawnSeamlessFlameCross(
      b.col,
      b.row,
      leftReach,
      rightReach,
      upReach,
      downReach,
      cells,
      b.ownerId
    );
  }

  private destroyCrate(col: number, row: number): void {
    const key = `${col},${row}`;
    this.grid[row][col] = 'empty';
    const mesh = this.crateMeshes.get(key);
    if (mesh) {
      this.scene.remove(mesh);
      this.crateMeshes.delete(key);
    }
    const pType = this.hiddenPowerUps.get(key);
    if (pType) {
      this.hiddenPowerUps.delete(key);
      this.spawnPowerUp(pType, col, row, 0);
    }
  }

  private spawnSeamlessFlameCross(
    centerCol: number,
    centerRow: number,
    leftReach: number,
    rightReach: number,
    upReach: number,
    downReach: number,
    cells: Array<[number, number]>,
    ownerId: string | null
  ): void {
    const group = new THREE.Group();

    const edgeMat = new THREE.MeshBasicMaterial({
      map: this.flameTex,
      transparent: true,
      alphaTest: 0.06,
      opacity: 0.98,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.96,
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    const addBeam = (
      cx: number,
      cz: number,
      span: number,
      horizontal: boolean
    ) => {
      const length = Math.max(0.84, span - 0.06);
      const half = Math.max(0.28, (span - 0.24) * 0.5);

      const armGroup = new THREE.Group();
      armGroup.position.set(cx, 0, cz);
      if (!horizontal) {
        armGroup.rotation.y = Math.PI / 2;
      }

      // Soft scorching ground glow carpet under the beam
      const glow = new THREE.Mesh(this.unitBoxGeo, glowMat);
      glow.position.y = 0.03;
      glow.scale.set(span - 0.04, 0.04, 0.92);
      armGroup.add(glow);

      // Serrated fiery stream plane flat across floor
      const groundRibbon = new THREE.Mesh(this.flamePlaneGeo, edgeMat);
      groundRibbon.rotation.x = -Math.PI / 2;
      groundRibbon.position.y = 0.08;
      groundRibbon.scale.set(length, 0.98, 1);
      armGroup.add(groundRibbon);

      // Tilted 3D serrated flame crest running along edge facing camera
      const crestRibbon = new THREE.Mesh(this.flamePlaneGeo, edgeMat);
      crestRibbon.rotation.x = -Math.PI * 0.24;
      crestRibbon.position.y = 0.22;
      crestRibbon.scale.set(length, 0.88, 1);
      armGroup.add(crestRibbon);

      // Continuous blazing white-yellow plasma core inside beam
      const core = new THREE.Mesh(this.unitBoxGeo, coreMat);
      core.position.y = 0.16;
      core.scale.set(Math.max(0.55, span - 0.26), 0.16, 0.28);
      armGroup.add(core);

      // Tapered fiery caps at the two tips
      for (const s of [-1, 1]) {
        const cap = new THREE.Mesh(this.unitCylGeo, coreMat);
        cap.position.set(s * half, 0.16, 0);
        cap.scale.set(0.28, 0.16, 0.28);
        armGroup.add(cap);
      }

      group.add(armGroup);
    };

    const hCols = leftReach + rightReach + 1;
    const hCenterX = tileToWorldX(centerCol + (rightReach - leftReach) * 0.5);
    const vRows = upReach + downReach + 1;
    const vCenterZ = tileToWorldZ(centerRow + (downReach - upReach) * 0.5);
    const centerX = tileToWorldX(centerCol);
    const centerZ = tileToWorldZ(centerRow);

    addBeam(hCenterX, centerZ, hCols, true);
    if (upReach > 0 || downReach > 0) {
      addBeam(centerX, vCenterZ, vRows, false);
    }

    // Blazing central star core burst
    const centerHub = new THREE.Mesh(this.unitCylGeo, coreMat);
    centerHub.position.set(centerX, 0.22, centerZ);
    centerHub.scale.set(0.58, 0.24, 0.58);
    group.add(centerHub);

    // Fast animated embers swirling along every blasted tile
    const sparks: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; offset: number }> = [];
    for (let idx = 0; idx < cells.length; idx++) {
      const [sc, sr] = cells[idx];
      const sp = new THREE.Mesh(this.sparkGeo, coreMat);
      const bx = tileToWorldX(sc);
      const bz = tileToWorldZ(sr);
      sp.position.set(bx, 0.3, bz);
      group.add(sp);
      sparks.push({ mesh: sp, baseX: bx, baseZ: bz, offset: idx * 0.41 });
    }

    this.scene.add(group);

    this.flames.push({
      cells,
      ownerId,
      timer: FLAME_DURATION_SEC,
      group,
      edgeMat,
      coreMat,
      glowMat,
      sparks,
      seed: Math.random() * 10,
    });
  }

  private updateFlames(dt: number): void {
    // Animate fast running flame edge texture continuously during the snappy 0.3s burst
    if (this.flames.length > 0 && this.flameTex) {
      this.flameTex.offset.x = (this.flameTex.offset.x - dt * 7.8) % 1;
    }

    for (let i = this.flames.length - 1; i >= 0; i--) {
      const f = this.flames[i];
      f.timer -= dt;
      const lifeRatio = Math.max(0, f.timer / FLAME_DURATION_SEC);
      const age = FLAME_DURATION_SEC - f.timer;

      // Instant burst in, crisp running flame for 0.3s, snappy clean fade
      const fade = lifeRatio < 0.25 ? lifeRatio / 0.25 : 1;
      const pulse = 0.96 + Math.sin(this.elapsedSec * 42 + f.seed) * 0.07;
      f.group.scale.y = (age < 0.03 ? 0.72 + (age / 0.03) * 0.36 : pulse) * (0.45 + 0.55 * fade);

      f.edgeMat.opacity = 0.98 * fade;
      f.coreMat.opacity = 0.96 * fade;
      f.glowMat.opacity = 0.45 * fade;

      f.sparks.forEach((sp) => {
        const cyc = (age * 2.8 + sp.offset + f.seed) % 1;
        const ang = age * 7 + sp.offset * 3;
        sp.mesh.position.set(
          sp.baseX + Math.cos(ang) * 0.26,
          0.18 + cyc * 0.56,
          sp.baseZ + Math.sin(ang) * 0.26
        );
        sp.mesh.scale.setScalar((1 - cyc * 0.65) * fade);
      });

      // Damage Combatants strictly inside any tile covered by this flame cross
      for (const c of this.combatants) {
        if (!c.alive || c.invulnTimer > 0) continue;
        const hit = f.cells.some(
          ([fc, fr]) => Math.abs(c.x - fc) < 0.48 && Math.abs(c.z - fr) < 0.48
        );
        if (hit) {
          this.applyBombHitDamage(c, f.ownerId);
        }
      }

      // Kill Animals -> randomly either turn into a Mount Egg OR drop 4 items at 4 map positions
      for (let mi = this.monsters.length - 1; mi >= 0; mi--) {
        const m = this.monsters[mi];
        const hit = f.cells.some(
          ([fc, fr]) => Math.abs(m.x - fc) < 0.58 && Math.abs(m.z - fr) < 0.58
        );
        if (hit) {
          const ec = Math.round(m.x);
          const er = Math.round(m.z);
          const animalName = MONSTER_SPECIES[m.speciesId].name;
          this.scene.remove(m.rig.root);
          this.scene.remove(m.shadow);
          this.monsters.splice(mi, 1);
          soundEngine.playMonsterCry(m.speciesId);
          if (Math.random() < 0.5) {
            this.spawnEgg(m.speciesId, ec, er);
            this.showAnnouncement(
              `Hạ gục ${animalName}! Biến thành Trứng Thú Cưỡi!`,
              2.6
            );
          } else {
            this.dropRandomMapPowerUps(4, 2.0);
            this.showAnnouncement(
              `Hạ gục ${animalName}! Rơi 4 vật phẩm ngẫu nhiên trên bản đồ!`,
              2.6
            );
          }
        }
      }

      if (f.timer <= 0) {
        this.scene.remove(f.group);
        f.edgeMat.dispose();
        f.coreMat.dispose();
        f.glowMat.dispose();
        this.flames.splice(i, 1);
      }
    }
  }

  private applyMonsterTouchDamage(c: Combatant): void {
    c.hp -= 1;
    soundEngine.playDamage(false);
    if (c.hp <= 0) {
      this.eliminateCombatant(c, null);
      return;
    }

    c.monsterTouchInvulnTimer = 10.0;
    if (c.isPlayer) {
      this.showAnnouncement(
        'Bị thú đụng trúng! Mất 50% máu — chớp nháy miễn chạm thú trong 10 giây!',
        2.8
      );
    }
  }

  private applyBombHitDamage(c: Combatant, attackerId: string | null): void {
    if (c.hasArmor) {
      // Armor protects 1 bomb explosion (does not stack)
      c.hasArmor = false;
      c.invulnTimer = 1.5;
      soundEngine.playDamage(true);
      if (c.isPlayer) {
        this.showAnnouncement('Giáp hộ thân đã đỡ 1 lần nổ bom cho bạn!', 2.5);
      }
      return;
    }

    if (c.mountMesh) {
      // Dismount absorbs blast!
      this.scene.remove(c.mountMesh.root);
      c.mountMesh = null;
      c.mountId = null;
      c.mountSkillCooldown = 0;
      c.mountSkillActiveTime = 0;
      c.invulnTimer = 1.4;
      soundEngine.playDamage(true);
      if (c.isPlayer) {
        this.showAnnouncement('Thú cưỡi đã đỡ đòn bom giúp bạn!', 2.2);
      }
      return;
    }

    c.hp = 0;
    this.eliminateCombatant(c, attackerId);
  }

  private eliminateCombatant(c: Combatant, attackerId: string | null): void {
    if (!c.alive) return;
    c.alive = false;
    this.eliminationCounter++;
    c.eliminatedOrder = this.eliminationCounter;
    c.eliminatedAtSec = this.elapsedSec;
    this.scene.remove(c.rig.root);
    this.scene.remove(c.shadow);
    if (c.mountMesh) {
      this.scene.remove(c.mountMesh.root);
      c.mountMesh = null;
    }

    if (attackerId && attackerId !== c.id) {
      const killer = this.combatants.find((k) => k.id === attackerId);
      if (killer) killer.kills++;
    }

    soundEngine.playElimination();
    this.showAnnouncement(`${c.name} đã bị loại!`, 2.2);
  }

  private spawnEgg(speciesId: MonsterSpeciesId, col: number, row: number): void {
    let spawnCol = THREE.MathUtils.clamp(col, 0, GRID_COLS - 1);
    let spawnRow = THREE.MathUtils.clamp(row, 0, GRID_ROWS - 1);
    if (this.grid[spawnRow]?.[spawnCol] !== 'empty') {
      let bestDist = Number.POSITIVE_INFINITY;
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          if (this.grid[r][c] === 'empty') {
            const d = Math.hypot(c - col, r - row);
            if (d < bestDist) {
              bestDist = d;
              spawnCol = c;
              spawnRow = r;
            }
          }
        }
      }
    }
    const mesh = buildEggMesh(speciesId);
    mesh.position.set(tileToWorldX(spawnCol), 0, tileToWorldZ(spawnRow));
    this.scene.add(mesh);
    this.eggs.push({
      id: this.nextEntityId++,
      speciesId,
      col: spawnCol,
      row: spawnRow,
      age: 0,
      mesh,
    });
  }

  private spawnPowerUp(
    type: PowerUpType,
    col: number,
    row: number,
    dropHeight: number
  ): void {
    const mesh = buildPowerUpMesh(type);
    // Keep square tile border pinned flat on ground tile (y = 0) so 2.5D perspective never shifts the tile
    mesh.position.set(tileToWorldX(col), 0, tileToWorldZ(row));
    const spinner = mesh.getObjectByName('spinner');
    if (spinner && dropHeight > 0) {
      spinner.position.y = 0.42 + dropHeight;
    }
    this.scene.add(mesh);
    this.powerUps.push({
      id: this.nextEntityId++,
      type,
      col,
      row,
      age: 0,
      dropHeight,
      mesh,
    });
  }

  private updateEggsAndPowerUps(dt: number): void {
    // Eggs: anyone can pick up & clear an Egg; mounts hatch only if combatant has no Armor or Mount yet (no stacking)
    for (let i = this.eggs.length - 1; i >= 0; i--) {
      const e = this.eggs[i];
      e.age += dt;
      const eggBody = e.mesh.children[0];
      if (eggBody) {
        eggBody.position.y = 0.4 + Math.abs(Math.sin(e.age * 3.5)) * 0.14;
        eggBody.rotation.y = Math.sin(e.age * 2.5) * 0.45;
      }
      const eggGlow = e.mesh.getObjectByName('glowRim');
      if (eggGlow) {
        eggGlow.scale.setScalar(1 + Math.sin(e.age * 6) * 0.055);
      }

      for (const c of this.combatants) {
        if (!c.alive) continue;
        const onEggTile =
          Math.hypot(c.x - e.col, c.z - e.row) < 0.72 ||
          (Math.round(c.x) === e.col && Math.round(c.z) === e.row);
        if (!onEggTile) continue;

        this.scene.remove(e.mesh);
        this.eggs.splice(i, 1);

        if (c.hasArmor || c.mountMesh) {
          soundEngine.playPickup('armor_shield');
          if (c.isPlayer) {
            this.showAnnouncement(
              'Nhặt bỏ Trứng Thú Cưỡi (đã có lớp bảo vệ, không cộng dồn)!',
              2.2
            );
          }
          break;
        }

        const mountSpecies = e.speciesId;
        c.mountId = mountSpecies;
        c.mountMesh = buildMonsterMesh(mountSpecies);
        c.mountMesh.root.scale.setScalar(1.22);
        c.mountMesh.root.position.set(tileToWorldX(c.x), 0, tileToWorldZ(c.z));
        this.scene.add(c.mountMesh.root);
        c.mountSkillCooldown = 0;
        c.mountSkillActiveTime = 0;

        soundEngine.playEggHatch();
        const cfg = MONSTER_SPECIES[mountSpecies];
        this.showAnnouncement(
          `${c.name} đã cưỡi ${cfg.name} (${cfg.skillName})!`,
          2.8
        );
        break;
      }
    }

    // Power-ups: anyone can always pick up & clear any item on the map; excess HP/armor/gloves discard without stacking
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const p = this.powerUps[i];
      p.age += dt;
      if (p.dropHeight > 0) {
        p.dropHeight = Math.max(0, p.dropHeight - dt * 8.0);
      }
      const glowRim = p.mesh.getObjectByName('glowRim');
      if (glowRim) {
        glowRim.scale.setScalar(1 + Math.sin(p.age * 6) * 0.055);
      }
      const spinner = p.mesh.getObjectByName('spinner');
      if (spinner) {
        spinner.rotation.y = Math.sin(p.age * 2.4) * 0.48;
        spinner.position.y = 0.42 + Math.sin(p.age * 3.5) * 0.07 + p.dropHeight;
      }

      for (const c of this.combatants) {
        if (!c.alive) continue;
        const onTile =
          Math.hypot(c.x - p.col, c.z - p.row) < 0.72 ||
          (Math.round(c.x) === p.col && Math.round(c.z) === p.row);
        if (p.dropHeight < 1.35 && onTile) {
          let customMessage: string | null = null;
          if (p.type === 'extra_bomb') {
            c.bombMax = Math.min(6, c.bombMax + 1);
          } else if (p.type === 'flame_up') {
            c.bombRange = Math.min(6, c.bombRange + 1);
          } else if (p.type === 'speed_shoe') {
            c.speedTier = Math.min(2, c.speedTier + 1);
          } else if (p.type === 'throw_glove') {
            if (!c.hasGlove) c.hasGlove = true;
            else customMessage = 'Nhặt bỏ Bao Tay (đã trang bị sẵn)!';
          } else if (p.type === 'armor_shield') {
            // Strict non-stacking rule: only 1 armor OR 1 mount total! Pick up & discard if already protected
            if (!c.hasArmor && !c.mountMesh) c.hasArmor = true;
            else customMessage = 'Nhặt bỏ Áo Giáp (đã có lớp bảo vệ, không cộng dồn)!';
          } else if (p.type === 'medkit') {
            if (c.hp < 2) {
              c.hp = 2; // Heals 50% (restores half-bar back to full) when injured
            } else {
              customMessage = 'Nhặt bỏ Trái Tim (máu đã đầy, không cộng thêm)!';
            }
          }

          soundEngine.playPickup(p.type);
          this.scene.remove(p.mesh);
          this.powerUps.splice(i, 1);
          if (c.isPlayer) {
            const labels: Record<PowerUpType, string> = {
              extra_bomb: '+1 Bom đặt cùng lúc!',
              flame_up: '+1 Ô tia lửa bom!',
              speed_shoe: 'Nhặt Giày Chạy Nhanh!',
              throw_glove: 'Nhặt Bao Tay Ném Bom (nhấn F để ném)!',
              armor_shield: 'Nhặt Áo Giáp (chống 1 lần nổ)!',
              medkit: 'Nhặt Trái Tim: Hồi phục 50% máu!',
            };
            this.showAnnouncement(customMessage ?? labels[p.type], 2.0);
          }
          break;
        }
      }
    }
  }

  private updateCamera(_dt: number): void {
    // Locked 2.5D Boom Online overhead view — zero camera shake or sway
  }

  private checkMatchVictory(): void {
    const aliveList = this.combatants.filter((c) => c.alive);
    // Strict rule: match only ends when 1 (or 0 in simultaneous explosion) survivors remain
    if (aliveList.length > 1) return;

    this.matchEnded = true;
    this.paused = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.stopMusic();

    const SIMULTANEOUS_WINDOW_SEC = 0.14;
    const sorted = [...this.combatants].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (Math.abs(a.eliminatedAtSec - b.eliminatedAtSec) > SIMULTANEOUS_WINDOW_SEC) {
        return b.eliminatedAtSec - a.eliminatedAtSec;
      }
      return b.eliminatedOrder - a.eliminatedOrder;
    });

    // Cluster dead combatants who died in the exact same turn/blast wave
    const placements = new Map<string, { placement: number; isTied: boolean; goldReward: number }>();
    let isDraw = false;

    if (aliveList.length === 0) {
      // Check how many of the final survivors died simultaneously in the last wave
      const maxDeathTime = sorted[0].eliminatedAtSec;
      const finalWave = sorted.filter(
        (c) => Math.abs(c.eliminatedAtSec - maxDeathTime) <= SIMULTANEOUS_WINDOW_SEC
      );

      if (finalWave.length === this.combatants.length) {
        // All 4 bombed out in one turn -> Replay Draw (0 gold, play again!)
        isDraw = true;
        sorted.forEach((c) => {
          placements.set(c.id, { placement: 1, isTied: true, goldReward: 0 });
        });
      } else if (finalWave.length >= 2) {
        // Final 2+ survivors died together in 1 turn -> Everyone in final wave ties for #2 (+20 gold each!)
        finalWave.forEach((c) => {
          placements.set(c.id, { placement: 2, isTied: true, goldReward: 20 });
        });
        let nextRank = 2 + finalWave.length;
        for (const c of sorted) {
          if (!placements.has(c.id)) {
            const rank = nextRank++;
            placements.set(c.id, {
              placement: rank,
              isTied: false,
              goldReward: rank === 3 ? 5 : 0,
            });
          }
        }
      } else {
        // Single latest death ranks #2 (+20 gold), #3 (+5 gold), fallback
        sorted.forEach((c, idx) => {
          const place = idx + 1;
          placements.set(c.id, {
            placement: place,
            isTied: false,
            goldReward: place === 1 ? 50 : place === 2 ? 20 : place === 3 ? 5 : 0,
          });
        });
      }
    } else {
      // Exactly 1 survivor wins #1 (+50 gold); remaining ranked with simultaneous-death ties
      const survivor = aliveList[0];
      placements.set(survivor.id, { placement: 1, isTied: false, goldReward: 50 });

      const deadList = sorted.filter((c) => !c.alive);
      let idx = 0;
      let currentRank = 2;
      while (idx < deadList.length) {
        const anchorTime = deadList[idx].eliminatedAtSec;
        const group = [deadList[idx]];
        let j = idx + 1;
        while (
          j < deadList.length &&
          Math.abs(deadList[j].eliminatedAtSec - anchorTime) <= SIMULTANEOUS_WINDOW_SEC
        ) {
          group.push(deadList[j]);
          j++;
        }
        const tied = group.length > 1;
        const reward = currentRank === 2 ? 20 : currentRank === 3 ? 5 : 0;
        group.forEach((g) => {
          placements.set(g.id, { placement: currentRank, isTied: tied, goldReward: reward });
        });
        currentRank += group.length;
        idx = j;
      }
    }

    const player = this.combatants.find((c) => c.isPlayer)!;
    const playerRes = placements.get(player.id)!;

    const summary: MatchSummary = {
      mapName: this.map.name,
      durationSec: Math.round(this.elapsedSec),
      bombRainTriggered: this.bombRainActive,
      isDraw,
      playerGoldBefore: this.profile.gold,
      playerGoldAfter: this.profile.gold + playerRes.goldReward,
      results: sorted.map((r) => {
        const meta = placements.get(r.id)!;
        return {
          id: r.id,
          name: r.name,
          gender: r.gender,
          isPlayer: r.isPlayer,
          placement: meta.placement,
          isTied: meta.isTied,
          kills: r.kills,
          goldReward: meta.goldReward,
          alive: r.alive,
        };
      }),
    };

    this.renderer.render(this.scene, this.camera);
    this.emitHudState();
    this.callbacks.onMatchEnd(summary);
  }

  private emitHudState(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    const tags: ScreenOverlayTag[] = this.combatants.map((c) => {
      if (!c.alive) {
        return {
          id: c.id,
          name: c.name,
          isPlayer: c.isPlayer,
          hp: 0,
          hasArmor: false,
          mountName: null,
          invisible: false,
          screenX: 0,
          screenY: 0,
          visible: false,
        };
      }
      const isInvis =
        c.mountId === 'cat' && c.mountSkillActiveTime > 0;
      _projVec.set(
        tileToWorldX(c.x),
        c.mountMesh ? (c.hasTitle ? 2.68 : 2.15) : c.hasTitle ? 2.25 : 1.75,
        tileToWorldZ(c.z)
      );
      _projVec.project(this.camera);
      const sx = (_projVec.x * 0.5 + 0.5) * w;
      const sy = (-_projVec.y * 0.5 + 0.5) * h;

      return {
        id: c.id,
        name: c.name,
        isPlayer: c.isPlayer,
        hp: c.hp,
        hasArmor: c.hasArmor,
        mountName: c.mountId ? MONSTER_SPECIES[c.mountId].name : null,
        invisible: isInvis,
        screenX: sx,
        screenY: sy,
        visible: c.isPlayer || !isInvis,
      };
    });

    this.callbacks.onHudUpdate({
      elapsedSec: this.elapsedSec,
      timeRemainingSec: Math.max(0, MATCH_DURATION_SEC - this.elapsedSec),
      bombRainActive: this.bombRainActive,
      announcement: this.announcement,
      tags,
      combatants: this.combatants.map((c) => ({
        id: c.id,
        name: c.name,
        gender: c.gender,
        isPlayer: c.isPlayer,
        alive: c.alive,
        hp: c.hp,
        hasArmor: c.hasArmor,
        hasGlove: c.hasGlove,
        bombMax: c.bombMax,
        bombRange: c.bombRange,
        speedTier: c.speedTier,
        kills: c.kills,
        mountId: c.mountId,
        mountSkillCooldown: c.mountSkillCooldown,
        mountSkillActiveTime: c.mountSkillActiveTime,
        eliminatedOrder: c.eliminatedOrder,
      })),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
    soundEngine.stopMusic();

    this.disposableTextures.forEach((t) => t.dispose());
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.unitBoxGeo.dispose();
    this.unitCylGeo.dispose();
    this.flamePlaneGeo.dispose();
    this.sparkGeo.dispose();
    this.crateGeo.dispose();
    this.crateMat?.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    this.renderer.dispose();
  }
}
