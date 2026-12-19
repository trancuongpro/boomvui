import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CustomSkinColors, EquippedSkins, Gender } from '../types/game';
import {
  animateCharacterLimbs,
  buildCharacterRig,
  CharacterRig,
  CharacterTitleVisual,
} from '../three/characterBuilder';

interface LockerPreview3DProps {
  gender: Gender;
  equipped: EquippedSkins;
  customColors?: CustomSkinColors;
  equippedTitle?: CharacterTitleVisual | null;
  isWalkingPreview?: boolean;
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

export const LockerPreview3D: React.FC<LockerPreview3DProps> = ({
  gender,
  equipped,
  customColors,
  equippedTitle = null,
  isWalkingPreview = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<CharacterRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const walkingRef = useRef(isWalkingPreview);
  const yawRef = useRef(0.25);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  walkingRef.current = isWalkingPreview;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSw = isSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSw,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSw ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSw;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || 320;
    const h = container.clientHeight || 420;
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 50);
    camera.position.set(0, 0.92, 3.2);
    camera.lookAt(0, 0.65, 0);

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 1.6);
    key.position.set(2.5, 4.5, 3.5);
    key.castShadow = !isSw;
    key.shadow.mapSize.set(512, 512);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rim.position.set(-2.5, 2.5, -2.5);
    scene.add(rim);

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.92, 0.14, 32),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.45,
        roughness: 0.3,
      })
    );
    ped.position.y = -0.07;
    ped.receiveShadow = true;
    scene.add(ped);

    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.022, 8, 36),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.8,
      })
    );
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.005;
    scene.add(glowRing);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let phase = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      phase += dt * (walkingRef.current ? 9 : 2.5);

      if (rigRef.current) {
        if (!draggingRef.current) {
          yawRef.current += dt * 0.45;
        }
        rigRef.current.root.rotation.y = yawRef.current;
        animateCharacterLimbs(
          rigRef.current,
          phase,
          walkingRef.current,
          false,
          dt
        );
      }

      renderer.render(scene, camera);
      if (isSw) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    const onResize = () => {
      if (disposed) return;
      const nw = container.clientWidth || 320;
      const nh = container.clientHeight || 420;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (rigRef.current) {
      scene.remove(rigRef.current.root);
    }
    const nextRig = buildCharacterRig(gender, equipped, customColors, equippedTitle);
    nextRig.root.rotation.y = yawRef.current;
    scene.add(nextRig.root);
    rigRef.current = nextRig;
  }, [gender, equipped, customColors, equippedTitle]);

  return (
    <div
      ref={mountRef}
      className="w-full h-full cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        draggingRef.current = true;
        lastXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        yawRef.current += dx * 0.012;
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerLeave={() => {
        draggingRef.current = false;
      }}
    />
  );
};
