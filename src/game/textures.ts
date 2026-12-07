import * as THREE from 'three';

export interface ProceduralTextureSet {
  woodColor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  bathTileColor: THREE.CanvasTexture;
  kitchenTileColor: THREE.CanvasTexture;
  rugColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(
  maxAnisotropy: number,
): ProceduralTextureSet {
  // 1. Warm Honey-Birch Wood Planks (Living/Hallway + Nursery)
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 512;
  woodCanvas.height = 512;
  const wctx = woodCanvas.getContext('2d')!;
  wctx.fillStyle = '#cdb38f';
  wctx.fillRect(0, 0, 512, 512);

  const woodBumpCanvas = document.createElement('canvas');
  woodBumpCanvas.width = 512;
  woodBumpCanvas.height = 512;
  const wbctx = woodBumpCanvas.getContext('2d')!;
  wbctx.fillStyle = '#b8b8b8';
  wbctx.fillRect(0, 0, 512, 512);

  const plankHeight = 64;
  for (let row = 0; row < 8; row++) {
    const y = row * plankHeight;
    const toneShift = ((row * 37) % 14) - 7;
    wctx.fillStyle = `rgb(${205 + toneShift}, ${178 + toneShift}, ${142 + toneShift})`;
    wctx.fillRect(0, y + 2, 512, plankHeight - 3);

    // Subtle soft wood grain lines
    wctx.strokeStyle = 'rgba(138, 108, 76, 0.18)';
    wctx.lineWidth = 1.5;
    for (let g = 0; g < 6; g++) {
      const gy = y + 8 + g * 9;
      wctx.beginPath();
      wctx.moveTo(0, gy);
      wctx.bezierCurveTo(170, gy + 3, 340, gy - 3, 512, gy);
      wctx.stroke();
    }

    // Plank seam
    wctx.fillStyle = 'rgba(128, 98, 68, 0.34)';
    wctx.fillRect(0, y, 512, 2);
    wbctx.fillStyle = '#686868';
    wbctx.fillRect(0, y, 512, 2);

    const jointX = ((row * 193 + 90) % 400) + 40;
    wctx.fillRect(jointX, y, 2, plankHeight);
    wbctx.fillRect(jointX, y, 2, plankHeight);
  }

  const woodColor = new THREE.CanvasTexture(woodCanvas);
  woodColor.colorSpace = THREE.SRGBColorSpace;
  woodColor.wrapS = THREE.RepeatWrapping;
  woodColor.wrapT = THREE.RepeatWrapping;
  woodColor.repeat.set(4, 3.5);
  woodColor.anisotropy = maxAnisotropy;

  const woodBump = new THREE.CanvasTexture(woodBumpCanvas);
  woodBump.wrapS = THREE.RepeatWrapping;
  woodBump.wrapT = THREE.RepeatWrapping;
  woodBump.repeat.set(4, 3.5);
  woodBump.anisotropy = maxAnisotropy;

  // 2. Soft Mist-Slate Bathroom Tiles
  const bathCanvas = document.createElement('canvas');
  bathCanvas.width = 256;
  bathCanvas.height = 256;
  const bctx = bathCanvas.getContext('2d')!;
  bctx.fillStyle = '#b4c6cd';
  bctx.fillRect(0, 0, 256, 256);
  const bSize = 64;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const alt = (gx + gy) % 2 === 0 ? 5 : -5;
      bctx.fillStyle = `rgb(${188 + alt}, ${205 + alt}, ${212 + alt})`;
      bctx.fillRect(gx * bSize + 2, gy * bSize + 2, bSize - 4, bSize - 4);
    }
  }
  const bathTileColor = new THREE.CanvasTexture(bathCanvas);
  bathTileColor.colorSpace = THREE.SRGBColorSpace;
  bathTileColor.wrapS = THREE.RepeatWrapping;
  bathTileColor.wrapT = THREE.RepeatWrapping;
  bathTileColor.repeat.set(2.5, 2.5);
  bathTileColor.anisotropy = maxAnisotropy;

  // 3. Warm Stone Terrazzo Kitchen Floor
  const kitCanvas = document.createElement('canvas');
  kitCanvas.width = 256;
  kitCanvas.height = 256;
  const kctx = kitCanvas.getContext('2d')!;
  kctx.fillStyle = '#d8cfc0';
  kctx.fillRect(0, 0, 256, 256);
  const specks = ['#b8ab98', '#98b09a', '#cca594', '#98abbc'];
  for (let i = 0; i < 120; i++) {
    kctx.fillStyle = specks[i % specks.length];
    const sx = (i * 73 + 19) % 256;
    const sy = (i * 137 + 41) % 256;
    const sr = 1.6 + (i % 3);
    kctx.beginPath();
    kctx.arc(sx, sy, sr, 0, Math.PI * 2);
    kctx.fill();
  }
  kctx.strokeStyle = 'rgba(148, 134, 116, 0.34)';
  kctx.lineWidth = 2;
  kctx.strokeRect(1, 1, 126, 126);
  kctx.strokeRect(129, 1, 126, 126);
  kctx.strokeRect(1, 129, 126, 126);
  kctx.strokeRect(129, 129, 126, 126);

  const kitchenTileColor = new THREE.CanvasTexture(kitCanvas);
  kitchenTileColor.colorSpace = THREE.SRGBColorSpace;
  kitchenTileColor.wrapS = THREE.RepeatWrapping;
  kitchenTileColor.wrapT = THREE.RepeatWrapping;
  kitchenTileColor.repeat.set(3, 4);
  kitchenTileColor.anisotropy = maxAnisotropy;

  // 4. Woven Soft Eucalyptus Nursery Rug
  const rugCanvas = document.createElement('canvas');
  rugCanvas.width = 256;
  rugCanvas.height = 256;
  const rctx = rugCanvas.getContext('2d')!;
  rctx.fillStyle = '#a8bea9';
  rctx.fillRect(0, 0, 256, 256);
  rctx.strokeStyle = 'rgba(130, 156, 132, 0.38)';
  rctx.lineWidth = 2;
  for (let i = 0; i < 256; i += 8) {
    rctx.beginPath();
    rctx.moveTo(0, i);
    rctx.lineTo(256, i);
    rctx.stroke();
  }
  rctx.strokeStyle = '#e7ece2';
  rctx.lineWidth = 12;
  rctx.strokeRect(14, 14, 228, 228);

  const rugColor = new THREE.CanvasTexture(rugCanvas);
  rugColor.colorSpace = THREE.SRGBColorSpace;
  rugColor.anisotropy = maxAnisotropy;

  // 5. Soft Radial Contact Shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(48, 38, 28, 0.56)');
  grad.addColorStop(0.55, 'rgba(48, 38, 28, 0.24)');
  grad.addColorStop(1, 'rgba(48, 38, 28, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);

  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  return {
    woodColor,
    woodBump,
    bathTileColor,
    kitchenTileColor,
    rugColor,
    contactShadow,
    dispose: () => {
      woodColor.dispose();
      woodBump.dispose();
      bathTileColor.dispose();
      kitchenTileColor.dispose();
      rugColor.dispose();
      contactShadow.dispose();
    },
  };
}
