import * as THREE from 'three';
import { getSkinById } from '../data/skins';
import { CustomSkinColors, EquippedSkins, Gender, SkinItem } from '../types/game';

export interface CharacterRig {
  root: THREE.Group;
  bodyRoot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shieldBubble: THREE.Mesh;
  titleGroup?: THREE.Group;
  titleSprite?: THREE.Sprite;
  titleHaloRing?: THREE.Mesh;
  nameAnchorHeight: number;
}

export interface CharacterTitleVisual {
  label: string;
  color: string;
}

function buildNeonTitleHalo(title: CharacterTitleVisual): {
  group: THREE.Group;
  sprite: THREE.Sprite;
  ring: THREE.Mesh;
} {
  const group = new THREE.Group();
  const neonColor = new THREE.Color(title.color);

  // Subtle glowing angel-halo ellipse ring right behind the text above the head
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.022, 10, 36),
    new THREE.MeshBasicMaterial({
      color: neonColor,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  ring.rotation.x = Math.PI / 2;
  ring.scale.set(1.22, 0.72, 1);
  ring.position.y = -0.05;
  group.add(ring);

  // High-DPI neon text sprite (slightly wider than character torso)
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const text = title.label.toUpperCase();
  const fontSize = text.length >= 5 ? 58 : 66;
  ctx.font = `900 ${fontSize}px "Fredoka", "Baloo 2", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cx = canvas.width / 2;
  const cy = canvas.height / 2 + 2;

  // Outer angel-halo neon glow pass
  ctx.save();
  ctx.shadowColor = title.color;
  ctx.shadowBlur = 24;
  ctx.lineWidth = 10;
  ctx.strokeStyle = title.color;
  ctx.strokeText(text, cx, cy);
  ctx.restore();

  // Mid glowing rim
  ctx.save();
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(text, cx, cy);
  ctx.restore();

  // Crisp bright core fill tinted lightly with chosen neon color
  ctx.save();
  ctx.fillStyle = title.color;
  ctx.fillText(text, cx, cy);
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, cx, cy - 1);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  const spriteMat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 1,
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(1.18, 0.42, 1);
  sprite.position.y = 0.06;
  group.add(sprite);

  group.position.y = 1.62;
  return { group, sprite, ring };
}

function makeMat(
  color: string,
  metallic = false,
  roughness = 0.36
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    metalness: metallic ? 0.68 : 0.08,
    roughness: metallic ? 0.24 : roughness,
  });
}

function buildChibiHair(
  hair: SkinItem | null,
  gender: Gender,
  overrideColor?: string
): THREE.Group {
  const g = new THREE.Group();
  const baseColor =
    overrideColor ||
    (hair ? hair.primaryColor : gender === 'male' ? '#1e293b' : '#451a03');
  const accentColor = hair ? hair.accentColor : '#f59e0b';
  const mat = makeMat(baseColor, hair?.metallic ?? false, 0.32);
  const accMat = makeMat(accentColor, true, 0.25);
  const sil = hair ? hair.silhouette : gender === 'male' ? 0 : 1;
  const variant = sil % 10;
  const orn = hair ? hair.ornament : 0;

  // Base chibi hair dome
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.355, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.64),
    mat
  );
  cap.position.y = 0.025;
  cap.castShadow = true;
  g.add(cap);

  const backShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 16, 12, 0, Math.PI * 2, Math.PI * 0.28, Math.PI * 0.52),
    mat
  );
  backShell.position.set(0, -0.02, -0.045);
  g.add(backShell);

  if (variant === 0) {
    for (let i = 0; i < 7; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.28, 6), mat);
      const a = (i / 6) * Math.PI * 1.4 - Math.PI * 0.7;
      spike.position.set(Math.sin(a) * 0.22, 0.28 + (i % 2) * 0.06, Math.cos(a) * 0.16 - 0.03);
      spike.rotation.z = -Math.sin(a) * 0.55;
      spike.rotation.x = Math.cos(a) * 0.45;
      g.add(spike);
    }
  } else if (variant === 1) {
    for (const side of [-1, 1]) {
      const bow = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), accMat);
      bow.position.set(side * 0.34, 0.12, -0.04);
      g.add(bow);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.46, 10), mat);
      tail.position.set(side * 0.4, -0.1, -0.08);
      tail.rotation.z = side * 0.32;
      tail.rotation.x = Math.PI;
      g.add(tail);
    }
  } else if (variant === 2) {
    const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.48, 16), mat);
    cape.position.set(0, -0.2, -0.09);
    g.add(cape);
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 6, 8), mat);
      lock.position.set(side * 0.28, -0.12, 0.15);
      g.add(lock);
    }
  } else if (variant === 3) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.025, 8, 12), accMat);
    ring.position.set(0, 0.24, -0.29);
    g.add(ring);
    const pony = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 10), mat);
    pony.position.set(0, 0.05, -0.38);
    pony.rotation.x = Math.PI + 0.42;
    g.add(pony);
  } else if (variant === 4) {
    const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.2, 18), mat);
    bob.position.set(0, -0.03, -0.01);
    g.add(bob);
  } else if (variant === 5) {
    const swoop = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.26, 6, 10), mat);
    swoop.rotation.z = 1.15;
    swoop.position.set(0.06, 0.26, 0.15);
    g.add(swoop);
  } else if (variant === 6) {
    const puffs = [[0, 0.28, 0], [-0.22, 0.22, 0], [0.22, 0.22, 0], [0, 0.22, -0.22]];
    for (const [px, py, pz] of puffs) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mat);
      p.position.set(px, py, pz);
      g.add(p);
    }
  } else if (variant === 7) {
    for (const side of [-1, 1]) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), mat);
      bun.position.set(side * 0.26, 0.3, -0.04);
      g.add(bun);
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 12), accMat);
      wrap.position.set(side * 0.26, 0.23, -0.04);
      wrap.rotation.x = Math.PI / 2;
      g.add(wrap);
    }
  } else if (variant === 8) {
    const crest = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.26, 8, 10), mat);
    crest.rotation.x = Math.PI / 2.2;
    crest.position.set(0, 0.32, 0.1);
    g.add(crest);
  } else {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(0.085 - k * 0.012, 8, 8), mat);
        seg.position.set(side * 0.3, -0.06 - k * 0.12, 0.04);
        g.add(seg);
      }
    }
  }

  // Secondary structural flair (mohawk/ahoge/clip/drill curls) for silhouettes 10..19 & ornaments
  if (sil >= 10 || orn >= 2) {
    const ahoge = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), accMat);
    ahoge.position.set(0, 0.42, 0.05);
    ahoge.rotation.z = -0.35;
    g.add(ahoge);
  }
  if (orn === 1 || orn === 3) {
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.04), accMat);
    clip.position.set(0.2, 0.18, 0.29);
    clip.rotation.z = -0.25;
    g.add(clip);
  }

  const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.09), mat);
  bangs.position.set(0, 0.16, 0.3);
  g.add(bangs);

  return g;
}

function buildChibiHat(hat: SkinItem, overrideColor?: string): THREE.Group {
  const g = new THREE.Group();
  const mainMat = makeMat(overrideColor || hat.primaryColor, hat.metallic, 0.34);
  const secMat = makeMat(hat.secondaryColor, hat.metallic, 0.42);
  const accMat = makeMat(hat.accentColor, true, 0.22);
  const sil = hat.silhouette % 10;
  const upperTier = hat.silhouette >= 10;

  if (sil === 0) {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.37, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      mainMat
    );
    g.add(dome);
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.36, 0.035, 16, 1, false, -0.95, 1.9),
      secMat
    );
    visor.position.set(0, 0.02, upperTier ? -0.15 : 0.15);
    if (upperTier) visor.rotation.y = Math.PI; // Snapback backwards!
    g.add(visor);
    const badge = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), accMat);
    badge.position.set(0, 0.18, 0.34);
    g.add(badge);
  } else if (sil === 1) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.14, 18), mainMat);
    band.position.y = 0.16;
    g.add(band);
    for (let i = 0; i < (upperTier ? 8 : 6); i++) {
      const a = (i / (upperTier ? 8 : 6)) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, upperTier ? 0.24 : 0.18, 6), accMat);
      spike.position.set(Math.sin(a) * 0.25, 0.3, Math.cos(a) * 0.25);
      g.add(spike);
    }
  } else if (sil === 2) {
    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.37, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      mainMat
    );
    g.add(beanie);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.055, 8, 22), secMat);
    cuff.rotation.x = Math.PI / 2;
    g.add(cuff);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(
        upperTier ? new THREE.SphereGeometry(0.11, 10, 8) : new THREE.ConeGeometry(0.1, 0.2, 6),
        accMat
      );
      ear.position.set(s * 0.22, 0.35, 0.02);
      if (!upperTier) ear.rotation.z = -s * 0.32;
      g.add(ear);
    }
  } else if (sil === 3) {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.46, 0.06, upperTier ? 6 : 3), mainMat);
    brim.position.y = 0.1;
    g.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.22, 14), secMat);
    crown.position.y = 0.2;
    g.add(crown);
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085), accMat);
    emblem.position.set(0, 0.22, 0.29);
    g.add(emblem);
  } else if (sil === 4) {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.035, 22), mainMat);
    brim.position.y = 0.06;
    g.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.31, upperTier ? 0.45 : 0.6, 14), mainMat);
    cone.position.y = 0.34;
    cone.rotation.z = upperTier ? 0.2 : -0.14;
    g.add(cone);
    const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.035, 6, 18), accMat);
    buckle.rotation.x = Math.PI / 2;
    buckle.position.y = 0.1;
    g.add(buckle);
  } else if (sil === 5) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 8, 20, Math.PI), mainMat);
    band.position.y = 0.04;
    g.add(band);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, upperTier ? 0.18 : 0.3, 6, 10), secMat);
      ear.position.set(s * 0.16, 0.42, 0);
      ear.rotation.z = -s * (upperTier ? 0.45 : 0.18);
      g.add(ear);
    }
  } else if (sil === 6) {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 16), mainMat);
    shell.position.y = -0.04;
    g.add(shell);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.18), accMat);
    visor.position.set(0, -0.02, 0.33);
    g.add(visor);
    if (upperTier) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.45), secMat);
      fin.position.set(0, 0.35, -0.05);
      g.add(fin);
    }
  } else if (sil === 7) {
    const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.13, 20), mainMat);
    beret.position.set(0.05, 0.18, 0);
    beret.rotation.z = -0.18;
    g.add(beret);
    const stem = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), accMat);
    stem.position.set(0.06, 0.28, 0);
    g.add(stem);
  } else if (sil === 8) {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.03, 24), mainMat);
    brim.position.y = 0.08;
    g.add(brim);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.31, 0.22, 16), mainMat);
    top.position.y = 0.2;
    g.add(top);
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.05, 16), accMat);
    ribbon.position.y = 0.12;
    g.add(ribbon);
  } else {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.365, 0.365, 0.09, 20, 1, true), mainMat);
    band.position.y = 0.08;
    g.add(band);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 8, 22), accMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.42;
    g.add(halo);
  }

  // Ornament flair (e.g., side feather / horns / glowing gem)
  if (hat.ornament === 2 || hat.ornament === 4) {
    const feather = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 5), accMat);
    feather.position.set(0.28, 0.28, -0.05);
    feather.rotation.z = -0.5;
    g.add(feather);
  }

  return g;
}

function buildChibiGlasses(glasses: SkinItem, overrideColor?: string): THREE.Group {
  const g = new THREE.Group();
  const frameMat = makeMat(overrideColor || glasses.primaryColor, true, 0.2);
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(overrideColor || glasses.accentColor),
    metalness: 0.15,
    roughness: 0.1,
    transparent: true,
    opacity: 0.74,
    clearcoat: 1.0,
  });

  const sil = glasses.silhouette % 10;
  const zPos = 0.35;

  if (sil === 3 || sil === 7 || sil === 9) {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.15, 0.08), lensMat);
    visor.position.set(0, 0.0, zPos);
    g.add(visor);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.03, 0.09), frameMat);
    bar.position.set(0, 0.075, zPos);
    g.add(bar);
  } else if (sil === 6) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0.13, 0, zPos);
    g.add(lens);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 8, 18), frameMat);
    ring.position.set(0.13, 0, zPos);
    g.add(ring);
  } else {
    const isRound = sil === 0 || sil === 1 || sil === 2 || sil === 4;
    for (const s of [-1, 1]) {
      const geo = isRound
        ? new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16)
        : new THREE.BoxGeometry(0.2, 0.13, 0.02);
      const lens = new THREE.Mesh(geo, lensMat);
      if (isRound) lens.rotation.x = Math.PI / 2;
      lens.position.set(s * 0.135, 0, zPos);
      g.add(lens);

      const ringGeo = isRound
        ? new THREE.TorusGeometry(0.112, 0.018, 8, 18)
        : new THREE.BoxGeometry(0.215, 0.145, 0.022);
      const ring = new THREE.Mesh(ringGeo, frameMat);
      ring.position.set(s * 0.135, 0, zPos);
      if (!isRound) ring.scale.set(1, 1, 0.6);
      g.add(ring);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.022, 0.022), frameMat);
    bridge.position.set(0, 0.02, zPos);
    g.add(bridge);
  }
  return g;
}

export function buildCharacterRig(
  gender: Gender,
  equipped: EquippedSkins,
  customColors?: CustomSkinColors,
  title?: CharacterTitleVisual | null
): CharacterRig {
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const hat = getSkinById(equipped.hat);
  const glasses = getSkinById(equipped.glasses);
  const hair = getSkinById(equipped.hair);
  const top = getSkinById(equipped.top);
  const pants = getSkinById(equipped.pants);
  const shoes = getSkinById(equipped.shoes);

  const skinMat = makeMat('#ffe0c8', false, 0.5);
  const eyeWhiteMat = makeMat('#ffffff', false, 0.15);
  const eyeIrisMat = makeMat(
    gender === 'male' ? '#1d4ed8' : '#9333ea',
    false,
    0.12
  );
  const pupilMat = makeMat('#0f172a', false, 0.1);
  const blushMat = makeMat('#fb7185', false, 0.6);

  const topColor =
    customColors?.top || (top ? top.primaryColor : gender === 'male' ? '#2563eb' : '#ec4899');
  const topSec = top ? top.secondaryColor : gender === 'male' ? '#1e40af' : '#be185d';
  const topAcc = top ? top.accentColor : '#fbbf24';
  const topMat = makeMat(topColor, top?.metallic ?? false, 0.4);
  const topSecMat = makeMat(topSec, false, 0.45);
  const topAccMat = makeMat(topAcc, true, 0.25);

  const pantsColor =
    customColors?.pants || (pants ? pants.primaryColor : '#334155');
  const pantsAcc = pants ? pants.accentColor : '#94a3b8';
  const pantsMat = makeMat(pantsColor, pants?.metallic ?? false, 0.5);
  const pantsAccMat = makeMat(pantsAcc, false, 0.42);

  const shoeColor =
    customColors?.shoes || (shoes ? shoes.primaryColor : '#f8fafc');
  const shoeSoleColor = shoes ? shoes.secondaryColor : '#1e293b';
  const shoeAccColor = shoes ? shoes.accentColor : '#ef4444';
  const shoeMat = makeMat(shoeColor, shoes?.metallic ?? false, 0.35);
  const shoeSoleMat = makeMat(shoeSoleColor, false, 0.65);
  const shoeAccMat = makeMat(shoeAccColor, true, 0.25);

  const topSil = top ? top.silhouette % 10 : 0;
  const pantsSil = pants ? pants.silhouette % 10 : gender === 'female' ? 0 : 3;
  const shoeSil = shoes ? shoes.silhouette % 10 : 0;

  // --- CHIBI LEGS & SHOE SILHOUETTES ---
  const hipY = 0.28;
  const legSpread = 0.115;

  const makeLeg = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * legSpread, hipY, 0);

    const legRadius = pantsSil === 2 || pantsSil === 8 ? 0.105 : 0.088;
    const legMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(legRadius, 0.11, 6, 10),
      pantsMat
    );
    legMesh.position.y = -0.09;
    legMesh.castShadow = true;
    legPivot.add(legMesh);

    if (pantsSil === 1 || pantsSil === 7) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.045), pantsAccMat);
      stripe.position.set(side * (legRadius - 0.005), -0.09, 0);
      legPivot.add(stripe);
    }

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.21, 0.035);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.165, 0.045, 0.24),
      shoeSoleMat
    );
    sole.position.y = -0.045;
    sole.castShadow = true;
    shoeGroup.add(sole);

    const bootHeight = shoeSil === 2 || shoeSil === 5 || shoeSil === 7 ? 0.14 : 0.09;
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(0.155, bootHeight, 0.22),
      shoeMat
    );
    upper.position.y = bootHeight * 0.5 - 0.03;
    upper.castShadow = true;
    shoeGroup.add(upper);

    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), shoeAccMat);
    toe.scale.set(1, 0.65, 1.1);
    toe.position.set(0, -0.005, 0.09);
    shoeGroup.add(toe);

    if (shoeSil === 1) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 4), shoeAccMat);
      wing.rotation.z = -side * 1.1;
      wing.position.set(side * 0.095, 0.04, -0.04);
      shoeGroup.add(wing);
    } else if (shoeSil === 3) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 6, 12), shoeAccMat);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(side * 0.08, -0.05, 0.02);
      shoeGroup.add(wheel);
    }

    legPivot.add(shoeGroup);
    return legPivot;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyRoot.add(leftLeg, rightLeg);

  if (pantsSil === 0 || pantsSil === 4 || (gender === 'female' && !pants)) {
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, pantsSil === 4 ? 0.34 : 0.28, 0.18, 18),
      pantsMat
    );
    skirt.position.y = 0.29;
    skirt.castShadow = true;
    bodyRoot.add(skirt);

    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(pantsSil === 4 ? 0.335 : 0.275, 0.018, 6, 20),
      pantsAccMat
    );
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.2;
    bodyRoot.add(trim);
  }

  // --- CHIBI COMPACT TORSO & BELT BUCKLE ---
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.205, 0.16, 10, 16),
    topMat
  );
  torso.scale.set(1.16, 1, 0.9);
  torso.position.y = 0.45;
  torso.castShadow = true;
  bodyRoot.add(torso);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.236, 0.24, 0.055, 18),
    topSecMat
  );
  belt.scale.set(1.13, 1, 0.9);
  belt.position.y = 0.34;
  bodyRoot.add(belt);

  const beltBuckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.072, 0.045),
    topAccMat
  );
  beltBuckle.position.set(0, 0.34, 0.215);
  bodyRoot.add(beltBuckle);

  if (topSil === 0 || topSil === 6) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.055, 8, 16), topAccMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.59;
    bodyRoot.add(collar);
  } else if (topSil === 1 || topSil === 3 || topSil === 7) {
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.075, 0.05), topAccMat);
    bow.position.set(0, 0.52, 0.22);
    bodyRoot.add(bow);
  } else if (topSil === 4) {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.045), topAccMat);
    cape.position.set(0, 0.42, -0.22);
    cape.rotation.x = 0.18;
    bodyRoot.add(cape);
  } else if (topSil === 8) {
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.36, 0.4), topAccMat);
    sash.rotation.z = 0.55;
    sash.position.set(0, 0.46, 0);
    bodyRoot.add(sash);
  }

  // --- CHIBI ARMS WITH PUFFY CARTOON GLOVES ---
  const gloveMat = makeMat('#f8fafc', false, 0.25);
  const shoulderX = 0.255;
  const makeArm = (side: -1 | 1): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * shoulderX, 0.55, 0);

    const sleeveRadius = topSil === 5 ? 0.086 : 0.068;
    const sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(sleeveRadius, 0.1, 6, 10),
      topSecMat
    );
    sleeve.position.y = -0.075;
    sleeve.castShadow = true;
    armPivot.add(sleeve);

    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.064, 0.02, 6, 12),
      topAccMat
    );
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.15;
    armPivot.add(cuff);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.084, 12, 10), gloveMat);
    glove.scale.set(1.05, 0.95, 1.05);
    glove.position.y = -0.205;
    glove.castShadow = true;
    armPivot.add(glove);

    return armPivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyRoot.add(leftArm, rightArm);

  // --- BIG ICONIC GLOSSY BOOM-STYLE CHIBI HEAD ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.89, 0);
  bodyRoot.add(headGroup);

  const headMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 26, 20),
    skinMat
  );
  headMesh.scale.set(1.08, 0.96, 1.02);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Crisp glossy visor trim around face front for iconic Bomberman/Boom pop-out clarity
  const faceBandMat = makeMat(
    gender === 'male' ? '#1e293b' : '#3b0764',
    false,
    0.2
  );
  const faceBand = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.098, 0.17, 10, 14),
    faceBandMat
  );
  faceBand.rotation.z = Math.PI / 2;
  faceBand.scale.set(0.96, 1.02, 0.42);
  faceBand.position.set(0, -0.015, 0.305);
  headGroup.add(faceBand);

  for (const side of [-1, 1]) {
    const eyeBg = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), eyeWhiteMat);
    eyeBg.scale.set(0.86, 1.24, 0.42);
    eyeBg.position.set(side * 0.112, -0.012, 0.342);
    headGroup.add(eyeBg);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), eyeIrisMat);
    iris.scale.set(0.84, 1.22, 0.42);
    iris.position.set(side * 0.112, -0.015, 0.354);
    headGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.031, 10, 8), pupilMat);
    pupil.scale.set(0.9, 1.15, 0.42);
    pupil.position.set(side * 0.112, -0.015, 0.365);
    headGroup.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), eyeWhiteMat);
    glint.position.set(side * 0.112 + 0.014, 0.022, 0.376);
    headGroup.add(glint);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), blushMat);
    cheek.scale.set(1.25, 0.65, 0.35);
    cheek.position.set(side * 0.215, -0.095, 0.295);
    headGroup.add(cheek);
  }

  headGroup.add(buildChibiHair(hair, gender, customColors?.hair));

  if (hat) {
    const hatGroup = buildChibiHat(hat, customColors?.hat);
    hatGroup.position.y = 0.165;
    headGroup.add(hatGroup);
  }

  if (glasses) {
    headGroup.add(buildChibiGlasses(glasses, customColors?.glasses));
  }

  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(0.74, 18, 14),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      metalness: 0.2,
      depthWrite: false,
    })
  );
  shieldBubble.position.y = 0.66;
  shieldBubble.visible = false;
  root.add(shieldBubble);

  let titleGroup: THREE.Group | undefined;
  let titleSprite: THREE.Sprite | undefined;
  let titleHaloRing: THREE.Mesh | undefined;
  if (title) {
    const built = buildNeonTitleHalo(title);
    titleGroup = built.group;
    titleSprite = built.sprite;
    titleHaloRing = built.ring;
    root.add(titleGroup);
  }

  return {
    root,
    bodyRoot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shieldBubble,
    titleGroup,
    titleSprite,
    titleHaloRing,
    nameAnchorHeight: title ? 1.98 : 1.5,
  };
}

export function animateCharacterLimbs(
  rig: CharacterRig,
  phase: number,
  isMoving: boolean,
  isRiding: boolean,
  dt: number
): void {
  const targetLegAngle = isRiding
    ? -0.78
    : isMoving
      ? Math.sin(phase) * 0.82
      : 0;
  const targetOppLeg = isRiding ? -0.78 : -targetLegAngle;
  const targetLegSpread = isRiding ? 0.24 : 0;

  const targetArmAngle = isRiding
    ? -0.58
    : isMoving
      ? -Math.sin(phase) * 0.72
      : Math.sin(phase * 0.3) * 0.06;
  const targetOppArm = isRiding ? -0.58 : -targetArmAngle;

  const dampFactor = 1 - Math.exp(-15 * dt);

  rig.leftLeg.rotation.x = THREE.MathUtils.lerp(
    rig.leftLeg.rotation.x,
    targetLegAngle,
    dampFactor
  );
  rig.rightLeg.rotation.x = THREE.MathUtils.lerp(
    rig.rightLeg.rotation.x,
    targetOppLeg,
    dampFactor
  );
  rig.leftLeg.rotation.z = THREE.MathUtils.lerp(
    rig.leftLeg.rotation.z,
    -targetLegSpread,
    dampFactor
  );
  rig.rightLeg.rotation.z = THREE.MathUtils.lerp(
    rig.rightLeg.rotation.z,
    targetLegSpread,
    dampFactor
  );
  rig.leftArm.rotation.x = THREE.MathUtils.lerp(
    rig.leftArm.rotation.x,
    targetArmAngle,
    dampFactor
  );
  rig.rightArm.rotation.x = THREE.MathUtils.lerp(
    rig.rightArm.rotation.x,
    targetOppArm,
    dampFactor
  );

  const targetBob = isRiding
    ? 0.62 + (isMoving ? Math.abs(Math.sin(phase)) * 0.055 : Math.sin(phase * 0.5) * 0.02)
    : isMoving
      ? Math.abs(Math.sin(phase)) * 0.085
      : Math.sin(phase * 0.4) * 0.015;
  rig.bodyRoot.position.y = THREE.MathUtils.lerp(
    rig.bodyRoot.position.y,
    targetBob,
    dampFactor
  );

  if (rig.shieldBubble.visible) {
    rig.shieldBubble.rotation.y += dt * 1.4;
  }

  if (rig.titleGroup && rig.titleSprite && rig.titleHaloRing) {
    const t = performance.now() * 0.001;
    const baseY = isRiding ? 2.18 : 1.62;
    rig.titleGroup.position.y = baseY + Math.sin(t * 3.4) * 0.045;
    const pulse = 0.78 + Math.sin(t * 7.5) * 0.22;
    const ringMat = rig.titleHaloRing.material as THREE.MeshBasicMaterial;
    ringMat.opacity = 0.35 + pulse * 0.6;
    const ringScalePulse = 0.96 + Math.sin(t * 5.2) * 0.08;
    rig.titleHaloRing.scale.set(1.22 * ringScalePulse, 0.72 * ringScalePulse, 1);
    const spMat = rig.titleSprite.material as THREE.SpriteMaterial;
    spMat.opacity = 0.8 + pulse * 0.2;
    const sPulse = 1 + Math.sin(t * 7.5) * 0.04;
    rig.titleSprite.scale.set(1.18 * sPulse, 0.42 * sPulse, 1);
  }
}
