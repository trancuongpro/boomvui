import * as THREE from 'three';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createTileTexture(
  baseColor: string,
  _accentColor: string,
  maxAniso = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  // Calm neutral matte glaze to eliminate harsh glare on bright maps
  ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
  ctx.fillRect(0, 0, 256, 256);

  // Crisp, unmistakable lane & grid edges for dodging bombs cleanly
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.fillRect(4, 4, 248, 5);
  ctx.fillRect(4, 4, 5, 248);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.fillRect(4, 246, 248, 6);
  ctx.fillRect(246, 4, 6, 248);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Destructible Brick ("gạch đặt nổ được") — balanced medium-toned running-bond masonry courses
 * that stand out cleanly from walkways and pillars without being overly dark or glaring.
 */
export function createCrateTexture(
  mainColor: string,
  accentColor: string,
  maxAniso = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  // Balanced warm slate mortar
  ctx.fillStyle = '#2b3445';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 4;
  const rowH = 256 / rows;
  const gap = 8;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH + gap * 0.5;
    const h = rowH - gap;
    const offset = r % 2 === 1 ? 64 : 0;

    const segments =
      offset === 0
        ? [
            [4, 122],
            [132, 120],
          ]
        : [
            [4, 58],
            [68, 120],
            [194, 58],
          ];

    for (const [bx, bw] of segments) {
      ctx.fillStyle = mainColor;
      ctx.fillRect(bx, y, bw, h);

      // Clean warm rim highlight
      ctx.fillStyle = accentColor;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(bx, y, bw, 5);
      ctx.fillRect(bx, y, 4, h);

      // Gentle bottom/right brick depth shadow (not too dark)
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx, y + h - 7, bw, 7);
      ctx.fillRect(bx + bw - 6, y, 6, h);
      ctx.globalAlpha = 1;
    }
  }

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Fixed Indestructible Block Side ("gạch cố định") — calm beveled solid stone monolith (anti-glare)
 */
export function createWallTexture(
  wallColor: string,
  maxAniso = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 256, 256);

  // Tone down overly bright wall tones for comfortable readability
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.fillRect(0, 0, 256, 256);

  // Clean chamfered bevel border
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillRect(0, 0, 16, 256);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.fillRect(0, 236, 256, 20);
  ctx.fillRect(238, 0, 18, 256);

  // Crisp inner recessed panel
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.lineWidth = 6;
  ctx.strokeRect(26, 26, 204, 204);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Fixed Block Top Cap — calm matte-stone monolith cap without harsh white glare
 */
export function createWallCapTexture(
  wallColor: string,
  maxAniso = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle matte darkening so top cap never blinds the player
  ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
  ctx.fillRect(0, 0, 256, 256);

  // Outer chamfer highlight (top & left) and shadow (bottom & right)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(256, 0);
  ctx.lineTo(222, 34);
  ctx.lineTo(34, 34);
  ctx.lineTo(34, 222);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
  ctx.beginPath();
  ctx.moveTo(256, 256);
  ctx.lineTo(0, 256);
  ctx.lineTo(34, 222);
  ctx.lineTo(222, 222);
  ctx.lineTo(222, 34);
  ctx.lineTo(256, 0);
  ctx.closePath();
  ctx.fill();

  // Matte raised plateau face
  ctx.fillStyle = wallColor;
  ctx.fillRect(34, 34, 188, 188);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.15)';
  ctx.fillRect(34, 34, 188, 188);

  // Crisp border around plateau
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 5;
  ctx.strokeRect(34, 34, 188, 188);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Riveted Steel Perimeter Border Block Texture
 */
export function createBorderCurbTexture(
  baseColor: string,
  maxAniso = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 0, 128, 10);
  ctx.fillStyle = 'rgba(2,6,23,0.35)';
  ctx.fillRect(0, 118, 128, 10);
  ctx.strokeStyle = 'rgba(15,23,42,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 124);

  // 4 clean metallic rivets
  ctx.fillStyle = 'rgba(226,232,240,0.75)';
  for (const [rx, ry] of [
    [18, 18],
    [110, 18],
    [18, 110],
    [110, 110],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
  grad.addColorStop(0.65, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Animated jagged fire stream texture with transparent licking flame edges
 * for realistic running-edge fire beams along the explosion cross.
 */
export function createFlameStreamTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);

  // Outer red-orange jagged licking wave profile (seamless horizontally over 256px)
  const drawWaveBand = (
    halfAmp: number,
    baseHalfH: number,
    freq1: number,
    freq2: number,
    phase: number,
    fillStyle: CanvasGradient | string
  ) => {
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 2) {
      const t = (x / 256) * Math.PI * 2;
      const lick =
        Math.sin(t * freq1 + phase) * halfAmp * 0.65 +
        Math.cos(t * freq2 - phase * 1.4) * halfAmp * 0.35;
      const yTop = 64 - (baseHalfH + Math.abs(lick));
      if (x === 0) ctx.moveTo(x, yTop);
      else ctx.lineTo(x, yTop);
    }
    for (let x = 256; x >= 0; x -= 2) {
      const t = (x / 256) * Math.PI * 2;
      const lick =
        Math.cos(t * freq1 - phase * 0.9) * halfAmp * 0.65 +
        Math.sin(t * freq2 + phase * 1.2) * halfAmp * 0.35;
      const yBot = 64 + (baseHalfH + Math.abs(lick));
      ctx.lineTo(x, yBot);
    }
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
  };

  // Layer 1: Deep crimson-orange jagged outer border licks
  const gradOuter = ctx.createLinearGradient(0, 4, 0, 124);
  gradOuter.addColorStop(0, 'rgba(220, 38, 38, 0.92)');
  gradOuter.addColorStop(0.22, 'rgba(249, 115, 22, 0.98)');
  gradOuter.addColorStop(0.5, 'rgba(251, 146, 60, 1)');
  gradOuter.addColorStop(0.78, 'rgba(249, 115, 22, 0.98)');
  gradOuter.addColorStop(1, 'rgba(220, 38, 38, 0.92)');
  drawWaveBand(22, 34, 6, 13, 0.4, gradOuter);

  // Layer 2: Blazing golden-orange turbulent mid flame
  const gradMid = ctx.createLinearGradient(0, 20, 0, 108);
  gradMid.addColorStop(0, '#f97316');
  gradMid.addColorStop(0.3, '#facc15');
  gradMid.addColorStop(0.5, '#fef08a');
  gradMid.addColorStop(0.7, '#facc15');
  gradMid.addColorStop(1, '#f97316');
  drawWaveBand(14, 22, 5, 11, 1.3, gradMid);

  // Layer 3: White-hot continuous plasma streak down the middle
  drawWaveBand(6, 11, 4, 9, 2.1, '#ffffff');

  // Hot glowing sparks streaks along the wave boundary
  ctx.fillStyle = 'rgba(254, 249, 195, 0.9)';
  for (let i = 0; i < 18; i++) {
    const sx = (i * 43 + 11) % 244;
    const sy = 18 + ((i * 29) % 92);
    ctx.beginPath();
    ctx.ellipse(sx, sy, 6, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createSkyGradientTexture(
  topColor: string,
  bottomColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.65, bottomColor);
  grad.addColorStop(1, bottomColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
