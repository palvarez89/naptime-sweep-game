import * as THREE from 'three';
import {
  APARTMENT_BOUNDS,
  BATHROOM_BIN_DOCK_POS,
  CRIB_POS,
  DiaperKind,
  KITCHEN_BIN_POS,
  ROLLING_CART_DOCK_POS,
} from './types';
import { ProceduralTextureSet } from './textures';

const DIAPER_TINTS = [0x82ab92, 0x89aac4, 0xd49a87];

export interface DadRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  carryStackGroup: THREE.Group;
  carriedDiapers: THREE.Group[];
  carriedBlowoutDiapers: THREE.Group[];
  carriedMiniBin: THREE.Group;
  carriedMiniBinFillMeshes: THREE.Group[];
}

export interface CribRig {
  group: THREE.Group;
  babyGroup: THREE.Group;
  mobileSpinner: THREE.Group;
  nightLightGlow: THREE.Mesh;
}

export interface KitchenBinRig {
  group: THREE.Group;
  lidPivot: THREE.Group;
  dropRing: THREE.Mesh;
}

export interface MiniBinRig {
  group: THREE.Group;
  fillMeshes: THREE.Group[];
  dockPad: THREE.Mesh;
}

export interface RollingCartRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  fillMeshes: THREE.Group[];
  dockPad: THREE.Mesh;
}

export interface CreakingPlankRig {
  group: THREE.Group;
  planks: THREE.Mesh[];
  baseColor: number;
}

export interface SqueakyToyRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
}

// Shared diaper geometries + cached MeshStandardMaterials for peak laptop GPU performance
let cachedDiaperBodyGeo: THREE.ExtrudeGeometry | null = null;
let cachedDiaperCuffGeo: THREE.ExtrudeGeometry | null = null;
let cachedStdFabricMat: THREE.MeshStandardMaterial | null = null;
let cachedStdCuffMat: THREE.MeshStandardMaterial | null = null;
let cachedBlowFabricMat: THREE.MeshStandardMaterial | null = null;
let cachedBlowCuffMat: THREE.MeshStandardMaterial | null = null;
let cachedBlowBandMat: THREE.MeshStandardMaterial | null = null;
const cachedTintMats: THREE.MeshStandardMaterial[] = [];

function getDiaperResources() {
  if (!cachedDiaperBodyGeo) {
    // Soft rounded-squircle folded diaper cushion (round-ish, NOT spherical)
    const s = new THREE.Shape();
    const rx = 0.135;
    const rz = 0.115;
    s.moveTo(-rx, -rz * 0.35);
    s.bezierCurveTo(-rx, -rz, rx, -rz, rx, -rz * 0.35);
    s.bezierCurveTo(rx * 1.08, rz * 0.45, rx * 0.72, rz, 0, rz);
    s.bezierCurveTo(-rx * 0.72, rz, -rx * 1.08, rz * 0.45, -rx, -rz * 0.35);

    cachedDiaperBodyGeo = new THREE.ExtrudeGeometry(s, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.042,
      bevelSegments: 3,
      curveSegments: 10,
    });
    cachedDiaperBodyGeo.rotateX(-Math.PI / 2);
    cachedDiaperBodyGeo.translate(0, 0.045, 0);
  }

  if (!cachedDiaperCuffGeo) {
    const c = new THREE.Shape();
    const w = 0.115;
    const h = 0.055;
    c.moveTo(-w, -h);
    c.quadraticCurveTo(0, -h * 1.25, w, -h);
    c.quadraticCurveTo(w * 1.05, 0, w, h);
    c.quadraticCurveTo(0, h * 0.85, -w, h);
    c.quadraticCurveTo(-w * 1.05, 0, -w, -h);

    cachedDiaperCuffGeo = new THREE.ExtrudeGeometry(c, {
      depth: 0.025,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.018,
      bevelSegments: 2,
      curveSegments: 8,
    });
    cachedDiaperCuffGeo.rotateX(-Math.PI / 2);
    cachedDiaperCuffGeo.translate(0, 0.098, -0.025);
  }

  if (!cachedStdFabricMat) {
    cachedStdFabricMat = new THREE.MeshStandardMaterial({
      color: 0xfaf6ee,
      roughness: 0.9,
      metalness: 0.0,
    });
    cachedStdCuffMat = new THREE.MeshStandardMaterial({
      color: 0xf1ebe0,
      roughness: 0.85,
      metalness: 0.0,
    });
    cachedBlowFabricMat = new THREE.MeshStandardMaterial({
      color: 0xe7cfb2,
      roughness: 0.92,
      metalness: 0.0,
    });
    cachedBlowCuffMat = new THREE.MeshStandardMaterial({
      color: 0xc9a07b,
      roughness: 0.88,
      metalness: 0.0,
    });
    cachedBlowBandMat = new THREE.MeshStandardMaterial({
      color: 0xc95238,
      roughness: 0.45,
      metalness: 0.04,
    });
    for (const c of DIAPER_TINTS) {
      cachedTintMats.push(
        new THREE.MeshStandardMaterial({
          color: c,
          roughness: 0.48,
          metalness: 0.04,
        }),
      );
    }
  }

  return {
    bodyGeo: cachedDiaperBodyGeo,
    cuffGeo: cachedDiaperCuffGeo,
    stdFabricMat: cachedStdFabricMat,
    stdCuffMat: cachedStdCuffMat!,
    blowFabricMat: cachedBlowFabricMat!,
    blowCuffMat: cachedBlowCuffMat!,
    blowBandMat: cachedBlowBandMat!,
    tintMats: cachedTintMats,
  };
}

export function createFoldedDiaperMesh(
  tintIndex: number,
  shadowTex: THREE.Texture,
  includeShadow = true,
  kind: DiaperKind = 'standard',
): THREE.Group {
  const group = new THREE.Group();
  const res = getDiaperResources();
  const isBlowout = kind === 'blowout';

  const fabricMat = isBlowout ? res.blowFabricMat : res.stdFabricMat;
  const cuffMat = isBlowout ? res.blowCuffMat : res.stdCuffMat;
  const tabMat = isBlowout
    ? res.blowBandMat
    : res.tintMats[tintIndex % res.tintMats.length];

  const visualGroup = new THREE.Group();
  if (isBlowout) {
    visualGroup.scale.set(1.22, 1.28, 1.22);
  }
  group.add(visualGroup);

  const body = new THREE.Mesh(res.bodyGeo, fabricMat);
  body.castShadow = true;
  body.receiveShadow = true;
  visualGroup.add(body);

  const cuff = new THREE.Mesh(res.cuffGeo, cuffMat);
  visualGroup.add(cuff);

  const stripeGeo = new THREE.BoxGeometry(0.21, 0.018, 0.036);
  const stripe = new THREE.Mesh(stripeGeo, tabMat);
  stripe.position.set(0, 0.142, -0.052);
  visualGroup.add(stripe);

  const tabGeo = new THREE.BoxGeometry(0.065, 0.026, 0.048);
  const leftTab = new THREE.Mesh(tabGeo, tabMat);
  leftTab.position.set(-0.15, 0.095, 0.01);
  leftTab.rotation.z = 0.25;
  leftTab.rotation.y = 0.15;
  visualGroup.add(leftTab);

  const rightTab = new THREE.Mesh(tabGeo, tabMat);
  rightTab.position.set(0.15, 0.095, 0.01);
  rightTab.rotation.z = -0.25;
  rightTab.rotation.y = -0.15;
  visualGroup.add(rightTab);

  if (isBlowout) {
    // Bulky heavy sagged center + unmistakable red-terracotta X warning straps (identical on floor & in arms)
    const heavyBulge = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 8),
      cuffMat,
    );
    heavyBulge.scale.set(1.15, 0.55, 1.0);
    heavyBulge.position.set(0, 0.125, 0.01);
    visualGroup.add(heavyBulge);

    const strapGeo = new THREE.BoxGeometry(0.27, 0.022, 0.04);
    const strapA = new THREE.Mesh(strapGeo, tabMat);
    strapA.position.set(0, 0.165, 0.0);
    strapA.rotation.y = Math.PI / 4;
    const strapB = new THREE.Mesh(strapGeo, tabMat);
    strapB.position.set(0, 0.166, 0.0);
    strapB.rotation.y = -Math.PI / 4;
    visualGroup.add(strapA, strapB);

    // Subtle hazard badge on top/front so it clearly reads "do not throw"
    const warnDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.016, 12),
      tabMat,
    );
    warnDisc.position.set(0, 0.175, 0.0);
    visualGroup.add(warnDisc);
  }

  if (includeShadow) {
    const shadowSize = isBlowout ? 0.72 : 0.62;
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(shadowSize, shadowSize * 0.9),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: isBlowout ? 0.72 : 0.65,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.014;
    group.add(shadow);
    group.userData.shadowMesh = shadow;
  }

  return group;
}

export function createCreakingPlankMesh(
  halfW: number,
  halfD: number,
): CreakingPlankRig {
  const group = new THREE.Group();
  const baseColor = 0xa98560;
  const plankMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.82,
    metalness: 0.02,
  });
  const seamMat = new THREE.MeshStandardMaterial({
    color: 0x6f533a,
    roughness: 0.9,
  });

  const planks: THREE.Mesh[] = [];
  const plankCount = 3;
  const plankDepth = (halfD * 2) / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const p = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 1.95, 0.022, plankDepth * 0.84),
      plankMat.clone(),
    );
    const zOffset = -halfD + plankDepth * (i + 0.5);
    p.position.set(0, 0.02, zOffset);
    p.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.018;
    p.receiveShadow = true;
    group.add(p);
    planks.push(p);

    const nail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.026, 8),
      seamMat,
    );
    nail.position.set((i % 2 === 0 ? -1 : 1) * halfW * 0.72, 0.021, zOffset);
    group.add(nail);
  }

  return { group, planks, baseColor };
}

export function createSqueakyToyMesh(
  variant: number,
  shadowTex: THREE.Texture,
): SqueakyToyRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.54, 0.54),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.016;
  group.add(shadow);

  const toyColor = variant % 2 === 0 ? 0xf2cd6d : 0xe59c89;
  const matteMat = new THREE.MeshStandardMaterial({
    color: toyColor,
    roughness: 0.52,
    metalness: 0.02,
  });
  const beakMat = new THREE.MeshStandardMaterial({
    color: 0xd97543,
    roughness: 0.4,
    metalness: 0.04,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x2e2823,
    roughness: 0.16,
  });

  const torso = new THREE.Mesh(
    new THREE.SphereGeometry(0.135, 14, 12),
    matteMat,
  );
  torso.scale.set(1.0, 0.82, 1.2);
  torso.position.set(0, 0.11, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), matteMat);
  head.position.set(0, 0.24, 0.075);
  head.castShadow = true;
  bodyGroup.add(head);

  const bill = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 10), beakMat);
  bill.rotation.x = Math.PI / 2;
  bill.position.set(0, 0.23, 0.18);
  bodyGroup.add(bill);

  const eyeGeo = new THREE.SphereGeometry(0.016, 8, 8);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.048, 0.265, 0.148);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.048, 0.265, 0.148);
  bodyGroup.add(eyeL, eyeR);

  return { group, bodyGroup };
}

export function createRollingCart(shadowTex: THREE.Texture): RollingCartRig {
  const group = new THREE.Group();
  group.position.set(ROLLING_CART_DOCK_POS.x, 0, ROLLING_CART_DOCK_POS.z);

  const dockPad = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.76, 32),
    new THREE.MeshBasicMaterial({
      color: 0x7d9e85,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  dockPad.rotation.x = -Math.PI / 2;
  dockPad.position.y = 0.022;
  group.add(dockPad);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.95),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xb99672,
    roughness: 0.68,
    metalness: 0.02,
  });
  const canvasMat = new THREE.MeshStandardMaterial({
    color: 0xd9e1d6,
    roughness: 0.88,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x4b443c,
    roughness: 0.45,
    metalness: 0.15,
  });

  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.045, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelOffsets = [
    [-0.3, 0.075, -0.26],
    [0.3, 0.075, -0.26],
    [-0.3, 0.075, 0.26],
    [0.3, 0.075, 0.26],
  ];
  for (const [wx, wy, wz] of wheelOffsets) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    group.add(w);
    wheels.push(w);
  }

  const basePlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.055, 0.62),
    woodMat,
  );
  basePlate.position.set(0, 0.14, 0);
  basePlate.castShadow = true;
  group.add(basePlate);

  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.4, 0.54),
    canvasMat,
  );
  basket.position.set(0, 0.36, 0);
  basket.castShadow = true;
  group.add(basket);

  const topRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.05, 0.6),
    woodMat,
  );
  topRim.position.set(0, 0.56, 0);
  group.add(topRim);

  const postGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.34, 8);
  const postL = new THREE.Mesh(postGeo, woodMat);
  postL.position.set(-0.26, 0.72, -0.26);
  const postR = new THREE.Mesh(postGeo, woodMat);
  postR.position.set(0.26, 0.72, -0.26);
  const gripBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.58, 10),
    woodMat,
  );
  gripBar.rotation.z = Math.PI / 2;
  gripBar.position.set(0, 0.88, -0.26);
  group.add(postL, postR, gripBar);

  const fillMeshes: THREE.Group[] = [];
  for (let i = 0; i < 12; i++) {
    const col = i % 2 === 0 ? -0.12 : 0.12;
    const row = Math.floor(i / 2) % 2 === 0 ? -0.1 : 0.1;
    const tier = Math.floor(i / 4);
    const miniD = createFoldedDiaperMesh(i % 3, shadowTex, false);
    miniD.scale.setScalar(0.68);
    miniD.position.set(col, 0.54 + tier * 0.1, row);
    miniD.rotation.y = i * 0.7;
    miniD.visible = false;
    group.add(miniD);
    fillMeshes.push(miniD);
  }

  return { group, wheels, fillMeshes, dockPad };
}

export function createDadModel(shadowTex: THREE.Texture): DadRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x7e8f9e,
    roughness: 0.88,
    metalness: 0.0,
  });
  const slipperMat = new THREE.MeshStandardMaterial({
    color: 0x5c6873,
    roughness: 0.72,
    metalness: 0.02,
  });
  const sweaterMat = new THREE.MeshStandardMaterial({
    color: 0x8ea995,
    roughness: 0.85,
    metalness: 0.0,
  });
  const shirtCollarMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    roughness: 0.8,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf0c9ae,
    roughness: 0.65,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x5e4a3d,
    roughness: 0.9,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x3b332c,
    roughness: 0.35,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  const legGeo = new THREE.CylinderGeometry(0.095, 0.085, 0.42, 12);
  const slipperGeo = new THREE.BoxGeometry(0.14, 0.08, 0.22);

  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.12, 0.26, 0);
  leftLeg.castShadow = true;
  const leftSlipper = new THREE.Mesh(slipperGeo, slipperMat);
  leftSlipper.position.set(0, -0.21, 0.03);
  leftLeg.add(leftSlipper);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.12, 0.26, 0);
  rightLeg.castShadow = true;
  const rightSlipper = new THREE.Mesh(slipperGeo, slipperMat);
  rightSlipper.position.set(0, -0.21, 0.03);
  rightLeg.add(rightSlipper);
  bodyGroup.add(rightLeg);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.25, 0.56, 16),
    sweaterMat,
  );
  torso.position.set(0, 0.72, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.03, 8, 16),
    shirtCollarMat,
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.0, 0.02);
  bodyGroup.add(collar);

  const head = new THREE.Group();
  head.position.set(0, 1.18, 0);
  bodyGroup.add(head);

  const headMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 18, 16),
    skinMat,
  );
  headMesh.castShadow = true;
  head.add(headMesh);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.198, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hairCap.rotation.x = -0.18;
  hairCap.position.y = 0.02;
  head.add(hairCap);

  const tuft = new THREE.Mesh(
    new THREE.ConeGeometry(0.06, 0.11, 8),
    hairMat,
  );
  tuft.position.set(0.02, 0.21, 0.04);
  tuft.rotation.z = -0.35;
  head.add(tuft);

  const eyeGeo = new THREE.SphereGeometry(0.022, 8, 8);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.068, 0.02, 0.172);
  head.add(leftEye);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.068, 0.02, 0.172);
  head.add(rightEye);

  const armGeo = new THREE.CylinderGeometry(0.065, 0.058, 0.42, 10);
  const handGeo = new THREE.SphereGeometry(0.058, 10, 10);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.27, 0.92, 0);
  const lArmMesh = new THREE.Mesh(armGeo, sweaterMat);
  lArmMesh.position.y = -0.18;
  lArmMesh.castShadow = true;
  const lHand = new THREE.Mesh(handGeo, skinMat);
  lHand.position.y = -0.4;
  leftArm.add(lArmMesh, lHand);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.27, 0.92, 0);
  const rArmMesh = new THREE.Mesh(armGeo, sweaterMat);
  rArmMesh.position.y = -0.18;
  rArmMesh.castShadow = true;
  const rHand = new THREE.Mesh(handGeo, skinMat);
  rHand.position.y = -0.4;
  rightArm.add(rArmMesh, rHand);
  bodyGroup.add(rightArm);

  const carryStackGroup = new THREE.Group();
  carryStackGroup.position.set(0, 0.6, 0.34);
  bodyGroup.add(carryStackGroup);

  const carriedDiapers: THREE.Group[] = [];
  const carriedBlowoutDiapers: THREE.Group[] = [];
  for (let i = 0; i < 8; i++) {
    const stdMesh = createFoldedDiaperMesh(i % 3, shadowTex, false, 'standard');
    stdMesh.position.y = i * 0.125;
    stdMesh.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.14;
    stdMesh.visible = false;
    carryStackGroup.add(stdMesh);
    carriedDiapers.push(stdMesh);

    const blowMesh = createFoldedDiaperMesh(i % 3, shadowTex, false, 'blowout');
    blowMesh.position.y = i * 0.125;
    blowMesh.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.1;
    blowMesh.visible = false;
    carryStackGroup.add(blowMesh);
    carriedBlowoutDiapers.push(blowMesh);
  }

  const carriedMiniBinObj = createMiniBinVisualOnly(shadowTex);
  carriedMiniBinObj.group.position.set(0, 0.48, 0.38);
  carriedMiniBinObj.group.scale.setScalar(0.86);
  carriedMiniBinObj.group.visible = false;
  bodyGroup.add(carriedMiniBinObj.group);

  return {
    group,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    carryStackGroup,
    carriedDiapers,
    carriedBlowoutDiapers,
    carriedMiniBin: carriedMiniBinObj.group,
    carriedMiniBinFillMeshes: carriedMiniBinObj.fillMeshes,
  };
}

export function createCribAndBaby(shadowTex: THREE.Texture): CribRig {
  const group = new THREE.Group();
  group.position.set(CRIB_POS.x, 0, CRIB_POS.z);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xc5a27d,
    roughness: 0.68,
    metalness: 0.0,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xf7f2e8,
    roughness: 0.85,
  });
  const blanketMat = new THREE.MeshStandardMaterial({
    color: 0x89ab91,
    roughness: 0.9,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf5d2ba,
    roughness: 0.65,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 1.8),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.42,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  const postGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.92, 12);
  const posts = [
    [-0.86, -0.58],
    [0.86, -0.58],
    [-0.86, 0.58],
    [0.86, 0.58],
  ];
  for (const [px, pz] of posts) {
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.set(px, 0.46, pz);
    post.castShadow = true;
    group.add(post);
  }

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.1, 1.18), woodMat);
  base.position.set(0, 0.28, 0);
  base.castShadow = true;
  group.add(base);

  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.14, 1.1),
    creamMat,
  );
  mattress.position.set(0, 0.39, 0);
  mattress.receiveShadow = true;
  group.add(mattress);

  const longRailGeo = new THREE.BoxGeometry(1.76, 0.07, 0.07);
  const frontRail = new THREE.Mesh(longRailGeo, woodMat);
  frontRail.position.set(0, 0.86, 0.58);
  const backRail = new THREE.Mesh(longRailGeo, woodMat);
  backRail.position.set(0, 0.86, -0.58);
  group.add(frontRail, backRail);

  const shortRailGeo = new THREE.BoxGeometry(0.07, 0.07, 1.2);
  const leftRail = new THREE.Mesh(shortRailGeo, woodMat);
  leftRail.position.set(-0.86, 0.86, 0);
  const rightRail = new THREE.Mesh(shortRailGeo, woodMat);
  rightRail.position.set(0.86, 0.86, 0);
  group.add(leftRail, rightRail);

  const slatGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8);
  for (let i = -5; i <= 5; i++) {
    const sx = i * 0.14;
    const fSlat = new THREE.Mesh(slatGeo, creamMat);
    fSlat.position.set(sx, 0.58, 0.58);
    const bSlat = new THREE.Mesh(slatGeo, creamMat);
    bSlat.position.set(sx, 0.58, -0.58);
    group.add(fSlat, bSlat);
  }

  const babyGroup = new THREE.Group();
  babyGroup.position.set(-0.08, 0.48, 0);
  group.add(babyGroup);

  const swaddle = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.14, 0.26, 8, 14),
    blanketMat,
  );
  swaddle.rotation.z = Math.PI / 2;
  babyGroup.add(swaddle);

  const babyHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.125, 14, 14),
    skinMat,
  );
  babyHead.position.set(-0.24, 0.04, 0);
  babyGroup.add(babyHead);

  const beanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0xe6c4b8, roughness: 0.85 }),
  );
  beanie.position.set(-0.26, 0.05, 0);
  beanie.rotation.z = 0.6;
  babyGroup.add(beanie);

  const mobileArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.72, 8),
    woodMat,
  );
  mobileArm.position.set(0.1, 1.18, -0.55);
  group.add(mobileArm);

  const mobileCross = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.55, 8),
    woodMat,
  );
  mobileCross.rotation.x = Math.PI / 2;
  mobileCross.position.set(0.1, 1.52, -0.28);
  group.add(mobileCross);

  const mobileSpinner = new THREE.Group();
  mobileSpinner.position.set(0.1, 1.44, -0.02);
  group.add(mobileSpinner);

  const charmColors = [0xe4b8a8, 0xb6cad8, 0xc3d6c4, 0xf2dfb4];
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6),
      woodMat,
    );
    arm.rotation.z = Math.PI / 2;
    arm.rotation.y = angle;
    arm.position.set(Math.cos(angle) * 0.12, 0, Math.sin(angle) * 0.12);
    mobileSpinner.add(arm);

    const charm = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.055, 0),
      new THREE.MeshStandardMaterial({
        color: charmColors[i],
        roughness: 0.45,
      }),
    );
    charm.position.set(Math.cos(angle) * 0.22, -0.1, Math.sin(angle) * 0.22);
    mobileSpinner.add(charm);
  }

  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, 0.08, 12),
    woodMat,
  );
  lampBase.position.set(-1.15, 0.04, -0.45);
  group.add(lampBase);

  const nightLightGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 14, 14),
    new THREE.MeshStandardMaterial({
      color: 0xffecd1,
      emissive: 0xffd296,
      emissiveIntensity: 0.9,
      roughness: 0.4,
    }),
  );
  nightLightGlow.position.set(-1.15, 0.2, -0.45);
  group.add(nightLightGlow);

  return { group, babyGroup, mobileSpinner, nightLightGlow };
}

export function createKitchenBin(shadowTex: THREE.Texture): KitchenBinRig {
  const group = new THREE.Group();
  group.position.set(KITCHEN_BIN_POS.x, 0, KITCHEN_BIN_POS.z);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf4f0e8,
    roughness: 0.45,
    metalness: 0.04,
  });
  const lidMat = new THREE.MeshStandardMaterial({
    color: 0x8ea894,
    roughness: 0.35,
    metalness: 0.08,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xc2c8c9,
    roughness: 0.25,
    metalness: 0.85,
  });

  const dropRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.78, 36),
    new THREE.MeshBasicMaterial({
      color: 0x8ea894,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  dropRing.rotation.x = -Math.PI / 2;
  dropRing.position.y = 0.025;
  group.add(dropRing);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  const binBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.28, 0.86, 20),
    bodyMat,
  );
  binBody.position.y = 0.43;
  binBody.castShadow = true;
  group.add(binBody);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.325, 0.025, 10, 24),
    metalMat,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.86;
  group.add(rim);

  const pedal = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.04, 0.14),
    metalMat,
  );
  pedal.position.set(0, 0.04, 0.33);
  group.add(pedal);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.87, -0.28);
  group.add(lidPivot);

  const lidDome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.33, 0.12, 20),
    lidMat,
  );
  lidDome.position.set(0, 0.05, 0.28);
  lidDome.castShadow = true;
  lidPivot.add(lidDome);

  const lidHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.03, 0.04),
    metalMat,
  );
  lidHandle.position.set(0, 0.12, 0.48);
  lidPivot.add(lidHandle);

  return { group, lidPivot, dropRing };
}

function createMiniBinVisualOnly(shadowTex: THREE.Texture): {
  group: THREE.Group;
  fillMeshes: THREE.Group[];
} {
  const group = new THREE.Group();

  const bucketMat = new THREE.MeshStandardMaterial({
    color: 0xb7c7d4,
    roughness: 0.42,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    roughness: 0.35,
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0x798a96,
    roughness: 0.3,
    metalness: 0.65,
  });

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.21, 0.44, 18),
    bucketMat,
  );
  body.position.y = 0.22;
  body.castShadow = true;
  group.add(body);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.265, 0.025, 8, 20),
    rimMat,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.44;
  group.add(rim);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.25, 0.016, 8, 20, Math.PI),
    handleMat,
  );
  handle.position.y = 0.44;
  handle.rotation.z = 0.22;
  group.add(handle);

  const fillMeshes: THREE.Group[] = [];
  const offsets = [
    [-0.07, 0.35, -0.05],
    [0.07, 0.36, -0.05],
    [-0.06, 0.39, 0.06],
    [0.07, 0.4, 0.06],
    [0.0, 0.46, 0.0],
    [-0.08, 0.47, 0.0],
    [0.08, 0.48, 0.01],
    [0.0, 0.51, -0.06],
    [0.0, 0.53, 0.05],
  ];
  for (let i = 0; i < offsets.length; i++) {
    const miniDiaper = createFoldedDiaperMesh(i % 3, shadowTex, false);
    miniDiaper.scale.setScalar(0.62);
    miniDiaper.position.set(offsets[i][0], offsets[i][1], offsets[i][2]);
    miniDiaper.rotation.y = i * 0.9;
    miniDiaper.visible = false;
    group.add(miniDiaper);
    fillMeshes.push(miniDiaper);
  }

  return { group, fillMeshes };
}

export function createBathroomMiniBin(shadowTex: THREE.Texture): MiniBinRig {
  const { group, fillMeshes } = createMiniBinVisualOnly(shadowTex);
  group.position.set(BATHROOM_BIN_DOCK_POS.x, 0, BATHROOM_BIN_DOCK_POS.z);

  const dockPad = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.54, 28),
    new THREE.MeshBasicMaterial({
      color: 0x8ea7ba,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  dockPad.rotation.x = -Math.PI / 2;
  dockPad.position.y = 0.022;
  group.add(dockPad);

  return { group, fillMeshes, dockPad };
}

export function buildApartmentEnvironment(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
): void {
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({
      color: 0xd2c7b6,
      roughness: 0.95,
    }),
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.03;
  outerGround.receiveShadow = true;
  scene.add(outerGround);

  const w = APARTMENT_BOUNDS.maxX - APARTMENT_BOUNDS.minX;
  const d = APARTMENT_BOUNDS.maxZ - APARTMENT_BOUNDS.minZ;
  const mainFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({
      map: textures.woodColor,
      bumpMap: textures.woodBump,
      bumpScale: 0.015,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  mainFloor.rotation.x = -Math.PI / 2;
  mainFloor.position.y = 0;
  mainFloor.receiveShadow = true;
  scene.add(mainFloor);

  const bathFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(5.3, 4.7),
    new THREE.MeshStandardMaterial({
      map: textures.bathTileColor,
      roughness: 0.48,
      metalness: 0.04,
    }),
  );
  bathFloor.rotation.x = -Math.PI / 2;
  bathFloor.position.set(-4.55, 0.012, 3.05);
  bathFloor.receiveShadow = true;
  scene.add(bathFloor);

  const kitchenFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(4.7, d),
    new THREE.MeshStandardMaterial({
      map: textures.kitchenTileColor,
      roughness: 0.54,
      metalness: 0.03,
    }),
  );
  kitchenFloor.rotation.x = -Math.PI / 2;
  kitchenFloor.position.set(4.85, 0.012, 0);
  kitchenFloor.receiveShadow = true;
  scene.add(kitchenFloor);

  const nurseryRug = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 2.7),
    new THREE.MeshStandardMaterial({
      map: textures.rugColor,
      roughness: 0.95,
    }),
  );
  nurseryRug.rotation.x = -Math.PI / 2;
  nurseryRug.position.set(-4.6, 0.018, -2.5);
  nurseryRug.receiveShadow = true;
  scene.add(nurseryRug);

  const livingRug = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 2.2),
    new THREE.MeshStandardMaterial({
      map: textures.livingRugColor,
      roughness: 0.94,
    }),
  );
  livingRug.rotation.x = -Math.PI / 2;
  livingRug.position.set(0.35, 0.018, -2.3);
  livingRug.receiveShadow = true;
  scene.add(livingRug);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xebe4d6,
    roughness: 0.88,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xbfa485,
    roughness: 0.72,
  });

  const addWall = (cx: number, cz: number, wx: number, wz: number, h = 1.25) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(wx, h, wz), wallMat);
    wall.position.set(cx, h / 2, cz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(wx + 0.03, 0.06, wz + 0.03),
      trimMat,
    );
    cap.position.set(cx, h + 0.03, cz);
    scene.add(cap);
  };

  addWall(0, APARTMENT_BOUNDS.minZ - 0.12, w + 0.48, 0.24, 1.55);
  addWall(APARTMENT_BOUNDS.minX - 0.12, 0, 0.24, d + 0.48, 1.45);
  addWall(APARTMENT_BOUNDS.maxX + 0.12, 0, 0.24, d + 0.48, 1.45);
  addWall(0, APARTMENT_BOUNDS.maxZ + 0.1, w + 0.44, 0.2, 0.42);

  addWall(-5.7, 0.6, 3.0, 0.22, 1.15);
  addWall(-1.8, -3.525, 0.24, 3.75, 1.25);
  addWall(-1.8, 3.675, 0.24, 3.45, 0.95);
  addWall(2.5, -3.55, 0.24, 3.7, 1.25);

  const woodFurnMat = new THREE.MeshStandardMaterial({
    color: 0xc2a07b,
    roughness: 0.72,
  });
  const sofaMat = new THREE.MeshStandardMaterial({
    color: 0xb6a997,
    roughness: 0.9,
  });
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xf6f3ec,
    roughness: 0.25,
    metalness: 0.05,
  });
  const counterTopMat = new THREE.MeshStandardMaterial({
    color: 0xf1ede4,
    roughness: 0.35,
    metalness: 0.04,
  });

  const changeTable = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.85, 1.35),
    woodFurnMat,
  );
  changeTable.position.set(-6.55, 0.425, -0.8);
  changeTable.castShadow = true;
  const changePad = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.08, 1.18),
    ceramicMat,
  );
  changePad.position.set(-6.55, 0.89, -0.8);
  scene.add(changeTable, changePad);

  const sofaBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.38, 1.05),
    sofaMat,
  );
  sofaBase.position.set(0.4, 0.22, -4.25);
  sofaBase.castShadow = true;
  const sofaBack = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.46, 0.26),
    sofaMat,
  );
  sofaBack.position.set(0.4, 0.56, -4.64);
  const sofaArmL = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.34, 1.05),
    sofaMat,
  );
  sofaArmL.position.set(-0.58, 0.44, -4.25);
  const sofaArmR = sofaArmL.clone();
  sofaArmR.position.set(1.38, 0.44, -4.25);
  // Subtle lightweight accent cushions on sofa
  const cushionL = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.24, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xd0927e, roughness: 0.88 }),
  );
  cushionL.position.set(-0.28, 0.52, -4.38);
  cushionL.rotation.set(-0.2, 0.35, 0.12);
  const cushionR = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.24, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x86a38d, roughness: 0.88 }),
  );
  cushionR.position.set(1.08, 0.52, -4.38);
  cushionR.rotation.set(-0.2, -0.35, -0.12);
  scene.add(sofaBase, sofaBack, sofaArmL, sofaArmR, cushionL, cushionR);

  const ottoman = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.4, 0.34, 18),
    new THREE.MeshStandardMaterial({ color: 0xdfd3c2, roughness: 0.88 }),
  );
  ottoman.position.set(0.42, 0.17, -2.6);
  ottoman.castShadow = true;
  scene.add(ottoman);

  const tubOuter = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.56, 2.55),
    ceramicMat,
  );
  tubOuter.position.set(-6.25, 0.28, 3.72);
  tubOuter.castShadow = true;
  const tubInner = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.08, 2.15),
    new THREE.MeshStandardMaterial({ color: 0xc8dce3, roughness: 0.2 }),
  );
  tubInner.position.set(-6.25, 0.54, 3.72);
  scene.add(tubOuter, tubInner);

  const kCounter = new THREE.Mesh(
    new THREE.BoxGeometry(3.55, 0.88, 1.05),
    woodFurnMat,
  );
  kCounter.position.set(5.12, 0.44, -4.38);
  kCounter.castShadow = true;
  const kCounterTop = new THREE.Mesh(
    new THREE.BoxGeometry(3.62, 0.07, 1.12),
    counterTopMat,
  );
  kCounterTop.position.set(5.12, 0.91, -4.38);
  const sinkBasin = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.02, 0.48),
    new THREE.MeshStandardMaterial({ color: 0x9aa2a5, roughness: 0.35, metalness: 0.75 }),
  );
  sinkBasin.position.set(5.4, 0.948, -4.36);
  scene.add(kCounter, kCounterTop, sinkBasin);

  const kIsland = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.85, 1.3),
    new THREE.MeshStandardMaterial({ color: 0xb7c8b8, roughness: 0.72 }),
  );
  kIsland.position.set(4.9, 0.425, -0.55);
  kIsland.castShadow = true;
  const kIslandTop = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.07, 1.4),
    counterTopMat,
  );
  kIslandTop.position.set(4.9, 0.88, -0.55);
  scene.add(kIsland, kIslandTop);
}
