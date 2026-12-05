import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  Component,
  useEffect,
  useMemo,
  useRef,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

import type { CameraPresetId, ColdChainPartId, ThermalMode } from './coldChainData';
import {
  createConfiguredCanvasTexture,
  drawCarrierPlacardCanvas,
  drawLcdCanvas,
  drawVialLabelCanvas,
  type VialLabelConfig,
} from './ColdChainTextures';


function createRoundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevel = 0.04,
): THREE.ExtrudeGeometry {
  const hw = width / 2 - radius;
  const hd = depth / 2 - radius;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd - radius);
  shape.lineTo(hw, -hd - radius);
  shape.quadraticCurveTo(hw + radius, -hd - radius, hw + radius, -hd);
  shape.lineTo(hw + radius, hd);
  shape.quadraticCurveTo(hw + radius, hd + radius, hw, hd + radius);
  shape.lineTo(-hw, hd + radius);
  shape.quadraticCurveTo(-hw - radius, hd + radius, -hw - radius, hd);
  shape.lineTo(-hw - radius, -hd);
  shape.quadraticCurveTo(-hw - radius, -hd - radius, -hw, -hd - radius);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [3.35, 2.55, 3.85], target: [0, 0.62, 0] },
  vials: { pos: [0.15, 2.02, 2.38], target: [0, 1.32, 0.05] },
  telemetry: { pos: [1.55, 1.88, 2.08], target: [0.58, 1.28, 0.38] },
};

// Reusable pre-allocated vectors for zero-GC useFrame animations
const _tmpVec = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();

interface VialVisualDef extends VialLabelConfig {
  partId: ColdChainPartId;
  capHex: string;
  liquidHex: string;
  lyophilized: boolean;
  basePos: [number, number, number];
  explodedPos: [number, number, number];
}

const VIAL_VISUALS: VialVisualDef[] = [
  {
    partId: 'vial-bcg',
    code: 'BCG',
    subtitle: '0.05mL ID · 6h',
    accentHex: '#059669',
    capHex: '#10b981',
    liquidHex: '#ecfdf5',
    vvmType: 'VVM-30',
    freezeSensitive: false,
    lyophilized: true,
    basePos: [-0.33, 0.51, 0.11],
    explodedPos: [-0.57, 1.38, 0.2],
  },
  {
    partId: 'vial-opv',
    code: 'bOPV',
    subtitle: '2 drops · VVM-2',
    accentHex: '#0284c7',
    capHex: '#0ea5e9',
    liquidHex: '#fce7f3',
    vvmType: 'VVM-2',
    freezeSensitive: false,
    lyophilized: false,
    basePos: [-0.11, 0.51, 0.11],
    explodedPos: [-0.19, 1.38, 0.24],
  },
  {
    partId: 'vial-penta',
    code: 'PENTA',
    subtitle: '0.5mL IM · MDVP',
    accentHex: '#2563eb',
    capHex: '#1d4ed8',
    liquidHex: '#e0f2fe',
    vvmType: 'VVM-30',
    freezeSensitive: true,
    lyophilized: false,
    basePos: [0.11, 0.51, 0.11],
    explodedPos: [0.19, 1.38, 0.24],
  },
  {
    partId: 'vial-pcv',
    code: 'PCV-10',
    subtitle: 'Pneumo 0.5mL',
    accentHex: '#4f46e5',
    capHex: '#6366f1',
    liquidHex: '#eef2ff',
    vvmType: 'VVM-30',
    freezeSensitive: true,
    lyophilized: false,
    basePos: [0.33, 0.51, 0.11],
    explodedPos: [0.57, 1.38, 0.2],
  },
  {
    partId: 'vial-fipv',
    code: 'fIPV',
    subtitle: '0.1mL ID · MDVP',
    accentHex: '#7c3aed',
    capHex: '#8b5cf6',
    liquidHex: '#f5f3ff',
    vvmType: 'VVM-30',
    freezeSensitive: true,
    lyophilized: false,
    basePos: [-0.22, 0.51, -0.12],
    explodedPos: [-0.36, 1.54, -0.16],
  },
  {
    partId: 'vial-mr',
    code: 'MR',
    subtitle: '0.5mL SC · 6h',
    accentHex: '#d97706',
    capHex: '#f59e0b',
    liquidHex: '#fef3c7',
    vvmType: 'VVM-14',
    freezeSensitive: false,
    lyophilized: true,
    basePos: [0.0, 0.51, -0.12],
    explodedPos: [0.0, 1.54, -0.18],
  },
  {
    partId: 'vial-tcv',
    code: 'TCV',
    subtitle: 'Typhoid 15m',
    accentHex: '#0d9488',
    capHex: '#14b8a6',
    liquidHex: '#ccfbf1',
    vvmType: 'VVM-30',
    freezeSensitive: true,
    lyophilized: false,
    basePos: [0.22, 0.51, -0.12],
    explodedPos: [0.36, 1.54, -0.16],
  },
];

function ProceduralStudioEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const envRT = pmrem.fromScene(room, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;

    return () => {
      scene.environment = null;
      envRT.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  return null;
}

interface CameraRigProps {
  autoRotate: boolean;
  cameraPreset: CameraPresetId;
  resetCounter: number;
}

function CameraRig({ autoRotate, cameraPreset, resetCounter }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const isTransitioning = useRef(false);

  useEffect(() => {
    isTransitioning.current = true;
  }, [cameraPreset, resetCounter]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (isTransitioning.current) {
      const preset = CAMERA_PRESETS[cameraPreset];
      _tmpVec.set(...preset.pos);
      _tmpTarget.set(...preset.target);
      const step = 1 - Math.exp(-5.5 * Math.min(delta, 0.05));
      camera.position.lerp(_tmpVec, step);
      controls.target.lerp(_tmpTarget, step);
      controls.update();

      if (
        camera.position.distanceToSquared(_tmpVec) < 0.0015 &&
        controls.target.distanceToSquared(_tmpTarget) < 0.0015
      ) {
        isTransitioning.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.06}
      minDistance={1.9}
      maxDistance={8.5}
      maxPolarAngle={Math.PI * 0.48}
      autoRotate={autoRotate}
      autoRotateSpeed={0.62}
      onStart={() => {
        isTransitioning.current = false;
      }}
    />
  );
}

interface SceneContentProps {
  theme: 'light' | 'dark';
  exploded: boolean;
  autoRotate: boolean;
  thermalMode: ThermalMode;
  selectedPartId: ColdChainPartId | null;
  cameraPreset: CameraPresetId;
  resetCounter: number;
  isSoftwareGl: boolean;
  onSelectPart: (partId: ColdChainPartId) => void;
  onHoverPart: (partId: ColdChainPartId | null) => void;
}

function ColdChainSceneContent({
  theme,
  exploded,
  autoRotate,
  thermalMode,
  selectedPartId,
  cameraPreset,
  resetCounter,
  isSoftwareGl,
  onSelectPart,
  onHoverPart,
}: SceneContentProps) {
  const { gl } = useThree();
  const maxAnisotropy = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);

  const explodedProgress = useRef(exploded ? 1 : 0);
  const lidPivotRef = useRef<THREE.Group>(null);
  const trayGroupRef = useRef<THREE.Group>(null);
  const probeGroupRef = useRef<THREE.Group>(null);
  const icePackRefs = useRef<Array<THREE.Group | null>>([]);
  const vialRefs = useRef<Array<THREE.Group | null>>([]);

  const bgColor = theme === 'dark' ? '#0b1613' : '#eef5f2';

  // Shared procedural geometries with lifecycle cleanup
  const geos = useMemo(() => {
    const floorGeo = createRoundedBoxGeometry(1.9, 0.14, 1.46, 0.12, 0.03);
    const lidCapGeo = createRoundedBoxGeometry(1.94, 0.14, 1.5, 0.12, 0.03);
    const packBodyGeo = createRoundedBoxGeometry(0.11, 0.68, 0.94, 0.035, 0.015);
    const sidePackGeo = createRoundedBoxGeometry(1.3, 0.68, 0.11, 0.035, 0.015);
    const trayPlateGeo = createRoundedBoxGeometry(1.1, 0.06, 0.68, 0.05, 0.015);
    const foamPadGeo = createRoundedBoxGeometry(1.02, 0.05, 0.6, 0.04, 0.01);
    const probeHousingGeo = createRoundedBoxGeometry(0.46, 0.26, 0.08, 0.03, 0.01);

    const lathePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.066, 0.0),
      new THREE.Vector2(0.07, 0.025),
      new THREE.Vector2(0.07, 0.21),
      new THREE.Vector2(0.043, 0.245),
      new THREE.Vector2(0.043, 0.29),
      new THREE.Vector2(0.053, 0.305),
      new THREE.Vector2(0.039, 0.305),
    ];
    const glassGeo = new THREE.LatheGeometry(lathePoints, isSoftwareGl ? 20 : 32);
    const collarGeo = new THREE.TorusGeometry(0.084, 0.013, 12, 24);
    collarGeo.rotateX(Math.PI / 2);

    return {
      floorGeo,
      lidCapGeo,
      packBodyGeo,
      sidePackGeo,
      trayPlateGeo,
      foamPadGeo,
      probeHousingGeo,
      glassGeo,
      collarGeo,
    };
  }, [isSoftwareGl]);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose());
    };
  }, [geos]);

  // Procedural placard texture
  const placardTex = useMemo(() => {
    return createConfiguredCanvasTexture(512, 140, drawCarrierPlacardCanvas, maxAnisotropy)
      .texture;
  }, [maxAnisotropy]);

  useEffect(() => {
    return () => placardTex.dispose();
  }, [placardTex]);

  // Procedural live LCD texture
  const lcdBundle = useMemo(() => {
    return createConfiguredCanvasTexture(
      512,
      256,
      (c) => drawLcdCanvas(c, 'nominal'),
      maxAnisotropy,
    );
  }, [maxAnisotropy]);

  useEffect(() => {
    drawLcdCanvas(lcdBundle.canvas, thermalMode);
    lcdBundle.texture.needsUpdate = true;
  }, [lcdBundle, thermalMode]);

  useEffect(() => {
    return () => lcdBundle.texture.dispose();
  }, [lcdBundle]);

  // Per-vial CanvasTextures updated dynamically when thermalMode shifts
  const vialTexBundles = useMemo(() => {
    return VIAL_VISUALS.map((def) =>
      createConfiguredCanvasTexture(
        512,
        192,
        (c) => drawVialLabelCanvas(c, def, 'nominal'),
        maxAnisotropy,
      ),
    );
  }, [maxAnisotropy]);

  useEffect(() => {
    VIAL_VISUALS.forEach((def, idx) => {
      const bundle = vialTexBundles[idx];
      drawVialLabelCanvas(bundle.canvas, def, thermalMode);
      bundle.texture.needsUpdate = true;
    });
  }, [thermalMode, vialTexBundles]);

  useEffect(() => {
    return () => {
      vialTexBundles.forEach((b) => b.texture.dispose());
    };
  }, [vialTexBundles]);

  const icePackLayouts = useMemo(
    () => [
      { pos: [-0.71, 0.56, 0] as const, dir: [-0.92, 0.45, 0] as const, geo: geos.packBodyGeo },
      { pos: [0.71, 0.56, 0] as const, dir: [0.92, 0.45, 0] as const, geo: geos.packBodyGeo },
      { pos: [0, 0.56, -0.49] as const, dir: [0, 0.45, -0.88] as const, geo: geos.sidePackGeo },
      { pos: [0, 0.56, 0.49] as const, dir: [0, 0.45, 0.88] as const, geo: geos.sidePackGeo },
    ],
    [geos.packBodyGeo, geos.sidePackGeo],
  );

  // Smooth spring-damped explode & selection animations
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const target = exploded ? 1 : 0;
    explodedProgress.current = THREE.MathUtils.damp(
      explodedProgress.current,
      target,
      6.5,
      dt,
    );
    const t = explodedProgress.current;

    if (lidPivotRef.current) {
      lidPivotRef.current.rotation.x = -t * 1.48;
      lidPivotRef.current.position.y = 1.04 + t * 0.42;
    }

    icePackLayouts.forEach((layout, i) => {
      const mesh = icePackRefs.current[i];
      if (!mesh) return;
      mesh.position.set(
        layout.pos[0] + layout.dir[0] * t,
        layout.pos[1] + layout.dir[1] * t,
        layout.pos[2] + layout.dir[2] * t,
      );
    });

    if (trayGroupRef.current) {
      trayGroupRef.current.position.y = 0.42 + t * 0.56;
    }

    if (probeGroupRef.current) {
      probeGroupRef.current.position.set(
        0.48 + t * 0.46,
        1.06 + t * 0.58,
        0.38 + t * 0.22,
      );
    }

    VIAL_VISUALS.forEach((def, idx) => {
      const grp = vialRefs.current[idx];
      if (!grp) return;
      grp.position.set(
        THREE.MathUtils.lerp(def.basePos[0], def.explodedPos[0], t),
        THREE.MathUtils.lerp(def.basePos[1], def.explodedPos[1], t),
        THREE.MathUtils.lerp(def.basePos[2], def.explodedPos[2], t),
      );
      const targetScale = selectedPartId === def.partId ? 1.15 : 1.0;
      _tmpScale.setScalar(targetScale);
      grp.scale.lerp(_tmpScale, 1 - Math.exp(-8 * dt));
    });
  });

  const makeHandlers = (partId: ColdChainPartId) => ({
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (e.delta > 6) return;
      onSelectPart(partId);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      document.body.style.cursor = 'pointer';
      onHoverPart(partId);
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      document.body.style.cursor = 'auto';
      onHoverPart(null);
    },
  });

  const probeLedColor =
    thermalMode === 'heat' ? '#f97316' : thermalMode === 'freeze' ? '#38bdf8' : '#10b981';

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <fogExp2 attach="fog" args={[bgColor, 0.065]} />
      <ProceduralStudioEnvironment />

      {/* 3-Point Studio Lighting Rig */}
      <hemisphereLight args={['#f1f5f9', '#334155', 0.52]} />
      <directionalLight
        color="#fff4e6"
        intensity={2.2}
        position={[4.2, 6.4, 3.8]}
        castShadow={!isSoftwareGl}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={1}
        shadow-camera-far={16}
        shadow-camera-left={-3.4}
        shadow-camera-right={3.4}
        shadow-camera-top={3.4}
        shadow-camera-bottom={-3.4}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <directionalLight color="#dbeafe" intensity={0.78} position={[-4.5, 3.2, -3.2]} />
      <directionalLight color="#99f6e4" intensity={0.45} position={[-2.0, 2.2, 4.5]} />

      {/* Calibration Bench Surface & Contact Shadow Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[18, 18]} />
        <shadowMaterial opacity={0.16} />
      </mesh>
      <gridHelper
        args={[9.5, 19, theme === 'dark' ? '#334155' : '#94a3b8', theme === 'dark' ? '#1e293b' : '#cbd5e1']}
        position={[0, -0.015, 0]}
      />

      <group position={[0, 0.02, 0]}>
        {/* 1. WHO PQS E004 Insulated Vaccine Carrier */}
        <group {...makeHandlers('carrier')}>
          <mesh geometry={geos.floorGeo} position={[0, 0.08, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#e2e8f0" roughness={0.36} metalness={0.06} />
          </mesh>

          {/* Outer PU Foam Walls */}
          {[
            { pos: [0, 0.56, -0.66] as const, size: [1.88, 0.88, 0.14] as const },
            { pos: [0, 0.56, 0.66] as const, size: [1.88, 0.88, 0.14] as const },
            { pos: [-0.87, 0.56, 0] as const, size: [0.14, 0.88, 1.18] as const },
            { pos: [0.87, 0.56, 0] as const, size: [0.14, 0.88, 1.18] as const },
          ].map((wall, idx) => (
            <mesh key={idx} position={wall.pos} castShadow receiveShadow>
              <boxGeometry args={wall.size} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.36} metalness={0.06} />
            </mesh>
          ))}

          {/* Inner Chamber Floor */}
          <mesh position={[0, 0.17, 0]} receiveShadow>
            <boxGeometry args={[1.58, 0.04, 1.16]} />
            <meshStandardMaterial
              color={thermalMode === 'freeze' ? '#e0f2fe' : '#f8fafc'}
              roughness={thermalMode === 'freeze' ? 0.25 : 0.5}
              metalness={0.02}
            />
          </mesh>

          {/* Airtight EPDM Gasket Rim */}
          {[
            { pos: [0, 1.01, -0.66] as const, size: [1.9, 0.045, 0.16] as const },
            { pos: [0, 1.01, 0.66] as const, size: [1.9, 0.045, 0.16] as const },
            { pos: [-0.87, 1.01, 0] as const, size: [0.16, 0.045, 1.16] as const },
            { pos: [0.87, 1.01, 0] as const, size: [0.16, 0.045, 1.16] as const },
          ].map((bar, idx) => (
            <mesh key={idx} position={bar.pos}>
              <boxGeometry args={bar.size} />
              <meshStandardMaterial color="#1e293b" roughness={0.72} metalness={0.05} />
            </mesh>
          ))}

          {/* Aluminum Front Clasps */}
          {[-0.48, 0.48].map((lx) => (
            <mesh key={lx} position={[lx, 0.92, 0.74]} castShadow>
              <boxGeometry args={[0.18, 0.18, 0.05]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.22} metalness={0.88} />
            </mesh>
          ))}

          {/* WHO PQS Front Placard */}
          <mesh position={[0, 0.56, 0.735]}>
            <planeGeometry args={[0.96, 0.26]} />
            <meshStandardMaterial map={placardTex} roughness={0.3} metalness={0.1} />
          </mesh>

          {/* Hinged Lid + Handle Arch */}
          <group ref={lidPivotRef} position={[0, 1.04, -0.72]}>
            <mesh geometry={geos.lidCapGeo} position={[0, 0.08, 0.72]} castShadow receiveShadow>
              <meshStandardMaterial color="#059669" roughness={0.34} metalness={0.12} />
            </mesh>
            {[-0.44, 0.44].map((hx) => (
              <mesh key={hx} position={[hx, 0.22, 0.72]} castShadow>
                <cylinderGeometry args={[0.032, 0.032, 0.18, 14]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.22} metalness={0.88} />
              </mesh>
            ))}
            <mesh position={[0, 0.31, 0.72]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.042, 0.042, 0.96, 18]} />
              <meshStandardMaterial color="#1e293b" roughness={0.72} metalness={0.05} />
            </mesh>
          </group>
        </group>

        {/* 2. Conditioned 0°C Coolant Ice-Pack Array */}
        <group {...makeHandlers('icepacks')}>
          {icePackLayouts.map((layout, idx) => (
            <group
              key={idx}
              ref={(el) => {
                icePackRefs.current[idx] = el;
              }}
              position={[...layout.pos]}
            >
              <mesh geometry={layout.geo} castShadow>
                <meshPhysicalMaterial
                  color={thermalMode === 'freeze' ? '#bae6fd' : '#38bdf8'}
                  roughness={thermalMode === 'freeze' ? 0.12 : 0.24}
                  metalness={0.02}
                  transmission={isSoftwareGl ? 0 : 0.42}
                  thickness={0.18}
                  transparent
                  opacity={0.9}
                  ior={1.38}
                />
              </mesh>
              <mesh position={[0, 0.37, 0]}>
                <cylinderGeometry args={[0.035, 0.035, 0.04, 14]} />
                <meshStandardMaterial color="#0284c7" roughness={0.4} metalness={0.08} />
              </mesh>
            </group>
          ))}
        </group>

        {/* 3. Anodized Vial Divider Tray & Slit Foam Pad */}
        <group ref={trayGroupRef} position={[0, 0.42, 0]} {...makeHandlers('tray')}>
          <mesh geometry={geos.trayPlateGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#64748b" roughness={0.28} metalness={0.78} />
          </mesh>
          <mesh geometry={geos.foamPadGeo} position={[0, 0.05, 0]}>
            <meshStandardMaterial color="#0f766e" roughness={0.85} metalness={0.02} />
          </mesh>
          {VIAL_VISUALS.map((def) => (
            <mesh
              key={def.partId}
              geometry={geos.collarGeo}
              position={[def.basePos[0], 0.085, def.basePos[2]]}
            >
              <meshStandardMaterial color="#94a3b8" roughness={0.28} metalness={0.8} />
            </mesh>
          ))}
        </group>

        {/* 4. Seven Routine Bangladesh EPI Borosilicate Vials */}
        {VIAL_VISUALS.map((def, idx) => {
          const isSelected = selectedPartId === def.partId;
          const showFreezeSediment = thermalMode === 'freeze' && def.freezeSensitive;
          return (
            <group
              key={def.partId}
              ref={(el) => {
                vialRefs.current[idx] = el;
              }}
              position={[...def.basePos]}
              {...makeHandlers(def.partId)}
            >
              {/* Borosilicate Lathe Glass Shell */}
              <mesh geometry={geos.glassGeo} castShadow>
                <meshPhysicalMaterial
                  color={thermalMode === 'freeze' ? '#e0f2fe' : '#ffffff'}
                  roughness={thermalMode === 'freeze' ? 0.25 : 0.08}
                  metalness={0}
                  transmission={isSoftwareGl ? 0 : 0.85}
                  thickness={0.06}
                  ior={1.5}
                  transparent
                  opacity={isSoftwareGl ? 0.65 : 1}
                />
              </mesh>

              {/* Liquid Vaccine Column or Lyophilized Pellet */}
              <mesh position={[0, def.lyophilized ? 0.042 : 0.072, 0]}>
                <cylinderGeometry
                  args={[0.056, 0.056, def.lyophilized ? 0.06 : 0.12, 18]}
                />
                <meshStandardMaterial
                  color={def.liquidHex}
                  roughness={def.lyophilized ? 0.85 : 0.2}
                  metalness={0.04}
                  transparent={!def.lyophilized}
                  opacity={def.lyophilized ? 0.96 : 0.82}
                />
              </mesh>

              {/* Visible Flocculation / Sediment Precipitate when Freeze-Sensitive Vial Freezes */}
              {showFreezeSediment && (
                <mesh position={[0, 0.018, 0]}>
                  <cylinderGeometry args={[0.057, 0.057, 0.022, 18]} />
                  <meshStandardMaterial color="#ffffff" roughness={0.9} metalness={0} />
                </mesh>
              )}

              {/* Aluminum Crimp Collar */}
              <mesh position={[0, 0.295, 0]}>
                <cylinderGeometry args={[0.051, 0.051, 0.036, 20]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.22} metalness={0.88} />
              </mesh>

              {/* Color-Coded Flip-Off Cap */}
              <mesh position={[0, 0.322, 0]} castShadow>
                <cylinderGeometry args={[0.053, 0.053, 0.024, 20]} />
                <meshStandardMaterial
                  color={def.capHex}
                  roughness={0.34}
                  metalness={0.08}
                  emissive={isSelected ? def.capHex : '#000000'}
                  emissiveIntensity={isSelected ? 0.28 : 0}
                />
              </mesh>

              {/* Procedural VVM Clinical Label */}
              <mesh position={[0, 0.125, 0]} rotation={[0, -Math.PI * 0.5, 0]}>
                <cylinderGeometry args={[0.0715, 0.0715, 0.13, 24, 1, true]} />
                <meshStandardMaterial
                  map={vialTexBundles[idx].texture}
                  roughness={0.45}
                  metalness={0.02}
                />
              </mesh>

              {/* Subtle Base Selection Ring */}
              {isSelected && (
                <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.082, 0.098, 28]} />
                  <meshBasicMaterial color={def.accentHex} />
                </mesh>
              )}
            </group>
          );
        })}

        {/* 5. WHO PQS E006 30-Day Digital Telemetry Probe & LCD */}
        <group
          ref={probeGroupRef}
          position={[0.48, 1.06, 0.38]}
          rotation={[-0.28, 0, 0]}
          {...makeHandlers('probe')}
        >
          <mesh geometry={geos.probeHousingGeo} castShadow>
            <meshStandardMaterial color="#1e293b" roughness={0.32} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.048]}>
            <planeGeometry args={[0.39, 0.19]} />
            <meshBasicMaterial map={lcdBundle.texture} />
          </mesh>
          <mesh position={[0.18, 0.09, 0.045]}>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshStandardMaterial
              color={probeLedColor}
              emissive={probeLedColor}
              emissiveIntensity={1.2}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, -0.26, -0.02]}>
            <cylinderGeometry args={[0.012, 0.012, 0.32, 12]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.22} metalness={0.88} />
          </mesh>
        </group>
      </group>

      <CameraRig
        autoRotate={autoRotate}
        cameraPreset={cameraPreset}
        resetCounter={resetCounter}
      />
    </>
  );
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export interface ColdChainCanvasR3FProps {
  theme: 'light' | 'dark';
  exploded: boolean;
  autoRotate: boolean;
  thermalMode: ThermalMode;
  selectedPartId: ColdChainPartId | null;
  cameraPreset: CameraPresetId;
  resetCounter: number;
  isSoftwareGl: boolean;
  ariaLabel: string;
  onSelectPart: (partId: ColdChainPartId) => void;
  onHoverPart: (partId: ColdChainPartId | null) => void;
  onContextLost: () => void;
}

export function ColdChainCanvasR3F({
  theme,
  exploded,
  autoRotate,
  thermalMode,
  selectedPartId,
  cameraPreset,
  resetCounter,
  isSoftwareGl,
  ariaLabel,
  onSelectPart,
  onHoverPart,
  onContextLost,
}: ColdChainCanvasR3FProps) {
  return (
    <CanvasErrorBoundary onError={onContextLost}>
      <div className="h-[calc(100vh-4rem)] min-h-[540px] w-full" aria-label={ariaLabel}>
        <Canvas
          shadows={!isSoftwareGl}
          dpr={isSoftwareGl ? 1 : [1, 2]}
          camera={{ position: CAMERA_PRESETS.overview.pos, fov: 42, near: 0.1, far: 60 }}
          gl={{
            antialias: !isSoftwareGl,
            powerPreference: 'high-performance',
          }}
          onCreated={({ gl }) => {
            gl.outputColorSpace = THREE.SRGBColorSpace;
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
            if (!isSoftwareGl) {
              gl.shadowMap.enabled = true;
              gl.shadowMap.type = THREE.PCFSoftShadowMap;
            }
            const handleContextLost = (event: Event) => {
              event.preventDefault();
              onContextLost();
            };
            gl.domElement.addEventListener('webglcontextlost', handleContextLost, {
              once: true,
            });
          }}
        >
          <ColdChainSceneContent
            theme={theme}
            exploded={exploded}
            autoRotate={autoRotate}
            thermalMode={thermalMode}
            selectedPartId={selectedPartId}
            cameraPreset={cameraPreset}
            resetCounter={resetCounter}
            isSoftwareGl={isSoftwareGl}
            onSelectPart={onSelectPart}
            onHoverPart={onHoverPart}
          />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
