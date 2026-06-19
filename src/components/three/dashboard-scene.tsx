"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useRef, useMemo } from "react";
import { useTheme } from "next-themes";
import * as THREE from "three";

/**
 * Theme-aware futuristic healthcare backdrop.
 *
 * Dark mode  → deep abyss with a scrolling cyan HUD grid + drifting vitals.
 * Light mode → clinical daylight with a soft teal grid + airy particles.
 *
 * Purely decorative: pointer-events are disabled by the wrapper and the whole
 * thing renders behind the glass dashboard cards at low opacity.
 */

function palette(isDark: boolean) {
  return isDark
    ? {
        grid: new THREE.Color("#1ec8e6"),
        gridFar: new THREE.Color("#0a3b4a"),
        particle: new THREE.Color("#67e8f9"),
        fog: new THREE.Color("#02080c"),
        gridOpacity: 0.22,
        particleOpacity: 0.85,
      }
    : {
        grid: new THREE.Color("#0e9bb5"),
        gridFar: new THREE.Color("#bfe9f0"),
        particle: new THREE.Color("#0e7490"),
        fog: new THREE.Color("#eef6f8"),
        gridOpacity: 0.16,
        particleOpacity: 0.5,
      };
}

/** Infinite scrolling perspective grid — the "HUD floor". */
function HudGrid({ isDark }: { isDark: boolean }) {
  const a = useRef<THREE.GridHelper>(null);
  const b = useRef<THREE.GridHelper>(null);
  const pal = useMemo(() => palette(isDark), [isDark]);

  const make = () => {
    const g = new THREE.GridHelper(60, 60, pal.grid, pal.gridFar);
    const m = g.material as THREE.Material | THREE.Material[];
    const apply = (mat: THREE.Material) => {
      mat.transparent = true;
      mat.opacity = pal.gridOpacity;
      (mat as THREE.Material & { depthWrite?: boolean }).depthWrite = false;
    };
    Array.isArray(m) ? m.forEach(apply) : apply(m);
    return g;
  };

  const gridA = useMemo(make, [isDark]);
  const gridB = useMemo(make, [isDark]);

  useFrame((_, delta) => {
    const speed = 4;
    for (const ref of [a, b]) {
      if (!ref.current) continue;
      ref.current.position.z += speed * delta;
      if (ref.current.position.z > 60) ref.current.position.z -= 120;
    }
  });

  return (
    <group rotation={[0, 0, 0]} position={[0, -6, 0]}>
      <primitive ref={a} object={gridA} position={[0, 0, 0]} />
      <primitive ref={b} object={gridB} position={[0, 0, -60]} />
    </group>
  );
}

/** Drifting glowing nodes — "patient vitals we watch over". */
function Vitals({ isDark }: { isDark: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const pal = useMemo(() => palette(isDark), [isDark]);
  const COUNT = 220;

  const positions = useMemo(() => {
    const arr = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 70;
      arr[i * 3 + 1] = Math.random() * 22 - 4;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.rotation.y = clock.getElapsedTime() * 0.02;
    const pos = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < COUNT; i++) {
      const y = pos.getY(i) + 0.012;
      pos.setY(i, y > 18 ? -4 : y);
    }
    pos.needsUpdate = true;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
          count={COUNT}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.13}
        color={pal.particle}
        transparent
        opacity={pal.particleOpacity}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

/** Slow wireframe nucleus far in the distance for depth. */
function DistantCore({ isDark }: { isDark: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  const pal = useMemo(() => palette(isDark), [isDark]);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.rotation.y = t * 0.06;
    ref.current.rotation.x = t * 0.03;
  });

  return (
    <mesh ref={ref} position={[0, 4, -34]}>
      <icosahedronGeometry args={[9, 1]} />
      <meshBasicMaterial
        color={pal.particle}
        wireframe
        transparent
        opacity={isDark ? 0.07 : 0.05}
      />
    </mesh>
  );
}

function Rig({ isDark }: { isDark: boolean }) {
  const { scene } = useThree();
  const pal = useMemo(() => palette(isDark), [isDark]);
  scene.fog = new THREE.Fog(pal.fog, 26, 78);
  return (
    <group>
      <HudGrid isDark={isDark} />
      <Vitals isDark={isDark} />
      <DistantCore isDark={isDark} />
    </group>
  );
}

export default function DashboardScene() {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";

  return (
    <Canvas
      // key forces a clean rebuild of grid/fog colors when the theme flips
      key={isDark ? "dark" : "light"}
      camera={{ position: [0, 2.5, 16], fov: 60 }}
      dpr={[1, 1.75]}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
      frameloop="always"
    >
      <ambientLight intensity={0.6} />
      <Rig isDark={isDark} />
    </Canvas>
  );
}
