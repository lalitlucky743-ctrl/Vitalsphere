import * as THREE from 'three';

export interface AnatomyTextureSet {
  brainColor: THREE.CanvasTexture;
  brainBump: THREE.CanvasTexture;
  myocardiumColor: THREE.CanvasTexture;
  myocardiumBump: THREE.CanvasTexture;
  lungColor: THREE.CanvasTexture;
  boneColor: THREE.CanvasTexture;
  boneBump: THREE.CanvasTexture;
  shellMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return [canvas, canvas.getContext('2d')];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates 100% procedural CanvasTextures for cortical sulci, myocardium striations,
 * pulmonary lobules, bone grain, and bio-scan micro-mesh (zero external assets).
 */
export function createAnatomyTextureSet(maxAnisotropy = 4): AnatomyTextureSet {
  const anisotropy = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Cerebral Gyri & Sulci (color + bump)
  const [brainCanvas, bCtx] = makeCanvas(256);
  const [brainBumpCanvas, bbCtx] = makeCanvas(256);
  if (bCtx && bbCtx) {
    bCtx.fillStyle = '#E89EB0';
    bCtx.fillRect(0, 0, 256, 256);
    bbCtx.fillStyle = '#C8C8C8';
    bbCtx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 42; i++) {
      const startX = (i * 53) % 256;
      const startY = ((i * 97) % 256);
      bCtx.beginPath();
      bbCtx.beginPath();
      bCtx.moveTo(startX, startY);
      bbCtx.moveTo(startX, startY);
      for (let s = 1; s <= 5; s++) {
        const cx = startX + Math.sin(i * 1.7 + s) * 26;
        const cy = startY + s * 14;
        const ex = startX + Math.cos(i * 1.1 + s * 1.4) * 24;
        const ey = startY + s * 16 + 6;
        bCtx.quadraticCurveTo(cx, cy, ex, ey);
        bbCtx.quadraticCurveTo(cx, cy, ex, ey);
      }
      bCtx.strokeStyle = i % 2 === 0 ? '#A8526A' : '#C96D84';
      bCtx.lineWidth = 4.5;
      bCtx.lineCap = 'round';
      bCtx.stroke();

      bbCtx.strokeStyle = '#383838';
      bbCtx.lineWidth = 5;
      bbCtx.lineCap = 'round';
      bbCtx.stroke();
    }
  }

  // 2. Myocardial Muscle Fiber & Microvascular Map
  const [heartCanvas, hCtx] = makeCanvas(256);
  const [heartBumpCanvas, hbCtx] = makeCanvas(256);
  if (hCtx && hbCtx) {
    const grad = hCtx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#B91C1C');
    grad.addColorStop(0.5, '#DC2626');
    grad.addColorStop(1, '#991B1B');
    hCtx.fillStyle = grad;
    hCtx.fillRect(0, 0, 256, 256);

    hbCtx.fillStyle = '#888888';
    hbCtx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 6) {
      hCtx.beginPath();
      hbCtx.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        const wy = y + Math.sin(x * 0.05 + y * 0.04) * 3;
        if (x === 0) {
          hCtx.moveTo(x, wy);
          hbCtx.moveTo(x, wy);
        } else {
          hCtx.lineTo(x, wy);
          hbCtx.lineTo(x, wy);
        }
      }
      hCtx.strokeStyle = y % 12 === 0 ? 'rgba(254, 202, 202, 0.2)' : 'rgba(69, 10, 10, 0.28)';
      hCtx.lineWidth = 1.6;
      hCtx.stroke();

      hbCtx.strokeStyle = y % 12 === 0 ? '#B8B8B8' : '#585858';
      hbCtx.lineWidth = 1.5;
      hbCtx.stroke();
    }
  }

  // 3. Pulmonary Pleura Lobular Texture
  const [lungCanvas, lCtx] = makeCanvas(256);
  if (lCtx) {
    lCtx.fillStyle = '#D98A9C';
    lCtx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 16; row++) {
      for (let col = 0; col < 16; col++) {
        const x = col * 16 + (row % 2) * 8;
        const y = row * 16;
        lCtx.strokeStyle = 'rgba(131, 44, 68, 0.28)';
        lCtx.lineWidth = 1;
        lCtx.beginPath();
        lCtx.arc(x, y, 7, 0, Math.PI * 2);
        lCtx.stroke();
      }
    }
  }

  // 4. Cortical Bone Periosteal Grain (color + bump)
  const [boneCanvas, boCtx] = makeCanvas(256);
  const [boneBumpCanvas, bobCtx] = makeCanvas(256);
  if (boCtx && bobCtx) {
    boCtx.fillStyle = '#EAE4D7';
    boCtx.fillRect(0, 0, 256, 256);
    bobCtx.fillStyle = '#909090';
    bobCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 85; i++) {
      const x = (i * 19) % 256;
      boCtx.strokeStyle = i % 3 === 0 ? 'rgba(180, 168, 148, 0.35)' : 'rgba(255, 255, 255, 0.25)';
      boCtx.lineWidth = 1 + (i % 2);
      boCtx.beginPath();
      boCtx.moveTo(x, 0);
      boCtx.lineTo(x + Math.sin(i) * 4, 256);
      boCtx.stroke();

      bobCtx.strokeStyle = i % 2 === 0 ? '#747474' : '#B2B2B2';
      bobCtx.lineWidth = 1;
      bobCtx.beginPath();
      bobCtx.moveTo(x, 0);
      bobCtx.lineTo(x + Math.sin(i) * 4, 256);
      bobCtx.stroke();
    }
  }

  // 5. Bio-Scan Micro-Contour Texture for Outer Shell
  const [shellCanvas, sCtx] = makeCanvas(256);
  if (sCtx) {
    sCtx.fillStyle = '#254268';
    sCtx.fillRect(0, 0, 256, 256);
    sCtx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
    sCtx.lineWidth = 1;
    for (let y = 0; y < 256; y += 16) {
      sCtx.beginPath();
      sCtx.moveTo(0, y);
      sCtx.lineTo(256, y);
      sCtx.stroke();
    }
    for (let x = 0; x < 256; x += 32) {
      sCtx.beginPath();
      sCtx.moveTo(x, 0);
      sCtx.lineTo(x, 256);
      sCtx.stroke();
    }
  }

  const brainColor = finalizeTexture(brainCanvas, true, anisotropy, 2, 2);
  const brainBump = finalizeTexture(brainBumpCanvas, false, anisotropy, 2, 2);
  const myocardiumColor = finalizeTexture(heartCanvas, true, anisotropy, 2, 2);
  const myocardiumBump = finalizeTexture(heartBumpCanvas, false, anisotropy, 2, 2);
  const lungColor = finalizeTexture(lungCanvas, true, anisotropy, 2, 2);
  const boneColor = finalizeTexture(boneCanvas, true, anisotropy, 1, 2);
  const boneBump = finalizeTexture(boneBumpCanvas, false, anisotropy, 1, 2);
  const shellMap = finalizeTexture(shellCanvas, true, anisotropy, 3, 4);

  return {
    brainColor,
    brainBump,
    myocardiumColor,
    myocardiumBump,
    lungColor,
    boneColor,
    boneBump,
    shellMap,
    dispose: () => {
      brainColor.dispose();
      brainBump.dispose();
      myocardiumColor.dispose();
      myocardiumBump.dispose();
      lungColor.dispose();
      boneColor.dispose();
      boneBump.dispose();
      shellMap.dispose();
    },
  };
}
