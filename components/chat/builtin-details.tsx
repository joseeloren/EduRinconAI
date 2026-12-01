'use client';
import React from 'react';
import type {} from '@react-three/fiber';
import {avatarColors,type AvatarPresentation} from '@/lib/avatars/config';
/** Local primitives parented to the existing animated bones, without external assets. */
export function BuiltinHeadDetails({config}:{config:AvatarPresentation}){
 const robot=config.model==='robot',color=avatarColors[config.color],hair=config.geometricAccessory==='cap'?'none':config.geometricHair;
 return <group name="GeometricHeadDetails">
  {!robot&&hair==='short'&&<mesh position={[0,.12,-.025]}><sphereGeometry args={[.6,16,10,0,Math.PI*2,0,1.2]}/><meshStandardMaterial color="#382a25"/></mesh>}
  {!robot&&hair==='curly'&&Array.from({length:9},(_,index)=>{const angle=index/9*Math.PI*2;return <mesh key={index} position={[Math.cos(angle)*.4,.42+index%2*.08,Math.sin(angle)*.36]}><icosahedronGeometry args={[.2,1]}/><meshStandardMaterial color="#382a25"/></mesh>;})}
  {!robot&&hair==='crest'&&[-.27,0,.27].map(z=><mesh key={z} position={[0,.61,z]}><boxGeometry args={[.17,.27,.24]}/><meshStandardMaterial color={color}/></mesh>)}
  {config.geometricAccessory==='cap'&&<group name="GeometricCap"><mesh position={[0,.3,0]} scale={[1,.6,1]}><sphereGeometry args={[.62,12,8,0,Math.PI*2,0,Math.PI/2]}/><meshStandardMaterial color={color}/></mesh><mesh position={[0,.3,.53]}><boxGeometry args={[.82,.065,.45]}/><meshStandardMaterial color={color}/></mesh></group>}
  {config.geometricAccessory==='headphones'&&<group name="GeometricHeadphones">{[-1,1].map(side=><mesh key={side} position={[side*.61,.08,0]}><boxGeometry args={[.17,.35,.32]}/><meshStandardMaterial color="#263047"/></mesh>)}<mesh position={[0,.07,0]}><torusGeometry args={[.62,.055,6,20,Math.PI]}/><meshStandardMaterial color="#263047"/></mesh></group>}
 </group>;
}
export function BuiltinOutfitDetails({config}:{config:AvatarPresentation}){
 const robot=config.model==='robot';return <group name="GeometricOutfitDetails">
  {config.geometricOutfit==='jacket'&&<group>{[-1,1].map(side=><mesh key={side} position={[side*.15,-.02,.45]} rotation={[0,0,side*.25]}><boxGeometry args={[.16,.42,.065]}/><meshStandardMaterial color="#dbe4ef"/></mesh>)}<mesh position={[.25,-.4,.45]}><boxGeometry args={[.18,.13,.055]}/><meshStandardMaterial color="#172033"/></mesh></group>}
  {config.geometricOutfit==='hoodie'&&<group><mesh position={[0,.22,-.09]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.34,.13,6,12]}/><meshStandardMaterial color={avatarColors[config.color]}/></mesh><mesh position={[0,-.45,.45]}><boxGeometry args={[.45,.19,.06]}/><meshStandardMaterial color="#dbe4ef"/></mesh>{[-.09,.09].map(x=><mesh key={x} position={[x,.0,.48]}><boxGeometry args={[.025,.3,.025]}/><meshStandardMaterial color="#f8fafc"/></mesh>)}</group>}
  {robot&&<group name="RobotControlPanel"><mesh position={[0,-.22,.48]}><boxGeometry args={[.34,.22,.06]}/><meshStandardMaterial color="#172033"/></mesh>{[-.1,0,.1].map((x,index)=><mesh key={x} position={[x,-.22,.52]}><sphereGeometry args={[.025,6,6]}/><meshStandardMaterial color={['#67e8f9','#86efac','#fbbf24'][index]} emissive={['#67e8f9','#86efac','#fbbf24'][index]} emissiveIntensity={.4}/></mesh>)}</group>}
 </group>;
}
