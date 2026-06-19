"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Float } from "@react-three/drei";
import { useRef, useMemo } from "react";
import * as THREE from "three";

/**
 * Abstract care orb — a glowing healthcare nucleus with orbiting particles.
 * Symbolizes life, vitality, and constant gentle motion.
 */
function CareOrb() {
    const orbRef = useRef<THREE.Mesh>(null);
    const ringRef = useRef<THREE.Mesh>(null);
    const ring2Ref = useRef<THREE.Mesh>(null);

    useFrame(({ clock }) => {
        const t = clock.getElapsedTime();
        if (orbRef.current) {
            orbRef.current.rotation.y = t * 0.3;
            // gentle breathing
            const scale = 1 + Math.sin(t * 1.2) * 0.04;
            orbRef.current.scale.setScalar(scale);
        }
        if (ringRef.current) {
            ringRef.current.rotation.x = t * 0.4;
            ringRef.current.rotation.y = t * 0.25;
        }
        if (ring2Ref.current) {
            ring2Ref.current.rotation.x = -t * 0.3;
            ring2Ref.current.rotation.z = t * 0.5;
        }
    });

    return (
        <group>
            {/* Inner glowing nucleus */}
            <mesh ref={orbRef}>
                <icosahedronGeometry args={[1, 4]} />
                <meshStandardMaterial
                    color="#22d3ee"
                    emissive="#22d3ee"
                    emissiveIntensity={0.8}
                    roughness={0.2}
                    metalness={0.6}
                    transparent
                    opacity={0.9}
                />
            </mesh>

            {/* Inner soft halo */}
            <mesh>
                <sphereGeometry args={[1.15, 32, 32]} />
                <meshBasicMaterial
                    color="#22d3ee"
                    transparent
                    opacity={0.08}
                    side={THREE.BackSide}
                />
            </mesh>

            {/* Orbiting torus ring 1 */}
            <mesh ref={ringRef}>
                <torusGeometry args={[1.8, 0.01, 16, 100]} />
                <meshStandardMaterial
                    color="#67e8f9"
                    emissive="#67e8f9"
                    emissiveIntensity={1.5}
                    transparent
                    opacity={0.7}
                />
            </mesh>

            {/* Orbiting torus ring 2 */}
            <mesh ref={ring2Ref}>
                <torusGeometry args={[2.2, 0.008, 16, 100]} />
                <meshStandardMaterial
                    color="#22d3ee"
                    emissive="#22d3ee"
                    emissiveIntensity={1.2}
                    transparent
                    opacity={0.5}
                />
            </mesh>

            <OrbitingParticles count={40} radius={2.6} />
            <OrbitingParticles count={25} radius={3.4} speed={0.3} />
        </group>
    );
}

/**
 * Particles orbiting on a tilted plane — the "patient lives we watch over"
 */
function OrbitingParticles({
    count,
    radius,
    speed = 0.5,
}: {
    count: number;
    radius: number;
    speed?: number;
}) {
    const groupRef = useRef<THREE.Group>(null);

    const positions = useMemo(() => {
        const arr: { angle: number; y: number; size: number }[] = [];
        for (let i = 0; i < count; i++) {
            arr.push({
                angle: (i / count) * Math.PI * 2,
                y: (Math.random() - 0.5) * 0.3,
                size: 0.02 + Math.random() * 0.04,
            });
        }
        return arr;
    }, [count]);

    useFrame(({ clock }) => {
        if (groupRef.current) {
            groupRef.current.rotation.y = clock.getElapsedTime() * speed;
            groupRef.current.rotation.x = Math.PI / 6;
        }
    });

    return (
        <group ref={groupRef}>
            {positions.map((p, i) => (
                <mesh
                    key={i}
                    position={[
                        Math.cos(p.angle) * radius,
                        p.y,
                        Math.sin(p.angle) * radius,
                    ]}
                >
                    <sphereGeometry args={[p.size, 8, 8]} />
                    <meshStandardMaterial
                        color="#67e8f9"
                        emissive="#67e8f9"
                        emissiveIntensity={2}
                    />
                </mesh>
            ))}
        </group>
    );
}

export function CareOrbCanvas() {
    return (
        <div className="absolute inset-0 pointer-events-none" aria-hidden>
            <Canvas
                camera={{ position: [0, 0, 6], fov: 50 }}
                dpr={[1, 2]}
                gl={{ alpha: true, antialias: true }}
            >
                <ambientLight intensity={0.4} />
                <pointLight position={[5, 5, 5]} intensity={1} color="#22d3ee" />
                <pointLight position={[-5, -3, -5]} intensity={0.5} color="#a5f3fc" />
                <Float speed={1.5} rotationIntensity={0.2} floatIntensity={0.3}>
                    <CareOrb />
                </Float>
                <Environment preset="night" />
            </Canvas>
        </div>
    );
}
