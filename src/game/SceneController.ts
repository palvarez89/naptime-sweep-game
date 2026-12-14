import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { audioEngine } from './audio';
import {
  applyKickToDiaper,
  applyPacifierSoothe,
  calculateHazardNoiseBurst,
  calculateKickNoiseBurst,
  calculateNoiseRate,
  calculateThrowNoiseBurst,
  canKickDiaper,
  canPickupDiaper,
  checkCreakingPlankTrigger,
  checkSqueakyToyTrigger,
  createInitialUpgrades,
  createThrownDiaper,
  distanceBetween,
  generateCreakingPlanks,
  generateDiapersForNap,
  generateSqueakyToys,
  getCarryCapacity,
  getClearBonus,
  getCurvedKickStrength,
  getDiaperReward,
  getMiniBinCapacity,
  getMoveSpeed,
  getNapDuration,
  getPacifierStats,
  getRollingCartCapacity,
  getRollingCartSpeedFactor,
  getUnseenLevelFeatures,
  hasMiniBinUpgrade,
  hasRollingCartUpgrade,
  isNapVictory,
  purchaseUpgrade,
  resolveCircleAgainstAABBs,
  settleDiaperMountain,
  stepDiaperPhysics,
  tryDepositToKitchenBin,
  tryDepositToMiniBin,
  tryDepositToRollingCart,
  tryDropMiniBin,
  tryPickupWholeMiniBin,
  tryTogglePushRollingCart,
  UPGRADE_CATALOG,
  APARTMENT_OBSTACLES,
} from './logic';
import {
  buildApartmentEnvironment,
  createBathroomMiniBin,
  createCreakingPlankMesh,
  createCribAndBaby,
  createDadModel,
  createFoldedDiaperMesh,
  createKitchenBin,
  createRollingCart,
  createSqueakyToyMesh,
  CreakingPlankRig,
  CribRig,
  DadRig,
  KitchenBinRig,
  MiniBinRig,
  RollingCartRig,
  SqueakyToyRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  BATHROOM_BIN_DOCK_POS,
  BATHROOM_BIN_RADIUS,
  CreakingPlank,
  CRIB_POS,
  DAD_RADIUS,
  DAD_SPAWN_POS,
  DiaperItem,
  DiaperKind,
  EndRunSnapshot,
  GameScreenState,
  HudSnapshot,
  KITCHEN_BIN_POS,
  KITCHEN_BIN_RADIUS,
  LevelFeatureId,
  ROLLING_CART_DOCK_POS,
  ROLLING_CART_RADIUS,
  SqueakyToy,
  UpgradeId,
  UpgradeLevels,
  Vec2,
} from './types';

// Reusable scratch math objects (zero GC in render loop)
const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();

interface ParticleSlot {
  mesh: THREE.Mesh;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface RippleSlot {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  maxAge: number;
  maxScale: number;
}

export interface ControllerCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunEnded: (summary: EndRunSnapshot) => void;
  onUpgradesChange?: (upgrades: UpgradeLevels) => void;
}

export class NaptimeSceneController {
  private container: HTMLElement;
  private callbacks: ControllerCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private isSoftwareGl: boolean;

  private dadRig: DadRig;
  private cribRig: CribRig;
  private kitchenBinRig: KitchenBinRig;
  private miniBinRig: MiniBinRig;
  private rollingCartRig: RollingCartRig;
  private diaperMeshes = new Map<number, THREE.Group>();
  private plankRigs = new Map<number, CreakingPlankRig>();
  private toyRigs = new Map<number, SqueakyToyRig>();

  private particlePool: ParticleSlot[] = [];
  private ripplePool: RippleSlot[] = [];

  private keysHeld = new Set<string>();
  private justPressed = new Set<string>();
  private pointerMoveTarget: { x: number; z: number } | null = null;
  private virtualMoveX = 0;
  private virtualMoveZ = 0;
  private virtualTiptoe = false;

  // Game State
  private screen: GameScreenState = 'title';
  private napLevel = 1;
  private stars = 0;
  private upgrades: UpgradeLevels = createInitialUpgrades();

  private dadX = DAD_SPAWN_POS.x;
  private dadZ = DAD_SPAWN_POS.z;
  private dadFacing = 0;
  private walkPhase = 0;
  private dadSquash = 0;
  private dadSpeedNow = 0;

  private floorDiapers: DiaperItem[] = [];
  private nextDiaperId = 1;
  private creakingPlanks: CreakingPlank[] = [];
  private squeakyToys: SqueakyToy[] = [];
  private carriedDiapers = 0; // total carried weight slots
  private carriedKinds: DiaperKind[] = [];
  private miniBinStored = 0;
  private carryingMiniBin = false;
  private miniBinX = BATHROOM_BIN_DOCK_POS.x;
  private miniBinZ = BATHROOM_BIN_DOCK_POS.z;

  private rollingCartStored = 0;
  private pushingCart = false;
  private cartX = ROLLING_CART_DOCK_POS.x;
  private cartZ = ROLLING_CART_DOCK_POS.z;
  private cartFacing = 0;

  private pacifierCharges = 0;
  private hushTimer = 0;
  private blockedBlowoutTimer = 0;
  private containerDepositCooldown = 0;

  private totalDiapersInNap = 4; // total weight in nap
  private blowoutInNap = 0;
  private binnedThisNap = 0;
  private starsEarnedThisNap = 0;

  private timeRemaining = 44;
  private totalNapTime = 44;
  private wakeMeter = 0;
  private simTime = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private stepRippleCooldown = 0;
  private lastHudPushTime = 0;
  private endBeatTimer = 0;
  private pendingEndResult: EndRunSnapshot | null = null;
  private seenLevelFeatures = new Set<LevelFeatureId>();
  private introFeatures: LevelFeatureId[] = [];
  private introOpenedAt = 0;

  private frameId = 0;
  private lastTimestamp = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: ControllerCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    const canvas = document.createElement('canvas');
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';

    const gl =
      (canvas.getContext('webgl2', {
        alpha: false,
        antialias: true,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false,
      }) as WebGL2RenderingContext | null) ??
      (canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        failIfMajorPerformanceCaveat: false,
      }) as WebGL2RenderingContext | null) ??
      (canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        failIfMajorPerformanceCaveat: false,
      }) as WebGLRenderingContext | null);

    if (!gl) {
      throw new Error('WEBGL_CONTEXT_UNAVAILABLE');
    }

    this.isSoftwareGl = (() => {
      try {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      context: gl,
      antialias: !this.isSoftwareGl,
      powerPreference: 'default',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd2c7b6);
    this.scene.fog = new THREE.Fog(0xd2c7b6, 19, 44);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    this.scene.environmentIntensity = 0.45;
    pmremGenerator.dispose();

    const aspect = width / height;
    const initFov = aspect < 1 ? Math.min(62, 42 + (1 - aspect) * 34) : 42;
    this.camera = new THREE.PerspectiveCamera(initFov, aspect, 0.2, 80);
    this.camera.position.set(0.5, 9.8, 10.2);
    this.camera.lookAt(0, 0.4, -0.5);

    this.setupLighting();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    buildApartmentEnvironment(this.scene, this.textures);
    this.cribRig = createCribAndBaby(this.textures.contactShadow);
    this.scene.add(this.cribRig.group);

    this.kitchenBinRig = createKitchenBin(this.textures.contactShadow);
    this.scene.add(this.kitchenBinRig.group);

    this.miniBinRig = createBathroomMiniBin(this.textures.contactShadow);
    this.miniBinRig.group.visible = false;
    this.scene.add(this.miniBinRig.group);

    this.rollingCartRig = createRollingCart(this.textures.contactShadow);
    this.rollingCartRig.group.visible = false;
    this.scene.add(this.rollingCartRig.group);

    this.dadRig = createDadModel(this.textures.contactShadow);
    this.dadRig.group.position.set(this.dadX, 0, this.dadZ);
    this.scene.add(this.dadRig.group);

    this.initPools();
    this.spawnDemoTitleDiapers();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.bindEvents();
    this.registerWindowDebugHandle();

    this.pushHudSnapshot(true);
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0xe4edf7, 0xb5a088, 0.56);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe9cc, 1.05);
    keyLight.position.set(7.5, 13.5, 8.5);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.width = this.isSoftwareGl ? 512 : 1024;
    keyLight.shadow.mapSize.height = this.isSoftwareGl ? 512 : 1024;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 35;
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xcddbee, 0.32);
    rimLight.position.set(-8, 7, -6);
    this.scene.add(rimLight);

    const nightLight = new THREE.PointLight(0xffcb85, 0.9, 6.5, 2);
    nightLight.position.set(-6.1, 0.75, -3.9);
    this.scene.add(nightLight);
  }

  private initPools(): void {
    const pGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xb7d1be,
      roughness: 0.5,
    });
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(pGeo, pMat.clone());
      mesh.visible = false;
      this.scene.add(mesh);
      this.particlePool.push({
        mesh,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
      });
    }

    const rGeo = new THREE.RingGeometry(0.28, 0.34, 28);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xc29e88,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(rGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.ripplePool.push({
        mesh,
        active: false,
        age: 0,
        maxAge: 0.75,
        maxScale: 3.5,
      });
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
  ): void {
    let spawned = 0;
    for (const slot of this.particlePool) {
      if (slot.active) continue;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.35 + Math.random() * 0.25;
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.1 + Math.random() * 1.9;
      slot.vx = Math.cos(angle) * spd;
      slot.vy = 1.6 + Math.random() * 1.8;
      slot.vz = Math.sin(angle) * spd;
      slot.mesh.position.set(x, y, z);
      slot.mesh.scale.setScalar(1);
      (slot.mesh.material as THREE.MeshStandardMaterial).color.setHex(colorHex);
      slot.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnRipple(
    x: number,
    z: number,
    strength: number,
    customHex?: number,
  ): void {
    for (const slot of this.ripplePool) {
      if (slot.active) continue;
      slot.active = true;
      slot.age = 0;
      slot.maxAge = 0.55 + strength * 0.35;
      slot.maxScale = 1.8 + strength * 3.8;
      slot.mesh.position.set(x, 0.03, z);
      slot.mesh.scale.setScalar(0.5);
      (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(
        customHex ?? (strength > 0.55 ? 0xd98a73 : 0xb8a997),
      );
      slot.mesh.visible = true;
      break;
    }
  }

  private spawnDemoTitleDiapers(): void {
    this.clearFloorDiaperMeshes();
    this.clearHazardMeshes();
    this.floorDiapers = generateDiapersForNap(5, () => 0.45);
    this.nextDiaperId =
      Math.max(0, ...this.floorDiapers.map((d) => d.id)) + 1;
    this.syncDiaperMeshes();
  }

  private clearFloorDiaperMeshes(): void {
    for (const mesh of this.diaperMeshes.values()) {
      this.scene.remove(mesh);
    }
    this.diaperMeshes.clear();
  }

  private clearHazardMeshes(): void {
    for (const rig of this.plankRigs.values()) {
      this.scene.remove(rig.group);
    }
    this.plankRigs.clear();
    for (const rig of this.toyRigs.values()) {
      this.scene.remove(rig.group);
    }
    this.toyRigs.clear();
  }

  private syncHazardMeshes(): void {
    this.clearHazardMeshes();
    for (const p of this.creakingPlanks) {
      const rig = createCreakingPlankMesh(p.halfW, p.halfD);
      rig.group.position.set(p.x, 0, p.z);
      this.scene.add(rig.group);
      this.plankRigs.set(p.id, rig);
    }
    for (const t of this.squeakyToys) {
      const rig = createSqueakyToyMesh(t.variant, this.textures.contactShadow);
      rig.group.position.set(t.x, 0, t.z);
      rig.group.rotation.y = t.rotationY;
      this.scene.add(rig.group);
      this.toyRigs.set(t.id, rig);
    }
  }

  private syncDiaperMeshes(): void {
    const activeIds = new Set<number>();
    for (const d of this.floorDiapers) {
      activeIds.add(d.id);
      let mesh = this.diaperMeshes.get(d.id);
      if (!mesh) {
        mesh = createFoldedDiaperMesh(
          d.tintIndex,
          this.textures.contactShadow,
          true,
          d.kind,
        );
        this.scene.add(mesh);
        this.diaperMeshes.set(d.id, mesh);
      }
      mesh.position.set(d.x, d.y, d.z);
      mesh.rotation.set(d.tiltX, d.rotationY, d.tiltZ);
      const shadowMesh = mesh.userData.shadowMesh as THREE.Mesh | undefined;
      if (shadowMesh) {
        shadowMesh.visible = d.y <= 0.04;
      }
      const squash = 1 - d.bounceSquash * 0.28;
      const stretch = 1 + d.bounceSquash * 0.18;
      mesh.scale.set(stretch, squash, stretch);
    }

    for (const [id, mesh] of this.diaperMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.diaperMeshes.delete(id);
      }
    }
  }

  private syncDadCarryVisuals(): void {
    let stackY = 0;
    for (let i = 0; i < this.dadRig.carriedDiapers.length; i++) {
      const stdMesh = this.dadRig.carriedDiapers[i];
      const blowMesh = this.dadRig.carriedBlowoutDiapers[i];
      const show = !this.carryingMiniBin && i < this.carriedKinds.length;
      const isBlowout = show && this.carriedKinds[i] === 'blowout';
      stdMesh.visible = show && !isBlowout;
      blowMesh.visible = show && isBlowout;
      if (show) {
        stdMesh.position.y = stackY;
        blowMesh.position.y = stackY;
        stackY += isBlowout ? 0.165 : 0.125;
      }
    }

    this.dadRig.carriedMiniBin.visible = this.carryingMiniBin;
    for (let i = 0; i < this.dadRig.carriedMiniBinFillMeshes.length; i++) {
      this.dadRig.carriedMiniBinFillMeshes[i].visible =
        this.carryingMiniBin && i < this.miniBinStored;
    }

    const miniBinPurchased = hasMiniBinUpgrade(this.upgrades);
    this.miniBinRig.group.visible = miniBinPurchased && !this.carryingMiniBin;
    this.miniBinRig.group.position.set(this.miniBinX, 0, this.miniBinZ);
    for (let i = 0; i < this.miniBinRig.fillMeshes.length; i++) {
      this.miniBinRig.fillMeshes[i].visible =
        miniBinPurchased && !this.carryingMiniBin && i < this.miniBinStored;
    }

    const cartPurchased = hasRollingCartUpgrade(this.upgrades);
    this.rollingCartRig.group.visible = cartPurchased;
    this.rollingCartRig.dockPad.visible = cartPurchased && !this.pushingCart;
    this.rollingCartRig.group.position.set(this.cartX, 0, this.cartZ);
    this.rollingCartRig.group.rotation.y = this.cartFacing;
    for (let i = 0; i < this.rollingCartRig.fillMeshes.length; i++) {
      this.rollingCartRig.fillMeshes[i].visible =
        cartPurchased && i < this.rollingCartStored;
    }
  }

  public setVirtualInput(x: number, z: number, tiptoe: boolean): void {
    this.virtualMoveX = x;
    this.virtualMoveZ = z;
    this.virtualTiptoe = tiptoe;
    if (Math.hypot(x, z) > 0.05) {
      this.pointerMoveTarget = null;
    }
  }

  public triggerContextAction(): void {
    if (this.screen !== 'playing' || this.pendingEndResult) return;

    const dadPos = { x: this.dadX, z: this.dadZ };
    const cartPurchased = hasRollingCartUpgrade(this.upgrades);
    const miniBinPurchased = hasMiniBinUpgrade(this.upgrades);
    const nearCart =
      cartPurchased &&
      !this.carryingMiniBin &&
      distanceBetween(dadPos, { x: this.cartX, z: this.cartZ }) <=
        ROLLING_CART_RADIUS + 0.3;
    const nearMiniBin =
      miniBinPurchased &&
      !this.carryingMiniBin &&
      !this.pushingCart &&
      distanceBetween(dadPos, { x: this.miniBinX, z: this.miniBinZ }) <=
        BATHROOM_BIN_RADIUS + 0.25;

    if (this.pushingCart || this.carryingMiniBin || nearCart || nearMiniBin) {
      this.justPressed.add('KeyE');
      return;
    }
    if (
      this.upgrades.throw > 0 &&
      !this.carryingMiniBin &&
      this.carriedKinds.length > 0
    ) {
      this.throwCarriedDiaper();
      return;
    }
    if (this.upgrades.kick > 0) {
      this.justPressed.add('Space');
      return;
    }
    if (this.pacifierCharges > 0 && this.wakeMeter > 5) {
      this.triggerPacifierSoothe();
    }
  }

  public throwCarriedDiaper(): boolean {
    if (
      this.screen !== 'playing' ||
      this.pendingEndResult ||
      this.upgrades.throw <= 0 ||
      this.carryingMiniBin ||
      this.pushingCart ||
      this.carriedKinds.length === 0
    ) {
      return false;
    }

    const kind = this.carriedKinds.pop()!;
    const weight = kind === 'blowout' ? 2 : 1;
    this.carriedDiapers = Math.max(0, this.carriedDiapers - weight);

    // Throwing a heavy blowout diaper makes a huge mess and instantly ends the run!
    if (kind === 'blowout') {
      this.dadSquash = 0.4;
      this.hitstopTimer = 0.08;
      this.trauma = 0.48;
      this.wakeMeter = 100;
      audioEngine.playBlowoutSplat();
      this.spawnParticles(this.dadX, 0.72, this.dadZ, 18, 0x9e5635);
      this.spawnParticles(this.dadX, 0.55, this.dadZ, 12, 0xc8744f);
      this.spawnRipple(this.dadX, this.dadZ, 1.0, 0x9e5635);
      this.syncDadCarryVisuals();
      this.triggerEndRun(false, 'blowoutMess');
      return true;
    }

    const dirX = Math.sin(this.dadFacing);
    const dirZ = Math.cos(this.dadFacing);
    const thrown = createThrownDiaper({
      id: this.nextDiaperId++,
      kind,
      dadPos: { x: this.dadX, z: this.dadZ },
      dirX,
      dirZ,
      upgrades: this.upgrades,
    });
    this.floorDiapers.push(thrown);

    const throwNoise = calculateThrowNoiseBurst(thrown, this.upgrades);
    this.wakeMeter = Math.min(100, this.wakeMeter + throwNoise);
    this.dadSquash = 0.24;
    this.trauma = Math.min(1, this.trauma + 0.1);
    audioEngine.playKick();
    this.spawnParticles(thrown.x, 0.55, thrown.z, 5, 0xf4efe6);
    this.spawnRipple(thrown.x, thrown.z, Math.min(1, throwNoise / 8));
    this.syncDadCarryVisuals();
    this.syncDiaperMeshes();

    if (this.wakeMeter >= 100) {
      this.triggerEndRun(false, 'noise');
      return true;
    }
    this.pushHudSnapshot(true);
    return true;
  }

  private dropCarriedDiapersToFloor(): void {
    if (this.carriedKinds.length === 0) {
      this.carriedDiapers = 0;
      return;
    }
    const kindsToDrop = [...this.carriedKinds];
    this.carriedKinds = [];
    this.carriedDiapers = 0;

    const total = kindsToDrop.length;
    for (let i = 0; i < total; i++) {
      const kind = kindsToDrop[i];
      const angle =
        this.dadFacing + Math.PI * 0.65 + (i - (total - 1) / 2) * 0.72 + (Math.random() - 0.5) * 0.25;
      const dist = 0.42 + (i % 2) * 0.14;
      const resolved = resolveCircleAgainstAABBs(
        this.dadX + Math.sin(angle) * dist,
        this.dadZ + Math.cos(angle) * dist,
        0.24,
      );
      const speed = 1.2 + Math.random() * 0.7;
      const dropped: DiaperItem = {
        id: this.nextDiaperId++,
        kind,
        weight: kind === 'blowout' ? 2 : 1,
        x: resolved.x,
        y: 0.45 + i * 0.08,
        z: resolved.z,
        vx: Math.sin(angle) * speed,
        vy: 1.55 + Math.random() * 0.45,
        vz: Math.cos(angle) * speed,
        rotationY: Math.random() * Math.PI * 2,
        tiltX: (Math.random() - 0.5) * 0.28,
        tiltZ: (Math.random() - 0.5) * 0.28,
        spinVel: (Math.random() - 0.5) * 4,
        tintIndex: (this.nextDiaperId + i) % 3,
        kickCooldown: 0.45,
        bounceSquash: 0,
      };
      this.floorDiapers.push(dropped);
    }
    this.syncDiaperMeshes();
  }

  private consumeCarriedKindsForDeposit(depositedWeight: number): void {
    let remaining = depositedWeight;
    while (remaining > 0 && this.carriedKinds.length > 0) {
      const idx = this.carriedKinds.findIndex(
        (k) => (k === 'blowout' ? 2 : 1) <= remaining,
      );
      if (idx === -1) break;
      const kind = this.carriedKinds.splice(idx, 1)[0];
      remaining -= kind === 'blowout' ? 2 : 1;
    }
    this.carriedDiapers = this.carriedKinds.reduce(
      (sum, k) => sum + (k === 'blowout' ? 2 : 1),
      0,
    );
  }

  public triggerPacifierSoothe(): boolean {
    if (this.screen !== 'playing' || this.pendingEndResult) return false;
    const res = applyPacifierSoothe({
      wakeMeter: this.wakeMeter,
      chargesRemaining: this.pacifierCharges,
      upgrades: this.upgrades,
    });
    if (!res.used) return false;

    this.wakeMeter = res.newWakeMeter;
    this.pacifierCharges = res.newCharges;
    this.hushTimer = Math.max(this.hushTimer, res.hushDuration);
    this.dadSquash = 0.22;
    audioEngine.playPacifierSoothe();
    this.spawnParticles(CRIB_POS.x, 0.95, CRIB_POS.z, 14, 0xc3d6c4);
    this.spawnRipple(CRIB_POS.x, CRIB_POS.z, 0.85, 0x8ea894);
    this.pushHudSnapshot(true);
    return true;
  }

  public startNap(resetLevelToCurrent = true): void {
    if (!resetLevelToCurrent) {
      this.napLevel += 1;
    }
    this.screen = 'playing';
    document.body.dataset.state = 'playing';
    this.keysHeld.clear();
    this.justPressed.clear();
    this.pointerMoveTarget = null;
    this.virtualMoveX = 0;
    this.virtualMoveZ = 0;
    this.virtualTiptoe = false;
    this.pendingEndResult = null;
    this.endBeatTimer = 0;

    this.dadX = DAD_SPAWN_POS.x;
    this.dadZ = DAD_SPAWN_POS.z;
    this.dadFacing = 0;
    this.dadSpeedNow = 0;
    this.dadRig.group.position.set(this.dadX, 0, this.dadZ);

    this.carriedDiapers = 0;
    this.carriedKinds = [];
    this.miniBinStored = 0;
    this.carryingMiniBin = false;
    this.miniBinX = BATHROOM_BIN_DOCK_POS.x;
    this.miniBinZ = BATHROOM_BIN_DOCK_POS.z;
    this.rollingCartStored = 0;
    this.pushingCart = false;
    this.cartX = ROLLING_CART_DOCK_POS.x;
    this.cartZ = ROLLING_CART_DOCK_POS.z;
    this.cartFacing = 0;

    this.pacifierCharges = getPacifierStats(this.upgrades).maxCharges;
    this.hushTimer = 0;
    this.blockedBlowoutTimer = 0;
    this.containerDepositCooldown = 0;

    this.binnedThisNap = 0;
    this.starsEarnedThisNap = 0;
    this.wakeMeter = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;

    this.totalNapTime = getNapDuration(this.napLevel, this.upgrades);
    this.timeRemaining = this.totalNapTime;

    this.clearFloorDiaperMeshes();
    this.floorDiapers = generateDiapersForNap(
      this.napLevel,
      Math.random,
      this.upgrades,
    );
    this.nextDiaperId =
      Math.max(0, ...this.floorDiapers.map((d) => d.id)) + 1;
    this.totalDiapersInNap = this.floorDiapers.reduce(
      (sum, d) => sum + d.weight,
      0,
    );
    this.blowoutInNap = this.floorDiapers.filter(
      (d) => d.kind === 'blowout',
    ).length;

    this.creakingPlanks = generateCreakingPlanks(this.napLevel);
    this.squeakyToys = generateSqueakyToys(this.napLevel);

    const unseenFeatures = getUnseenLevelFeatures({
      creakPlankCount: this.creakingPlanks.length,
      squeakyToyCount: this.squeakyToys.length,
      blowoutCount: this.blowoutInNap,
      seenFeatures: this.seenLevelFeatures,
    });
    if (unseenFeatures.length > 0) {
      this.introFeatures = unseenFeatures;
      this.introOpenedAt = performance.now();
      this.screen = 'intro';
      document.body.dataset.state = 'intro';
    } else {
      this.introFeatures = [];
      this.screen = 'playing';
      document.body.dataset.state = 'playing';
    }

    this.syncHazardMeshes();
    this.syncDiaperMeshes();
    this.syncDadCarryVisuals();
    this.pushHudSnapshot(true);
  }

  public confirmLevelIntro(): void {
    if (this.screen !== 'intro') return;
    for (const f of this.introFeatures) {
      this.seenLevelFeatures.add(f);
    }
    this.introFeatures = [];
    this.screen = 'playing';
    document.body.dataset.state = 'playing';
    this.keysHeld.clear();
    this.justPressed.clear();
    this.lastTimestamp = performance.now();
    this.pushHudSnapshot(true);
  }

  public startFreshGame(): void {
    this.napLevel = 1;
    this.stars = 0;
    this.upgrades = createInitialUpgrades();
    this.seenLevelFeatures.clear();
    this.introFeatures = [];
    this.startNap(true);
  }

  public retrySameNap(): void {
    this.startNap(true);
  }

  public startNextNap(): void {
    this.startNap(false);
  }

  public pauseGame(): void {
    if (this.screen !== 'playing' || this.pendingEndResult) return;
    this.screen = 'paused';
    document.body.dataset.state = 'paused';
    this.keysHeld.clear();
    this.justPressed.clear();
    this.virtualMoveX = 0;
    this.virtualMoveZ = 0;
    this.pushHudSnapshot(true);
  }

  public resumeGame(): void {
    if (this.screen !== 'paused') return;
    this.screen = 'playing';
    document.body.dataset.state = 'playing';
    this.keysHeld.clear();
    this.justPressed.clear();
    this.lastTimestamp = performance.now();
    this.pushHudSnapshot(true);
  }

  public returnToTitle(): void {
    this.screen = 'title';
    document.body.dataset.state = 'title';
    this.keysHeld.clear();
    this.justPressed.clear();
    this.virtualMoveX = 0;
    this.virtualMoveZ = 0;
    this.pendingEndResult = null;
    this.seenLevelFeatures.clear();
    this.introFeatures = [];
    this.dadX = DAD_SPAWN_POS.x;
    this.dadZ = DAD_SPAWN_POS.z;
    this.carriedDiapers = 0;
    this.carriedKinds = [];
    this.carryingMiniBin = false;
    this.miniBinStored = 0;
    this.miniBinX = BATHROOM_BIN_DOCK_POS.x;
    this.miniBinZ = BATHROOM_BIN_DOCK_POS.z;
    this.pushingCart = false;
    this.rollingCartStored = 0;
    this.cartX = ROLLING_CART_DOCK_POS.x;
    this.cartZ = ROLLING_CART_DOCK_POS.z;
    this.spawnDemoTitleDiapers();
    this.syncDadCarryVisuals();
    this.pushHudSnapshot(true);
  }

  public buyUpgrade(id: UpgradeId): boolean {
    const res = purchaseUpgrade(this.stars, this.upgrades, id);
    if (!res.success) return false;
    this.stars = res.newStars;
    this.upgrades = res.newUpgrades;
    audioEngine.playPickup();
    this.syncDadCarryVisuals();
    this.callbacks.onUpgradesChange?.(this.getUpgrades());
    this.pushHudSnapshot(true);
    return true;
  }

  public debugGrantStars(amount = 500): void {
    this.stars = Math.max(0, this.stars + Math.round(amount));
    this.pushHudSnapshot(true);
  }

  public debugSetUpgradeLevel(id: UpgradeId, level: number): void {
    const def = UPGRADE_CATALOG.find((u) => u.id === id);
    if (!def) return;
    const clamped = Math.max(0, Math.min(def.maxLevel, Math.round(level)));
    const prevDuration = getNapDuration(this.napLevel, this.upgrades);
    this.upgrades = { ...this.upgrades, [id]: clamped };

    if (id === 'pacifier') {
      const maxCharges = getPacifierStats(this.upgrades).maxCharges;
      this.pacifierCharges =
        clamped > 0 ? Math.max(this.pacifierCharges, maxCharges) : 0;
    }
    if (id === 'miniBin' && clamped === 0) {
      this.carryingMiniBin = false;
      this.miniBinStored = 0;
      this.miniBinX = BATHROOM_BIN_DOCK_POS.x;
      this.miniBinZ = BATHROOM_BIN_DOCK_POS.z;
    }
    if (id === 'rollingCart' && clamped === 0) {
      this.pushingCart = false;
      this.rollingCartStored = 0;
      this.cartX = ROLLING_CART_DOCK_POS.x;
      this.cartZ = ROLLING_CART_DOCK_POS.z;
      this.cartFacing = 0;
    }
    if (id === 'whiteNoise') {
      const nextDuration = getNapDuration(this.napLevel, this.upgrades);
      const diff = nextDuration - prevDuration;
      this.totalNapTime = nextDuration;
      this.timeRemaining = Math.max(1, Math.min(nextDuration, this.timeRemaining + diff));
    }

    this.syncDadCarryVisuals();
    this.callbacks.onUpgradesChange?.(this.getUpgrades());
    this.pushHudSnapshot(true);
  }

  public debugMaxAllUpgrades(): void {
    const prevDuration = getNapDuration(this.napLevel, this.upgrades);
    const maxed = { ...this.upgrades };
    for (const def of UPGRADE_CATALOG) {
      maxed[def.id] = def.maxLevel;
    }
    this.upgrades = maxed;
    this.pacifierCharges = getPacifierStats(this.upgrades).maxCharges;
    const nextDuration = getNapDuration(this.napLevel, this.upgrades);
    this.totalNapTime = nextDuration;
    this.timeRemaining = Math.min(
      nextDuration,
      this.timeRemaining + Math.max(0, nextDuration - prevDuration),
    );
    this.syncDadCarryVisuals();
    this.callbacks.onUpgradesChange?.(this.getUpgrades());
    this.pushHudSnapshot(true);
  }

  public debugResetUpgrades(): void {
    this.upgrades = createInitialUpgrades();
    this.pacifierCharges = 0;
    this.carryingMiniBin = false;
    this.miniBinStored = 0;
    this.miniBinX = BATHROOM_BIN_DOCK_POS.x;
    this.miniBinZ = BATHROOM_BIN_DOCK_POS.z;
    this.pushingCart = false;
    this.rollingCartStored = 0;
    this.cartX = ROLLING_CART_DOCK_POS.x;
    this.cartZ = ROLLING_CART_DOCK_POS.z;
    this.cartFacing = 0;
    this.totalNapTime = getNapDuration(this.napLevel, this.upgrades);
    this.timeRemaining = Math.min(this.timeRemaining, this.totalNapTime);
    this.syncDadCarryVisuals();
    this.callbacks.onUpgradesChange?.(this.getUpgrades());
    this.pushHudSnapshot(true);
  }

  public debugJumpToNap(targetNap: number): void {
    this.napLevel = Math.max(1, Math.round(targetNap));
    this.seenLevelFeatures.clear();
    this.introFeatures = [];
    this.startNap(true);
  }

  private registerWindowDebugHandle(): void {
    const w = window as unknown as Record<string, unknown>;
    w.__naptimeDebug = {
      grantStars: (n = 500) => this.debugGrantStars(n),
      setUpgrade: (id: UpgradeId, level: number) =>
        this.debugSetUpgradeLevel(id, level),
      maxAll: () => this.debugMaxAllUpgrades(),
      resetUpgrades: () => this.debugResetUpgrades(),
      jumpToNap: (nap: number) => this.debugJumpToNap(nap),
      getState: () => ({
        napLevel: this.napLevel,
        stars: this.stars,
        upgrades: this.getUpgrades(),
        carriedDiapers: this.carriedDiapers,
        carriedKinds: [...this.carriedKinds],
        carryingMiniBin: this.carryingMiniBin,
        miniBinStored: this.miniBinStored,
        miniBinPos: { x: this.miniBinX, z: this.miniBinZ },
        pushingCart: this.pushingCart,
        rollingCartStored: this.rollingCartStored,
        cartPos: { x: this.cartX, z: this.cartZ },
      }),
    };
  }

  public toggleMute(): boolean {
    const m = audioEngine.toggleMute();
    this.pushHudSnapshot(true);
    return m;
  }

  public getUpgrades(): UpgradeLevels {
    return { ...this.upgrades };
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.addEventListener(
      'pointerdown',
      this.onCanvasPointerDown,
    );
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      if (this.screen === 'playing' || this.screen === 'title') {
        e.preventDefault();
      }
    }

    if (!this.keysHeld.has(code)) {
      this.justPressed.add(code);
    }
    this.keysHeld.add(code);

    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      this.pointerMoveTarget = null;
    }

    if (this.screen === 'intro') {
      if (code === 'Enter' && performance.now() - this.introOpenedAt > 350) {
        e.preventDefault();
        this.confirmLevelIntro();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.screen === 'playing') {
        this.pauseGame();
      } else if (this.screen === 'paused') {
        this.resumeGame();
      }
    } else if (code === 'KeyM') {
      this.toggleMute();
    } else if (code === 'KeyR' && this.screen === 'playing') {
      this.retrySameNap();
    } else if (code === 'KeyQ' && this.screen === 'playing') {
      this.triggerPacifierSoothe();
    } else if (code === 'KeyF' && this.screen === 'playing') {
      this.throwCarriedDiaper();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onWindowBlur = (): void => {
    this.keysHeld.clear();
    this.justPressed.clear();
    this.pointerMoveTarget = null;
    this.virtualMoveX = 0;
    this.virtualMoveZ = 0;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.justPressed.clear();
      this.pointerMoveTarget = null;
      this.virtualMoveX = 0;
      this.virtualMoveZ = 0;
    }
  };

  private onCanvasPointerDown = (e: PointerEvent): void => {
    if (this.screen !== 'playing' || this.pendingEndResult) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    if (_raycaster.ray.intersectPlane(_floorPlane, _hitPoint)) {
      this.pointerMoveTarget = { x: _hitPoint.x, z: _hitPoint.z };
    }
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 1 ? Math.min(62, 42 + (1 - aspect) * 34) : 42;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5),
    );
    this.renderer.render(this.scene, this.camera);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync
        ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
        : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    let remainingDt = Math.min(
      Math.max(rawDt, 0.001),
      this.isSoftwareGl ? 0.25 : 0.05,
    );

    while (remainingDt > 0.0001) {
      const step = Math.min(remainingDt, 0.05);
      this.updateScene(step, now);
      this.justPressed.clear();
      remainingDt -= step;
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private updateScene(dt: number, nowMs: number): void {
    this.simTime += dt;

    this.cribRig.mobileSpinner.rotation.y += dt * 0.45;
    const breathe = 1 + Math.sin(this.simTime * 2.1) * 0.035;
    this.cribRig.babyGroup.scale.set(1, breathe, 1);

    this.updateParticlesAndRipples(dt);

    if (this.screen === 'title') {
      const panAngle = this.simTime * 0.16;
      _camTargetPos.set(
        -2.4 + Math.sin(panAngle) * 1.8,
        9.4 + Math.cos(panAngle * 0.7) * 0.45,
        10.2 + Math.cos(panAngle) * 0.9,
      );
      _camLookTarget.set(-2.3, 0.4, -0.6);
      const damp = 1 - Math.exp(-3.5 * dt);
      this.camera.position.lerp(_camTargetPos, damp);
      this.camera.lookAt(_camLookTarget);

      this.dadRig.bodyGroup.position.y = Math.sin(this.simTime * 2.4) * 0.02;
      return;
    }

    if (this.screen === 'intro') {
      this.updateCameraFollow(dt);
      return;
    }

    if (this.screen === 'paused' || this.screen === 'gameover') {
      return;
    }

    if (this.pendingEndResult) {
      this.endBeatTimer -= dt;
      this.updateCameraFollow(dt);
      if (this.endBeatTimer <= 0) {
        const result = this.pendingEndResult;
        this.pendingEndResult = null;
        this.screen = 'gameover';
        document.body.dataset.state = 'gameover';
        this.keysHeld.clear();
        this.pushHudSnapshot(true);
        this.callbacks.onRunEnded(result);
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateCameraFollow(dt);
      return;
    }

    this.stepGameplay(dt, nowMs);
  }

  private stepGameplay(dt: number, nowMs: number): void {
    // 1. Timer & transient timers
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.hushTimer > 0) {
      this.hushTimer = Math.max(0, this.hushTimer - dt);
    }
    if (this.blockedBlowoutTimer > 0) {
      this.blockedBlowoutTimer = Math.max(0, this.blockedBlowoutTimer - dt);
    }
    if (this.containerDepositCooldown > 0) {
      this.containerDepositCooldown = Math.max(
        0,
        this.containerDepositCooldown - dt,
      );
    }
    if (this.timeRemaining <= 0) {
      this.triggerEndRun(false, 'timeout');
      return;
    }

    // 2. Read directional movement (Keyboard > Virtual Joystick > Floor Tap)
    let moveX = 0;
    let moveZ = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveZ -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveZ += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveX -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveX += 1;

    const usingKeyboardMove = moveX !== 0 || moveZ !== 0;
    if (!usingKeyboardMove && Math.hypot(this.virtualMoveX, this.virtualMoveZ) > 0.05) {
      moveX = this.virtualMoveX;
      moveZ = this.virtualMoveZ;
    } else if (!usingKeyboardMove && this.pointerMoveTarget) {
      const dx = this.pointerMoveTarget.x - this.dadX;
      const dz = this.pointerMoveTarget.z - this.dadZ;
      const d = Math.hypot(dx, dz);
      if (d > 0.22) {
        moveX = dx / d;
        moveZ = dz / d;
      } else {
        this.pointerMoveTarget = null;
      }
    }

    const shiftTiptoe =
      this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');
    const isTiptoeing =
      shiftTiptoe ||
      (!usingKeyboardMove &&
        Math.hypot(this.virtualMoveX, this.virtualMoveZ) > 0.05 &&
        this.virtualTiptoe);

    const baseSpeed = getMoveSpeed(this.upgrades);
    const cartMult = this.pushingCart
      ? getRollingCartSpeedFactor(this.upgrades)
      : 1;
    const maxSpeed = (isTiptoeing ? baseSpeed * 0.56 : baseSpeed) * cartMult;

    const inputLen = Math.hypot(moveX, moveZ);
    if (inputLen > 0.01) {
      const nx = moveX / inputLen;
      const nz = moveZ / inputLen;
      this.dadSpeedNow = THREE.MathUtils.damp(
        this.dadSpeedNow,
        maxSpeed,
        14,
        dt,
      );
      const stepX = this.dadX + nx * this.dadSpeedNow * dt;
      const stepZ = this.dadZ + nz * this.dadSpeedNow * dt;
      const resolved = resolveCircleAgainstAABBs(stepX, stepZ, DAD_RADIUS);
      this.dadX = resolved.x;
      this.dadZ = resolved.z;

      const targetFacing = Math.atan2(nx, nz);
      let angleDiff = targetFacing - this.dadFacing;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      this.dadFacing += angleDiff * (1 - Math.exp(-14 * dt));

      this.walkPhase += this.dadSpeedNow * dt * 4.2;
      audioEngine.playFootstep(isTiptoeing);
    } else {
      this.dadSpeedNow = THREE.MathUtils.damp(this.dadSpeedNow, 0, 14, dt);
    }

    // Update Rolling Cart follow position when pushing
    if (this.pushingCart) {
      const desiredCartX = this.dadX + Math.sin(this.dadFacing) * 0.78;
      const desiredCartZ = this.dadZ + Math.cos(this.dadFacing) * 0.78;
      const cartRes = resolveCircleAgainstAABBs(
        desiredCartX,
        desiredCartZ,
        0.38,
      );
      this.cartX = THREE.MathUtils.damp(this.cartX, cartRes.x, 16, dt);
      this.cartZ = THREE.MathUtils.damp(this.cartZ, cartRes.z, 16, dt);
      this.cartFacing = this.dadFacing;
      this.rollingCartRig.group.position.set(this.cartX, 0, this.cartZ);
      this.rollingCartRig.group.rotation.y = this.cartFacing;
      for (const w of this.rollingCartRig.wheels) {
        w.rotation.x += this.dadSpeedNow * dt * 11;
      }
    }

    // 3. Noise accumulation & floor hazards
    const hushActive = this.hushTimer > 0;
    const noiseRate = calculateNoiseRate({
      speed: this.dadSpeedNow,
      baseSpeed,
      dadPos: { x: this.dadX, z: this.dadZ },
      isTiptoeing,
      upgrades: this.upgrades,
      hushActive,
    });

    if (noiseRate > 0.5) {
      this.wakeMeter = Math.min(100, this.wakeMeter + noiseRate * dt);
      this.stepRippleCooldown -= dt;
      if (!isTiptoeing && this.stepRippleCooldown <= 0) {
        const strength = Math.min(1, noiseRate / 14);
        this.spawnRipple(this.dadX, this.dadZ, strength);
        this.stepRippleCooldown = 0.36;
      }
      if (this.wakeMeter > 68) {
        audioEngine.playBabyStirWarning();
      }
    } else {
      this.wakeMeter = Math.max(0, this.wakeMeter - (hushActive ? 16 : 9.5) * dt);
    }

    const dadPos = { x: this.dadX, z: this.dadZ };

    // Creaking Floorboards (Nap 4+) — silent when tiptoeing!
    for (const plank of this.creakingPlanks) {
      if (plank.cooldown > 0) plank.cooldown = Math.max(0, plank.cooldown - dt);
      if (plank.flashTimer > 0) {
        plank.flashTimer = Math.max(0, plank.flashTimer - dt);
      }
      if (
        checkCreakingPlankTrigger(dadPos, plank, isTiptoeing, this.dadSpeedNow)
      ) {
        plank.cooldown = 1.35;
        plank.flashTimer = 0.65;
        const burst = calculateHazardNoiseBurst(
          plank,
          12.5,
          this.upgrades,
          hushActive,
        );
        this.wakeMeter = Math.min(100, this.wakeMeter + burst);
        this.trauma = Math.min(1, this.trauma + 0.14);
        audioEngine.playFloorboardCreak();
        this.spawnParticles(plank.x, 0.08, plank.z, 5, 0xd8a566);
        this.spawnRipple(plank.x, plank.z, 0.85, 0xd4745c);
      }

      const rig = this.plankRigs.get(plank.id);
      if (rig) {
        const tintHex = plank.flashTimer > 0 ? 0xd98055 : rig.baseColor;
        for (const m of rig.planks) {
          (m.material as THREE.MeshStandardMaterial).color.setHex(tintHex);
        }
      }
    }

    // Squeaky Toys (Nap 5+) — squeak even while tiptoeing!
    for (const toy of this.squeakyToys) {
      if (toy.cooldown > 0) toy.cooldown = Math.max(0, toy.cooldown - dt);
      if (toy.squash > 0) toy.squash = Math.max(0, toy.squash - dt * 3.8);
      if (checkSqueakyToyTrigger(dadPos, toy, this.dadSpeedNow)) {
        toy.cooldown = 1.6;
        toy.squash = 0.55;
        const burst = calculateHazardNoiseBurst(
          toy,
          16.5,
          this.upgrades,
          hushActive,
        );
        this.wakeMeter = Math.min(100, this.wakeMeter + burst);
        this.trauma = Math.min(1, this.trauma + 0.22);
        audioEngine.playSqueakyToy();
        this.spawnParticles(toy.x, 0.22, toy.z, 7, 0xf2cd6d);
        this.spawnRipple(toy.x, toy.z, 1.0, 0xd97543);
      }

      const tRig = this.toyRigs.get(toy.id);
      if (tRig) {
        const sy = 1 - toy.squash * 0.42;
        const sxz = 1 + toy.squash * 0.28;
        tRig.bodyGroup.scale.set(sxz, sy, sxz);
      }
    }

    if (this.wakeMeter >= 100) {
      this.triggerEndRun(false, 'noise');
      return;
    }

    // 4. Floor Diaper physics + Pickup / Kick
    const carryCap = getCarryCapacity(this.upgrades);
    const miniBinCap = getMiniBinCapacity(this.upgrades);
    const miniBinPurchased = hasMiniBinUpgrade(this.upgrades);
    const cartPurchased = hasRollingCartUpgrade(this.upgrades);
    const cartCap = getRollingCartCapacity(this.upgrades);

    // Guided kick curves kicked floor diapers toward Kitchen Main Bin
    const curvedStrength = getCurvedKickStrength(this.upgrades);
    const curvedTargets: Vec2[] = [KITCHEN_BIN_POS];

    const spaceKickPressed = this.justPressed.has('Space');
    let kickedAnyThisFrame = false;
    const forwardX = Math.sin(this.dadFacing);
    const forwardZ = Math.cos(this.dadFacing);

    for (let i = this.floorDiapers.length - 1; i >= 0; i--) {
      const diaper = this.floorDiapers[i];
      stepDiaperPhysics(
        diaper,
        dt,
        APARTMENT_OBSTACLES,
        curvedTargets,
        curvedStrength,
      );

      // Kicked/thrown diaper landed straight into Kitchen Bin?
      if (distanceBetween(diaper, KITCHEN_BIN_POS) <= KITCHEN_BIN_RADIUS - 0.15) {
        this.floorDiapers.splice(i, 1);
        this.scoreDepositedDiapers(
          diaper.weight,
          KITCHEN_BIN_POS.x,
          KITCHEN_BIN_POS.z,
        );
        continue;
      }

      // Kick check (Space or auto-kick when arms/containers full!)
      if (
        canKickDiaper(
          dadPos,
          diaper,
          this.upgrades,
          this.carriedDiapers,
          carryCap,
          this.carryingMiniBin,
          spaceKickPressed,
          this.pushingCart,
        )
      ) {
        kickedAnyThisFrame = true;
        const toDiaperX = diaper.x - this.dadX;
        const toDiaperZ = diaper.z - this.dadZ;
        const kickDirX =
          Math.hypot(toDiaperX, toDiaperZ) > 0.12 ? toDiaperX : forwardX;
        const kickDirZ =
          Math.hypot(toDiaperX, toDiaperZ) > 0.12 ? toDiaperZ : forwardZ;

        applyKickToDiaper(diaper, kickDirX, kickDirZ, this.upgrades);
        const burstNoise = calculateKickNoiseBurst(diaper, this.upgrades);
        this.wakeMeter = Math.min(100, this.wakeMeter + burstNoise);
        this.dadSquash = 0.25;
        this.trauma = Math.min(1, this.trauma + 0.15);
        audioEngine.playKick();
        this.spawnParticles(diaper.x, 0.15, diaper.z, 5, 0xf4efe6);
        this.spawnRipple(diaper.x, diaper.z, Math.min(1, burstNoise / 8));
        if (this.wakeMeter >= 100) {
          this.triggerEndRun(false, 'noise');
          return;
        }
        continue;
      }

      // Auto-pickup into Dad's arms
      if (
        canPickupDiaper(
          dadPos,
          diaper,
          this.carriedDiapers,
          carryCap,
          this.carryingMiniBin,
          this.pushingCart,
        )
      ) {
        this.floorDiapers.splice(i, 1);
        this.carriedDiapers += diaper.weight;
        this.carriedKinds.push(diaper.kind);
        this.containerDepositCooldown = 0.42;
        this.dadSquash = 0.28;
        audioEngine.playPickup();
        this.spawnParticles(
          diaper.x,
          diaper.y + 0.2,
          diaper.z,
          5,
          diaper.kind === 'blowout' ? 0xc8744f : 0xb8cbb9,
        );
        this.syncDadCarryVisuals();
        this.pushHudSnapshot(true);
      } else if (
        !this.carryingMiniBin &&
        !this.pushingCart &&
        diaper.kind === 'blowout' &&
        this.carriedDiapers < carryCap &&
        this.carriedDiapers + diaper.weight > carryCap &&
        distanceBetween(dadPos, diaper) <= 0.8
      ) {
        // Helpful hint when player tries to pick a 2-slot blowout with only 1 arm slot free
        this.blockedBlowoutTimer = 1.4;
        audioEngine.playBlockedWarn();
      }
    }

    // Space fallback: if Diaper Toss is unlocked, carrying diapers, and nothing nearby was kicked, throw top diaper!
    if (
      spaceKickPressed &&
      !kickedAnyThisFrame &&
      this.upgrades.throw > 0 &&
      !this.carryingMiniBin &&
      !this.pushingCart &&
      this.carriedKinds.length > 0
    ) {
      this.throwCarriedDiaper();
      if (this.pendingEndResult) return;
    }

    settleDiaperMountain(this.floorDiapers, dt);

    // 5. Container [E] Interaction (Rolling Cart & Portable Mini-Bin)
    const ePressed = this.justPressed.has('KeyE');
    let consumedE = false;

    if (ePressed && this.carryingMiniBin && miniBinPurchased) {
      const dropRes = tryDropMiniBin({
        dadPos,
        facing: this.dadFacing,
        carryingMiniBin: this.carryingMiniBin,
      });
      if (dropRes.dropped) {
        consumedE = true;
        this.carryingMiniBin = dropRes.newCarryingMiniBin;
        this.miniBinX = dropRes.dropPos.x;
        this.miniBinZ = dropRes.dropPos.z;
        this.containerDepositCooldown = 0.42;
        this.dadSquash = 0.25;
        audioEngine.playMiniBinPickup();
        this.spawnParticles(this.miniBinX, 0.4, this.miniBinZ, 6, 0xb7c7d4);
        this.syncDadCarryVisuals();
      }
    } else if (ePressed && this.pushingCart && cartPurchased) {
      const parkRes = tryTogglePushRollingCart({
        pos: dadPos,
        cartPos: { x: this.cartX, z: this.cartZ },
        rollingCartPurchased: cartPurchased,
        pushingCart: this.pushingCart,
        carryingMiniBin: this.carryingMiniBin,
        rollingCartStored: this.rollingCartStored,
        rollingCartCapacity: cartCap,
        carriedDiapers: this.carriedDiapers,
      });
      if (parkRes.toggled) {
        consumedE = true;
        this.pushingCart = parkRes.newPushingCart;
        this.containerDepositCooldown = 0.42;
        this.dadSquash = 0.22;
        audioEngine.playCartLatch(false);
        this.spawnParticles(this.cartX, 0.55, this.cartZ, 6, 0x8ea894);
        this.syncDadCarryVisuals();
      }
    } else if (ePressed && !this.carryingMiniBin && !this.pushingCart) {
      const distCart = cartPurchased
        ? distanceBetween(dadPos, { x: this.cartX, z: this.cartZ })
        : Infinity;
      const distMini = miniBinPurchased
        ? distanceBetween(dadPos, { x: this.miniBinX, z: this.miniBinZ })
        : Infinity;

      if (cartPurchased && distCart <= distMini) {
        const res = tryTogglePushRollingCart({
          pos: dadPos,
          cartPos: { x: this.cartX, z: this.cartZ },
          rollingCartPurchased: cartPurchased,
          pushingCart: this.pushingCart,
          carryingMiniBin: this.carryingMiniBin,
          rollingCartStored: this.rollingCartStored,
          rollingCartCapacity: cartCap,
          carriedDiapers: this.carriedDiapers,
        });
        if (res.toggled) {
          consumedE = true;
          this.pushingCart = res.newPushingCart;
          this.rollingCartStored = res.newRollingCartStored;
          if (res.droppedFromHands > 0 || this.carriedKinds.length > 0) {
            this.dropCarriedDiapersToFloor();
          }
          this.dadSquash = 0.25;
          audioEngine.playCartLatch(true);
          this.spawnParticles(this.cartX, 0.55, this.cartZ, 6, 0x8ea894);
          this.syncDadCarryVisuals();
          this.pushHudSnapshot(true);
        }
      }
      if (!consumedE && miniBinPurchased) {
        const pickRes = tryPickupWholeMiniBin({
          pos: dadPos,
          miniBinPos: { x: this.miniBinX, z: this.miniBinZ },
          miniBinPurchased,
          carryingMiniBin: this.carryingMiniBin,
          miniBinStored: this.miniBinStored,
          carriedDiapers: this.carriedDiapers,
          miniBinCapacity: miniBinCap,
          pushingCart: this.pushingCart,
        });
        if (pickRes.pickedUp) {
          consumedE = true;
          this.carryingMiniBin = pickRes.newCarryingMiniBin;
          this.miniBinStored = pickRes.newMiniBinStored;
          if (pickRes.droppedFromHands > 0 || this.carriedKinds.length > 0) {
            this.dropCarriedDiapersToFloor();
          }
          this.dadSquash = 0.35;
          audioEngine.playMiniBinPickup();
          this.spawnParticles(this.miniBinX, 0.4, this.miniBinZ, 7, 0xb7c7d4);
          this.syncDadCarryVisuals();
          this.pushHudSnapshot(true);
        }
      }
    }

    // Deposit carried arm diapers when Dad brings them to a parked cart or placed mini-bin
    if (
      !this.pushingCart &&
      !this.carryingMiniBin &&
      this.carriedDiapers > 0 &&
      this.containerDepositCooldown <= 0
    ) {
      if (cartPurchased) {
        const depCart = tryDepositToRollingCart({
          pos: dadPos,
          cartPos: { x: this.cartX, z: this.cartZ },
          rollingCartPurchased: cartPurchased,
          pushingCart: this.pushingCart,
          carriedDiapers: this.carriedDiapers,
          rollingCartStored: this.rollingCartStored,
          rollingCartCapacity: cartCap,
        });
        if (depCart.storedNow > 0) {
          this.consumeCarriedKindsForDeposit(depCart.storedNow);
          this.rollingCartStored = depCart.newRollingCartStored;
          this.dadSquash = 0.22;
          audioEngine.playPickup();
          this.spawnParticles(this.cartX, 0.55, this.cartZ, 6, 0x8ea894);
          this.syncDadCarryVisuals();
          this.pushHudSnapshot(true);
        }
      }
      if (miniBinPurchased && this.carriedDiapers > 0) {
        const storeRes = tryDepositToMiniBin({
          pos: dadPos,
          miniBinPos: { x: this.miniBinX, z: this.miniBinZ },
          miniBinPurchased,
          carryingMiniBin: this.carryingMiniBin,
          carriedDiapers: this.carriedDiapers,
          miniBinStored: this.miniBinStored,
          miniBinCapacity: miniBinCap,
        });
        if (storeRes.storedNow > 0) {
          this.consumeCarriedKindsForDeposit(storeRes.storedNow);
          this.miniBinStored = storeRes.newMiniBinStored;
          this.dadSquash = 0.25;
          audioEngine.playPickup();
          this.spawnParticles(this.miniBinX, 0.45, this.miniBinZ, 6, 0xb7c7d4);
          this.syncDadCarryVisuals();
          this.pushHudSnapshot(true);
        }
      }
    }

    // 6. Kitchen Main Bin Deposit (neither cart nor mini-bin ever teleports back!)
    const kitchenRes = tryDepositToKitchenBin({
      pos: dadPos,
      carriedDiapers: this.carriedDiapers,
      carryingMiniBin: this.carryingMiniBin,
      miniBinStored: this.miniBinStored,
      pushingCart: this.pushingCart,
      rollingCartStored: this.rollingCartStored,
    });
    if (kitchenRes.deposited > 0) {
      this.carriedDiapers = kitchenRes.newCarried;
      this.carriedKinds = [];
      this.carryingMiniBin = kitchenRes.newCarryingMiniBin;
      this.miniBinStored = kitchenRes.newMiniBinStored;
      this.pushingCart = kitchenRes.newPushingCart;
      this.rollingCartStored = kitchenRes.newRollingCartStored;
      this.scoreDepositedDiapers(
        kitchenRes.deposited,
        KITCHEN_BIN_POS.x,
        KITCHEN_BIN_POS.z,
      );
      this.syncDadCarryVisuals();
    }

    // 7. Victory check
    if (
      isNapVictory({
        floorDiapersCount: this.floorDiapers.length,
        carriedDiapers: this.carriedDiapers,
        miniBinStored: this.miniBinStored,
        rollingCartStored: this.rollingCartStored,
      })
    ) {
      this.triggerEndRun(true, 'cleared');
      return;
    }

    // 8. Animate Dad, Kitchen Bin lid, Crib glow & Camera
    this.animateDadAndBins(dt, isTiptoeing);
    this.syncDiaperMeshes();
    this.updateCameraFollow(dt);

    if (nowMs - this.lastHudPushTime >= 100) {
      this.pushHudSnapshot(false);
      this.lastHudPushTime = nowMs;
    }
  }

  private scoreDepositedDiapers(weightCount: number, x: number, z: number): void {
    const perDiaper = getDiaperReward(this.napLevel);
    const comboBonus = weightCount >= 3 ? weightCount * 2 : 0;
    const gained = weightCount * perDiaper + comboBonus;
    this.stars += gained;
    this.starsEarnedThisNap += gained;
    this.binnedThisNap += weightCount;
    this.dadSquash = 0.38;
    if (weightCount >= 3) {
      this.hitstopTimer = 0.05;
      this.trauma = Math.min(1, this.trauma + 0.22);
    }
    audioEngine.playDeposit(weightCount);
    this.spawnParticles(x, 0.95, z, Math.min(20, 6 + weightCount * 3), 0x8ea894);
    this.pushHudSnapshot(true);
  }

  private triggerEndRun(
    victory: boolean,
    reason: 'cleared' | 'noise' | 'timeout' | 'blowoutMess',
  ): void {
    let bonus = 0;
    if (victory) {
      bonus = getClearBonus(this.napLevel);
      this.stars += bonus;
      this.starsEarnedThisNap += bonus;
      audioEngine.playVictory();
      this.spawnParticles(KITCHEN_BIN_POS.x, 1.1, KITCHEN_BIN_POS.z, 20, 0xf2dfb4);
    } else if (reason === 'blowoutMess') {
      this.trauma = 0.48;
      this.spawnRipple(this.dadX, this.dadZ, 1);
    } else {
      audioEngine.playWakeUp();
      this.trauma = 0.45;
      this.spawnRipple(
        this.cribRig.group.position.x,
        this.cribRig.group.position.z,
        1,
      );
    }

    this.pendingEndResult = {
      victory,
      reason,
      napLevel: this.napLevel,
      binnedThisNap: this.binnedThisNap,
      totalDiapersInNap: this.totalDiapersInNap,
      starsEarned: this.starsEarnedThisNap,
      timeRemaining: Math.round(this.timeRemaining),
    };
    this.endBeatTimer = 0.48;
    this.pushHudSnapshot(true);
  }

  private animateDadAndBins(dt: number, isTiptoeing: boolean): void {
    this.dadRig.group.position.set(this.dadX, 0, this.dadZ);
    this.dadRig.group.rotation.y = this.dadFacing;

    const speedRatio = Math.min(1, this.dadSpeedNow / 3.2);
    const swing = Math.sin(this.walkPhase) * 0.55 * speedRatio;
    this.dadRig.leftLeg.rotation.x = swing;
    this.dadRig.rightLeg.rotation.x = -swing;

    const carryingSomething =
      this.carriedDiapers > 0 || this.carryingMiniBin || this.pushingCart;
    const armRaise = this.pushingCart
      ? -0.95
      : carryingSomething
        ? -1.05
        : -swing * 0.65;
    this.dadRig.leftArm.rotation.x = THREE.MathUtils.damp(
      this.dadRig.leftArm.rotation.x,
      armRaise,
      12,
      dt,
    );
    this.dadRig.rightArm.rotation.x = THREE.MathUtils.damp(
      this.dadRig.rightArm.rotation.x,
      carryingSomething ? armRaise : swing * 0.65,
      12,
      dt,
    );

    const targetLean = isTiptoeing ? 0.14 : speedRatio * 0.06;
    this.dadRig.bodyGroup.rotation.x = THREE.MathUtils.damp(
      this.dadRig.bodyGroup.rotation.x,
      targetLean,
      10,
      dt,
    );

    this.dadSquash = Math.max(0, this.dadSquash - dt * 3.2);
    const sy = 1 - this.dadSquash * 0.18;
    const sxz = 1 + this.dadSquash * 0.12;
    this.dadRig.bodyGroup.scale.set(sxz, sy, sxz);
    this.dadRig.bodyGroup.position.y =
      Math.abs(Math.sin(this.walkPhase)) * 0.045 * speedRatio;

    const nearKitchen =
      distanceBetween({ x: this.dadX, z: this.dadZ }, KITCHEN_BIN_POS) <
      KITCHEN_BIN_RADIUS + 0.5;
    const lidTarget = nearKitchen && carryingSomething ? -0.65 : 0;
    this.kitchenBinRig.lidPivot.rotation.x = THREE.MathUtils.damp(
      this.kitchenBinRig.lidPivot.rotation.x,
      lidTarget,
      10,
      dt,
    );
    const ringMat = this.kitchenBinRig.dropRing
      .material as THREE.MeshBasicMaterial;
    ringMat.opacity = carryingSomething ? 0.72 : 0.26;

    const glowMat = this.cribRig.nightLightGlow
      .material as THREE.MeshStandardMaterial;
    if (this.hushTimer > 0) {
      glowMat.emissive.setHex(0xa8d4b4);
      glowMat.emissiveIntensity = 1.15;
    } else if (this.wakeMeter > 60) {
      glowMat.emissive.setHex(0xf2a080);
      glowMat.emissiveIntensity = 1.1 + Math.sin(this.simTime * 6) * 0.25;
    } else {
      glowMat.emissive.setHex(0xffd296);
      glowMat.emissiveIntensity = 0.9;
    }
  }

  private updateCameraFollow(dt: number): void {
    const portraitBoost = this.camera.aspect < 1 ? 1 - this.camera.aspect : 0;
    const xFollow = portraitBoost > 0 ? 0.78 : 0.62;
    const camX = this.dadX * xFollow;
    const camY = 8.9 + portraitBoost * 3.8;
    const camZ = this.dadZ * 0.58 + 9.2 + portraitBoost * 2.5;
    _camTargetPos.set(camX, camY, camZ);

    const damp = 1 - Math.exp(-5.2 * dt);
    this.camera.position.lerp(_camTargetPos, damp);

    _camLookTarget.set(
      this.dadX * (portraitBoost > 0 ? 0.74 : 0.55),
      0.35,
      this.dadZ * 0.52 - 0.3,
    );
    this.camera.lookAt(_camLookTarget);

    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
      const shake = this.trauma * this.trauma;
      this.camera.rotation.z += (Math.random() - 0.5) * 0.03 * shake;
      this.camera.rotation.x += (Math.random() - 0.5) * 0.02 * shake;
    }
  }

  private updateParticlesAndRipples(dt: number): void {
    for (const slot of this.particlePool) {
      if (!slot.active) continue;
      slot.life += dt;
      if (slot.life >= slot.maxLife) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }
      slot.vy -= 7.5 * dt;
      slot.mesh.position.x += slot.vx * dt;
      slot.mesh.position.y = Math.max(0.04, slot.mesh.position.y + slot.vy * dt);
      slot.mesh.position.z += slot.vz * dt;
      const t = 1 - slot.life / slot.maxLife;
      slot.mesh.scale.setScalar(t);
    }

    for (const slot of this.ripplePool) {
      if (!slot.active) continue;
      slot.age += dt;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }
      const p = slot.age / slot.maxAge;
      const s = 0.5 + p * slot.maxScale;
      slot.mesh.scale.setScalar(s);
      (slot.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.55;
    }
  }

  private pushHudSnapshot(force: boolean): void {
    if (!force && this.disposed) return;
    const dadPos = { x: this.dadX, z: this.dadZ };
    const miniBinPurchased = hasMiniBinUpgrade(this.upgrades);
    const miniBinCapacity = getMiniBinCapacity(this.upgrades);
    const nearMiniBin =
      miniBinPurchased &&
      !this.carryingMiniBin &&
      !this.pushingCart &&
      distanceBetween(dadPos, { x: this.miniBinX, z: this.miniBinZ }) <=
        BATHROOM_BIN_RADIUS + 0.25;

    const rollingCartPurchased = hasRollingCartUpgrade(this.upgrades);
    const rollingCartCapacity = getRollingCartCapacity(this.upgrades);
    const nearRollingCart =
      rollingCartPurchased &&
      !this.pushingCart &&
      !this.carryingMiniBin &&
      distanceBetween(dadPos, { x: this.cartX, z: this.cartZ }) <=
        ROLLING_CART_RADIUS + 0.3;

    const nearKitchenBin =
      distanceBetween(dadPos, KITCHEN_BIN_POS) <= KITCHEN_BIN_RADIUS + 0.2;
    const floorWeight = this.floorDiapers.reduce((s, d) => s + d.weight, 0);
    const pacifierMaxCharges = getPacifierStats(this.upgrades).maxCharges;
    const isTiptoeing =
      this.keysHeld.has('ShiftLeft') ||
      this.keysHeld.has('ShiftRight') ||
      (this.virtualTiptoe && Math.hypot(this.virtualMoveX, this.virtualMoveZ) > 0.05);

    this.callbacks.onHudUpdate({
      screen: this.screen,
      napLevel: this.napLevel,
      stars: this.stars,
      timeRemaining: Math.ceil(this.timeRemaining),
      totalNapTime: this.totalNapTime,
      wakeMeter: Math.round(this.wakeMeter),
      floorDiapers: this.floorDiapers.length,
      floorDiaperWeight: floorWeight,
      carriedDiapers: this.carriedDiapers,
      carryCapacity: getCarryCapacity(this.upgrades),
      miniBinPurchased,
      miniBinStored: this.miniBinStored,
      miniBinCapacity,
      carryingMiniBin: this.carryingMiniBin,
      rollingCartPurchased,
      rollingCartStored: this.rollingCartStored,
      rollingCartCapacity,
      pushingCart: this.pushingCart,
      nearRollingCart,
      pacifierUnlocked: pacifierMaxCharges > 0,
      pacifierCharges: this.pacifierCharges,
      pacifierMaxCharges,
      hushRemaining: Math.round(this.hushTimer * 10) / 10,
      totalDiapersLeft:
        floorWeight +
        this.carriedDiapers +
        this.miniBinStored +
        this.rollingCartStored,
      totalDiapersInNap: this.totalDiapersInNap,
      binnedThisNap: this.binnedThisNap,
      nearMiniBin,
      nearKitchenBin,
      kickUnlocked: this.upgrades.kick > 0,
      curvedKickUnlocked: this.upgrades.curvedKick > 0,
      throwUnlocked: this.upgrades.throw > 0,
      carryingBlowout: this.carriedKinds.includes('blowout'),
      nextThrowIsBlowout:
        this.carriedKinds[this.carriedKinds.length - 1] === 'blowout',
      introFeatures: [...this.introFeatures],
      isTiptoeing,
      blowoutInNap: this.blowoutInNap,
      creakPlankCount: this.creakingPlanks.length,
      squeakyToyCount: this.squeakyToys.length,
      blockedBlowoutHint: this.blockedBlowoutTimer > 0,
      muted: audioEngine.isMuted(),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.removeEventListener(
      'pointerdown',
      this.onCanvasPointerDown,
    );
    const w = window as unknown as Record<string, unknown>;
    delete w.__naptimeDebug;
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
