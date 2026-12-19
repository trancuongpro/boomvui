import * as THREE from 'three';
import { MONSTER_SPECIES } from '../data/botsAndMaps';
import { BombThemeId, MonsterSpeciesId, PowerUpType } from '../types/game';

export interface MonsterMeshRig {
  root: THREE.Group;
  body: THREE.Group;
  limbs: THREE.Object3D[]; // [FL, FR, BL, BR] pivoted at hip/shoulder
  tail?: THREE.Object3D;
  head?: THREE.Object3D;
  neonAura?: THREE.Group;
}

export const ANIMAL_NEON_COLORS = [
  '#facc15', // yellow neon
  '#f8fafc', // white neon
  '#38bdf8', // blue neon
  '#4ade80', // green neon
] as const;

export function attachAnimalNeonAura(rig: MonsterMeshRig, colorHex: string): void {
  const auraGroup = new THREE.Group();
  const col = new THREE.Color(colorHex);

  // Outer glowing neon rim around the animal's body at floor level
  const floorRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.49, 0.036, 10, 32),
    new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    })
  );
  floorRing.rotation.x = Math.PI / 2;
  floorRing.position.y = 0.06;
  floorRing.name = 'neonFloorRing';
  auraGroup.add(floorRing);

  // Mid-body vertical-ellipse neon border hugging the animal silhouette
  const bodyRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.026, 8, 28),
    new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  bodyRing.rotation.x = Math.PI / 2;
  bodyRing.scale.set(0.92, 1.24, 1);
  bodyRing.position.y = 0.36;
  bodyRing.name = 'neonBodyRing';
  auraGroup.add(bodyRing);

  // Soft translucent neon shell halo around torso
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 16, 12),
    new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.14,
      side: THREE.BackSide,
      depthWrite: false,
    })
  );
  shell.scale.set(0.95, 0.78, 1.2);
  shell.position.y = 0.36;
  shell.name = 'neonShell';
  auraGroup.add(shell);

  rig.root.add(auraGroup);
  rig.neonAura = auraGroup;
}

function stdMat(
  color: string | number,
  roughness = 0.45,
  metalness = 0.08
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness,
    metalness,
  });
}

function createLegPivot(
  x: number,
  y: number,
  z: number,
  radius: number,
  length: number,
  legMat: THREE.Material,
  pawMat: THREE.Material,
  pawRadius = radius * 1.15
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);

  const upper = new THREE.Mesh(
    new THREE.CapsuleGeometry(radius, length, 6, 10),
    legMat
  );
  upper.position.y = -length * 0.52;
  upper.castShadow = true;
  pivot.add(upper);

  const paw = new THREE.Mesh(
    new THREE.SphereGeometry(pawRadius, 10, 8),
    pawMat
  );
  paw.scale.set(1.05, 0.7, 1.25);
  paw.position.set(0, -length - radius * 0.35, radius * 0.25);
  paw.castShadow = true;
  pivot.add(paw);

  return pivot;
}

export function buildMonsterMesh(speciesId: MonsterSpeciesId): MonsterMeshRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const limbs: THREE.Object3D[] = [];
  let tail: THREE.Object3D | undefined;
  const headGroup = new THREE.Group();

  const eyeWhite = stdMat('#ffffff', 0.18, 0);
  const pupil = stdMat('#0f172a', 0.08, 0.15);

  const addEyes = (
    parent: THREE.Object3D,
    z: number,
    y: number,
    spread: number,
    size = 0.048
  ) => {
    for (const s of [-1, 1]) {
      const ew = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8), eyeWhite);
      ew.position.set(s * spread, y, z);
      parent.add(ew);
      const ep = new THREE.Mesh(
        new THREE.SphereGeometry(size * 0.62, 10, 8),
        pupil
      );
      ep.position.set(s * spread, y, z + size * 0.58);
      parent.add(ep);
      const shine = new THREE.Mesh(
        new THREE.SphereGeometry(size * 0.22, 6, 6),
        eyeWhite
      );
      shine.position.set(
        s * spread + size * 0.18,
        y + size * 0.22,
        z + size * 0.96
      );
      parent.add(shine);
    }
  };

  if (speciesId === 'pig') {
    const pinkMain = stdMat('#f9a8d4', 0.45, 0.04);
    const pinkSnout = stdMat('#f472b6', 0.4, 0.05);
    const darkHoof = stdMat('#57534e', 0.55, 0.1);

    // Plump barrel torso
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.24, 0.34, 10, 14),
      pinkMain
    );
    torso.rotation.x = Math.PI / 2;
    torso.scale.set(1.06, 1.0, 0.98);
    torso.position.set(0, 0.35, -0.02);
    torso.castShadow = true;
    body.add(torso);

    // Rounded head + flat disc snout + nostrils + floppy ears
    headGroup.position.set(0, 0.45, 0.28);
    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 14, 12),
      pinkMain
    );
    headMesh.castShadow = true;
    headGroup.add(headMesh);
    addEyes(headGroup, 0.16, 0.045, 0.092, 0.042);

    const snout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.1, 0.1, 14),
      pinkSnout
    );
    snout.rotation.x = Math.PI / 2;
    snout.scale.set(1.18, 1, 0.88);
    snout.position.set(0, -0.02, 0.2);
    headGroup.add(snout);

    for (const s of [-1, 1]) {
      const nostril = new THREE.Mesh(
        new THREE.SphereGeometry(0.021, 8, 6),
        stdMat('#831843', 0.4, 0)
      );
      nostril.position.set(s * 0.036, -0.015, 0.252);
      headGroup.add(nostril);

      // Floppy pig ears
      const ear = new THREE.Mesh(
        new THREE.ConeGeometry(0.072, 0.14, 6),
        pinkSnout
      );
      ear.position.set(s * 0.14, 0.15, 0.04);
      ear.rotation.z = -s * 0.55;
      ear.rotation.x = 0.65;
      headGroup.add(ear);
    }
    body.add(headGroup);

    // Curled pig tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.4, -0.32);
    const curl = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.018, 8, 14, Math.PI * 1.65),
      pinkSnout
    );
    curl.rotation.y = Math.PI / 2;
    curl.position.set(0, 0.03, -0.04);
    tailPivot.add(curl);
    body.add(tailPivot);
    tail = tailPivot;

    // 4 stout legs with dark hooves
    limbs.push(
      createLegPivot(-0.14, 0.24, 0.16, 0.056, 0.15, pinkMain, darkHoof, 0.058),
      createLegPivot(0.14, 0.24, 0.16, 0.056, 0.15, pinkMain, darkHoof, 0.058),
      createLegPivot(-0.14, 0.24, -0.17, 0.058, 0.15, pinkMain, darkHoof, 0.058),
      createLegPivot(0.14, 0.24, -0.17, 0.058, 0.15, pinkMain, darkHoof, 0.058)
    );
    limbs.forEach((l) => body.add(l));
  } else if (speciesId === 'dog') {
    const furMain = stdMat('#d97706', 0.52, 0.04);
    const furCream = stdMat('#fef3c7', 0.5, 0.02);
    const collarRed = stdMat('#dc2626', 0.35, 0.15);
    const bellGold = stdMat('#facc15', 0.2, 0.75);

    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.195, 0.38, 10, 14),
      furMain
    );
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.35, -0.02);
    torso.castShadow = true;
    body.add(torso);

    const chest = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 12, 10),
      furCream
    );
    chest.scale.set(0.95, 1.0, 0.9);
    chest.position.set(0, 0.35, 0.16);
    body.add(chest);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.028, 8, 18),
      collarRed
    );
    collar.rotation.x = Math.PI / 2.2;
    collar.position.set(0, 0.44, 0.21);
    body.add(collar);

    const tag = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), bellGold);
    tag.position.set(0, 0.37, 0.33);
    body.add(tag);

    headGroup.position.set(0, 0.52, 0.26);
    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 14, 12),
      furMain
    );
    headMesh.castShadow = true;
    headGroup.add(headMesh);
    addEyes(headGroup, 0.15, 0.045, 0.085, 0.04);

    // Sculpted cream muzzle + black dog nose
    const muzzle = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 12, 10),
      furCream
    );
    muzzle.scale.set(1.05, 0.85, 1.3);
    muzzle.position.set(0, -0.045, 0.17);
    headGroup.add(muzzle);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), pupil);
    nose.position.set(0, -0.01, 0.295);
    headGroup.add(nose);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(
        new THREE.ConeGeometry(0.068, 0.15, 5),
        furMain
      );
      ear.position.set(s * 0.125, 0.175, -0.01);
      ear.rotation.z = -s * 0.22;
      ear.rotation.x = 0.12;
      headGroup.add(ear);
    }
    body.add(headGroup);

    // Curved wagging dog tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.42, -0.31);
    const tailMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.042, 0.22, 6, 8),
      furCream
    );
    tailMesh.position.set(0, 0.12, -0.08);
    tailMesh.rotation.x = -0.68;
    tailPivot.add(tailMesh);
    body.add(tailPivot);
    tail = tailPivot;

    limbs.push(
      createLegPivot(-0.13, 0.25, 0.16, 0.052, 0.16, furMain, furCream),
      createLegPivot(0.13, 0.25, 0.16, 0.052, 0.16, furMain, furCream),
      createLegPivot(-0.13, 0.25, -0.17, 0.054, 0.16, furMain, furCream),
      createLegPivot(0.13, 0.25, -0.17, 0.054, 0.16, furMain, furCream)
    );
    limbs.forEach((l) => body.add(l));
  } else if (speciesId === 'cat') {
    const catOrange = stdMat('#f59e0b', 0.42, 0.04);
    const catCream = stdMat('#fffbeb', 0.45, 0.02);
    const catStripe = stdMat('#92400e', 0.5, 0.04);
    const pinkNose = stdMat('#fb7185', 0.3, 0.05);

    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.175, 0.36, 10, 14),
      catOrange
    );
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.33, -0.02);
    torso.castShadow = true;
    body.add(torso);

    // Tabby stripes on back
    for (let i = -1; i <= 1; i++) {
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(0.168, 0.022, 6, 14, Math.PI * 1.15),
        catStripe
      );
      stripe.position.set(0, 0.33, i * 0.1);
      stripe.rotation.z = -Math.PI * 0.075;
      body.add(stripe);
    }

    headGroup.position.set(0, 0.5, 0.25);
    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.178, 14, 12),
      catOrange
    );
    headMesh.castShadow = true;
    headGroup.add(headMesh);
    addEyes(headGroup, 0.145, 0.035, 0.08, 0.042);

    const cheek = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 10, 8),
      catCream
    );
    cheek.scale.set(1.28, 0.8, 0.95);
    cheek.position.set(0, -0.05, 0.13);
    headGroup.add(cheek);

    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.028, 0.035, 3),
      pinkNose
    );
    nose.rotation.x = Math.PI / 2;
    nose.rotation.z = Math.PI;
    nose.position.set(0, -0.025, 0.22);
    headGroup.add(nose);

    for (const s of [-1, 1]) {
      // Pointed cat ears + pink inner ear
      const ear = new THREE.Mesh(
        new THREE.ConeGeometry(0.068, 0.14, 4),
        catOrange
      );
      ear.position.set(s * 0.125, 0.165, 0);
      ear.rotation.z = -s * 0.25;
      ear.rotation.y = Math.PI / 4;
      headGroup.add(ear);

      const inner = new THREE.Mesh(
        new THREE.ConeGeometry(0.04, 0.09, 4),
        pinkNose
      );
      inner.position.set(s * 0.125, 0.16, 0.02);
      inner.rotation.z = -s * 0.25;
      inner.rotation.y = Math.PI / 4;
      headGroup.add(inner);

      // Cute cat whiskers
      for (const wy of [-0.03, -0.06]) {
        const whisker = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.008, 0.008),
          catCream
        );
        whisker.position.set(s * 0.14, wy, 0.15);
        whisker.rotation.z = s * (wy < -0.04 ? -0.15 : 0.1);
        headGroup.add(whisker);
      }
    }
    body.add(headGroup);

    // Tall graceful S-curved cat tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.38, -0.29);
    const tailLower = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.03, 0.22, 6, 8),
      catOrange
    );
    tailLower.position.set(0, 0.12, -0.05);
    tailLower.rotation.x = -0.35;
    const tailTip = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.028, 0.14, 6, 8),
      catCream
    );
    tailTip.position.set(0, 0.26, -0.02);
    tailTip.rotation.x = 0.5;
    tailPivot.add(tailLower, tailTip);
    body.add(tailPivot);
    tail = tailPivot;

    limbs.push(
      createLegPivot(-0.115, 0.24, 0.15, 0.044, 0.15, catOrange, catCream),
      createLegPivot(0.115, 0.24, 0.15, 0.044, 0.15, catOrange, catCream),
      createLegPivot(-0.115, 0.24, -0.16, 0.046, 0.15, catOrange, catCream),
      createLegPivot(0.115, 0.24, -0.16, 0.046, 0.15, catOrange, catCream)
    );
    limbs.forEach((l) => body.add(l));
  } else if (speciesId === 'tiger') {
    const tigerOrange = stdMat('#ea580c', 0.45, 0.05);
    const tigerWhite = stdMat('#f8fafc', 0.45, 0.02);
    const tigerBlack = stdMat('#0f172a', 0.55, 0.04);

    // Muscular tiger torso + white belly + black stripes
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.215, 0.42, 10, 14),
      tigerOrange
    );
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.37, -0.02);
    torso.castShadow = true;
    body.add(torso);

    const belly = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.16, 0.34, 8, 12),
      tigerWhite
    );
    belly.rotation.x = Math.PI / 2;
    belly.position.set(0, 0.27, -0.01);
    body.add(belly);

    for (let i = -2; i <= 2; i++) {
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(0.205, 0.025, 6, 16, Math.PI * 1.25),
        tigerBlack
      );
      stripe.position.set(0, 0.38, i * 0.085);
      stripe.rotation.z = -Math.PI * 0.125;
      body.add(stripe);
    }

    headGroup.position.set(0, 0.54, 0.28);
    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 14, 12),
      tigerOrange
    );
    headMesh.castShadow = true;
    headGroup.add(headMesh);
    addEyes(headGroup, 0.16, 0.045, 0.09, 0.04);

    // White cheek ruffs + muzzle + black nose
    const muzzle = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      tigerWhite
    );
    muzzle.scale.set(1.3, 0.85, 1.05);
    muzzle.position.set(0, -0.045, 0.15);
    headGroup.add(muzzle);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), pupil);
    nose.position.set(0, -0.01, 0.26);
    headGroup.add(nose);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(
        new THREE.SphereGeometry(0.062, 10, 8),
        tigerBlack
      );
      ear.scale.set(1, 1, 0.55);
      ear.position.set(s * 0.145, 0.16, -0.01);
      headGroup.add(ear);

      const cheekStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.022, 0.04),
        tigerBlack
      );
      cheekStripe.position.set(s * 0.14, -0.01, 0.13);
      cheekStripe.rotation.z = s * 0.35;
      headGroup.add(cheekStripe);
    }
    body.add(headGroup);

    // Long striped tiger tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.42, -0.34);
    const tailMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.036, 0.34, 6, 8),
      tigerOrange
    );
    tailMesh.position.set(0, 0.05, -0.16);
    tailMesh.rotation.x = -1.15;
    const tailTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      tigerBlack
    );
    tailTip.position.set(0, 0.12, -0.33);
    tailPivot.add(tailMesh, tailTip);
    body.add(tailPivot);
    tail = tailPivot;

    limbs.push(
      createLegPivot(-0.145, 0.26, 0.18, 0.058, 0.17, tigerOrange, tigerWhite),
      createLegPivot(0.145, 0.26, 0.18, 0.058, 0.17, tigerOrange, tigerWhite),
      createLegPivot(-0.145, 0.26, -0.18, 0.06, 0.17, tigerOrange, tigerWhite),
      createLegPivot(0.145, 0.26, -0.18, 0.06, 0.17, tigerOrange, tigerWhite)
    );
    limbs.forEach((l) => body.add(l));
  } else {
    // lion
    const lionGold = stdMat('#eab308', 0.45, 0.05);
    const lionTan = stdMat('#fef08a', 0.45, 0.02);
    const maneBrown = stdMat('#78350f', 0.62, 0.03);

    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.215, 0.42, 10, 14),
      lionGold
    );
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.37, -0.02);
    torso.castShadow = true;
    body.add(torso);

    headGroup.position.set(0, 0.56, 0.28);

    // Rich radial lion mane framing the head
    const maneCollar = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 14, 12),
      maneBrown
    );
    maneCollar.scale.set(1.12, 1.12, 0.85);
    maneCollar.position.set(0, 0.0, -0.045);
    maneCollar.castShadow = true;
    headGroup.add(maneCollar);

    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const tuft = new THREE.Mesh(
        new THREE.ConeGeometry(0.085, 0.15, 6),
        maneBrown
      );
      tuft.position.set(Math.cos(ang) * 0.24, Math.sin(ang) * 0.24, -0.03);
      tuft.rotation.z = ang - Math.PI / 2;
      headGroup.add(tuft);
    }

    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 14, 12),
      lionGold
    );
    headMesh.position.set(0, 0, 0.03);
    headGroup.add(headMesh);
    addEyes(headGroup, 0.185, 0.045, 0.082, 0.04);

    const muzzle = new THREE.Mesh(
      new THREE.SphereGeometry(0.098, 12, 10),
      lionTan
    );
    muzzle.scale.set(1.18, 0.85, 1.05);
    muzzle.position.set(0, -0.045, 0.175);
    headGroup.add(muzzle);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), pupil);
    nose.position.set(0, -0.01, 0.275);
    headGroup.add(nose);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(
        new THREE.SphereGeometry(0.056, 10, 8),
        lionGold
      );
      ear.position.set(s * 0.155, 0.17, 0.01);
      headGroup.add(ear);
    }
    body.add(headGroup);

    // Long lion tail with dark brown tuft tip
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.42, -0.34);
    const tailMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.032, 0.34, 6, 8),
      lionGold
    );
    tailMesh.position.set(0, 0.06, -0.16);
    tailMesh.rotation.x = -1.15;
    const tuftTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.065, 0.12, 7),
      maneBrown
    );
    tuftTip.position.set(0, 0.13, -0.35);
    tuftTip.rotation.x = -Math.PI / 2;
    tailPivot.add(tailMesh, tuftTip);
    body.add(tailPivot);
    tail = tailPivot;

    limbs.push(
      createLegPivot(-0.145, 0.26, 0.18, 0.058, 0.17, lionGold, lionTan),
      createLegPivot(0.145, 0.26, 0.18, 0.058, 0.17, lionGold, lionTan),
      createLegPivot(-0.145, 0.26, -0.18, 0.06, 0.17, lionGold, lionTan),
      createLegPivot(0.145, 0.26, -0.18, 0.06, 0.17, lionGold, lionTan)
    );
    limbs.forEach((l) => body.add(l));
  }

  return { root, body, limbs, tail, head: headGroup };
}

export function animateMonsterRig(
  rig: MonsterMeshRig,
  walkPhase: number,
  isMoving: boolean
): void {
  const amp = isMoving ? 0.56 : 0.05;
  // Diagonal quadruped gait: FL & BR swing together, FR & BL opposite
  if (rig.limbs.length >= 4) {
    const s = Math.sin(walkPhase) * amp;
    rig.limbs[0].rotation.x = s;
    rig.limbs[3].rotation.x = s;
    rig.limbs[1].rotation.x = -s;
    rig.limbs[2].rotation.x = -s;
  } else {
    rig.limbs.forEach((limb, idx) => {
      limb.rotation.x = isMoving ? Math.sin(walkPhase + idx * Math.PI) * amp : 0;
    });
  }

  // Subtle realistic head & tail motion while striding
  if (rig.tail) {
    rig.tail.rotation.y = Math.sin(walkPhase * 1.4) * (isMoving ? 0.35 : 0.18);
  }
  if (rig.head) {
    rig.head.rotation.x = isMoving ? Math.sin(walkPhase * 2) * 0.08 : Math.sin(walkPhase) * 0.03;
  }
  rig.body.position.y = isMoving ? Math.abs(Math.sin(walkPhase)) * 0.045 : 0;
}

/**
 * Crisp luminous SQUARE border effect around every item & egg ("hiệu ứng viền vuông xung quanh")
 */
function addSquareGlowFrame(parent: THREE.Group, glowHex: string): void {
  const col = new THREE.Color(glowHex);

  // Contrasting dark square tile backdrop so every icon stands out crisply against any floor
  const tilePad = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.025, 0.76),
    new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.72,
    })
  );
  tilePad.position.y = 0.014;
  parent.add(tilePad);

  // Static colored inner square border
  const half = 0.41;
  const barThick = 0.052;
  const barLen = half * 2 + barThick;
  const outerMat = new THREE.MeshBasicMaterial({
    color: col,
    transparent: true,
    opacity: 0.94,
  });

  const rimGroup = new THREE.Group();
  rimGroup.position.y = 0.042;
  rimGroup.name = 'glowRim';

  const topBar = new THREE.Mesh(new THREE.BoxGeometry(barLen, 0.028, barThick), outerMat);
  topBar.position.set(0, 0, -half);
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(barLen, 0.028, barThick), outerMat);
  botBar.position.set(0, 0, half);
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(barThick, 0.028, barLen), outerMat);
  leftBar.position.set(-half, 0, 0);
  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(barThick, 0.028, barLen), outerMat);
  rightBar.position.set(half, 0, 0);
  rimGroup.add(topBar, botBar, leftBar, rightBar);

  // Bright white corner glow nodes for unmistakable square silhouette
  const cornerMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.98,
  });
  for (const [cx, cz] of [
    [-half, -half],
    [half, -half],
    [-half, half],
    [half, half],
  ]) {
    const corner = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.045, 0.11),
      cornerMat
    );
    corner.position.set(cx, 0.008, cz);
    rimGroup.add(corner);
  }

  parent.add(rimGroup);
}

function createHeartGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.2);
  s.bezierCurveTo(0.05, -0.15, 0.24, -0.02, 0.24, 0.11);
  s.bezierCurveTo(0.24, 0.22, 0.11, 0.25, 0, 0.14);
  s.bezierCurveTo(-0.11, 0.25, -0.24, 0.22, -0.24, 0.11);
  s.bezierCurveTo(-0.24, -0.02, -0.05, -0.15, 0, -0.2);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

function createLightningGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0.04, 0.25);
  s.lineTo(-0.15, 0.01);
  s.lineTo(-0.02, 0.01);
  s.lineTo(-0.07, -0.25);
  s.lineTo(0.16, -0.01);
  s.lineTo(0.02, -0.01);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

const HEART_GEO = createHeartGeometry();
const LIGHTNING_GEO = createLightningGeometry();

export function buildEggMesh(speciesId: MonsterSpeciesId): THREE.Group {
  const cfg = MONSTER_SPECIES[speciesId];
  const g = new THREE.Group();

  const eggHolder = new THREE.Group();
  eggHolder.position.y = 0.4;
  eggHolder.rotation.x = -0.22;

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#fefce8'),
    roughness: 0.2,
    clearcoat: 0.9,
  });
  const spotMat = stdMat('#16a34a', 0.3, 0.15);
  const accentSpotMat = stdMat(cfg.color, 0.3, 0.2);

  const egg = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 16), shellMat);
  egg.scale.set(0.88, 1.26, 0.88);
  egg.castShadow = true;
  eggHolder.add(egg);

  const spotCoords: Array<[number, number, number, number, boolean]> = [
    [0.21, 0.07, 0.12, 0.075, false],
    [-0.2, -0.07, 0.14, 0.068, true],
    [0.08, -0.11, -0.21, 0.072, false],
    [-0.12, 0.13, -0.14, 0.06, true],
    [0.0, 0.2, 0.17, 0.058, false],
    [0.16, -0.09, 0.18, 0.052, true],
  ];
  spotCoords.forEach(([sx, sy, sz, sr, useSpecies]) => {
    const spot = new THREE.Mesh(
      new THREE.SphereGeometry(sr, 8, 8),
      useSpecies ? accentSpotMat : spotMat
    );
    spot.scale.set(1.1, 0.9, 0.65);
    spot.position.set(sx, sy, sz);
    eggHolder.add(spot);
  });

  g.add(eggHolder);
  addSquareGlowFrame(g, '#22c55e');

  return g;
}

export function buildBombMesh(theme: BombThemeId): THREE.Group {
  const g = new THREE.Group();

  if (theme === 'aqua_bubble') {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 18, 16),
      new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        roughness: 0.12,
        clearcoat: 1.0,
      })
    );
    orb.position.y = 0.36;
    orb.castShadow = true;
    g.add(orb);

    const knot = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.16, 8),
      stdMat('#7dd3fc', 0.2, 0.1)
    );
    knot.position.y = 0.74;
    knot.rotation.x = Math.PI;
    g.add(knot);
  } else if (theme === 'star_candy') {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 18, 16),
      stdMat('#ec4899', 0.25, 0.15)
    );
    orb.position.y = 0.34;
    orb.castShadow = true;
    g.add(orb);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.045, 8, 20),
      stdMat('#fde047', 0.2, 0.5)
    );
    ring.position.y = 0.34;
    ring.rotation.x = Math.PI / 3;
    g.add(ring);
  } else if (theme === 'dragon_orb') {
    const orb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.34, 1),
      stdMat('#dc2626', 0.25, 0.45)
    );
    orb.position.y = 0.35;
    orb.castShadow = true;
    g.add(orb);

    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.2, 6),
        stdMat('#fbbf24', 0.2, 0.7)
      );
      horn.position.set(s * 0.26, 0.55, 0);
      horn.rotation.z = -s * 0.6;
      g.add(horn);
    }
  } else if (theme === 'magma_core') {
    const orb = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.35, 1),
      new THREE.MeshStandardMaterial({
        color: 0x292524,
        emissive: 0xea580c,
        emissiveIntensity: 0.7,
        roughness: 0.5,
      })
    );
    orb.position.y = 0.35;
    orb.castShadow = true;
    g.add(orb);
  } else {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 18, 16),
      new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        roughness: 0.18,
        metalness: 0.4,
        clearcoat: 0.9,
      })
    );
    orb.position.y = 0.35;
    orb.castShadow = true;
    g.add(orb);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.08, 10),
      stdMat('#94a3b8', 0.25, 0.85)
    );
    cap.position.y = 0.7;
    g.add(cap);
  }

  const fuse = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.5,
    })
  );
  fuse.position.y = 0.78;
  fuse.name = 'spark';
  g.add(fuse);

  return g;
}

export function buildPowerUpMesh(type: PowerUpType): THREE.Group {
  const g = new THREE.Group();

  const colorMap: Record<PowerUpType, string> = {
    extra_bomb: '#38bdf8',
    flame_up: '#facc15',
    speed_shoe: '#34d399',
    throw_glove: '#22d3ee',
    armor_shield: '#fbbf24',
    medkit: '#fb7185',
  };

  const color = colorMap[type];
  addSquareGlowFrame(g, color);

  const iconMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    emissive: new THREE.Color(color),
    emissiveIntensity: 0.3,
    roughness: 0.22,
    metalness: 0.32,
  });

  // Spinner group rocks slightly toward the 2.5D overhead camera so every icon reads unmistakably
  const holder = new THREE.Group();
  holder.position.y = 0.44;
  holder.name = 'spinner';

  const tiltedFace = new THREE.Group();
  tiltedFace.scale.setScalar(1.3);
  tiltedFace.rotation.x = -0.34;
  holder.add(tiltedFace);

  if (type === 'extra_bomb') {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 16, 14),
      new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        roughness: 0.14,
        metalness: 0.45,
        clearcoat: 0.9,
      })
    );
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.225, 0.028, 8, 22),
      iconMat
    );
    band.rotation.x = Math.PI / 2;
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.095, 0.07, 10),
      stdMat('#cbd5e1', 0.2, 0.85)
    );
    neck.position.y = 0.23;
    const spark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.075),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf97316,
        emissiveIntensity: 1.4,
      })
    );
    spark.position.y = 0.31;
    tiltedFace.add(ball, band, neck, spark);
  } else if (type === 'flame_up') {
    // Bold extruded 3D Lightning Bolt ("tia sét")
    const boltMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.52,
      roughness: 0.18,
      metalness: 0.42,
    });
    const bolt = new THREE.Mesh(LIGHTNING_GEO, boltMat);
    tiltedFace.add(bolt);
  } else if (type === 'speed_shoe') {
    // Clear, bright 3D Athletic Sneaker ("đôi giày")
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.065, 0.19),
      stdMat('#ffffff', 0.35, 0.1)
    );
    sole.position.set(0.02, -0.1, 0);

    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.14, 0.17),
      stdMat('#10b981', 0.25, 0.25)
    );
    upper.position.set(-0.02, 0.0, 0);

    const toe = new THREE.Mesh(
      new THREE.SphereGeometry(0.092, 12, 10),
      stdMat('#34d399', 0.22, 0.2)
    );
    toe.scale.set(1.25, 0.85, 0.94);
    toe.position.set(0.14, -0.025, 0);

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.092, 0.13, 12),
      stdMat('#fde047', 0.25, 0.3)
    );
    collar.position.set(-0.09, 0.1, 0);

    const wing = new THREE.Mesh(
      new THREE.ConeGeometry(0.065, 0.2, 4),
      stdMat('#fef08a', 0.18, 0.65)
    );
    wing.rotation.z = 1.15;
    wing.position.set(-0.21, 0.08, 0);
    tiltedFace.add(sole, upper, toe, collar, wing);
  } else if (type === 'throw_glove') {
    // Bold 3D Throwing Power Glove ("bao tay")
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.13, 0.11, 12),
      stdMat('#fbbf24', 0.22, 0.65)
    );
    cuff.position.set(0, -0.15, 0);

    const palm = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 14, 12),
      stdMat('#06b6d4', 0.22, 0.35)
    );
    palm.scale.set(1.08, 1.2, 0.82);
    palm.position.set(0, 0.02, 0);

    const thumb = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.06, 0.1, 6, 8),
      stdMat('#22d3ee', 0.22, 0.35)
    );
    thumb.position.set(0.17, 0.0, 0.04);
    thumb.rotation.z = -0.6;

    const knuckleBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.072, 0.16),
      stdMat('#ffffff', 0.18, 0.4)
    );
    knuckleBar.position.set(-0.02, 0.13, 0);
    tiltedFace.add(cuff, palm, thumb, knuckleBar);
  } else if (type === 'armor_shield') {
    // Gleaming Knight Chestplate Armor ("áo giáp")
    const steelMat = stdMat('#e2e8f0', 0.2, 0.82);
    const goldTrim = stdMat('#fbbf24', 0.18, 0.78);

    const breastplate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.16, 0.31, 14),
      steelMat
    );
    breastplate.scale.set(1.16, 1, 0.72);

    const neckTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.125, 0.03, 8, 16),
      goldTrim
    );
    neckTrim.rotation.x = Math.PI / 2;
    neckTrim.position.y = 0.155;

    for (const s of [-1, 1]) {
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.105, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
        goldTrim
      );
      pauldron.position.set(s * 0.22, 0.115, 0);
      pauldron.rotation.z = -s * 0.4;
      tiltedFace.add(pauldron);
    }

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.072),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.85,
      })
    );
    gem.position.set(0, 0.04, 0.15);
    tiltedFace.add(breastplate, neckTrim, gem);
  } else {
    // medkit -> Glossy Sculpted Extruded 3D Heart ("máu là trái tim")
    const heartMat = new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.42,
      roughness: 0.16,
      clearcoat: 0.95,
    });
    const heart = new THREE.Mesh(HEART_GEO, heartMat);
    tiltedFace.add(heart);
  }

  g.add(holder);
  return g;
}

export function buildHelicopterMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = stdMat('#f59e0b', 0.28, 0.45);
  const darkMat = stdMat('#1e293b', 0.4, 0.65);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    opacity: 0.78,
  });

  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 0.9, 8, 14), bodyMat);
  hull.rotation.x = Math.PI / 2;
  hull.castShadow = true;
  g.add(hull);

  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 10), glassMat);
  cockpit.position.set(0, 0.05, 0.45);
  g.add(cockpit);

  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 1.5, 8), bodyMat);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 0.12, -1.25);
  g.add(tailBoom);

  for (const s of [-1, 1]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 6), darkMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(s * 0.45, -0.65, 0.1);
    g.add(skid);
  }

  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, 0.68, 0);
  rotorGroup.name = 'mainRotor';
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 0.18), darkMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 3.2), darkMat);
  rotorGroup.add(blade1, blade2);
  g.add(rotorGroup);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.16, 0.25, -1.9);
  tailRotor.name = 'tailRotor';
  const tb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.65, 0.09), darkMat);
  tailRotor.add(tb);
  g.add(tailRotor);

  return g;
}
