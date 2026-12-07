import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { audioEngine } from './audio';
import {
  applyKickToDiaper,
  calculateKickNoiseBurst,
  calculateNoiseRate,
  canKickDiaper,
  canPickupDiaper,
  createInitialUpgrades,
  distanceBetween,
  generateDiapersForNap,
  getCarryCapacity,
  getClearBonus,
  getDiaperReward,
  getMoveSpeed,
  getNapDuration,
  hasMiniBinUpgrade,
  isNapVictory,
  purchaseUpgrade,
  resolveCircleAgainstAABBs,
  settleDiaperMountain,
  stepDiaperPhysics,
  tryDepositToKitchenBin,
  tryDepositToMiniBin,
  tryPickupWholeMiniBin,
} from './logic';
import {
  buildApartmentEnvironment,
  createBathroomMiniBin,
  createCribAndBaby,
  createDadModel,
  createFoldedDiaperMesh,
  createKitchenBin,
  CribRig,
  DadRig,
  KitchenBinRig,
  MiniBinRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  BATHROOM_BIN_DOCK_POS,
  BATHROOM_BIN_RADIUS,
  DAD_RADIUS,
  DAD_SPAWN_POS,
  DiaperItem,
  EndRunSnapshot,
  GameScreenState,
  HudSnapshot,
  KITCHEN_BIN_POS,
  KITCHEN_BIN_RADIUS,
  MINI_BIN_CAPACITY,
  UpgradeId,
  UpgradeLevels,
} from './types';

// Reusable scratch math objects (zero GC in render loop)
const _vec3 = new THREE.Vector3();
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
  private diaperMeshes = new Map<number, THREE.Group>();

  private particlePool: ParticleSlot[] = [];
  private ripplePool: RippleSlot[] = [];

  private keysHeld = new Set<string>();
  private justPressed = new Set<string>();
  private pointerMoveTarget: { x: number; z: number } | null = null;

  // Game State
  private screen: GameScreenState = 'title';
  private napLevel = 1;
  private stars = 0;
  private upgrades: UpgradeLevels = createInitialUpgrades();

  private dadX = DAD_SPAWN_POS.x;
  private dadZ = DAD_SPAWN_POS.z;
  private dadFacing = 0; // radians Y
  private walkPhase = 0;
  private dadSquash = 0;
  private dadSpeedNow = 0;

  private floorDiapers: DiaperItem[] = [];
  private carriedDiapers = 0;
  private miniBinStored = 0;
  private carryingMiniBin = false;
  private totalDiapersInNap = 4;
  private binnedThisNap = 0;
  private starsEarnedThisNap = 0;

  private timeRemaining = 46;
  private totalNapTime = 46;
  private wakeMeter = 0; // 0..100
  private simTime = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private stepRippleCooldown = 0;
  private lastHudPushTime = 0;
  private endBeatTimer = 0;
  private pendingEndResult: EndRunSnapshot | null = null;

  private frameId = 0;
  private lastTimestamp = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: ControllerCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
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

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 80);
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

    this.pushHudSnapshot(true);
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private setupLighting(): void {
    // Cool-lavender/warm-umber HemisphereLight
    const hemi = new THREE.HemisphereLight(0xe4edf7, 0xb5a088, 0.56);
    this.scene.add(hemi);

    // Warm morning directional key light (single shadow caster)
    const keyLight = new THREE.DirectionalLight(0xffe9cc, 1.05);
    keyLight.position.set(7.5, 13.5, 8.5);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 35;
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    // Subtle cool rim fill from opposite corner
    const rimLight = new THREE.DirectionalLight(0xcddbee, 0.32);
    rimLight.position.set(-8, 7, -6);
    this.scene.add(rimLight);

    // Cozy warm nightlight pool in Nursery (unshadowed PointLight)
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
    for (let i = 0; i < 24; i++) {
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
    for (let i = 0; i < 8; i++) {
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

  private spawnRipple(x: number, z: number, strength: number): void {
    for (const slot of this.ripplePool) {
      if (slot.active) continue;
      slot.active = true;
      slot.age = 0;
      slot.maxAge = 0.55 + strength * 0.35;
      slot.maxScale = 1.8 + strength * 3.8;
      slot.mesh.position.set(x, 0.03, z);
      slot.mesh.scale.setScalar(0.5);
      (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(
        strength > 0.55 ? 0xd98a73 : 0xb8a997,
      );
      slot.mesh.visible = true;
      break;
    }
  }

  private spawnDemoTitleDiapers(): void {
    this.clearFloorDiaperMeshes();
    this.floorDiapers = generateDiapersForNap(4, () => 0.45);
    this.syncDiaperMeshes();
  }

  private clearFloorDiaperMeshes(): void {
    for (const mesh of this.diaperMeshes.values()) {
      this.scene.remove(mesh);
    }
    this.diaperMeshes.clear();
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
    for (let i = 0; i < this.dadRig.carriedDiapers.length; i++) {
      this.dadRig.carriedDiapers[i].visible =
        !this.carryingMiniBin && i < this.carriedDiapers;
    }

    this.dadRig.carriedMiniBin.visible = this.carryingMiniBin;
    for (let i = 0; i < this.dadRig.carriedMiniBinFillMeshes.length; i++) {
      this.dadRig.carriedMiniBinFillMeshes[i].visible =
        this.carryingMiniBin && i < this.miniBinStored;
    }

    const miniBinPurchased = hasMiniBinUpgrade(this.upgrades);
    this.miniBinRig.group.visible = miniBinPurchased && !this.carryingMiniBin;
    for (let i = 0; i < this.miniBinRig.fillMeshes.length; i++) {
      this.miniBinRig.fillMeshes[i].visible =
        miniBinPurchased && !this.carryingMiniBin && i < this.miniBinStored;
    }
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
    this.pendingEndResult = null;
    this.endBeatTimer = 0;

    this.dadX = DAD_SPAWN_POS.x;
    this.dadZ = DAD_SPAWN_POS.z;
    this.dadFacing = 0;
    this.dadSpeedNow = 0;
    this.dadRig.group.position.set(this.dadX, 0, this.dadZ);

    this.carriedDiapers = 0;
    this.miniBinStored = 0;
    this.carryingMiniBin = false;
    this.binnedThisNap = 0;
    this.starsEarnedThisNap = 0;
    this.wakeMeter = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;

    this.totalNapTime = getNapDuration(this.napLevel, this.upgrades);
    this.timeRemaining = this.totalNapTime;

    this.clearFloorDiaperMeshes();
    this.floorDiapers = generateDiapersForNap(this.napLevel);
    this.totalDiapersInNap = this.floorDiapers.length;
    this.syncDiaperMeshes();
    this.syncDadCarryVisuals();
    this.pushHudSnapshot(true);
  }

  public startFreshGame(): void {
    this.napLevel = 1;
    this.stars = 0;
    this.upgrades = createInitialUpgrades();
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
    this.pendingEndResult = null;
    this.dadX = DAD_SPAWN_POS.x;
    this.dadZ = DAD_SPAWN_POS.z;
    this.carriedDiapers = 0;
    this.carryingMiniBin = false;
    this.miniBinStored = 0;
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
    this.pushHudSnapshot(true);
    return true;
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
    this.renderer.domElement.addEventListener('pointerdown', this.onCanvasPointerDown);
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
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onWindowBlur = (): void => {
    this.keysHeld.clear();
    this.justPressed.clear();
    this.pointerMoveTarget = null;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.justPressed.clear();
      this.pointerMoveTarget = null;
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
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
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
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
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
    let remainingDt = Math.min(Math.max(rawDt, 0.001), this.isSoftwareGl ? 0.25 : 0.05);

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

    // Gentle ambient crib animation (always active on title & play)
    this.cribRig.mobileSpinner.rotation.y += dt * 0.45;
    const breathe = 1 + Math.sin(this.simTime * 2.1) * 0.035;
    this.cribRig.babyGroup.scale.set(1, breathe, 1);

    // Update particles & noise ripples even during hitstop/title
    this.updateParticlesAndRipples(dt);

    if (this.screen === 'title') {
      // Frame the crib, Dad, and kitchen bin in the right/center negative-space split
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

      // Gentle idle sway for Dad on title
      this.dadRig.bodyGroup.position.y = Math.sin(this.simTime * 2.4) * 0.02;
      return;
    }

    if (this.screen === 'paused' || this.screen === 'gameover') {
      return;
    }

    // Handle brief 0.45s dramatic beat before showing Game Over / Victory modal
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
    // 1. Timer countdown
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.triggerEndRun(false, 'timeout');
      return;
    }

    // 2. Read directional movement
    let moveX = 0;
    let moveZ = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveZ -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveZ += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveX -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveX += 1;

    if (moveX === 0 && moveZ === 0 && this.pointerMoveTarget) {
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

    const isTiptoeing =
      this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');
    const baseSpeed = getMoveSpeed(this.upgrades);
    const maxSpeed = isTiptoeing ? baseSpeed * 0.56 : baseSpeed;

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

    // 3. Noise accumulation & baby stir decay
    const noiseRate = calculateNoiseRate({
      speed: this.dadSpeedNow,
      baseSpeed,
      dadPos: { x: this.dadX, z: this.dadZ },
      isTiptoeing,
      upgrades: this.upgrades,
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
      // Baby settles back down softly when quiet
      this.wakeMeter = Math.max(0, this.wakeMeter - 9.5 * dt);
    }

    if (this.wakeMeter >= 100) {
      this.triggerEndRun(false, 'noise');
      return;
    }

    // 4. Floor Diaper physics + Pickup / Kick interactions
    const carryCap = getCarryCapacity(this.upgrades);
    const spaceKickPressed = this.justPressed.has('Space');
    const dadPos = { x: this.dadX, z: this.dadZ };
    const forwardX = Math.sin(this.dadFacing);
    const forwardZ = Math.cos(this.dadFacing);

    for (let i = this.floorDiapers.length - 1; i >= 0; i--) {
      const diaper = this.floorDiapers[i];
      stepDiaperPhysics(diaper, dt);

      // Did a kicked sliding diaper land straight into the Kitchen Bin?
      if (distanceBetween(diaper, KITCHEN_BIN_POS) <= KITCHEN_BIN_RADIUS - 0.15) {
        this.floorDiapers.splice(i, 1);
        this.scoreDepositedDiapers(1, KITCHEN_BIN_POS.x, KITCHEN_BIN_POS.z);
        continue;
      }

      // Did a kicked diaper slide into the docked Bathroom Mini-Bin?
      if (
        hasMiniBinUpgrade(this.upgrades) &&
        !this.carryingMiniBin &&
        this.miniBinStored < MINI_BIN_CAPACITY &&
        distanceBetween(diaper, BATHROOM_BIN_DOCK_POS) <= BATHROOM_BIN_RADIUS - 0.15
      ) {
        this.floorDiapers.splice(i, 1);
        this.miniBinStored += 1;
        this.syncDadCarryVisuals();
        audioEngine.playPickup();
        this.spawnParticles(
          BATHROOM_BIN_DOCK_POS.x,
          0.45,
          BATHROOM_BIN_DOCK_POS.z,
          6,
          0xb7c7d4,
        );
        continue;
      }

      // Kick check (Space or auto-kick as you walk when arms are full!)
      if (
        canKickDiaper(
          dadPos,
          diaper,
          this.upgrades,
          this.carriedDiapers,
          carryCap,
          this.carryingMiniBin,
          spaceKickPressed,
        )
      ) {
        // Kick away from dad or in dad's facing direction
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

      // Auto-pickup on walk-over
      if (
        canPickupDiaper(
          dadPos,
          diaper,
          this.carriedDiapers,
          carryCap,
          this.carryingMiniBin,
        )
      ) {
        this.floorDiapers.splice(i, 1);
        this.carriedDiapers += 1;
        this.dadSquash = 0.28;
        audioEngine.playPickup();
        this.spawnParticles(diaper.x, diaper.y + 0.2, diaper.z, 5, 0xb8cbb9);
        this.syncDadCarryVisuals();
      }
    }

    settleDiaperMountain(this.floorDiapers, dt);

    // 5. Bathroom Mini-Bin interaction (auto-drop diapers into it + [E] to pick up whole bin!)
    const miniBinPurchased = hasMiniBinUpgrade(this.upgrades);
    if (miniBinPurchased) {
      if (this.justPressed.has('KeyE')) {
        const pickRes = tryPickupWholeMiniBin({
          pos: dadPos,
          miniBinPurchased,
          carryingMiniBin: this.carryingMiniBin,
          miniBinStored: this.miniBinStored,
          carriedDiapers: this.carriedDiapers,
        });
        if (pickRes.pickedUp) {
          this.carryingMiniBin = pickRes.newCarryingMiniBin;
          this.miniBinStored = pickRes.newMiniBinStored;
          this.carriedDiapers = pickRes.newCarriedDiapers;
          this.dadSquash = 0.35;
          audioEngine.playMiniBinPickup();
          this.spawnParticles(
            BATHROOM_BIN_DOCK_POS.x,
            0.4,
            BATHROOM_BIN_DOCK_POS.z,
            7,
            0xb7c7d4,
          );
          this.syncDadCarryVisuals();
        }
      } else {
        const storeRes = tryDepositToMiniBin({
          pos: dadPos,
          miniBinPurchased,
          carryingMiniBin: this.carryingMiniBin,
          carriedDiapers: this.carriedDiapers,
          miniBinStored: this.miniBinStored,
        });
        if (storeRes.storedNow > 0) {
          this.carriedDiapers = storeRes.newCarried;
          this.miniBinStored = storeRes.newMiniBinStored;
          this.dadSquash = 0.25;
          audioEngine.playPickup();
          this.spawnParticles(
            BATHROOM_BIN_DOCK_POS.x,
            0.45,
            BATHROOM_BIN_DOCK_POS.z,
            6,
            0xb7c7d4,
          );
          this.syncDadCarryVisuals();
        }
      }
    }

    // 6. Kitchen Main Bin Deposit
    const kitchenRes = tryDepositToKitchenBin({
      pos: dadPos,
      carriedDiapers: this.carriedDiapers,
      carryingMiniBin: this.carryingMiniBin,
      miniBinStored: this.miniBinStored,
    });
    if (kitchenRes.deposited > 0) {
      this.carriedDiapers = kitchenRes.newCarried;
      this.carryingMiniBin = kitchenRes.newCarryingMiniBin;
      this.miniBinStored = kitchenRes.newMiniBinStored;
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
      })
    ) {
      this.triggerEndRun(true, 'cleared');
      return;
    }

    // 8. Animate Dad, Kitchen Bin lid, Crib warning glow & Camera
    this.animateDadAndBins(dt, isTiptoeing);
    this.syncDiaperMeshes();
    this.updateCameraFollow(dt);

    if (nowMs - this.lastHudPushTime >= 100) {
      this.pushHudSnapshot(false);
      this.lastHudPushTime = nowMs;
    }
  }

  private scoreDepositedDiapers(count: number, x: number, z: number): void {
    const perDiaper = getDiaperReward(this.napLevel);
    const comboBonus = count >= 3 ? count * 2 : 0;
    const gained = count * perDiaper + comboBonus;
    this.stars += gained;
    this.starsEarnedThisNap += gained;
    this.binnedThisNap += count;
    this.dadSquash = 0.38;
    if (count >= 3) {
      this.hitstopTimer = 0.05;
      this.trauma = Math.min(1, this.trauma + 0.22);
    }
    audioEngine.playDeposit(count);
    this.spawnParticles(x, 0.95, z, Math.min(18, 6 + count * 3), 0x8ea894);
    this.pushHudSnapshot(true);
  }

  private triggerEndRun(
    victory: boolean,
    reason: 'cleared' | 'noise' | 'timeout',
  ): void {
    let bonus = 0;
    if (victory) {
      bonus = getClearBonus(this.napLevel);
      this.stars += bonus;
      this.starsEarnedThisNap += bonus;
      audioEngine.playVictory();
      this.spawnParticles(KITCHEN_BIN_POS.x, 1.1, KITCHEN_BIN_POS.z, 20, 0xf2dfb4);
    } else {
      audioEngine.playWakeUp();
      this.trauma = 0.45;
      this.spawnRipple(this.cribRig.group.position.x, this.cribRig.group.position.z, 1);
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

    // Walk gait synced to distance traveled
    const speedRatio = Math.min(1, this.dadSpeedNow / 3.2);
    const swing = Math.sin(this.walkPhase) * 0.55 * speedRatio;
    this.dadRig.leftLeg.rotation.x = swing;
    this.dadRig.rightLeg.rotation.x = -swing;

    const carryingSomething = this.carriedDiapers > 0 || this.carryingMiniBin;
    const armRaise = carryingSomething ? -1.05 : -swing * 0.65;
    this.dadRig.leftArm.rotation.x = THREE.MathUtils.damp(
      this.dadRig.leftArm.rotation.x,
      armRaise,
      12,
      dt,
    );
    this.dadRig.rightArm.rotation.x = THREE.MathUtils.damp(
      this.dadRig.rightArm.rotation.x,
      carryingSomething ? -1.05 : swing * 0.65,
      12,
      dt,
    );

    // Subtle tiptoe lean & bounce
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

    // Kitchen Bin lid opens gently when Dad approaches with diapers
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
    const ringMat = this.kitchenBinRig.dropRing.material as THREE.MeshBasicMaterial;
    ringMat.opacity = carryingSomething ? 0.72 : 0.26;

    // Nightlight pulses subtly warmer if baby is stirring
    const glowMat = this.cribRig.nightLightGlow.material as THREE.MeshStandardMaterial;
    if (this.wakeMeter > 60) {
      glowMat.emissive.setHex(0xf2a080);
      glowMat.emissiveIntensity = 1.1 + Math.sin(this.simTime * 6) * 0.25;
    } else {
      glowMat.emissive.setHex(0xffd296);
      glowMat.emissiveIntensity = 0.9;
    }
  }

  private updateCameraFollow(dt: number): void {
    const camX = this.dadX * 0.62;
    const camZ = this.dadZ * 0.58 + 9.2;
    _camTargetPos.set(camX, 8.9, camZ);

    const damp = 1 - Math.exp(-5.2 * dt);
    this.camera.position.lerp(_camTargetPos, damp);

    _camLookTarget.set(this.dadX * 0.55, 0.35, this.dadZ * 0.52 - 0.3);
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
    const nearMiniBin =
      miniBinPurchased &&
      !this.carryingMiniBin &&
      distanceBetween(dadPos, BATHROOM_BIN_DOCK_POS) <= BATHROOM_BIN_RADIUS + 0.25;
    const nearKitchenBin =
      distanceBetween(dadPos, KITCHEN_BIN_POS) <= KITCHEN_BIN_RADIUS + 0.2;

    this.callbacks.onHudUpdate({
      screen: this.screen,
      napLevel: this.napLevel,
      stars: this.stars,
      timeRemaining: Math.ceil(this.timeRemaining),
      totalNapTime: this.totalNapTime,
      wakeMeter: Math.round(this.wakeMeter),
      floorDiapers: this.floorDiapers.length,
      carriedDiapers: this.carriedDiapers,
      carryCapacity: getCarryCapacity(this.upgrades),
      miniBinPurchased,
      miniBinStored: this.miniBinStored,
      miniBinCapacity: MINI_BIN_CAPACITY,
      carryingMiniBin: this.carryingMiniBin,
      totalDiapersLeft:
        this.floorDiapers.length + this.carriedDiapers + this.miniBinStored,
      totalDiapersInNap: this.totalDiapersInNap,
      binnedThisNap: this.binnedThisNap,
      nearMiniBin,
      nearKitchenBin,
      kickUnlocked: this.upgrades.kick > 0,
      isTiptoeing:
        this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight'),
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
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
