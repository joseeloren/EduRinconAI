'use client';

import React, { useRef, useEffect, useState, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, useAnimations } from '@react-three/drei';
import { AnimationClip, Object3D, AnimationUtils, MeshStandardMaterial } from 'three';

type BoneRotation = { x: number; y: number; z: number };

type DebugPose = {
    rightArm: BoneRotation;
    rightForeArm: BoneRotation;
    rightHand: BoneRotation;
    leftArm: BoneRotation;
    leftForeArm: BoneRotation;
    leftHand: BoneRotation;
};

interface Avatar3DProps {
    isSpeaking: boolean;
    modelUrl?: string;
    debugPose?: DebugPose | null;
}

// URL local del modelo (usar modelo humano por defecto)
const DEFAULT_AVATAR_URL = '/models/CesiumMan.glb';

// --- PLAYLIST CONFIG ---
// Load all available variations
const IDLE_FILES = [
    'M_Standing_Idle_001.glb',
    'M_Standing_Idle_002.glb',
    // Variations (001-010)
    ...Array.from({ length: 10 }, (_, i) => `M_Standing_Idle_Variations_${String(i + 1).padStart(3, '0')}.glb`),
    // Expressions (001-018, skipping 003 which is missing)
    ...Array.from({ length: 18 }, (_, i) => i + 1)
        .filter(n => n !== 3)
        .map(n => `M_Standing_Expressions_${String(n).padStart(3, '0')}.glb`)
].map(f => `/animations/${f}`);

const TALKING_FILES = [
    ...Array.from({ length: 10 }, (_, i) => `M_Talking_Variations_${String(i + 1).padStart(3, '0')}.glb`)
].map(f => `/animations/${f}`);

// Helper to manually trim start of animation (remove T-pose)
function trimClip(clip: AnimationClip, timeToRemove: number = 0.6) { // Increased to 0.6s (~18 frames)
    if (clip.duration <= timeToRemove) return clip; // Don't trim if too short

    clip.tracks.forEach(track => {
        const times = track.times;
        const values = track.values;
        const itemSize = values.length / times.length;

        const newTimes: number[] = [];
        const newValues: number[] = [];

        for (let i = 0; i < times.length; i++) {
            if (times[i] >= timeToRemove) {
                newTimes.push(times[i] - timeToRemove);
                for (let k = 0; k < itemSize; k++) {
                    newValues.push(values[i * itemSize + k]);
                }
            }
        }

        if (newTimes.length > 0) {
            track.times = new Float32Array(newTimes);
            track.values = new Float32Array(newValues);
        }
    });
    clip.duration = Math.max(0, clip.duration - timeToRemove);
    return clip;
}

function AvatarModel({ isSpeaking, modelUrl = DEFAULT_AVATAR_URL, debugPose }: Avatar3DProps) {
    const group = useRef<any>(null);
    const { scene } = useGLTF(modelUrl);

    // Load ALL animations
    const idleGLTFs = useGLTF(IDLE_FILES) as any[];
    const talkingGLTFs = useGLTF(TALKING_FILES) as any[];

    // Extract and rename clips to be unique
    const idleClips = useMemo(() => {
        return idleGLTFs.flatMap((gltf, i) => {
            const clips = gltf.animations || [];
            clips.forEach((clip: AnimationClip) => {
                // Check if already trimmed to avoid double trimming on re-renders
                if (!clip.name.startsWith('Idle_')) {
                    clip.name = `Idle_${i}`;
                    trimClip(clip, 0.33);
                }
            });
            return clips;
        });
    }, [idleGLTFs]);

    const talkingClips = useMemo(() => {
        return talkingGLTFs.flatMap((gltf, i) => {
            const clips = gltf.animations || [];
            clips.forEach((clip: AnimationClip) => {
                if (!clip.name.startsWith('Talking_')) {
                    clip.name = `Talking_${i}`;
                    trimClip(clip, 0.33);
                }
            });
            return clips;
        });
    }, [talkingGLTFs]);

    // Combine all for the mixer
    const { actions } = useAnimations([...idleClips, ...talkingClips], group);

    // State to track current animation index
    const [currentIdleIdx, setCurrentIdleIdx] = useState(0);
    const [currentTalkingIdx, setCurrentTalkingIdx] = useState(0);

    // Track the active action to cross-fade from it
    const activeActionRef = useRef<any>(null);

    // Cache bone references for custom avatars to force A-pose in useFrame
    const customBones = useRef<{ leftArm?: any, rightArm?: any, leftElbow?: any, rightElbow?: any }>({});

    // Randomizer effect
    useEffect(() => {
        let timeout: NodeJS.Timeout;

        const loop = () => {
            // Pick next random duration between 3s and 8s
            const duration = 3000 + Math.random() * 5000;

            timeout = setTimeout(() => {
                if (isSpeaking) {
                    const next = Math.floor(Math.random() * talkingClips.length);
                    setCurrentTalkingIdx(next);
                } else {
                    const next = Math.floor(Math.random() * idleClips.length);
                    setCurrentIdleIdx(next);
                }
                loop();
            }, duration);
        };

        loop();
        return () => clearTimeout(timeout);
    }, [isSpeaking, idleClips.length, talkingClips.length]);

    // Playback Controller (Stable Manual Blending)
    useEffect(() => {
        const nextName = isSpeaking
            ? `Talking_${currentTalkingIdx}`
            : `Idle_${currentIdleIdx}`;

        const nextAction = actions[nextName];
        if (!nextAction) return;

        const fadeTime = isSpeaking ? 0.3 : 1.0;

        // Ensure next action is ready
        nextAction.reset();
        nextAction.setEffectiveWeight(1);
        nextAction.fadeIn(fadeTime);
        nextAction.play();

        // Fade out all other actions
        Object.keys(actions).forEach(key => {
            if (key !== nextName) {
                const action = actions[key];
                if (action && action.isRunning()) {
                    action.fadeOut(fadeTime);
                }
            }
        });

        activeActionRef.current = nextAction;
    }, [isSpeaking, currentIdleIdx, currentTalkingIdx, actions]);

    useFrame((state) => {
        if (!group.current) return;

        const time = state.clock.getElapsedTime();

        // Procedural Fallback Breathing (applies to the whole group, gives life to custom avatars)
        // Subtle vertical movement and slight rotation
        const isCustom = modelUrl.toLowerCase().endsWith('.vrm') || modelUrl.includes('avatar-');
        if (isCustom) {
            group.current.position.y = Math.sin(time * 2) * 0.01;
            
            // Subtle head/chest rotation if speaking
            if (isSpeaking) {
                group.current.rotation.x = Math.sin(time * 4) * 0.02;
                group.current.rotation.z = Math.cos(time * 3) * 0.02;
            } else {
                group.current.rotation.x = Math.sin(time) * 0.01;
                group.current.rotation.z = 0;
            }

            // Force arms down to break T-pose every frame (overriding AnimationMixer)
            if (customBones.current.leftArm) {
                customBones.current.leftArm.rotation.z = 1.2;
                customBones.current.leftArm.rotation.x = 0.2;
            }
            if (customBones.current.rightArm) {
                customBones.current.rightArm.rotation.z = -1.2;
                customBones.current.rightArm.rotation.x = 0.2;
            }
            if (customBones.current.leftElbow) customBones.current.leftElbow.rotation.z = 0.2;
            if (customBones.current.rightElbow) customBones.current.rightElbow.rotation.z = -0.2;
        }

        // --- Lip-sync logic ---
        // 1. RPM standard
        const rpmHead = scene.getObjectByName('Wolf3D_Head') as any;
        const rpmTeeth = scene.getObjectByName('Wolf3D_Teeth') as any;
        
        // 2. VRM / Generic Standard
        // Many VRMs have a mesh called 'Face' or 'Body' that contains blendshapes
        let vrmFace = scene.getObjectByName('Face') || scene.getObjectByName('Body') as any;
        
        // Helper to safely set blendshape
        const setMorph = (mesh: any, dict: Record<string, number>, value: number) => {
            if (!mesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
            for (const [key, idx] of Object.entries(dict)) {
                if (mesh.morphTargetDictionary[key] !== undefined) {
                    mesh.morphTargetInfluences[mesh.morphTargetDictionary[key]] = value;
                }
            }
        };

        if (isSpeaking) {
            // Main mouth opening (sin wave + some noise)
            const mouthOpen = 0.2 + Math.sin(time * 15) * 0.4 + Math.random() * 0.1;
            const visemeAA = 0.1 + Math.sin(time * 12) * 0.2;
            const visemeOO = 0.1 + Math.cos(time * 10) * 0.2;

            if (rpmHead && rpmHead.morphTargetInfluences) {
                rpmHead.morphTargetInfluences[0] = Math.max(0, mouthOpen);
                rpmHead.morphTargetInfluences[11] = Math.max(0, visemeAA); // AA
                rpmHead.morphTargetInfluences[14] = Math.max(0, visemeOO); // O
                if (rpmTeeth && rpmTeeth.morphTargetInfluences) rpmTeeth.morphTargetInfluences[0] = Math.max(0, mouthOpen);
            }

            if (vrmFace && vrmFace.morphTargetInfluences) {
                // Common VRM blendshapes
                setMorph(vrmFace, { 'Fcl_MTH_A': 0, 'A': 0, 'MouthOpen': 0 }, Math.max(0, mouthOpen));
                setMorph(vrmFace, { 'Fcl_MTH_O': 0, 'O': 0 }, Math.max(0, visemeOO));
            }
        } else {
            // Smoothly return to neutral
            if (rpmHead && rpmHead.morphTargetInfluences) {
                rpmHead.morphTargetInfluences[0] = Math.max(0, rpmHead.morphTargetInfluences[0] - 0.1);
                rpmHead.morphTargetInfluences[11] = Math.max(0, rpmHead.morphTargetInfluences[11] - 0.1);
                rpmHead.morphTargetInfluences[14] = Math.max(0, rpmHead.morphTargetInfluences[14] - 0.1);
                if (rpmTeeth && rpmTeeth.morphTargetInfluences) rpmTeeth.morphTargetInfluences[0] = Math.max(0, rpmTeeth.morphTargetInfluences[0] - 0.1);
            }
            if (vrmFace && vrmFace.morphTargetInfluences) {
                // VRM neutral
                if (vrmFace.morphTargetDictionary['Fcl_MTH_A'] !== undefined) {
                    const idx = vrmFace.morphTargetDictionary['Fcl_MTH_A'];
                    vrmFace.morphTargetInfluences[idx] = Math.max(0, vrmFace.morphTargetInfluences[idx] - 0.1);
                }
                if (vrmFace.morphTargetDictionary['MouthOpen'] !== undefined) {
                    const idx = vrmFace.morphTargetDictionary['MouthOpen'];
                    vrmFace.morphTargetInfluences[idx] = Math.max(0, vrmFace.morphTargetInfluences[idx] - 0.1);
                }
            }
        }
    });

    // Fix flat materials and T-pose for custom avatars
    useEffect(() => {
        if (scene) {
            const isCustom = modelUrl.toLowerCase().endsWith('.vrm') || modelUrl.includes('avatar-');

            scene.traverse((node: any) => {
                if (node.isMesh && node.material) {
                    // Convert unlit materials from VRM/GLB to Standard so they receive light
                    if (node.material.type === 'MeshBasicMaterial' || node.material.type === 'MeshPhongMaterial') {
                        const newMat = new MeshStandardMaterial({
                            map: node.material.map,
                            color: node.material.color,
                            transparent: node.material.transparent,
                            opacity: node.material.opacity,
                            alphaTest: node.material.alphaTest,
                            side: node.material.side,
                            roughness: 0.9,
                            metalness: 0.1,
                        });
                        node.material = newMat;
                    }
                    node.castShadow = true;
                    node.receiveShadow = true;
                }

                // Cache arm bones for custom VRM to force A-pose in useFrame
                if (isCustom && node.isBone) {
                    const name = node.name.toLowerCase();
                    // Left arm (VRM: j_bip_l_upperarm, Mixamo: mixamorigleftarm)
                    if (name.includes('leftarm') || name.includes('l_upperarm') || name.includes('arm_l')) {
                        customBones.current.leftArm = node;
                    }
                    // Right arm
                    else if (name.includes('rightarm') || name.includes('r_upperarm') || name.includes('arm_r')) {
                        customBones.current.rightArm = node;
                    }
                    // Left elbow
                    else if (name.includes('leftforearm') || name.includes('l_lowerarm')) {
                        customBones.current.leftElbow = node;
                    }
                    // Right elbow
                    else if (name.includes('rightforearm') || name.includes('r_lowerarm')) {
                        customBones.current.rightElbow = node;
                    }
                }
            });
        }
    }, [scene, modelUrl]);

    return (
        <group ref={group}>
            <primitive
                object={scene}
                position={[0, -1.6, 0]}
                rotation={[0, (modelUrl.includes('Soldier.glb') || modelUrl.toLowerCase().endsWith('.vrm') || modelUrl.includes('avatar-')) ? Math.PI : 0, 0]}
                scale={1.5}
            />
        </group>
    );
}


// Preload assets
IDLE_FILES.forEach(url => useGLTF.preload(url));
TALKING_FILES.forEach(url => useGLTF.preload(url));

export function Avatar3DWrapper({ isSpeaking, modelUrl = '/models/profe.glb' }: { isSpeaking: boolean, modelUrl?: string }) {
    return (
        <div className="w-full h-full relative overflow-hidden bg-transparent">
            <Canvas 
                className="absolute inset-0" 
                style={{ width: '100%', height: '100%', display: 'block' }}
                camera={{ position: [0, 0.2, 5.5], fov: 45 }} 
                gl={{ alpha: true, antialias: true }} 
                dpr={[1, 2]}
            >

                <ambientLight intensity={1.8} />
                <directionalLight position={[0, 5, 5]} intensity={3} color="white" />
                <pointLight position={[-5, 5, -5]} intensity={2} color="#4444ff" />

                <AvatarModel
                    isSpeaking={isSpeaking}
                    modelUrl={modelUrl}
                />
            </Canvas>
        </div>
    );
}
