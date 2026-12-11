import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { CaseFinish, PhoneModel } from '../types/domain';

export type LightingPreset = 'studio' | 'warm' | 'cobalt';

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
})();

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw * 0.48, hh * 0.48);

  shape.moveTo(-hw + rad, -hh);
  shape.lineTo(hw - rad, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  shape.lineTo(hw, hh - rad);
  shape.quadraticCurveTo(hw, hh, hw - rad, hh);
  shape.lineTo(-hw + rad, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  shape.lineTo(-hw, -hh + rad);
  shape.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return shape;
}

function createCutoutPath(model: PhoneModel, scale: number): THREE.Path {
  const w = model.widthMm * scale;
  const h = model.heightMm * scale;
  const cw = model.cutoutW * scale;
  const ch = model.cutoutH * scale;
  const cx = -w / 2 + model.cutoutX * scale;
  const cyTop = h / 2 - model.cutoutY * scale;
  const cyBottom = cyTop - ch;
  const cr =
    model.cutoutType === 'circle-island'
      ? Math.min(cw, ch) / 2
      : Math.min((model.cutoutRadius ?? 6) * scale, cw / 2, ch / 2);

  const path = new THREE.Path();
  path.moveTo(cx + cr, cyBottom);
  path.lineTo(cx + cw - cr, cyBottom);
  path.quadraticCurveTo(cx + cw, cyBottom, cx + cw, cyBottom + cr);
  path.lineTo(cx + cw, cyTop - cr);
  path.quadraticCurveTo(cx + cw, cyTop, cx + cw - cr, cyTop);
  path.lineTo(cx + cr, cyTop);
  path.quadraticCurveTo(cx, cyTop, cx, cyTop - cr);
  path.lineTo(cx, cyBottom + cr);
  path.quadraticCurveTo(cx, cyBottom, cx + cr, cyBottom);
  return path;
}

function normalizeUVs(geo: THREE.BufferGeometry, w: number, h: number) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x + w / 2) / w, (y + h / 2) / h);
  }
  uv.needsUpdate = true;
}

function StudioEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    return () => {
      scene.environment = null;
      envTex.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function PhoneCaseAssembly({
  model,
  finish,
  artworkUrl,
  lightingPreset,
}: {
  model: PhoneModel;
  finish: CaseFinish;
  artworkUrl: string | null;
  lightingPreset: LightingPreset;
}) {
  const { gl, invalidate } = useThree();
  const scale = 0.02; // 1mm -> 0.02 scene units (phone ~ 3.2 units tall)
  const w = model.widthMm * scale;
  const h = model.heightMm * scale;
  const t = model.thicknessMm * scale;
  const r = model.cornerRadiusMm * scale;

  const { caseShellGeo, backplateGeo, bezelGeo, bodyGeo, screenGeo, magRingGeo } = useMemo(() => {
    const hole = createCutoutPath(model, scale);

    // 1. Protective Backplate with exact camera cutout
    const plateShape = createRoundedRectShape(w, h, r);
    plateShape.holes.push(hole);
    const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
      curveSegments: 16,
    });
    normalizeUVs(plateGeo, w, h);

    // 2. Perimeter Bumper Shell
    const bumperOuter = createRoundedRectShape(w + 0.04, h + 0.04, r + 0.02);
    const bumperInner = createRoundedRectShape(w - 0.015, h - 0.015, Math.max(0.02, r - 0.01));
    bumperOuter.holes.push(bumperInner);
    const shellGeo = new THREE.ExtrudeGeometry(bumperOuter, {
      depth: t + 0.03,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 16,
    });

    // 3. Raised Anodized Camera Bezel Ring
    const cw = model.cutoutW * scale;
    const ch = model.cutoutH * scale;
    const cx = -w / 2 + model.cutoutX * scale + cw / 2;
    const cy = h / 2 - model.cutoutY * scale - ch / 2;
    const cr =
      model.cutoutType === 'circle-island'
        ? Math.min(cw, ch) / 2
        : Math.min((model.cutoutRadius ?? 6) * scale, cw / 2, ch / 2);

    const bezelOuter = createRoundedRectShape(cw + 0.045, ch + 0.045, cr + 0.02);
    const bezelInner = createRoundedRectShape(cw - 0.005, ch - 0.005, cr);
    bezelOuter.holes.push(bezelInner);
    const bGeo = new THREE.ExtrudeGeometry(bezelOuter, {
      depth: 0.038,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 16,
    });
    bGeo.translate(cx, cy, 0.02);

    // 4. Inner Smartphone Chassis
    const phoneShape = createRoundedRectShape(w - 0.01, h - 0.01, r);
    const phoneBody = new THREE.ExtrudeGeometry(phoneShape, {
      depth: t,
      bevelEnabled: false,
      curveSegments: 16,
    });

    // 5. Front OLED Screen Plane
    const scrShape = createRoundedRectShape(w - 0.07, h - 0.07, Math.max(0.02, r - 0.03));
    const scrGeo = new THREE.ShapeGeometry(scrShape, 12);

    // 6. MagSafe Ring
    const ringGeo = new THREE.RingGeometry(0.32, 0.38, 36);

    return {
      caseShellGeo: shellGeo,
      backplateGeo: plateGeo,
      bezelGeo: bGeo,
      bodyGeo: phoneBody,
      screenGeo: scrGeo,
      magRingGeo: ringGeo,
    };
  }, [model, w, h, t, r]);

  useEffect(() => {
    return () => {
      caseShellGeo.dispose();
      backplateGeo.dispose();
      bezelGeo.dispose();
      bodyGeo.dispose();
      screenGeo.dispose();
      magRingGeo.dispose();
    };
  }, [caseShellGeo, backplateGeo, bezelGeo, bodyGeo, screenGeo, magRingGeo]);

  // Load artwork texture safely with SRGBColorSpace & anisotropy
  const artworkTexture = useMemo(() => {
    if (!artworkUrl) return null;
    const tex = new THREE.TextureLoader().load(artworkUrl, () => {
      invalidate();
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    return tex;
  }, [artworkUrl, gl, invalidate]);

  useEffect(() => {
    return () => {
      artworkTexture?.dispose();
    };
  }, [artworkTexture]);

  // Material properties calibrated per physical finish
  const backplateMaterialProps = useMemo(() => {
    switch (finish) {
      case 'glossy':
        return { roughness: 0.14, metalness: 0.08, clearcoat: 0.9, clearcoatRoughness: 0.08 };
      case 'tempered-glass':
        return { roughness: 0.06, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.03 };
      case 'magsafe-armor':
        return { roughness: 0.58, metalness: 0.15, clearcoat: 0.25, clearcoatRoughness: 0.35 };
      case 'matte':
      default:
        return { roughness: 0.72, metalness: 0.04, clearcoat: 0.1, clearcoatRoughness: 0.5 };
    }
  }, [finish]);

  // Camera lens coordinates inside the cutout
  const lenses = useMemo(() => {
    const cw = model.cutoutW * scale;
    const ch = model.cutoutH * scale;
    const cx = -w / 2 + model.cutoutX * scale + cw / 2;
    const cy = h / 2 - model.cutoutY * scale - ch / 2;
    const rLens = Math.min(cw, ch) * 0.17;
    if (model.cutoutType === 'horizontal-bar') {
      return [
        [cx - cw * 0.25, cy, rLens],
        [cx, cy, rLens],
        [cx + cw * 0.25, cy, rLens],
      ];
    }
    if (model.cutoutType === 'vertical-pill' || model.cutoutType === 'triple-ring') {
      return [
        [cx, cy + ch * 0.26, rLens],
        [cx, cy, rLens],
        [cx, cy - ch * 0.26, rLens],
      ];
    }
    return [
      [cx - cw * 0.2, cy + ch * 0.2, rLens],
      [cx - cw * 0.2, cy - ch * 0.2, rLens],
      [cx + cw * 0.2, cy, rLens],
    ];
  }, [model, w, h]);

  const lightColors = useMemo(() => {
    if (lightingPreset === 'warm') {
      return { key: '#FFF1E0', fill: '#93C5FD', rim: '#FBBF24' };
    }
    if (lightingPreset === 'cobalt') {
      return { key: '#E0F2FE', fill: '#2563EB', rim: '#3B82F6' };
    }
    return { key: '#FFFFFF', fill: '#CBD5E1', rim: '#60A5FA' };
  }, [lightingPreset]);

  return (
    <>
      <hemisphereLight args={[lightColors.fill, '#09090B', 0.65]} />
      <directionalLight
        position={[3.5, 4.5, 4.2]}
        intensity={1.65}
        color={lightColors.key}
        castShadow={!isSoftwareGl}
      />
      <directionalLight position={[-3.5, -2.0, -3.5]} intensity={1.1} color={lightColors.rim} />

      <group position={[0, 0.15, 0]} rotation={[0.12, -0.35, 0]}>
        {/* Outer Bumper Frame */}
        <mesh geometry={caseShellGeo} position={[0, 0, -t - 0.01]} castShadow={!isSoftwareGl}>
          <meshStandardMaterial color="#18181B" roughness={0.62} metalness={0.18} />
        </mesh>

        {/* Custom Artwork Backplate */}
        <mesh geometry={backplateGeo} position={[0, 0, 0.015]} castShadow={!isSoftwareGl}>
          <meshPhysicalMaterial
            color={artworkTexture ? '#FFFFFF' : '#1E293B'}
            map={artworkTexture}
            roughness={backplateMaterialProps.roughness}
            metalness={backplateMaterialProps.metalness}
            clearcoat={backplateMaterialProps.clearcoat}
            clearcoatRoughness={backplateMaterialProps.clearcoatRoughness}
          />
        </mesh>

        {/* Anodized Camera Bezel */}
        <mesh geometry={bezelGeo}>
          <meshStandardMaterial color="#2563EB" metalness={0.85} roughness={0.22} />
        </mesh>

        {/* MagSafe Inlaid Ring */}
        {finish === 'magsafe-armor' && (
          <mesh geometry={magRingGeo} position={[0, -0.1, 0.055]}>
            <meshStandardMaterial color="#E2E8F0" metalness={0.8} roughness={0.25} />
          </mesh>
        )}

        {/* Inner Phone Chassis */}
        <mesh geometry={bodyGeo} position={[0, 0, -t + 0.01]}>
          <meshStandardMaterial color="#09090B" metalness={0.75} roughness={0.35} />
        </mesh>

        {/* Camera Lenses Inside Cutout */}
        {lenses.map(([lx, ly, lr], idx) => (
          <group key={idx} position={[lx, ly, 0.025]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[lr, lr, 0.022, 24]} />
              <meshStandardMaterial color="#111827" metalness={0.9} roughness={0.18} />
            </mesh>
            <mesh position={[0, 0, 0.012]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[lr * 0.62, lr * 0.62, 0.008, 20]} />
              <meshPhysicalMaterial color="#0F172A" roughness={0.05} metalness={0.2} clearcoat={1} />
            </mesh>
          </group>
        ))}

        {/* Front Glass Screen */}
        <mesh geometry={screenGeo} position={[0, 0, -t + 0.008]} rotation={[0, Math.PI, 0]}>
          <meshPhysicalMaterial color="#05070B" roughness={0.08} metalness={0.1} clearcoat={1} />
        </mesh>
      </group>

      {/* Contact Shadow Ground Plane */}
      <mesh position={[0, -2.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.45, 36]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.42} depthWrite={false} />
      </mesh>
    </>
  );
}

export function Case3DViewport({
  model,
  finish,
  artworkUrl,
  lightingPreset,
  controlsRef,
}: {
  model: PhoneModel;
  finish: CaseFinish;
  artworkUrl: string | null;
  lightingPreset: LightingPreset;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}) {
  return (
    <div
      data-testid="three-case-viewport"
      className="w-full h-full min-h-[540px] bg-[#0B0C10] rounded-xl overflow-hidden border border-zinc-800"
    >
      <Canvas
        frameloop="demand"
        dpr={isSoftwareGl ? 1 : [1, 2]}
        shadows={!isSoftwareGl}
        camera={{ position: [0, 0.05, 5.45], fov: 40, near: 0.1, far: 50 }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.1,
        }}
      >
        <color attach="background" args={['#0B0C10']} />
        <fog attach="fog" args={['#0B0C10', 8, 22]} />
        <StudioEnvironment />
        <PhoneCaseAssembly
          model={model}
          finish={finish}
          artworkUrl={artworkUrl}
          lightingPreset={lightingPreset}
        />
        <OrbitControls
          ref={controlsRef}
          enableDamping={!isSoftwareGl}
          dampingFactor={0.07}
          minDistance={2.8}
          maxDistance={8.5}
        />
      </Canvas>
    </div>
  );
}
